import { clamp } from '../utils/math';

export enum LaneIndex {
  LEFT = 0,
  CENTER = 1,
  RIGHT = 2,
}

export interface CoordinateSystemSpec {
  readonly lateralAxis: 'X';
  readonly verticalAxis: 'Y';
  readonly forwardAxis: '-Z';
  readonly floorHeight: number;
  readonly trackWidth: number;
  readonly laneWidth: number;
  readonly lanes: readonly [number, number, number];
  readonly defaultSegmentLength: number;
}

export interface PlayerHitboxSpec {
  readonly width: number;
  readonly standingHeight: number;
  readonly slidingHeight: number;
  readonly depth: number;
}

export interface MovementConfig {
  readonly baseSpeed: number;
  readonly maxSpeed: number;
  readonly accelerationPerSecond: number;
  readonly laneSwitchDamping: number;
  readonly jumpVelocity: number;
  readonly gravity: number;
  readonly slideDurationSeconds: number;
  readonly fastFallMultiplier: number;
  readonly maxDeltaTimeSeconds: number;
}

export interface SnakeVisualConfig {
  readonly initialSegments: number;
  readonly maxSegments: number;
  readonly crystalsPerGrowthSegment: number;
  readonly segmentSpacing: number;
}

export interface SnakeBodyMotionConfig {
  readonly amplitude: number;
  readonly frequency: number;
  readonly flexibility: number;
  readonly segmentFollowSpeed: number;
  readonly segmentSpacing: number;
  readonly lateralLean: number;
  readonly headMotion: number;
  readonly tailMotion: number;
  readonly jumpIntensity: number;
  readonly curveIntensity: number;
  readonly maxAngularSpeed: number;
  readonly maxCurvature: number;
  readonly torsoFollowSpeed: number;
  readonly tailFollowSpeed: number;
  readonly slitherAmplitude: number;
  readonly slitherFrequency: number;
  readonly leanIntensity: number;
  readonly jumpDampingScale: number;
  readonly slideDampingScale: number;
}

export const SNAKE_BODY_MOTION_LIMITS = {
  amplitude: { min: 0.1, max: 0.34 },
  frequency: { min: 1.0, max: 2.2 },
  flexibility: { min: 0.4, max: 1.0 },
  segmentFollowSpeed: { min: 6.5, max: 18.0 },
  segmentSpacing: { min: 0.28, max: 0.42 },
  lateralLean: { min: 0.3, max: 0.95 },
  headMotion: { min: 0.35, max: 1.25 },
  tailMotion: { min: 0.5, max: 1.45 },
  jumpIntensity: { min: 0.35, max: 1.25 },
  curveIntensity: { min: 0.35, max: 1.25 },
  maxAngularSpeed: { min: 2.5, max: 8.2 },
  maxCurvature: { min: 0.18, max: 0.46 },
  torsoFollowSpeed: { min: 7.0, max: 18.0 },
  tailFollowSpeed: { min: 4.5, max: 13.5 },
  slitherAmplitude: { min: 0.1, max: 0.34 },
  slitherFrequency: { min: 1.0, max: 2.2 },
  leanIntensity: { min: 0.3, max: 0.95 },
  jumpDampingScale: { min: 0.25, max: 0.7 },
  slideDampingScale: { min: 0.3, max: 0.85 },
} as const;

export function clampSnakeBodyMotionConfig(
  raw: Partial<SnakeBodyMotionConfig>,
): SnakeBodyMotionConfig {
  const slitherAmplitude = clamp(
    raw.slitherAmplitude ?? raw.amplitude ?? 0.23,
    SNAKE_BODY_MOTION_LIMITS.slitherAmplitude.min,
    SNAKE_BODY_MOTION_LIMITS.slitherAmplitude.max,
  );
  const slitherFrequency = clamp(
    raw.slitherFrequency ?? raw.frequency ?? 1.56,
    SNAKE_BODY_MOTION_LIMITS.slitherFrequency.min,
    SNAKE_BODY_MOTION_LIMITS.slitherFrequency.max,
  );
  const leanIntensity = clamp(
    raw.leanIntensity ?? raw.lateralLean ?? 0.72,
    SNAKE_BODY_MOTION_LIMITS.leanIntensity.min,
    SNAKE_BODY_MOTION_LIMITS.leanIntensity.max,
  );
  const torsoFollowSpeed = clamp(
    raw.torsoFollowSpeed ?? raw.segmentFollowSpeed ?? 11.4,
    SNAKE_BODY_MOTION_LIMITS.torsoFollowSpeed.min,
    SNAKE_BODY_MOTION_LIMITS.torsoFollowSpeed.max,
  );
  const segmentSpacing = clamp(
    raw.segmentSpacing ?? 0.34,
    SNAKE_BODY_MOTION_LIMITS.segmentSpacing.min,
    SNAKE_BODY_MOTION_LIMITS.segmentSpacing.max,
  );

  return {
    amplitude: slitherAmplitude,
    frequency: slitherFrequency,
    flexibility: clamp(
      raw.flexibility ?? 0.84,
      SNAKE_BODY_MOTION_LIMITS.flexibility.min,
      SNAKE_BODY_MOTION_LIMITS.flexibility.max,
    ),
    segmentFollowSpeed: torsoFollowSpeed,
    segmentSpacing,
    lateralLean: leanIntensity,
    headMotion: clamp(
      raw.headMotion ?? 0.86,
      SNAKE_BODY_MOTION_LIMITS.headMotion.min,
      SNAKE_BODY_MOTION_LIMITS.headMotion.max,
    ),
    tailMotion: clamp(
      raw.tailMotion ?? 1.18,
      SNAKE_BODY_MOTION_LIMITS.tailMotion.min,
      SNAKE_BODY_MOTION_LIMITS.tailMotion.max,
    ),
    jumpIntensity: clamp(
      raw.jumpIntensity ?? 0.88,
      SNAKE_BODY_MOTION_LIMITS.jumpIntensity.min,
      SNAKE_BODY_MOTION_LIMITS.jumpIntensity.max,
    ),
    curveIntensity: clamp(
      raw.curveIntensity ?? 0.9,
      SNAKE_BODY_MOTION_LIMITS.curveIntensity.min,
      SNAKE_BODY_MOTION_LIMITS.curveIntensity.max,
    ),
    maxAngularSpeed: clamp(
      raw.maxAngularSpeed ?? 5.9,
      SNAKE_BODY_MOTION_LIMITS.maxAngularSpeed.min,
      SNAKE_BODY_MOTION_LIMITS.maxAngularSpeed.max,
    ),
    maxCurvature: clamp(
      raw.maxCurvature ?? 0.36,
      SNAKE_BODY_MOTION_LIMITS.maxCurvature.min,
      SNAKE_BODY_MOTION_LIMITS.maxCurvature.max,
    ),
    torsoFollowSpeed,
    tailFollowSpeed: clamp(
      raw.tailFollowSpeed ?? 7.4,
      SNAKE_BODY_MOTION_LIMITS.tailFollowSpeed.min,
      SNAKE_BODY_MOTION_LIMITS.tailFollowSpeed.max,
    ),
    slitherAmplitude,
    slitherFrequency,
    leanIntensity,
    jumpDampingScale: clamp(
      raw.jumpDampingScale ?? 0.44,
      SNAKE_BODY_MOTION_LIMITS.jumpDampingScale.min,
      SNAKE_BODY_MOTION_LIMITS.jumpDampingScale.max,
    ),
    slideDampingScale: clamp(
      raw.slideDampingScale ?? 0.56,
      SNAKE_BODY_MOTION_LIMITS.slideDampingScale.min,
      SNAKE_BODY_MOTION_LIMITS.slideDampingScale.max,
    ),
  };
}

export const SNAKE_BODY_MOTION_CONFIG: SnakeBodyMotionConfig = clampSnakeBodyMotionConfig({});

export interface ScoringConfig {
  readonly pointsPerMeter: number;
  readonly commonCrystalPoints: number;
  readonly rareCrystalPoints: number;
  readonly dodgeBonusPoints: number;
  readonly maxMultiplier: number;
  readonly multiplierStepCrystals: number;
}

export const COORDINATE_SYSTEM: CoordinateSystemSpec = {
  lateralAxis: 'X',
  verticalAxis: 'Y',
  forwardAxis: '-Z',
  floorHeight: 0,
  trackWidth: 12,
  laneWidth: 3,
  lanes: [-3, 0, 3],
  defaultSegmentLength: 40,
} as const;

export const PLAYER_HITBOX: PlayerHitboxSpec = {
  width: 0.9,
  standingHeight: 1.1,
  slidingHeight: 0.52,
  depth: 1.3,
} as const;

export const MOVEMENT_CONFIG: MovementConfig = {
  baseSpeed: 15,
  maxSpeed: 36,
  accelerationPerSecond: 0.28,
  laneSwitchDamping: 16,
  jumpVelocity: 13.5,
  gravity: 36,
  slideDurationSeconds: 0.65,
  fastFallMultiplier: 2.4,
  maxDeltaTimeSeconds: 0.05,
} as const;

export const SNAKE_VISUAL_CONFIG: SnakeVisualConfig = {
  initialSegments: 10,
  maxSegments: 22,
  crystalsPerGrowthSegment: 5,
  segmentSpacing: 0.34,
} as const;

export const SCORING_CONFIG: ScoringConfig = {
  pointsPerMeter: 2,
  commonCrystalPoints: 15,
  rareCrystalPoints: 75,
  dodgeBonusPoints: 25,
  maxMultiplier: 5,
  multiplierStepCrystals: 8,
} as const;

export const GAME_CONFIG = {
  title: 'Serpent Rush: Neon Wilds',
  coordinates: COORDINATE_SYSTEM,
  hitbox: PLAYER_HITBOX,
  movement: MOVEMENT_CONFIG,
  snakeVisual: SNAKE_VISUAL_CONFIG,
  snakeMotion: SNAKE_BODY_MOTION_CONFIG,
  scoring: SCORING_CONFIG,
  defaultLane: LaneIndex.CENTER,
  storageKey: 'serpent_rush_neon_wilds_v1',
} as const;

export function getLaneX(laneIndex: LaneIndex): number {
  return COORDINATE_SYSTEM.lanes[laneIndex] ?? 0;
}
