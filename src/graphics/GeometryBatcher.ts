import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface BatchedGroupResult {
  readonly ownedGeometries: THREE.BufferGeometry[];
  readonly originalMeshCount: number;
  readonly mergedMeshCount: number;
}

interface MergeBucket {
  readonly material: THREE.Material;
  readonly castShadow: boolean;
  readonly receiveShadow: boolean;
  readonly meshes: THREE.Mesh[];
}

const _rootInvMatrix = new THREE.Matrix4();
const _relMatrix = new THREE.Matrix4();

function normalizeGeometryForMerge(
  source: THREE.BufferGeometry,
  transform: THREE.Matrix4,
  forceNonIndexed: boolean,
): THREE.BufferGeometry | null {
  const posAttr = source.getAttribute('position');
  if (!posAttr || posAttr.count === 0) return null;

  const working = forceNonIndexed && source.index ? source.toNonIndexed() : source.clone();
  working.applyMatrix4(transform);

  if (!working.getAttribute('normal')) {
    working.computeVertexNormals();
  }

  // Ensure consistent attribute set (position, normal, uv) so mergeGeometries never rejects a bucket
  const vertexCount = working.getAttribute('position').count;
  if (!working.getAttribute('uv')) {
    working.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vertexCount * 2), 2));
  }

  // Strip extra mismatched attributes (e.g. uv2, tangent, color) if present inconsistently
  for (const attrName of Object.keys(working.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      working.deleteAttribute(attrName);
    }
  }
  working.clearGroups();
  return working;
}

function collectSkipObjects(skipRoots?: ReadonlySet<THREE.Object3D>): Set<THREE.Object3D> {
  const skip = new Set<THREE.Object3D>();
  if (!skipRoots) return skip;
  for (const obj of skipRoots) {
    obj.traverse((child) => skip.add(child));
  }
  return skip;
}

/**
 * Combina malhas estáticas filhas de `root` que compartilham o mesmo material e flags de sombra
 * em buffers únicos (`mergeGeometries`), reduzindo drasticamente draw calls sem alterar a aparência.
 * Buckets com apenas 1 malha são mantidos intactos (zero clonagem / zero alocação extra).
 * Objetos listados em `skipObjects` (ex.: props animados) são preservados intactos.
 */
export function batchStaticMeshesInGroup(
  root: THREE.Group,
  skipObjects?: ReadonlySet<THREE.Object3D>,
): BatchedGroupResult {
  root.updateMatrixWorld(true);
  _rootInvMatrix.copy(root.matrixWorld).invert();

  const skipSet = collectSkipObjects(skipObjects);
  const candidateMeshes: THREE.Mesh[] = [];

  root.traverse((obj) => {
    if (obj === root || skipSet.has(obj)) return;
    if ((obj as THREE.InstancedMesh).isInstancedMesh) return;
    if (!(obj as THREE.Mesh).isMesh) return;

    const mesh = obj as THREE.Mesh;
    if (!mesh.visible) return;
    if (Array.isArray(mesh.material)) return;
    if (!mesh.geometry || !mesh.material) return;
    candidateMeshes.push(mesh);
  });

  if (candidateMeshes.length <= 1) {
    return {
      ownedGeometries: [],
      originalMeshCount: candidateMeshes.length,
      mergedMeshCount: candidateMeshes.length,
    };
  }

  const buckets = new Map<string, MergeBucket>();
  for (let i = 0; i < candidateMeshes.length; i++) {
    const mesh = candidateMeshes[i];
    const mat = mesh.material as THREE.Material;
    const key = `${mat.uuid}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(mesh);
  }

  const ownedGeometries: THREE.BufferGeometry[] = [];
  const mergedMeshes: THREE.Mesh[] = [];
  const mergedOriginals: THREE.Mesh[] = [];
  let keptSingleMeshes = 0;

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length === 0) continue;

    // Single-mesh buckets need zero cloning or merging; freeze static matrix directly
    if (bucket.meshes.length === 1) {
      const single = bucket.meshes[0];
      single.frustumCulled = true;
      keptSingleMeshes += 1;
      continue;
    }

    let hasIndexed = false;
    let hasNonIndexed = false;
    for (let i = 0; i < bucket.meshes.length; i++) {
      if (bucket.meshes[i].geometry.index) hasIndexed = true;
      else hasNonIndexed = true;
    }
    const forceNonIndexed = hasIndexed && hasNonIndexed;

    const normalizedList: THREE.BufferGeometry[] = [];
    const bucketOriginals: THREE.Mesh[] = [];

    for (let i = 0; i < bucket.meshes.length; i++) {
      const mesh = bucket.meshes[i];
      _relMatrix.multiplyMatrices(_rootInvMatrix, mesh.matrixWorld);
      const normalized = normalizeGeometryForMerge(mesh.geometry, _relMatrix, forceNonIndexed);
      if (normalized) {
        normalizedList.push(normalized);
        bucketOriginals.push(mesh);
      }
    }

    if (normalizedList.length < 2) {
      for (let i = 0; i < normalizedList.length; i++) {
        normalizedList[i].dispose();
      }
      keptSingleMeshes += bucket.meshes.length;
      continue;
    }

    const combined = mergeGeometries(normalizedList, false);
    for (let i = 0; i < normalizedList.length; i++) {
      normalizedList[i].dispose();
    }

    if (!combined) {
      keptSingleMeshes += bucket.meshes.length;
      continue;
    }

    combined.computeBoundingBox();
    combined.computeBoundingSphere();
    ownedGeometries.push(combined);

    const batchedMesh = new THREE.Mesh(combined, bucket.material);
    batchedMesh.castShadow = bucket.castShadow;
    batchedMesh.receiveShadow = bucket.receiveShadow;
    batchedMesh.frustumCulled = true;
    batchedMesh.matrixAutoUpdate = false;
    batchedMesh.updateMatrix();
    mergedMeshes.push(batchedMesh);

    for (let i = 0; i < bucketOriginals.length; i++) {
      mergedOriginals.push(bucketOriginals[i]);
    }
  }

  if (mergedOriginals.length === 0) {
    return {
      ownedGeometries: [],
      originalMeshCount: candidateMeshes.length,
      mergedMeshCount: candidateMeshes.length,
    };
  }

  // Remove only the meshes that were merged and prune empty static sub-groups
  for (let i = 0; i < mergedOriginals.length; i++) {
    const mesh = mergedOriginals[i];
    mesh.parent?.remove(mesh);
  }

  pruneEmptyGroups(root, skipSet);

  for (let i = 0; i < mergedMeshes.length; i++) {
    root.add(mergedMeshes[i]);
  }

  return {
    ownedGeometries,
    originalMeshCount: candidateMeshes.length,
    mergedMeshCount: mergedMeshes.length + keptSingleMeshes,
  };
}

function pruneEmptyGroups(node: THREE.Object3D, skipSet: ReadonlySet<THREE.Object3D>): void {
  for (let i = node.children.length - 1; i >= 0; i--) {
    const child = node.children[i];
    if (skipSet.has(child)) continue;
    if (child.type === 'Group' || child.type === 'Object3D') {
      pruneEmptyGroups(child, skipSet);
      if (child.children.length === 0) {
        node.remove(child);
      }
    }
  }
}

export function disposeOwnedGeometries(geometries: readonly THREE.BufferGeometry[]): void {
  for (let i = 0; i < geometries.length; i++) {
    geometries[i].dispose();
  }
}
