import { ECONOMY_BALANCE } from '../config/balanceConfig';
import { SCORING_CONFIG } from '../config/gameConfig';
import { CollectibleType } from './Collectible';

export interface MissionProgress {
  readonly id: string;
  readonly title: string;
  readonly current: number;
  readonly target: number;
  readonly completed: boolean;
  readonly rewardPoints: number;
}

export class ScoreSystem {
  private score = 0;
  private distanceMeters = 0;
  private crystals = 0;
  private rareCrystals = 0;
  private comboCrystals = 0;
  private multiplier = 1;
  private dodges = 0;
  private jumpsOverObstacles = 0;
  private completedMissions = 0;

  private missionCrystalTarget = 15;
  private missionCrystalDone = false;
  private missionDistanceTarget = 250;
  private missionDistanceDone = false;
  private missionJumpTarget = 6;
  private missionJumpDone = false;

  reset(): void {
    this.score = 0;
    this.distanceMeters = 0;
    this.crystals = 0;
    this.rareCrystals = 0;
    this.comboCrystals = 0;
    this.multiplier = 1;
    this.dodges = 0;
    this.jumpsOverObstacles = 0;
    this.completedMissions = 0;
    this.missionCrystalTarget = 15;
    this.missionCrystalDone = false;
    this.missionDistanceTarget = 250;
    this.missionDistanceDone = false;
    this.missionJumpTarget = 6;
    this.missionJumpDone = false;
  }

  addDistance(deltaMeters: number): void {
    if (!Number.isFinite(deltaMeters) || deltaMeters <= 0) return;
    this.distanceMeters += deltaMeters;
    this.score += deltaMeters * SCORING_CONFIG.pointsPerMeter * this.multiplier;
    this.evaluateMissions();
  }

  addCrystal(type: CollectibleType, scoreBonusMultiplier = 1): number {
    const isRare = type === CollectibleType.RARE_CRYSTAL;
    const safeScoreMult = Math.max(1, Math.floor(scoreBonusMultiplier));
    // Multiplicadores e poderes NUNCA alteram a quantidade real de cristais coletados
    const countGain = isRare
      ? ECONOMY_BALANCE.rareCrystalValue
      : ECONOMY_BALANCE.commonCrystalValue;
    const basePoints =
      (isRare ? SCORING_CONFIG.rareCrystalPoints : SCORING_CONFIG.commonCrystalPoints) *
      safeScoreMult;

    this.crystals += countGain;
    if (isRare) {
      this.rareCrystals += 1;
      this.comboCrystals += 3;
    } else {
      this.comboCrystals += 1;
    }

    this.multiplier = Math.min(
      SCORING_CONFIG.maxMultiplier,
      1 + Math.floor(this.comboCrystals / SCORING_CONFIG.multiplierStepCrystals),
    );

    const gained = basePoints * this.multiplier;
    this.score += gained;
    this.evaluateMissions();
    return gained;
  }

  addDodgeBonus(wasAirborne = false): number {
    this.dodges += 1;
    if (wasAirborne) {
      this.jumpsOverObstacles += 1;
    }
    const gained = SCORING_CONFIG.dodgeBonusPoints * this.multiplier;
    this.score += gained;
    this.evaluateMissions();
    return gained;
  }

  applyPenalty(points: number): number {
    const safePenalty = Math.max(0, points);
    const actualLoss = Math.min(this.score, safePenalty);
    this.score = Math.max(0, this.score - safePenalty);
    this.comboCrystals = Math.floor(this.comboCrystals * 0.5);
    this.multiplier = Math.min(
      SCORING_CONFIG.maxMultiplier,
      1 + Math.floor(this.comboCrystals / SCORING_CONFIG.multiplierStepCrystals),
    );
    return Math.round(actualLoss);
  }

  private evaluateMissions(): void {
    if (!this.missionCrystalDone && this.crystals >= this.missionCrystalTarget) {
      this.missionCrystalDone = true;
      this.completedMissions += 1;
      this.score += 250;
    }
    if (!this.missionDistanceDone && this.distanceMeters >= this.missionDistanceTarget) {
      this.missionDistanceDone = true;
      this.completedMissions += 1;
      this.score += 300;
    }
    if (!this.missionJumpDone && this.jumpsOverObstacles >= this.missionJumpTarget) {
      this.missionJumpDone = true;
      this.completedMissions += 1;
      this.score += 250;
    }
  }

  getActiveMission(): MissionProgress {
    if (!this.missionCrystalDone) {
      return {
        id: 'collect_crystals',
        title: `Colete ${this.missionCrystalTarget} cristais`,
        current: Math.min(this.crystals, this.missionCrystalTarget),
        target: this.missionCrystalTarget,
        completed: false,
        rewardPoints: 250,
      };
    }
    if (!this.missionDistanceDone) {
      return {
        id: 'reach_distance',
        title: `Percorra ${this.missionDistanceTarget} m`,
        current: Math.min(Math.round(this.distanceMeters), this.missionDistanceTarget),
        target: this.missionDistanceTarget,
        completed: false,
        rewardPoints: 300,
      };
    }
    return {
      id: 'dodge_jumps',
      title: `Salte sobre ${this.missionJumpTarget} obstáculos`,
      current: Math.min(this.jumpsOverObstacles, this.missionJumpTarget),
      target: this.missionJumpTarget,
      completed: this.missionJumpDone,
      rewardPoints: 250,
    };
  }

  getScore(): number {
    return Math.round(this.score);
  }

  getDistanceMeters(): number {
    return Math.round(this.distanceMeters);
  }

  getCrystals(): number {
    return this.crystals;
  }

  getMultiplier(): number {
    return this.multiplier;
  }

  getComboCount(): number {
    return this.comboCrystals;
  }

  getCompletedMissionsCount(): number {
    return this.completedMissions;
  }

  getDodges(): number {
    return this.dodges;
  }
}
