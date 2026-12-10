import * as THREE from 'three';
import { ResourceManager } from '../core/ResourceManager';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
}

const _dummyMatrix = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export class EffectsManager {
  private readonly capacity: number;
  private readonly mesh: THREE.InstancedMesh;
  private readonly slots: ParticleSlot[];
  private cursor = 0;
  private activeCount = 0;
  private activeBudgetLimit: number;

  constructor(scene: THREE.Scene, resources: ResourceManager, capacity = 280) {
    this.capacity = Math.max(16, Math.floor(capacity));
    this.activeBudgetLimit = this.capacity;
    const geo = resources.trackGeometry(new THREE.OctahedronGeometry(0.14, 0));
    const mat = resources.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
      }),
    );

    this.mesh = new THREE.InstancedMesh(geo, mat, this.capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;

    this.slots = [];
    for (let i = 0; i < this.capacity; i++) {
      this.slots.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
      });
      _dummyMatrix.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(i, _dummyMatrix);
      this.mesh.setColorAt(i, _color.setHex(0x10b981));
    }

    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);
  }

  private allocateSlotIndex(): number {
    const budget = Math.max(1, Math.min(this.capacity, this.activeBudgetLimit));
    const idx = this.cursor % budget;
    this.cursor = (idx + 1) % budget;
    return idx;
  }

  emitBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed = 4.5,
  ): void {
    const budget = Math.max(1, Math.min(this.capacity, this.activeBudgetLimit));
    const scaledCount = Math.min(count, budget);
    if (scaledCount <= 0) return;

    _color.setHex(colorHex);
    for (let i = 0; i < scaledCount; i++) {
      const idx = this.allocateSlotIndex();
      const slot = this.slots[idx];
      if (!slot.active) this.activeCount += 1;

      const angle = (i / Math.max(1, scaledCount)) * Math.PI * 2 + (idx % 7) * 0.3;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.35 + (i % 4) * 0.08;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      slot.vx = Math.cos(angle) * speed * (0.6 + (i % 3) * 0.2);
      slot.vy = 1.5 + (i % 5) * 0.7;
      slot.vz = Math.sin(angle) * speed * 0.7;
      slot.scale = 0.9 + (i % 3) * 0.25;
      this.mesh.setColorAt(idx, _color);
    }
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  emitSpeedStreak(snakeX: number, snakeY: number, snakeZ: number, speed: number): void {
    const idx = this.allocateSlotIndex();
    const slot = this.slots[idx];
    if (!slot.active) this.activeCount += 1;
    const sideOffset = ((idx % 5) - 2) * 1.8;

    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.28;
    slot.x = snakeX + sideOffset;
    slot.y = snakeY + 0.4 + (idx % 3) * 0.6;
    slot.z = snakeZ - 14;
    slot.vx = 0;
    slot.vy = 0;
    slot.vz = speed * 0.95;
    slot.scale = 0.65;

    _color.setHex(0x34d399);
    this.mesh.setColorAt(idx, _color);
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  emitBiomeMote(snakeX: number, snakeY: number, snakeZ: number, colorHex: number): void {
    const idx = this.allocateSlotIndex();
    const slot = this.slots[idx];
    if (!slot.active) this.activeCount += 1;
    const sideSpread = ((idx % 9) - 4) * 2.1;

    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.85;
    slot.x = snakeX + sideSpread;
    slot.y = snakeY + 1.2 + (idx % 5) * 0.85;
    slot.z = snakeZ - 16 - (idx % 4) * 3.5;
    slot.vx = ((idx % 3) - 1) * 0.45;
    slot.vy = 2.6;
    slot.vz = 1.4;
    slot.scale = 0.55;

    _color.setHex(colorHex);
    this.mesh.setColorAt(idx, _color);
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }

  update(dt: number, budgetLimit = this.capacity): void {
    const limit = Math.max(1, Math.min(this.capacity, budgetLimit));
    this.activeBudgetLimit = limit;

    if (this.activeCount === 0 && this.mesh.count === 0) {
      return;
    }

    let dirty = false;
    let alive = 0;
    let highWater = 0;
    const scanUpper = Math.max(limit, this.mesh.count);

    for (let i = 0; i < scanUpper; i++) {
      const slot = this.slots[i];
      if (!slot.active || i >= limit) {
        if (slot.scale !== 0 || slot.active) {
          slot.scale = 0;
          slot.active = false;
          _dummyMatrix.makeScale(0, 0, 0);
          this.mesh.setMatrixAt(i, _dummyMatrix);
          dirty = true;
        }
        continue;
      }

      slot.life += dt;
      if (slot.life >= slot.maxLife) {
        slot.active = false;
        slot.scale = 0;
        _dummyMatrix.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, _dummyMatrix);
        dirty = true;
        continue;
      }

      slot.vy -= 9.5 * dt;
      slot.x += slot.vx * dt;
      slot.y += slot.vy * dt;
      slot.z += slot.vz * dt;

      const t = 1 - slot.life / slot.maxLife;
      const s = slot.scale * t;
      _pos.set(slot.x, slot.y, slot.z);
      _scale.set(s, s, s);
      _dummyMatrix.compose(_pos, _quat, _scale);
      this.mesh.setMatrixAt(i, _dummyMatrix);
      dirty = true;
      alive += 1;
      highWater = i + 1;
    }

    this.activeCount = alive;
    this.mesh.count = highWater;
    this.mesh.visible = highWater > 0;

    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  clear(): void {
    for (let i = 0; i < this.capacity; i++) {
      this.slots[i].active = false;
      this.slots[i].scale = 0;
      _dummyMatrix.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(i, _dummyMatrix);
    }
    this.activeCount = 0;
    this.cursor = 0;
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  getActiveCount(): number {
    return this.activeCount;
  }

  getDrawInstanceCount(): number {
    return this.mesh.count;
  }
}
