import { MOVEMENT_CONFIG } from '../config/gameConfig';
import { clamp } from '../utils/math';
import type { DifficultyProfile } from './DifficultyManager';

export interface SmartObstacleDifficultyProfile extends DifficultyProfile {
  readonly minRowSpacingMeters: number;
  readonly reactionTimeSeconds: number;
  readonly maxBlockedLanes: 1 | 2;
  readonly allowCombinedSequences: boolean;
}

export class ObstacleDifficultyManager {
  /**
   * Calcula espaçamento e complexidade baseados na velocidade real e desempenho do jogador,
   * garantindo tempo de reação justo no início e compensação quando a velocidade sobe.
   */
  evaluate(
    baseProfile: DifficultyProfile,
    distanceMeters: number,
    effectiveSpeed: number,
    recentCleanStreak = 0,
  ): SmartObstacleDifficultyProfile {
    const speedRatio = clamp(
      (effectiveSpeed - MOVEMENT_CONFIG.baseSpeed) /
        (MOVEMENT_CONFIG.maxSpeed - MOVEMENT_CONFIG.baseSpeed),
      0,
      1,
    );

    // Tempo de reação mínimo garantido (1.35s no início -> 0.78s em velocidade máxima)
    const reactionTimeSeconds = clamp(1.35 - speedRatio * 0.55, 0.78, 1.45);
    const minRowSpacingMeters = Math.max(
      distanceMeters < 80 ? 26 : 16,
      effectiveSpeed * reactionTimeSeconds,
    );

    const allowCombinedSequences = distanceMeters >= 110 && (baseProfile.tier >= 2 || recentCleanStreak >= 6);
    const maxBlockedLanes: 1 | 2 = distanceMeters < 85 ? 1 : 2;

    // Se a velocidade aumentou muito (ex: SPEED_BOOST), reduz densidade para manter leitura justa
    const obstacleRowsPerSegment =
      distanceMeters < 85
        ? 1
        : effectiveSpeed > MOVEMENT_CONFIG.maxSpeed * 1.05
          ? 2
          : baseProfile.obstacleRowsPerSegment;

    return {
      ...baseProfile,
      speed: effectiveSpeed,
      obstacleRowsPerSegment,
      minRowSpacingMeters,
      reactionTimeSeconds,
      maxBlockedLanes,
      allowCombinedSequences,
    };
  }
}
