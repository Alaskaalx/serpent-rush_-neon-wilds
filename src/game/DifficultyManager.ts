import { MOVEMENT_CONFIG } from '../config/gameConfig';
import { clamp } from '../utils/math';

export interface DifficultyProfile {
  readonly speed: number;
  readonly obstacleRowsPerSegment: number;
  readonly multiLaneChance: number;
  readonly rareCrystalChance: number;
  readonly tier: number;
}

export class DifficultyManager {
  private elapsedRunSeconds = 0;

  reset(): void {
    this.elapsedRunSeconds = 0;
  }

  update(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    this.elapsedRunSeconds += dt;
  }

  getElapsedSeconds(): number {
    return this.elapsedRunSeconds;
  }

  getProfile(distanceMeters = 0): DifficultyProfile {
    const t = Math.max(0, this.elapsedRunSeconds);
    const speed = clamp(
      MOVEMENT_CONFIG.baseSpeed + t * MOVEMENT_CONFIG.accelerationPerSecond,
      MOVEMENT_CONFIG.baseSpeed,
      MOVEMENT_CONFIG.maxSpeed,
    );

    const progress = clamp(
      (speed - MOVEMENT_CONFIG.baseSpeed) /
        (MOVEMENT_CONFIG.maxSpeed - MOVEMENT_CONFIG.baseSpeed),
      0,
      1,
    );

    // Keep opening ~10s approachable (tier 1) and scale smoothly up to tier 5
    const tier = 1 + Math.floor(progress * 4);
    const obstacleRowsPerSegment = distanceMeters < 45 ? 1 : progress < 0.35 ? 2 : 3;
    const multiLaneChance = clamp(0.15 + progress * 0.6, 0.15, 0.75);
    const rareCrystalChance = clamp(0.12 + progress * 0.16, 0.12, 0.28);

    return {
      speed,
      obstacleRowsPerSegment,
      multiLaneChance,
      rareCrystalChance,
      tier,
    };
  }
}
