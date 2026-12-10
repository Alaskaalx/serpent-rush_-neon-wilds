import { PROGRESSION_CONFIG } from '../config/economyConfig';
import type { PersistedLifetimeStats } from '../storage/LocalStorageAdapter';

export interface LevelUpResult {
  readonly leveledUp: boolean;
  readonly newLevel: number;
  readonly crystalBonus: number;
}

export class ProgressionManager {
  private xp: number;
  private level: number;
  private stats: PersistedLifetimeStats;

  constructor(
    initialXp = 0,
    initialLevel = 1,
    initialStats?: PersistedLifetimeStats,
  ) {
    this.xp = Math.max(0, Math.floor(initialXp));
    this.level = Math.max(1, Math.floor(initialLevel));
    this.stats = initialStats
      ? { ...initialStats }
      : {
          bestDistance: 0,
          bestCrystalsInRun: 0,
          bestNoCollisionStreak: 0,
          totalObstaclesCleared: 0,
          totalMissionsCompleted: 0,
          totalRuns: 0,
          totalPlayTimeSeconds: 0,
          totalChasesEscaped: 0,
          totalEagleEscaped: 0,
          totalFrontalDodged: 0,
        };
  }

  getXp(): number {
    return this.xp;
  }

  getLevel(): number {
    return this.level;
  }

  getXpForNextLevel(level = this.level): number {
    return PROGRESSION_CONFIG.baseXpForLevel2 + (level - 1) * PROGRESSION_CONFIG.xpPerLevelStep;
  }

  getStats(): PersistedLifetimeStats {
    return { ...this.stats };
  }

  addXp(amount: number): LevelUpResult {
    if (!Number.isFinite(amount) || amount <= 0) {
      return { leveledUp: false, newLevel: this.level, crystalBonus: 0 };
    }

    this.xp += Math.round(amount);
    let leveledUp = false;

    while (this.xp >= this.getXpForNextLevel(this.level)) {
      this.xp -= this.getXpForNextLevel(this.level);
      this.level += 1;
      leveledUp = true;
    }

    return {
      leveledUp,
      newLevel: this.level,
      crystalBonus: 0,
    };
  }

  recordRunEnd(params: {
    distanceMeters: number;
    crystalsEarned: number;
    maxNoCollisionStreak: number;
    obstaclesCleared: number;
    missionsCompletedCount: number;
    playTimeSeconds: number;
    chasesEscaped: number;
    eagleEscaped?: number;
    frontalDodged?: number;
  }): LevelUpResult {
    this.stats = {
      bestDistance: Math.max(this.stats.bestDistance, Math.round(params.distanceMeters)),
      bestCrystalsInRun: Math.max(this.stats.bestCrystalsInRun, params.crystalsEarned),
      bestNoCollisionStreak: Math.max(
        this.stats.bestNoCollisionStreak,
        params.maxNoCollisionStreak,
      ),
      totalObstaclesCleared:
        this.stats.totalObstaclesCleared + Math.max(0, params.obstaclesCleared),
      totalMissionsCompleted: Math.max(
        this.stats.totalMissionsCompleted,
        params.missionsCompletedCount,
      ),
      totalRuns: this.stats.totalRuns + 1,
      totalPlayTimeSeconds:
        this.stats.totalPlayTimeSeconds + Math.max(0, params.playTimeSeconds),
      totalChasesEscaped: this.stats.totalChasesEscaped + Math.max(0, params.chasesEscaped),
      totalEagleEscaped:
        (this.stats.totalEagleEscaped ?? 0) + Math.max(0, params.eagleEscaped ?? 0),
      totalFrontalDodged:
        (this.stats.totalFrontalDodged ?? 0) + Math.max(0, params.frontalDodged ?? 0),
    };

    const earnedXp =
      params.distanceMeters * PROGRESSION_CONFIG.xpPerMeter +
      params.crystalsEarned * PROGRESSION_CONFIG.xpPerCrystal +
      params.obstaclesCleared * PROGRESSION_CONFIG.xpPerObstacleCleared;

    return this.addXp(earnedXp);
  }
}
