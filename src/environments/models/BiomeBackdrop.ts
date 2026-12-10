import * as THREE from 'three';
import { ResourceManager } from '../../core/ResourceManager';
import {
  sampleSegmentWorldPoseInto,
  sampleTrackPathWorldPoseInto,
  type MutableWorldPose,
} from '../../game/TrackPath';
import type { ActiveTrackSegment } from '../../game/TrackSegment';
import { batchStaticMeshesInGroup, disposeOwnedGeometries } from '../../graphics/GeometryBatcher';
import {
  ENVIRONMENT_THEMES,
  type EnvironmentThemeId,
} from '../themes/environmentCatalog';

export type BackdropArchetype =
  | 'FOREST'
  | 'SUBMERGED'
  | 'CRYSTAL'
  | 'GLACIAL'
  | 'VOLCANIC'
  | 'DESERT'
  | 'SHADOW'
  | 'CELESTIAL'
  | 'MECH'
  | 'RUINS';

export function getBackdropArchetype(themeId: EnvironmentThemeId): BackdropArchetype {
  switch (themeId) {
    case 'ancient_forest':
    case 'bioluminescent_forest':
    case 'spectral_swamp':
      return 'FOREST';
    case 'submerged_ruins':
      return 'SUBMERGED';
    case 'crystal_city':
    case 'crystalline_abyss':
      return 'CRYSTAL';
    case 'frozen_mountains':
    case 'glacial_kingdom':
      return 'GLACIAL';
    case 'active_volcano':
    case 'magma_caverns':
    case 'dragon_valley':
      return 'VOLCANIC';
    case 'storm_desert':
    case 'golden_plains':
      return 'DESERT';
    case 'shadow_realm':
      return 'SHADOW';
    case 'celestial_garden':
    case 'suspended_archipelago':
    case 'firmament_ruins':
      return 'CELESTIAL';
    case 'mechanical_city':
      return 'MECH';
    case 'lost_temple':
    case 'ancient_fortress':
    default:
      return 'RUINS';
  }
}

export const VISTA_CHUNK_LENGTH_METERS = 64;
export const VISTA_MID_MIN_CORRIDOR_CLEARANCE = 34;
export const VISTA_FAR_MIN_CORRIDOR_CLEARANCE = 68;

/**
 * Calcula a menor distância horizontal entre uma coordenada fixa do cenário (wx, wz)
 * e qualquer segmento ativo da trilha, garantindo que montanhas ou marcos de fundo
 * nunca cruzem a pista nem obstruam a leitura de obstáculos.
 */
const _corridorPoseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };

export function computeMinDistanceToTrackCorridor(
  wx: number,
  wz: number,
  segments: readonly ActiveTrackSegment[],
): number {
  let minDistSq = Infinity;
  for (let i = 0; i < segments.length; i++) {
    const path = segments[i].path;
    const steps = 4;
    for (let sIdx = 0; sIdx <= steps; sIdx++) {
      const localS = (path.length * sIdx) / steps;
      sampleSegmentWorldPoseInto(path, localS, 0, 0, _corridorPoseScratch);
      const dx = wx - _corridorPoseScratch.x;
      const dz = wz - _corridorPoseScratch.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDistSq) {
        minDistSq = dSq;
      }
    }
  }
  return Math.sqrt(minDistSq);
}

interface StaticVistaChunk {
  readonly index: number;
  readonly startS: number;
  readonly endS: number;
  readonly group: THREE.Group;
  readonly landmarks: Array<{ x: number; y: number; z: number; minClearance: number }>;
  readonly animatedParts: THREE.Object3D[];
  readonly ownedGeometries: THREE.BufferGeometry[];
}

const _cSky = new THREE.Color();
const _cFog = new THREE.Color();
const _cZenith = new THREE.Color();
const _cSil = new THREE.Color();
const _cMid = new THREE.Color();
const _cAccent = new THREE.Color();

export class BiomeBackdropController {
  private readonly scene: THREE.Scene;
  private readonly resources: ResourceManager;
  private readonly skyRoot = new THREE.Group();
  private readonly vistaRoot = new THREE.Group();
  private readonly skyDomeMat: THREE.ShaderMaterial;
  private readonly farRingMat: THREE.MeshStandardMaterial;
  private readonly midMat: THREE.MeshStandardMaterial;
  private readonly accentMat: THREE.MeshStandardMaterial;
  private readonly staticChunks = new Map<number, StaticVistaChunk>();
  private activeArchetype: BackdropArchetype = 'FOREST';

  constructor(scene: THREE.Scene, resources: ResourceManager) {
    this.scene = scene;
    this.resources = resources;

    // 1. Sky dome puramente atmosférico (sem landmarks), sempre em renderOrder negativo e depthWrite=false
    const skyGeo = resources.trackGeometry(new THREE.SphereGeometry(520, 24, 16));
    this.skyDomeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uHorizonColor: { value: new THREE.Color(ENVIRONMENT_THEMES.ancient_forest.fogColor) },
        uSkyColor: { value: new THREE.Color(ENVIRONMENT_THEMES.ancient_forest.skyColor) },
        uZenithColor: { value: new THREE.Color(0x03090a) },
        uGlowColor: { value: new THREE.Color(ENVIRONMENT_THEMES.ancient_forest.rimLightColor) },
      },
      vertexShader: `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uHorizonColor;
        uniform vec3 uSkyColor;
        uniform vec3 uZenithColor;
        uniform vec3 uGlowColor;
        varying vec3 vLocalPos;
        void main() {
          float h = clamp((normalize(vLocalPos).y + 0.14) * 1.12, 0.0, 1.0);
          vec3 base = mix(uHorizonColor, uSkyColor, smoothstep(0.0, 0.42, h));
          base = mix(base, uZenithColor, smoothstep(0.38, 0.96, h));
          float band = exp(-pow((h - 0.16) * 5.2, 2.0)) * 0.24;
          gl_FragColor = vec4(base + uGlowColor * band, 1.0);
        }
      `,
    });
    resources.trackMaterial(this.skyDomeMat);
    const skyDome = new THREE.Mesh(skyGeo, this.skyDomeMat);
    skyDome.renderOrder = -10;
    this.skyRoot.add(skyDome);
    scene.add(this.skyRoot);

    this.farRingMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x0a1c17,
        roughness: 0.95,
        metalness: 0.05,
        flatShading: true,
      }),
    );
    this.midMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x122b23,
        roughness: 0.88,
        metalness: 0.12,
        flatShading: true,
      }),
    );
    this.accentMat = resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 0.72,
        roughness: 0.3,
        metalness: 0.25,
      }),
    );

    // 2. vistaRoot permanece sempre ancorada na origem mundial (0,0,0) — NUNCA acompanha a cobra
    this.vistaRoot.position.set(0, 0, 0);
    scene.add(this.vistaRoot);
  }

  private createVistaChunk(
    chunkIndex: number,
    segments: readonly ActiveTrackSegment[],
    fallbackTheme: EnvironmentThemeId,
  ): StaticVistaChunk {
    const startS = chunkIndex * VISTA_CHUNK_LENGTH_METERS;
    const endS = startS + VISTA_CHUNK_LENGTH_METERS;
    const centerS = startS + VISTA_CHUNK_LENGTH_METERS * 0.5;

    let chunkTheme: EnvironmentThemeId = fallbackTheme;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      if (centerS >= seg.path.entryDistanceS && centerS <= seg.path.exitDistanceS) {
        chunkTheme = seg.themeId;
        break;
      }
    }
    const arch = getBackdropArchetype(chunkTheme);

    const group = new THREE.Group();
    const landmarks: Array<{ x: number; y: number; z: number; minClearance: number }> = [];
    const animatedParts: THREE.Object3D[] = [];

    // 4 pares laterais (2 médios + 2 distantes por chunk de 64m), estritamente fora do corredor da pista
    const anchorOffsets = [0.22, 0.74];
    for (let aIdx = 0; aIdx < anchorOffsets.length; aIdx++) {
      const sampleS = Math.max(0, startS + VISTA_CHUNK_LENGTH_METERS * anchorOffsets[aIdx]);
      const basePose = sampleTrackPathWorldPoseInto(segments, sampleS, 0, 0, _corridorPoseScratch);
      const rightX = Math.cos(basePose.yaw);
      const rightZ = -Math.sin(basePose.yaw);
      const fwdX = -Math.sin(basePose.yaw);
      const fwdZ = -Math.cos(basePose.yaw);
      const baseX = basePose.x;
      const baseZ = basePose.z;
      const baseYaw = basePose.yaw;

      for (const side of [-1, 1] as const) {
        const seed = Math.abs(chunkIndex * 17 + aIdx * 7 + (side > 0 ? 3 : 11));
        const hScale = 1.0 + (seed % 5) * 0.24;

        // Marco médio lateral (50..70m fora da pista)
        const midLat = side * (50 + (seed % 4) * 5);
        const midFwdJitter = ((seed % 3) - 1) * 7;
        const midX = baseX + rightX * midLat + fwdX * midFwdJitter;
        const midZ = baseZ + rightZ * midLat + fwdZ * midFwdJitter;
        if (
          computeMinDistanceToTrackCorridor(midX, midZ, segments) >=
          VISTA_MID_MIN_CORRIDOR_CLEARANCE
        ) {
          this.addMidLandmark(group, arch, midX, midZ, hScale, baseYaw, seed, animatedParts);
          landmarks.push({ x: midX, y: -12, z: midZ, minClearance: VISTA_MID_MIN_CORRIDOR_CLEARANCE });
        }

        // Silhueta monumental distante (102..154m fora da pista)
        const farLat = side * (104 + (seed % 5) * 11);
        const farFwdJitter = (((seed * 3) % 5) - 2) * 8;
        const farX = baseX + rightX * farLat + fwdX * farFwdJitter;
        const farZ = baseZ + rightZ * farLat + fwdZ * farFwdJitter;
        if (
          computeMinDistanceToTrackCorridor(farX, farZ, segments) >=
          VISTA_FAR_MIN_CORRIDOR_CLEARANCE
        ) {
          this.addFarLandmark(group, arch, farX, farZ, hScale, baseYaw, seed, animatedParts);
          landmarks.push({ x: farX, y: -15, z: farZ, minClearance: VISTA_FAR_MIN_CORRIDOR_CLEARANCE });
        }
      }
    }

    // Consolida silhuetas estáticas por material para cortar ~85% das draw calls do fundo
    const batch = batchStaticMeshesInGroup(group, new Set<THREE.Object3D>(animatedParts));

    this.vistaRoot.add(group);
    return {
      index: chunkIndex,
      startS,
      endS,
      group,
      landmarks,
      animatedParts,
      ownedGeometries: batch.ownedGeometries,
    };
  }

  private addMidLandmark(
    group: THREE.Group,
    arch: BackdropArchetype,
    x: number,
    z: number,
    hScale: number,
    yaw: number,
    seed: number,
    animatedParts: THREE.Object3D[],
  ): void {
    const res = this.resources;
    const baseEmbedY = -17.0;
    if (arch === 'FOREST' || arch === 'SUBMERGED') {
      const trunk = new THREE.Mesh(
        res.getCachedGeometry('bg_mid_trunk', () => new THREE.CylinderGeometry(1.9, 2.9, 22, 6)),
        this.midMat,
      );
      trunk.scale.set(1, hScale, 1);
      trunk.position.set(x, baseEmbedY + 11 * hScale, z);
      const canopy = new THREE.Mesh(
        res.getCachedGeometry('bg_mid_canopy', () => new THREE.DodecahedronGeometry(7.2, 0)),
        this.midMat,
      );
      canopy.scale.set(1.2, 0.72, 1.2);
      canopy.position.set(x, baseEmbedY + 22 * hScale, z);
      group.add(trunk, canopy);
    } else if (arch === 'CRYSTAL' || arch === 'GLACIAL') {
      const monolith = new THREE.Mesh(
        res.getCachedGeometry('bg_mid_crystal', () => new THREE.ConeGeometry(4.6, 26, 5)),
        this.midMat,
      );
      monolith.scale.set(1, hScale, 1);
      monolith.position.set(x, baseEmbedY + 13 * hScale, z);
      const shard = new THREE.Mesh(
        res.getCachedGeometry('bg_mid_beacon', () => new THREE.OctahedronGeometry(1.75, 0)),
        this.accentMat,
      );
      shard.position.set(x, baseEmbedY + 27.5 * hScale, z);
      animatedParts.push(shard);
      group.add(monolith, shard);
    } else {
      const monolith = new THREE.Mesh(
        res.getCachedGeometry('bg_mid_monolith', () => new THREE.CylinderGeometry(2.6, 4.4, 24, 6)),
        this.midMat,
      );
      monolith.scale.set(1, hScale, 1);
      monolith.position.set(x, baseEmbedY + 12 * hScale, z);
      monolith.rotation.y = yaw + seed * 0.4;

      const beacon = new THREE.Mesh(
        res.getCachedGeometry('bg_mid_beacon', () => new THREE.OctahedronGeometry(1.75, 0)),
        this.accentMat,
      );
      beacon.position.set(x, baseEmbedY + 25.5 * hScale, z);
      animatedParts.push(beacon);
      group.add(monolith, beacon);
    }
  }

  private addFarLandmark(
    group: THREE.Group,
    arch: BackdropArchetype,
    x: number,
    z: number,
    hScale: number,
    yaw: number,
    seed: number,
    animatedParts: THREE.Object3D[],
  ): void {
    const res = this.resources;
    const angle = yaw + seed * 0.7;
    const baseEmbedY = -17.0;

    if (arch === 'VOLCANIC') {
      const cone = new THREE.Mesh(
        res.getCachedGeometry('bg_volcano_cone', () => new THREE.ConeGeometry(22, 46, 7)),
        this.farRingMat,
      );
      cone.scale.set(1.15, hScale, 1.15);
      cone.position.set(x, baseEmbedY + 23 * hScale, z);
      const craterGlow = new THREE.Mesh(
        res.getCachedGeometry('bg_volcano_glow', () => new THREE.CylinderGeometry(5.2, 7.2, 2.8, 7)),
        this.accentMat,
      );
      craterGlow.position.set(x, baseEmbedY + 45 * hScale, z);
      group.add(cone, craterGlow);
    } else if (arch === 'GLACIAL' || arch === 'CRYSTAL') {
      const spire = new THREE.Mesh(
        res.getCachedGeometry('bg_spire_geo', () => new THREE.ConeGeometry(13, 46, 5)),
        this.farRingMat,
      );
      spire.scale.set(1, hScale, 1);
      spire.position.set(x, baseEmbedY + 23 * hScale, z);
      const shard = new THREE.Mesh(
        res.getCachedGeometry('bg_shard_glow', () => new THREE.OctahedronGeometry(3.4, 0)),
        this.accentMat,
      );
      shard.scale.set(0.8, 2.2, 0.8);
      shard.position.set(x, 12 + (seed % 4) * 3, z);
      animatedParts.push(shard);
      group.add(spire, shard);
    } else if (arch === 'SHADOW' || arch === 'RUINS' || arch === 'MECH') {
      const tower = new THREE.Mesh(
        res.getCachedGeometry('bg_citadel_tower', () => new THREE.BoxGeometry(12, 42, 12)),
        this.farRingMat,
      );
      tower.scale.set(1, hScale, 1);
      tower.position.set(x, baseEmbedY + 21 * hScale, z);
      tower.rotation.y = angle;
      const crown = new THREE.Mesh(
        res.getCachedGeometry('bg_citadel_crown', () => new THREE.BoxGeometry(13.5, 2.4, 13.5)),
        this.accentMat,
      );
      crown.position.set(x, baseEmbedY + 42 * hScale, z);
      crown.rotation.y = angle;
      group.add(tower, crown);
    } else if (arch === 'DESERT') {
      const dune = new THREE.Mesh(
        res.getCachedGeometry('bg_dune', () => new THREE.ConeGeometry(32, 24, 6)),
        this.farRingMat,
      );
      dune.scale.set(1.5, 0.85 * hScale, 1.0);
      dune.position.set(x, baseEmbedY + 10.2 * hScale, z);
      dune.rotation.y = angle;
      group.add(dune);
    } else if (arch === 'CELESTIAL') {
      const island = new THREE.Mesh(
        res.getCachedGeometry('bg_sky_island', () => new THREE.CylinderGeometry(14, 3.5, 16, 6)),
        this.farRingMat,
      );
      island.position.set(x, 14 + (seed % 4) * 5, z);
      const halo = new THREE.Mesh(
        res.getCachedGeometry('bg_sky_halo', () => new THREE.TorusGeometry(15, 0.8, 6, 18)),
        this.accentMat,
      );
      halo.rotation.x = Math.PI * 0.42;
      halo.position.set(x, 22 + (seed % 4) * 5, z);
      animatedParts.push(halo);
      group.add(island, halo);
    } else {
      // FOREST / SUBMERGED: montanhas + árvores colossais distantes
      const trunk = new THREE.Mesh(
        res.getCachedGeometry('bg_giant_trunk', () => new THREE.CylinderGeometry(4.8, 7.2, 44, 7)),
        this.farRingMat,
      );
      trunk.scale.set(1, hScale, 1);
      trunk.position.set(x, baseEmbedY + 22 * hScale, z);
      const canopy = new THREE.Mesh(
        res.getCachedGeometry('bg_giant_canopy', () => new THREE.DodecahedronGeometry(16, 0)),
        this.midMat,
      );
      canopy.scale.set(1.35, 0.78, 1.35);
      canopy.position.set(x, baseEmbedY + 44 * hScale, z);
      const fruit = new THREE.Mesh(
        res.getCachedGeometry('bg_canopy_glow', () => new THREE.OctahedronGeometry(2.6, 0)),
        this.accentMat,
      );
      fruit.position.set(x, 10 + (seed % 3) * 3, z);
      animatedParts.push(fruit);
      group.add(trunk, canopy, fruit);
    }
  }

  getMountedChunkWorldSnapshots(): Array<{
    index: number;
    landmarks: ReadonlyArray<{ x: number; y: number; z: number; minClearance: number }>;
  }> {
    const out: Array<{
      index: number;
      landmarks: ReadonlyArray<{ x: number; y: number; z: number; minClearance: number }>;
    }> = [];
    for (const chunk of this.staticChunks.values()) {
      out.push({ index: chunk.index, landmarks: chunk.landmarks });
    }
    return out;
  }

  update(
    themeId: EnvironmentThemeId,
    playerWorldPos: { x: number; y?: number; z: number },
    elapsedSeconds: number,
    dt: number,
    segments?: readonly ActiveTrackSegment[],
    playerDistanceS = 0,
    chunkRange = 3,
  ): void {
    // Somente o domo do céu acompanha a posição infinita de horizonte; o terreno e os marcos ficam fixos no mundo!
    this.skyRoot.position.set(playerWorldPos.x, 0, playerWorldPos.z);

    if (segments && segments.length > 0) {
      const clampedRange = Math.max(1, Math.min(4, Math.round(chunkRange)));
      const aheadMeters = clampedRange * VISTA_CHUNK_LENGTH_METERS + 56;
      const maxGeneratedS = segments[segments.length - 1].path.exitDistanceS;
      const minChunk = Math.max(0, Math.floor((playerDistanceS - 48) / VISTA_CHUNK_LENGTH_METERS));
      // Clamp chunk creation to generated track extent so landmarks never extrapolate straight ahead of upcoming curves
      const maxReachableS = Math.min(playerDistanceS + aheadMeters, maxGeneratedS);
      const maxChunk = Math.max(
        minChunk,
        Math.floor(Math.max(0, maxReachableS - VISTA_CHUNK_LENGTH_METERS * 0.25) / VISTA_CHUNK_LENGTH_METERS),
      );

      for (let idx = minChunk; idx <= maxChunk; idx++) {
        if (!this.staticChunks.has(idx)) {
          this.staticChunks.set(idx, this.createVistaChunk(idx, segments, themeId));
        }
      }

      for (const [idx, chunk] of this.staticChunks.entries()) {
        if (chunk.endS < playerDistanceS - 72 || idx > maxChunk + 1) {
          this.vistaRoot.remove(chunk.group);
          disposeOwnedGeometries(chunk.ownedGeometries);
          this.staticChunks.delete(idx);
        }
      }
    }

    this.activeArchetype = getBackdropArchetype(themeId);

    const theme = ENVIRONMENT_THEMES[themeId];
    const blend = Math.min(1, Math.max(0.05, dt * 2.2));

    _cSky.setHex(theme.skyColor);
    _cFog.setHex(theme.fogColor);
    _cZenith.setHex(theme.valleyColor).lerp(_cSky, 0.25);
    _cAccent.setHex(theme.accentCrystalColor);

    this.skyDomeMat.uniforms.uHorizonColor.value.lerp(_cFog, blend);
    this.skyDomeMat.uniforms.uSkyColor.value.lerp(_cSky, blend);
    this.skyDomeMat.uniforms.uZenithColor.value.lerp(_cZenith, blend);
    this.skyDomeMat.uniforms.uGlowColor.value.lerp(_cAccent, blend);

    _cSil.setHex(theme.floorColor).lerp(_cFog, 0.55);
    _cMid.setHex(theme.floorColor).lerp(_cFog, 0.28);
    this.farRingMat.color.lerp(_cSil, blend);
    this.midMat.color.lerp(_cMid, blend);
    this.accentMat.color.lerp(_cAccent, blend);
    this.accentMat.emissive.lerp(_cAccent, blend);

    for (const chunk of this.staticChunks.values()) {
      if (chunk.endS < playerDistanceS - 12 || chunk.startS > playerDistanceS + 180) {
        continue;
      }
      for (let i = 0; i < chunk.animatedParts.length; i++) {
        chunk.animatedParts[i].rotation.y = elapsedSeconds * 0.6 + i * 0.5;
      }
    }
  }

  reset(): void {
    for (const chunk of this.staticChunks.values()) {
      this.vistaRoot.remove(chunk.group);
      disposeOwnedGeometries(chunk.ownedGeometries);
    }
    this.staticChunks.clear();
  }
}
