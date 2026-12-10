import * as THREE from 'three';

export class ResourceManager {
  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly cachedGeometries = new Map<string, THREE.BufferGeometry>();
  private readonly materials = new Set<THREE.Material>();
  private readonly cachedMaterials = new Map<string, THREE.Material>();
  private readonly textures = new Set<THREE.Texture>();
  private readonly cachedTextures = new Map<string, THREE.Texture>();

  trackGeometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.add(geometry);
    return geometry;
  }

  getCachedGeometry<T extends THREE.BufferGeometry>(key: string, factory: () => T): T {
    const existing = this.cachedGeometries.get(key);
    if (existing) {
      return existing as T;
    }
    const created = factory();
    this.cachedGeometries.set(key, created);
    this.geometries.add(created);
    return created;
  }

  trackMaterial<T extends THREE.Material>(material: T): T {
    this.materials.add(material);
    return material;
  }

  getCachedMaterial<T extends THREE.Material>(key: string, factory: () => T): T {
    const existing = this.cachedMaterials.get(key);
    if (existing) {
      return existing as T;
    }
    const created = factory();
    this.cachedMaterials.set(key, created);
    this.materials.add(created);
    return created;
  }

  trackTexture<T extends THREE.Texture>(texture: T): T {
    this.textures.add(texture);
    return texture;
  }

  getCachedTexture<T extends THREE.Texture>(key: string, factory: () => T): T {
    const existing = this.cachedTextures.get(key);
    if (existing) {
      return existing as T;
    }
    const created = factory();
    this.cachedTextures.set(key, created);
    this.textures.add(created);
    return created;
  }

  trackObject(root: THREE.Object3D): void {
    root.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (mesh.geometry) {
        this.geometries.add(mesh.geometry);
      }
      if (mesh.material) {
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((mat) => this.materials.add(mat));
        } else {
          this.materials.add(mesh.material);
        }
      }
    });
  }

  disposeAll(): void {
    for (const geometry of this.geometries) {
      geometry.dispose();
    }
    for (const material of this.materials) {
      material.dispose();
    }
    for (const texture of this.textures) {
      texture.dispose();
    }
    this.geometries.clear();
    this.cachedGeometries.clear();
    this.materials.clear();
    this.cachedMaterials.clear();
    this.textures.clear();
    this.cachedTextures.clear();
  }

  getStats(): { geometries: number; materials: number; textures: number } {
    return {
      geometries: this.geometries.size,
      materials: this.materials.size,
      textures: this.textures.size,
    };
  }
}
