import { POWERUP_CATALOG, PowerUpType } from '../config/economyConfig';
import { getObstacleWorldHitbox, type ObstacleInstance } from './Obstacle';
import type { CollectibleInstance } from './Collectible';

export interface ActivePowerUpState {
  readonly type: PowerUpType;
  readonly remainingSeconds: number;
  readonly durationSeconds: number;
}

export class PowerUpManager {
  private readonly activeTimers = new Map<PowerUpType, number>();
  private shieldActive = false;
  private invulnerableTimer = 0;
  private usedAnyItemThisRun = false;

  reset(): void {
    this.activeTimers.clear();
    this.shieldActive = false;
    this.invulnerableTimer = 0;
    this.usedAnyItemThisRun = false;
  }

  hasUsedAnyItemThisRun(): boolean {
    return this.usedAnyItemThisRun;
  }

  activate(type: PowerUpType): boolean {
    if (type === PowerUpType.REVIVE) {
      this.invulnerableTimer = Math.max(
        this.invulnerableTimer,
        POWERUP_CATALOG[PowerUpType.REVIVE].durationSeconds,
      );
      this.usedAnyItemThisRun = true;
      return true;
    }

    const spec = POWERUP_CATALOG[type];
    if (!spec) return false;

    this.usedAnyItemThisRun = true;
    if (type === PowerUpType.SHIELD) {
      this.shieldActive = true;
      this.activeTimers.set(PowerUpType.SHIELD, spec.durationSeconds);
      return true;
    }

    this.activeTimers.set(type, spec.durationSeconds);
    return true;
  }

  update(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;

    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    }

    for (const [type, rem] of this.activeTimers.entries()) {
      const next = rem - dt;
      if (next <= 0) {
        this.activeTimers.delete(type);
        if (type === PowerUpType.SHIELD) {
          this.shieldActive = false;
        }
      } else {
        this.activeTimers.set(type, next);
      }
    }
  }

  isActive(type: PowerUpType): boolean {
    if (type === PowerUpType.SHIELD) return this.shieldActive;
    return (this.activeTimers.get(type) ?? 0) > 0;
  }

  isInvulnerable(): boolean {
    return this.invulnerableTimer > 0 || this.isActive(PowerUpType.SPEED_BOOST);
  }

  consumeShieldOnCollision(): boolean {
    if (!this.shieldActive) return false;
    this.shieldActive = false;
    this.activeTimers.delete(PowerUpType.SHIELD);
    this.invulnerableTimer = Math.max(this.invulnerableTimer, 1.35);
    return true;
  }

  getSpeedMultiplier(): number {
    if (this.isActive(PowerUpType.SPEED_BOOST)) return 1.35;
    if (this.isActive(PowerUpType.TIME_SLOW)) return 0.68;
    return 1;
  }

  getJumpMultiplier(): number {
    return this.isActive(PowerUpType.HIGH_JUMP) ? 1.24 : 1;
  }

  getCrystalMultiplier(): number {
    return this.isActive(PowerUpType.CRYSTAL_MULTIPLIER) ? 2 : 1;
  }

  getActiveStates(): ActivePowerUpState[] {
    const out: ActivePowerUpState[] = [];
    for (const [type, remainingSeconds] of this.activeTimers.entries()) {
      out.push({
        type,
        remainingSeconds,
        durationSeconds: POWERUP_CATALOG[type].durationSeconds,
      });
    }
    return out;
  }

  /**
   * Atrai cristais próximos quando o Ímã está ativo, bloqueando atração através de obstáculos sólidos na mesma pista.
   */
  applyMagnetAttraction(
    dt: number,
    snakePos: { x: number; y: number; z: number },
    collectibles: readonly CollectibleInstance[],
    obstacles: readonly ObstacleInstance[],
  ): void {
    if (!this.isActive(PowerUpType.MAGNET)) return;
    const magnetRange = 9.0;
    const pullSpeed = 24;

    for (let i = 0; i < collectibles.length; i++) {
      const col = collectibles[i];
      if (!col.active || col.collected) continue;

      const dx = snakePos.x - col.x;
      const dy = snakePos.y + 0.5 - col.y;
      const dz = snakePos.z - col.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq > magnetRange * magnetRange || distSq < 0.01) continue;

      // Verifica se há um obstáculo sólido na trajetória reta entre a serpente e o cristal
      let blocked = false;
      const minZ = Math.min(snakePos.z, col.z);
      const maxZ = Math.max(snakePos.z, col.z);
      for (let j = 0; j < obstacles.length; j++) {
        const obs = obstacles[j];
        if (!obs.active) continue;
        const box = getObstacleWorldHitbox(obs);
        if (box.maxY <= 0.7 || box.maxZ < minZ || box.minZ > maxZ) continue;

        const obsZ = (box.minZ + box.maxZ) * 0.5;
        const t = Math.abs(dz) > 0.01 ? (obsZ - snakePos.z) / (col.z - snakePos.z) : 0.5;
        if (t < 0 || t > 1) continue;
        const xAtObs = snakePos.x + (col.x - snakePos.x) * t;
        if (xAtObs >= box.minX - 0.25 && xAtObs <= box.maxX + 0.25) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const dist = Math.sqrt(distSq);
      const step = Math.min(dist, pullSpeed * dt);
      col.x += (dx / dist) * step;
      col.y += (dy / dist) * step;
      col.z += (dz / dist) * step;
    }
  }
}
