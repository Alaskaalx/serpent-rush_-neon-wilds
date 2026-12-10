import { AbilityId } from '../config/abilityConfig';
import {
  EAGLE_EVENT_BALANCE,
  getEagleDebrisPoolForBiome,
  type EagleAttackPattern,
  type EagleDropDebrisType,
  type EagleDropSizeTier,
} from '../config/balanceConfig';
import { CHASER_CATALOG, ChaserType } from '../config/economyConfig';
import { COORDINATE_SYSTEM, LaneIndex, getLaneX } from '../config/gameConfig';
import type { EnvironmentThemeId } from '../environments/themes/environmentCatalog';
import { aabbIntersects, clamp, type AABB } from '../utils/math';
import { ObstacleType, OBSTACLE_SPECS, type ObstacleInstance } from './Obstacle';
import {
  samplePlatformStructureAt,
  sampleTrackSurfaceState,
  sampleTunnelConstraints,
} from './TrackPath';
import type { ActiveTrackSegment } from './TrackSegment';
import type { EnemyBehaviorState } from './EnemyBehaviorState';

export type ChaserPhase = 'INACTIVE' | 'APPROACHING_INTRO' | 'ACTIVE' | 'CAPTURED';
export type ChaserDistanceState = 'DISTANTE' | 'APROXIMACAO' | 'PERIGO' | 'CAPTURE';
export type ChaserIntroStage = 'CLUE' | 'EMERGING' | 'STALKING' | 'ACTIVE';
export type EagleFlightState =
  | 'NONE'
  | 'SHADOW_PASS'
  | 'SKY_APPROACH'
  | 'PURSUIT'
  | 'DIVE_ATTACK'
  | 'CARRY_AND_DROP'
  | 'RETREAT'
  | 'CAPTURE';

export type EagleBossState =
  | 'IDLE'
  | 'APPROACH'
  | 'CIRCLING'
  | 'PREPARING_ATTACK'
  | 'DIVE_ATTACK'
  | 'DROP_OBJECT'
  | 'RECOVER'
  | 'PURSUIT'
  | 'RETREAT'
  | 'EVENT_COMPLETE';

export type { EagleAttackPattern, EagleDropDebrisType, EagleDropSizeTier };

export interface EagleDropHazard {
  id: string;
  targetS: number;
  launchS: number;
  currentS: number;
  targetLane: LaneIndex;
  laneX: number;
  launchLaneX: number;
  currentX: number;
  debrisType: EagleDropDebrisType;
  sizeTier: EagleDropSizeTier;
  attackPattern: EagleAttackPattern;
  landingFloorY: number;
  landingSlopeRad: number;
  startHeightY: number;
  currentHeightY: number;
  totalFallSeconds: number;
  remainingFallSeconds: number;
  warningProgress: number;
  landingBounceTimer: number;
  landed: boolean;
  active: boolean;
  dodgedAwarded: boolean;
}

export const CHASER_CAPTURE_DISTANCE_METERS = 1.2;
export const CHASER_MIN_VISIBLE_DISTANCE = 0.75;
export const CHASER_MAX_DISTANCE = 56.0;
export const CHASER_INTRO_START_DISTANCE = 52.0;
export const CHASER_SPAWN_DISTANCE = 26.0;
export const CHASER_ESCAPE_DISTANCE_METERS = 46.0;

export const EAGLE_LATE_DODGE_TRIGGER_PROBABILITY =
  EAGLE_EVENT_BALANCE.lateDodgeAdditionalProbability;
export const EAGLE_COOLDOWN_AFTER_ENCOUNTER_METERS = EAGLE_EVENT_BALANCE.cooldownDistanceMeters;

export interface ChaserSnapshot {
  readonly active: boolean;
  readonly phase: ChaserPhase;
  readonly introStage: ChaserIntroStage;
  readonly distanceState: ChaserDistanceState;
  readonly eagleState: EagleFlightState;
  readonly eagleBossState: EagleBossState;
  readonly behaviorState: EnemyBehaviorState;
  readonly altitudeMeters: number;
  readonly shadowForwardOffsetMeters: number;
  readonly visualForwardOffsetMeters: number;
  readonly lateralOffsetX: number;
  readonly bankAngleRad: number;
  readonly pitchAngleRad: number;
  readonly carryingDebrisType: EagleDropDebrisType | null;
  readonly carryingDebrisSize: EagleDropSizeTier;
  readonly activeAttackPattern: EagleAttackPattern | null;
  readonly activeDropHazardCount: number;
  readonly frustrationLevel: number;
  readonly dodgedAttacksCount: number;
  readonly distanceLabel: string;
  readonly type: ChaserType;
  readonly name: string;
  readonly proximityPercent: number;
  readonly distanceBehindMeters: number;
  readonly remainingSeconds: number;
  readonly durationSeconds: number;
  readonly dangerLevel: 'NONE' | 'ALERT' | 'CRITICAL';
  readonly consecutiveMistakes: number;
}

export interface ChaserUpdateEvents {
  readonly clueStarted: ChaserType | null;
  readonly introStarted: ChaserType | null;
  readonly stageChanged: ChaserIntroStage | null;
  readonly started: ChaserType | null;
  readonly escaped: { type: ChaserType; rewardCrystals: number; usedShield: boolean } | null;
  readonly caughtPlayer: boolean;
  readonly stepSoundDue: boolean;
  readonly roarDue: boolean;
  readonly diveStarted: boolean;
  readonly wingbeatDue: boolean;
  readonly dropSpawned: EagleDropHazard | null;
  readonly dropLanded: EagleDropHazard | null;
  readonly dropsDodgedCount: number;
}

const ALL_LANES: readonly LaneIndex[] = [LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT];

const DISTANCE_BAND_LABELS: Record<ChaserDistanceState, string> = {
  DISTANTE: 'DISTANTE',
  APROXIMACAO: 'APROXIMAÇÃO',
  PERIGO: 'PERIGO!',
  CAPTURE: 'CAPTURA!',
};

const EAGLE_STATE_LABELS: Record<EagleFlightState, string> = {
  NONE: '',
  SHADOW_PASS: 'SOMBRA NO CÉU',
  SKY_APPROACH: 'AVISTADA NO CÉU',
  PURSUIT: 'PERSEGUIÇÃO AÉREA',
  DIVE_ATTACK: 'ATAQUE EM MERGULHO!',
  CARRY_AND_DROP: 'SOLTANDO OBSTÁCULO!',
  RETREAT: 'AFASTANDO-SE',
  CAPTURE: 'CAPTURA!',
};

const EAGLE_BOSS_STATE_LABELS: Partial<Record<EagleBossState, string>> = {
  APPROACH: 'ÁGUIA SE APROXIMANDO',
  CIRCLING: 'SOBREVOO PREDATÓRIO',
  PREPARING_ATTACK: 'PREPARANDO ATAQUE!',
  DIVE_ATTACK: 'ATAQUE EM MERGULHO!',
  DROP_OBJECT: 'SOLTANDO OBSTÁCULO!',
  RECOVER: 'SUBIDA TÁTICA',
  RETREAT: 'ÁGUIA FRUSTRADA',
  EVENT_COMPLETE: 'AMEAÇA SUPERADA',
};

const SIZE_HITBOX_SCALE: Record<EagleDropSizeTier, number> = {
  SMALL: 0.78,
  MEDIUM: 1.0,
  LARGE: 1.24,
};

const DROP_POOL_CAPACITY = 8;

export function getDropDebrisVisualScale(
  debrisType: EagleDropDebrisType,
  sizeTier: EagleDropSizeTier,
): number {
  const baseByType =
    debrisType === 'FRUIT' ? 0.92 : debrisType === 'LOG' ? 1.06 : debrisType === 'CRYSTAL' ? 1.0 : 1.0;
  return baseByType * SIZE_HITBOX_SCALE[sizeTier];
}

export function computeEagleDropLeadDistance(
  playerSpeed: number,
  difficultyFactor = 0,
  roll01 = 0.5,
): number {
  const safeSpeed = Math.max(12, playerSpeed);
  const fallTime = EAGLE_EVENT_BALANCE.dropFallTimeSeconds;
  const reactionTime = clamp(
    EAGLE_EVENT_BALANCE.dropBaseReactionTimeSeconds -
      clamp(difficultyFactor, 0, 1) *
        (EAGLE_EVENT_BALANCE.dropBaseReactionTimeSeconds -
          EAGLE_EVENT_BALANCE.dropMinReactionTimeSeconds),
    EAGLE_EVENT_BALANCE.dropMinReactionTimeSeconds,
    EAGLE_EVENT_BALANCE.dropBaseReactionTimeSeconds,
  );
  const travelDuringFall = safeSpeed * fallTime;
  const reactionDistance = Math.max(
    EAGLE_EVENT_BALANCE.dropMinClearAheadAtImpactMeters,
    safeSpeed * reactionTime,
  );
  const variation = (clamp(roll01, 0, 1) - 0.5) * 6.0;
  const minGuaranteedAhead = Math.max(
    EAGLE_EVENT_BALANCE.dropAheadMinMeters,
    travelDuringFall + EAGLE_EVENT_BALANCE.dropMinClearAheadAtImpactMeters,
  );
  return clamp(
    travelDuringFall + reactionDistance + variation,
    minGuaranteedAhead,
    EAGLE_EVENT_BALANCE.dropAheadMaxMeters,
  );
}

export function classifyChaserDistanceState(distanceMeters: number): ChaserDistanceState {
  if (distanceMeters <= CHASER_CAPTURE_DISTANCE_METERS) return 'CAPTURE';
  if (distanceMeters <= 10.0) return 'PERIGO';
  if (distanceMeters <= 28.0) return 'APROXIMACAO';
  return 'DISTANTE';
}

export function getDropHazardHitbox(drop: EagleDropHazard): AABB {
  const scale = SIZE_HITBOX_SCALE[drop.sizeTier ?? 'MEDIUM'];
  let baseHeight = 1.12;
  let halfW = 0.82;
  let halfD = 0.72;

  switch (drop.debrisType) {
    case 'CRYSTAL':
      baseHeight = 1.72;
      halfW = 0.76;
      halfD = 0.72;
      break;
    case 'LOG':
    case 'BRANCH':
      baseHeight = 0.96;
      halfW = 1.06;
      halfD = 0.68;
      break;
    case 'FRUIT':
      baseHeight = 1.02;
      halfW = 0.72;
      halfD = 0.72;
      break;
    case 'RUIN_FRAGMENT':
      baseHeight = 1.38;
      halfW = 0.92;
      halfD = 0.82;
      break;
    case 'ROCK':
    default:
      baseHeight = 1.15;
      halfW = 0.84;
      halfD = 0.74;
      break;
  }

  return {
    minX: drop.currentX - halfW * scale,
    maxX: drop.currentX + halfW * scale,
    minY: drop.currentHeightY,
    maxY: drop.currentHeightY + baseHeight * scale,
    minZ: -drop.currentS - halfD * scale,
    maxZ: -drop.currentS + halfD * scale,
  };
}

function createPooledDropSlot(index: number): EagleDropHazard {
  return {
    id: `eagle_drop_pool_${index}`,
    targetS: 0,
    launchS: 0,
    currentS: 0,
    targetLane: LaneIndex.CENTER,
    laneX: 0,
    launchLaneX: 0,
    currentX: 0,
    debrisType: 'ROCK',
    sizeTier: 'MEDIUM',
    attackPattern: 'SINGLE_DROP',
    landingFloorY: COORDINATE_SYSTEM.floorHeight,
    landingSlopeRad: 0,
    startHeightY: EAGLE_EVENT_BALANCE.dropStartHeightMeters,
    currentHeightY: EAGLE_EVENT_BALANCE.dropStartHeightMeters,
    totalFallSeconds: EAGLE_EVENT_BALANCE.dropFallTimeSeconds,
    remainingFallSeconds: EAGLE_EVENT_BALANCE.dropFallTimeSeconds,
    warningProgress: 0,
    landingBounceTimer: 0,
    landed: false,
    active: false,
    dodgedAwarded: false,
  };
}

export class ChaserManager {
  private phase: ChaserPhase = 'INACTIVE';
  private introStage: ChaserIntroStage = 'CLUE';
  private currentType: ChaserType = ChaserType.PREDATOR_EAGLE;
  private eagleState: EagleFlightState = 'NONE';
  private eagleBossState: EagleBossState = 'IDLE';

  private altitudeMeters = 0;
  private shadowForwardOffsetMeters = 0;
  private visualForwardOffsetMeters = 22;
  private lateralOffsetX = 0;
  private prevLateralOffsetX = 0;
  private bankAngleRad = 0;
  private pitchAngleRad = 0;
  private circlePhaseTimer = 0;

  private carryingDebrisType: EagleDropDebrisType | null = null;
  private carryingDebrisSize: EagleDropSizeTier = 'MEDIUM';
  private activeAttackPattern: EagleAttackPattern | null = null;
  private plannedAttackPattern: EagleAttackPattern = 'SINGLE_DROP';
  private plannedTargetLane: LaneIndex = LaneIndex.CENTER;
  private pendingStaggeredDrop: {
    delaySeconds: number;
    firstTargetS: number;
    excludedLane: LaneIndex;
    biomeId: EnvironmentThemeId;
  } | null = null;

  private distanceBehind = CHASER_INTRO_START_DISTANCE;
  private introElapsedSeconds = 0;
  private readonly introDurationSeconds = 5.6;
  private elapsedSeconds = 0;
  private durationSeconds = 30;
  private cooldownUntilDistance = 0;
  private usedShieldDuringChase = false;
  private consecutiveMistakes = 0;
  private frustrationLevel = 0;
  private dodgedAttacksCount = 0;
  private attackCycleCount = 0;

  private stepCueTimer = 0;
  private roarCueTimer = 0;
  private prepareAttackTimer = 0;
  private diveCooldownTimer = 4.6;
  private diveActiveTimer = 0;
  private recoverTimer = 0;
  private retreatTimer = 0;
  private isFinalRetreat = false;
  private finalRetreatTimer = 0;
  private carryTimer = 0;
  private dropCooldownTimer = 3.8;
  private dropUidCounter = 0;

  // Pool pré-alocado de projéteis (reuso contínuo sem alocações por frame)
  private readonly dropPool: EagleDropHazard[] = Array.from(
    { length: DROP_POOL_CAPACITY },
    (_, i) => createPooledDropSlot(i),
  );
  private readonly activeDropsView: EagleDropHazard[] = [];

  reset(): void {
    this.phase = 'INACTIVE';
    this.introStage = 'CLUE';
    this.currentType = ChaserType.PREDATOR_EAGLE;
    this.eagleState = 'NONE';
    this.eagleBossState = 'IDLE';
    this.altitudeMeters = 0;
    this.shadowForwardOffsetMeters = 0;
    this.visualForwardOffsetMeters = 22;
    this.lateralOffsetX = 0;
    this.prevLateralOffsetX = 0;
    this.bankAngleRad = 0;
    this.pitchAngleRad = 0;
    this.circlePhaseTimer = 0;
    this.carryingDebrisType = null;
    this.carryingDebrisSize = 'MEDIUM';
    this.activeAttackPattern = null;
    this.plannedAttackPattern = 'SINGLE_DROP';
    this.plannedTargetLane = LaneIndex.CENTER;
    this.pendingStaggeredDrop = null;

    this.distanceBehind = CHASER_INTRO_START_DISTANCE;
    this.introElapsedSeconds = 0;
    this.elapsedSeconds = 0;
    this.durationSeconds = EAGLE_EVENT_BALANCE.minDurationSeconds;
    this.cooldownUntilDistance = 0;
    this.usedShieldDuringChase = false;
    this.consecutiveMistakes = 0;
    this.frustrationLevel = 0;
    this.dodgedAttacksCount = 0;
    this.attackCycleCount = 0;

    this.stepCueTimer = 0;
    this.roarCueTimer = 0;
    this.prepareAttackTimer = 0;
    this.diveCooldownTimer = 4.6;
    this.diveActiveTimer = 0;
    this.recoverTimer = 0;
    this.retreatTimer = 0;
    this.isFinalRetreat = false;
    this.finalRetreatTimer = 0;
    this.carryTimer = 0;
    this.dropCooldownTimer = 3.8;
    this.dropUidCounter = 0;
    for (let i = 0; i < this.dropPool.length; i++) {
      this.dropPool[i].active = false;
    }
    this.activeDropsView.length = 0;
  }

  isActive(): boolean {
    return this.phase !== 'INACTIVE';
  }

  getPhase(): ChaserPhase {
    return this.phase;
  }

  getIntroStage(): ChaserIntroStage {
    return this.introStage;
  }

  getEagleState(): EagleFlightState {
    return this.eagleState;
  }

  getBossState(): EagleBossState {
    return this.eagleBossState;
  }

  getBehaviorState(): EnemyBehaviorState {
    if (this.phase === 'INACTIVE') {
      return this.eagleBossState === 'EVENT_COMPLETE' ? 'EVENT_COMPLETE' : 'IDLE';
    }
    if (this.phase === 'APPROACHING_INTRO') {
      return this.introStage === 'CLUE' ? 'DETECT_PLAYER' : 'APPROACH';
    }
    if (this.phase === 'CAPTURED') {
      return 'ATTACK';
    }
    if (this.currentType === ChaserType.PREDATOR_EAGLE) {
      switch (this.eagleBossState) {
        case 'IDLE':
          return 'IDLE';
        case 'APPROACH':
          return 'APPROACH';
        case 'CIRCLING':
          return 'OBSERVE';
        case 'PREPARING_ATTACK':
          return 'PREPARE_ATTACK';
        case 'DIVE_ATTACK':
        case 'DROP_OBJECT':
          return 'ATTACK';
        case 'RECOVER':
          return 'RECOVER';
        case 'PURSUIT':
          return 'PURSUE';
        case 'RETREAT':
          return 'RETREAT';
        case 'EVENT_COMPLETE':
          return 'EVENT_COMPLETE';
      }
    }
    return 'PURSUE';
  }

  getAltitudeMeters(): number {
    return this.altitudeMeters;
  }

  getShadowForwardOffsetMeters(): number {
    return this.shadowForwardOffsetMeters;
  }

  getDistanceBehind(): number {
    return this.distanceBehind;
  }

  getDistanceState(): ChaserDistanceState {
    return classifyChaserDistanceState(this.distanceBehind);
  }

  getCurrentType(): ChaserType {
    return this.currentType;
  }

  getConsecutiveMistakes(): number {
    return this.consecutiveMistakes;
  }

  getActiveDropHazards(): readonly EagleDropHazard[] {
    this.activeDropsView.length = 0;
    for (let i = 0; i < this.dropPool.length; i++) {
      if (this.dropPool[i].active) {
        this.activeDropsView.push(this.dropPool[i]);
      }
    }
    return this.activeDropsView;
  }

  getDropPoolUtilization(): { readonly capacity: number; readonly activeCount: number } {
    return {
      capacity: this.dropPool.length,
      activeCount: this.getActiveDropHazards().length,
    };
  }

  evaluateContextualEagleTrigger(
    totalDistanceMeters: number,
    biomeId: EnvironmentThemeId,
    isInTunnel: boolean,
    roll01: number = Math.random(),
  ): boolean {
    if (this.phase !== 'INACTIVE' || isInTunnel) return false;
    if (totalDistanceMeters < EAGLE_EVENT_BALANCE.minDistanceMeters) return false;
    if (totalDistanceMeters < this.cooldownUntilDistance) return false;

    const biomeWeight = EAGLE_EVENT_BALANCE.biomeSuitabilityWeights[biomeId] ?? 1.0;
    const probability = clamp(EAGLE_EVENT_BALANCE.ambientBaseProbability * biomeWeight, 0.04, 0.52);
    if (roll01 >= probability) return false;

    this.triggerChase(ChaserType.PREDATOR_EAGLE, false);
    this.cooldownUntilDistance = totalDistanceMeters + EAGLE_EVENT_BALANCE.cooldownDistanceMeters;
    return true;
  }

  evaluateLateFrontalDodgeTrigger(
    totalDistanceMeters: number,
    roll01: number = Math.random(),
    probability: number = EAGLE_LATE_DODGE_TRIGGER_PROBABILITY,
    isInTunnel = false,
  ): boolean {
    if (this.phase !== 'INACTIVE' || isInTunnel) return false;
    if (totalDistanceMeters < this.cooldownUntilDistance) return false;
    if (roll01 >= probability) return false;
    this.triggerChase(ChaserType.PREDATOR_EAGLE, false);
    this.cooldownUntilDistance = totalDistanceMeters + EAGLE_COOLDOWN_AFTER_ENCOUNTER_METERS;
    return true;
  }

  private acquirePoolSlot(): EagleDropHazard | null {
    for (let i = 0; i < this.dropPool.length; i++) {
      if (!this.dropPool[i].active) {
        return this.dropPool[i];
      }
    }
    return null;
  }

  /**
   * Valida se uma posição candidata (targetS, lane) para lançamento da águia é segura e legítima:
   * - À frente da cobra com folga de queda + reação
   * - Fora de túneis fechados e bordas de portal
   * - Fora de emendas de rampa, paredes laterais ou parte inferior de plataformas
   * - Sem sobreposição a obstáculos existentes ou outros projéteis e preservando >= 1 faixa livre
   */
  private evaluateDropCandidate(
    candidateS: number,
    preferredLane: LaneIndex,
    playerDistanceS: number,
    minImpactS: number,
    existingObstacles: readonly ObstacleInstance[],
    segments: readonly ActiveTrackSegment[],
    roll01: number,
    excludeLane?: LaneIndex,
  ): {
    readonly targetS: number;
    readonly lane: LaneIndex;
    readonly laneX: number;
    readonly landingFloorY: number;
    readonly landingSlopeRad: number;
  } | null {
    if (candidateS < minImpactS || candidateS <= playerDistanceS + 14) {
      return null;
    }

    // Nunca solta dentro de túneis fechados nem na entrada/saída imediata do portal
    if (segments.length > 0) {
      for (const probeS of [candidateS - 4, candidateS, candidateS + 4]) {
        const tunnel = sampleTunnelConstraints(segments, probeS);
        if (tunnel.inTunnel) {
          return null;
        }
      }
    }

    const blockedLanesNearTarget = new Set<LaneIndex>();
    if (excludeLane !== undefined) {
      blockedLanesNearTarget.add(excludeLane);
    }

    for (const obs of existingObstacles) {
      if (!obs.active) continue;
      const obsS = Math.abs(obs.z);
      if (Math.abs(obsS - candidateS) <= 9.5) {
        const spec = OBSTACLE_SPECS[obs.type];
        if (!spec.jumpable && !spec.slideable) {
          blockedLanesNearTarget.add(obs.lane);
        } else {
          blockedLanesNearTarget.add(obs.lane);
        }
      }
    }

    for (let i = 0; i < this.dropPool.length; i++) {
      const drop = this.dropPool[i];
      if (!drop.active) continue;
      if (Math.abs(drop.targetS - candidateS) <= 10.0) {
        blockedLanesNearTarget.add(drop.targetLane);
      }
    }

    // Evita lançar em emendas inclinadas de rampas ou encostado em paredes de plataformas parciais
    const laneSurfaceMap = new Map<LaneIndex, { floorY: number; slopeRad: number }>();
    for (const lane of ALL_LANES) {
      const lx = getLaneX(lane);
      if (segments.length > 0) {
        const struct = samplePlatformStructureAt(segments, candidateS, lx, 12, 0.72);
        if (struct.hasPlatformAtS) {
          if (struct.onRampZone && struct.overlapsFootprintX) {
            // Não lança no meio de uma rampa inclinada para não atravessar a geometria
            blockedLanesNearTarget.add(lane);
            continue;
          }
          if (!struct.centerOnSupportedLane && struct.overlapsFootprintX) {
            // Volume do objeto tocaria a lateral da plataforma
            blockedLanesNearTarget.add(lane);
            continue;
          }
        }
        const surface = sampleTrackSurfaceState(segments, candidateS, lx, 12);
        laneSurfaceMap.set(lane, {
          floorY: surface.floorY,
          slopeRad: surface.surfaceSlopeRad,
        });
      } else {
        laneSurfaceMap.set(lane, {
          floorY: COORDINATE_SYSTEM.floorHeight,
          slopeRad: 0,
        });
      }
    }

    const validCandidateLanes = ALL_LANES.filter((candidateLane) => {
      if (blockedLanesNearTarget.has(candidateLane)) return false;
      if (!laneSurfaceMap.has(candidateLane)) return false;
      const remainingOpen = ALL_LANES.filter(
        (l) => l !== candidateLane && !blockedLanesNearTarget.has(l),
      );
      return remainingOpen.length >= 1;
    });

    if (validCandidateLanes.length === 0) return null;

    const chosenLane = validCandidateLanes.includes(preferredLane)
      ? preferredLane
      : validCandidateLanes[
          Math.floor(clamp(roll01, 0, 0.999) * validCandidateLanes.length) %
            validCandidateLanes.length
        ];

    const chosenSurface = laneSurfaceMap.get(chosenLane) ?? {
      floorY: COORDINATE_SYSTEM.floorHeight,
      slopeRad: 0,
    };

    return {
      targetS: candidateS,
      lane: chosenLane,
      laneX: getLaneX(chosenLane),
      landingFloorY: chosenSurface.floorY,
      landingSlopeRad: chosenSurface.slopeRad,
    };
  }

  /**
   * Águia sobrevoa carregando objeto variado do bioma (Pedra, Galho, Tronco, Fruta, Cristal ou Fragmento)
   * e lança SEMPRE à frente da cobra considerando velocidade, dificuldade, curvas, rampas, plataformas e túneis,
   * garantindo >= 1 faixa aberta e tempo de reação justo.
   */
  spawnEagleDropHazard(
    playerDistanceS: number,
    preferredLane: LaneIndex,
    existingObstacles: readonly ObstacleInstance[] = [],
    roll01: number = Math.random(),
    segments: readonly ActiveTrackSegment[] = [],
    biomeId: EnvironmentThemeId = 'ancient_forest',
    options?: {
      readonly pattern?: EagleAttackPattern;
      readonly overrideTargetS?: number;
      readonly excludeLane?: LaneIndex;
      readonly sizeTier?: EagleDropSizeTier;
      readonly playerSpeed?: number;
      readonly difficultyFactor?: number;
    },
  ): EagleDropHazard | null {
    const slot = this.acquirePoolSlot();
    if (!slot) return null;

    const fallTime = EAGLE_EVENT_BALANCE.dropFallTimeSeconds;
    const playerSpeed = Math.max(12, options?.playerSpeed ?? 21);
    const difficultyFactor = clamp(options?.difficultyFactor ?? 0, 0, 1);

    const hasOverride = options?.overrideTargetS !== undefined;
    const baseTargetS = hasOverride
      ? options.overrideTargetS!
      : playerDistanceS + computeEagleDropLeadDistance(playerSpeed, difficultyFactor, roll01);

    // Quando automático, impõe garantia matemática de que o impacto ocorrerá à frente da cabeça da cobra
    const minImpactS = hasOverride
      ? playerDistanceS + 16
      : playerDistanceS +
        Math.max(
          EAGLE_EVENT_BALANCE.dropAheadMinMeters,
          playerSpeed * fallTime + EAGLE_EVENT_BALANCE.dropMinClearAheadAtImpactMeters,
        );

    // Recalcula posição antes da soltura caso o primeiro candidato caia em túnel, rampa ou bloqueio total
    const probeOffsets = hasOverride ? [0] : [0, 6, 12, -4, 18];
    let resolved: ReturnType<ChaserManager['evaluateDropCandidate']> = null;
    for (let i = 0; i < probeOffsets.length; i++) {
      const probeS = baseTargetS + probeOffsets[i];
      if (!hasOverride && probeS > playerDistanceS + EAGLE_EVENT_BALANCE.dropAheadMaxMeters + 12) {
        continue;
      }
      resolved = this.evaluateDropCandidate(
        probeS,
        preferredLane,
        playerDistanceS,
        minImpactS,
        existingObstacles,
        segments,
        roll01,
        options?.excludeLane,
      );
      if (resolved) break;
    }

    if (!resolved) return null;

    const pool = getEagleDebrisPoolForBiome(biomeId);
    const debrisType =
      pool[Math.floor(clamp(roll01, 0, 0.999) * pool.length) % pool.length] ?? 'ROCK';

    const sizeTier: EagleDropSizeTier =
      options?.sizeTier ??
      (roll01 < 0.28 ? 'SMALL' : roll01 > 0.72 ? 'LARGE' : 'MEDIUM');
    const attackPattern: EagleAttackPattern = options?.pattern ?? 'SINGLE_DROP';

    const launchHeightY = Math.max(
      resolved.landingFloorY + 6.5,
      Math.max(
        EAGLE_EVENT_BALANCE.dropStartHeightMeters,
        this.altitudeMeters + resolved.landingFloorY,
      ),
    );
    // Posição de lançamento da águia à frente do jogador, arremessando em arco até targetS
    const desiredForwardLaunch = clamp(Math.max(20, this.visualForwardOffsetMeters), 18, 36);
    const launchS = Math.min(
      resolved.targetS - 6.0,
      playerDistanceS + desiredForwardLaunch,
    );
    const launchLaneX = clamp(this.lateralOffsetX, -5.0, 5.0);

    slot.id = `eagle_drop_${++this.dropUidCounter}`;
    slot.targetS = resolved.targetS;
    slot.launchS = Math.max(playerDistanceS + 10, launchS);
    slot.currentS = slot.launchS;
    slot.targetLane = resolved.lane;
    slot.laneX = resolved.laneX;
    slot.launchLaneX = launchLaneX;
    slot.currentX = launchLaneX;
    slot.debrisType = debrisType;
    slot.sizeTier = sizeTier;
    slot.attackPattern = attackPattern;
    slot.landingFloorY = resolved.landingFloorY;
    slot.landingSlopeRad = resolved.landingSlopeRad;
    slot.startHeightY = launchHeightY;
    slot.currentHeightY = launchHeightY;
    slot.totalFallSeconds = fallTime;
    slot.remainingFallSeconds = fallTime;
    slot.warningProgress = 0;
    slot.landingBounceTimer = 0;
    slot.landed = false;
    slot.active = true;
    slot.dodgedAwarded = false;

    if (this.currentType === ChaserType.PREDATOR_EAGLE && this.phase === 'ACTIVE') {
      this.eagleState = 'CARRY_AND_DROP';
      this.eagleBossState = 'DROP_OBJECT';
      this.carryingDebrisType = debrisType;
      this.carryingDebrisSize = sizeTier;
      this.activeAttackPattern = attackPattern;
      this.carryTimer = 0.72;
      this.diveActiveTimer = 0;
      this.prepareAttackTimer = 0;
      this.plannedTargetLane = resolved.lane;
    }

    return slot;
  }

  checkDropHazardCollision(playerHitbox: AABB): EagleDropHazard | null {
    for (let i = 0; i < this.dropPool.length; i++) {
      const drop = this.dropPool[i];
      if (!drop.active) continue;
      // Colisão estritamente física: objetos altos ainda em queda nunca penalizam por proximidade
      if (!drop.landed && drop.currentHeightY > playerHitbox.maxY) continue;
      const box = getDropHazardHitbox(drop);
      if (aabbIntersects(playerHitbox, box)) {
        drop.active = false;
        return drop;
      }
    }
    return null;
  }

  onShieldUsed(isChaserStrike = false): void {
    if (this.phase !== 'ACTIVE' && this.phase !== 'APPROACHING_INTRO') return;
    this.usedShieldDuringChase = true;
    if (isChaserStrike) {
      this.consecutiveMistakes = 0;
      this.frustrationLevel += 1;
      this.distanceBehind = clamp(
        this.distanceBehind + 12.0,
        CHASER_MIN_VISIBLE_DISTANCE,
        CHASER_MAX_DISTANCE,
      );
      if (this.currentType === ChaserType.PREDATOR_EAGLE) {
        this.eagleState = 'RETREAT';
        this.eagleBossState = 'RETREAT';
        this.retreatTimer = 2.4;
        this.diveActiveTimer = 0;
        this.carryTimer = 0;
        this.prepareAttackTimer = 0;
        this.carryingDebrisType = null;
      }
    } else {
      this.consecutiveMistakes += 1;
      const pushPenalty = 4.2 + Math.min(3, this.consecutiveMistakes) * 1.6;
      this.distanceBehind = clamp(
        this.distanceBehind - pushPenalty,
        CHASER_CAPTURE_DISTANCE_METERS + 0.8,
        CHASER_MAX_DISTANCE,
      );
    }
  }

  onLaneManeuverDodge(): boolean {
    if (this.phase !== 'ACTIVE' || this.currentType !== ChaserType.PREDATOR_EAGLE) return false;
    if (this.eagleState === 'DIVE_ATTACK') {
      this.diveActiveTimer = 0;
      this.eagleState = 'RETREAT';
      this.eagleBossState = 'RECOVER';
      this.retreatTimer = 1.9;
      this.recoverTimer = 1.1;
      this.diveCooldownTimer = 5.2;
      this.dodgedAttacksCount += 1;
      this.frustrationLevel += 1;
      this.distanceBehind = clamp(
        this.distanceBehind + 5.2,
        CHASER_MIN_VISIBLE_DISTANCE,
        CHASER_MAX_DISTANCE,
      );
      return true;
    }
    this.distanceBehind = clamp(
      this.distanceBehind + 0.75,
      CHASER_MIN_VISIBLE_DISTANCE,
      CHASER_MAX_DISTANCE,
    );
    return false;
  }

  onCleanObstacleDodge(): void {
    if (this.phase === 'INACTIVE' || this.phase === 'CAPTURED') return;
    if (this.consecutiveMistakes > 0) {
      this.consecutiveMistakes = Math.max(0, this.consecutiveMistakes - 1);
    }
    if (this.phase === 'ACTIVE') {
      this.distanceBehind = clamp(
        this.distanceBehind + 1.5,
        CHASER_MIN_VISIBLE_DISTANCE,
        CHASER_MAX_DISTANCE,
      );
      if (this.currentType === ChaserType.PREDATOR_EAGLE && this.eagleState === 'DIVE_ATTACK') {
        this.onLaneManeuverDodge();
      }
    }
  }

  onObstacleStreakBonus(): void {
    if (this.phase !== 'ACTIVE') return;
    this.consecutiveMistakes = 0;
    this.distanceBehind = clamp(
      this.distanceBehind + 3.2,
      CHASER_MIN_VISIBLE_DISTANCE,
      CHASER_MAX_DISTANCE,
    );
    if (this.currentType === ChaserType.PREDATOR_EAGLE) {
      this.eagleState = 'RETREAT';
      this.eagleBossState = 'RETREAT';
      this.retreatTimer = 1.8;
      this.diveActiveTimer = 0;
      this.carryTimer = 0;
      this.prepareAttackTimer = 0;
      this.carryingDebrisType = null;
    }
  }

  onCrystalCollected(): void {
    if (this.phase !== 'ACTIVE') return;
    this.distanceBehind = clamp(
      this.distanceBehind + 0.45,
      CHASER_MIN_VISIBLE_DISTANCE,
      CHASER_MAX_DISTANCE,
    );
  }

  onAbilityPickupBoost(abilityId: AbilityId): void {
    if (this.phase === 'INACTIVE' || this.phase === 'CAPTURED') return;
    if (
      abilityId === AbilityId.SPEED_BOOST ||
      abilityId === AbilityId.PHASE_DASH ||
      abilityId === AbilityId.TIME_SLOW
    ) {
      this.consecutiveMistakes = 0;
      this.distanceBehind = clamp(
        this.distanceBehind + 5.8,
        CHASER_MIN_VISIBLE_DISTANCE,
        CHASER_MAX_DISTANCE,
      );
      if (this.currentType === ChaserType.PREDATOR_EAGLE) {
        this.eagleState = 'RETREAT';
        this.eagleBossState = 'RETREAT';
        this.retreatTimer = 2.2;
        this.diveActiveTimer = 0;
        this.carryTimer = 0;
        this.prepareAttackTimer = 0;
        this.carryingDebrisType = null;
      }
    }
  }

  onStumblePenalty(penaltyMeters = 5.5): boolean {
    if (this.phase === 'INACTIVE' || this.phase === 'CAPTURED') return false;
    this.consecutiveMistakes += 1;
    if (this.phase === 'APPROACHING_INTRO') {
      this.phase = 'ACTIVE';
      this.introStage = 'ACTIVE';
      this.distanceBehind = Math.min(this.distanceBehind, CHASER_SPAWN_DISTANCE);
      if (this.currentType === ChaserType.PREDATOR_EAGLE) {
        this.eagleState = 'PURSUIT';
        this.eagleBossState = 'PURSUIT';
        this.altitudeMeters = 6.2;
        this.shadowForwardOffsetMeters = 0;
        this.visualForwardOffsetMeters = 18;
      }
    }
    const scaledPenalty = penaltyMeters + Math.max(0, this.consecutiveMistakes - 1) * 2.2;
    this.distanceBehind = Math.max(0.5, this.distanceBehind - scaledPenalty);
    if (this.distanceBehind <= CHASER_CAPTURE_DISTANCE_METERS) {
      this.phase = 'CAPTURED';
      if (this.currentType === ChaserType.PREDATOR_EAGLE) {
        this.eagleState = 'CAPTURE';
        this.eagleBossState = 'RETREAT';
        this.altitudeMeters = 0.85;
        this.visualForwardOffsetMeters = 0.6;
      }
      return true;
    }
    if (this.currentType === ChaserType.PREDATOR_EAGLE && this.distanceBehind <= 16) {
      // Mesmo após tropeço, telegrafa o mergulho brevemente (sem ataque instantâneo)
      this.plannedAttackPattern = 'DIVE_SWOOP';
      this.prepareAttackTimer = Math.max(this.prepareAttackTimer, 0.45);
      this.eagleBossState = 'PREPARING_ATTACK';
      this.eagleState = 'PURSUIT';
      this.retreatTimer = 0;
    }
    return false;
  }

  triggerChase(
    type: ChaserType = ChaserType.PREDATOR_EAGLE,
    immediateActive = false,
    durationRoll01: number = Math.random(),
  ): void {
    const chosen = type;
    const spec = CHASER_CATALOG[chosen];
    this.currentType = chosen;
    this.introElapsedSeconds = 0;
    this.elapsedSeconds = 0;
    if (chosen === ChaserType.PREDATOR_EAGLE) {
      const span = Math.max(
        1,
        Math.min(26, EAGLE_EVENT_BALANCE.maxDurationSeconds) -
          EAGLE_EVENT_BALANCE.minDurationSeconds,
      );
      this.durationSeconds =
        EAGLE_EVENT_BALANCE.minDurationSeconds + clamp(durationRoll01, 0, 1) * span;
    } else {
      this.durationSeconds = spec.baseDurationSeconds;
    }
    this.usedShieldDuringChase = false;
    this.consecutiveMistakes = 0;
    this.frustrationLevel = 0;
    this.dodgedAttacksCount = 0;
    this.attackCycleCount = 0;
    this.carryingDebrisType = null;
    this.carryingDebrisSize = 'MEDIUM';
    this.activeAttackPattern = null;
    this.pendingStaggeredDrop = null;
    this.stepCueTimer = 0.55;
    this.roarCueTimer = 1.6;
    this.prepareAttackTimer = 0;
    this.diveCooldownTimer = 4.2;
    this.diveActiveTimer = 0;
    this.recoverTimer = 0;
    this.retreatTimer = 0;
    this.isFinalRetreat = false;
    this.finalRetreatTimer = 0;
    this.carryTimer = 0;
    this.dropCooldownTimer = 3.2;

    if (immediateActive) {
      this.phase = 'ACTIVE';
      this.introStage = 'ACTIVE';
      this.distanceBehind = CHASER_SPAWN_DISTANCE;
      if (chosen === ChaserType.PREDATOR_EAGLE) {
        this.eagleState = 'PURSUIT';
        this.eagleBossState = 'CIRCLING';
        this.altitudeMeters = 6.8;
        this.shadowForwardOffsetMeters = 0;
        this.visualForwardOffsetMeters = 20;
        this.lateralOffsetX = -2.2;
      } else {
        this.eagleState = 'NONE';
        this.eagleBossState = 'IDLE';
        this.altitudeMeters = 0;
      }
    } else {
      this.phase = 'APPROACHING_INTRO';
      this.introStage = 'CLUE';
      this.distanceBehind = CHASER_INTRO_START_DISTANCE;
      if (chosen === ChaserType.PREDATOR_EAGLE) {
        this.eagleState = 'SHADOW_PASS';
        this.eagleBossState = 'APPROACH';
        this.altitudeMeters = 15.5;
        this.shadowForwardOffsetMeters = 22.0;
        this.visualForwardOffsetMeters = 32.0;
        this.lateralOffsetX = -4.2;
      } else {
        this.eagleState = 'NONE';
        this.eagleBossState = 'IDLE';
        this.altitudeMeters = 0;
        this.shadowForwardOffsetMeters = 0;
      }
    }
  }

  private pickNextAttackPattern(
    totalDistanceMeters: number,
    segments: readonly ActiveTrackSegment[],
  ): EagleAttackPattern {
    this.attackCycleCount += 1;
    const activeSeg = segments.find(
      (s) =>
        totalDistanceMeters + 26 >= s.path.entryDistanceS &&
        totalDistanceMeters + 26 <= s.path.exitDistanceS,
    );
    const hasCurveAhead = activeSeg && Math.abs(activeSeg.path.curveAngleRad) >= 0.08;
    if (hasCurveAhead && this.attackCycleCount % 2 === 1) {
      return 'POST_CURVE_DROP';
    }
    const cycle = this.attackCycleCount % 5;
    if (cycle === 1) return 'SINGLE_DROP';
    if (cycle === 2) return 'LATERAL_SWEEP_DROP';
    if (cycle === 3 && totalDistanceMeters >= 320) return 'DOUBLE_STAGGERED';
    if (cycle === 4 && this.distanceBehind <= 30) return 'DIVE_SWOOP';
    return 'SINGLE_DROP';
  }

  update(
    dt: number,
    totalDistanceMeters: number,
    existingObstacles: readonly ObstacleInstance[] = [],
    preferredLane: LaneIndex = LaneIndex.CENTER,
    isInTunnel = false,
    segments: readonly ActiveTrackSegment[] = [],
    biomeId: EnvironmentThemeId = 'ancient_forest',
    playerSpeed = 21,
    difficultyFactor = 0,
  ): ChaserUpdateEvents {
    const clueStarted: ChaserType | null = null;
    const introStarted: ChaserType | null = null;
    let stageChanged: ChaserIntroStage | null = null;
    let started: ChaserType | null = null;
    let escaped: ChaserUpdateEvents['escaped'] = null;
    let caughtPlayer = false;
    let stepSoundDue = false;
    let roarDue = false;
    let diveStarted = false;
    let wingbeatDue = false;
    let dropSpawned: EagleDropHazard | null = null;
    let dropLanded: EagleDropHazard | null = null;
    let dropsDodgedCount = 0;

    // 1. Atualiza e recicla projéteis no pool com trajetória física em arco até landingFloorY
    for (let i = 0; i < this.dropPool.length; i++) {
      const h = this.dropPool[i];
      if (!h.active) continue;

      if (!h.landed) {
        h.remainingFallSeconds = Math.max(0, h.remainingFallSeconds - dt);
        const progress = clamp(
          1 - h.remainingFallSeconds / Math.max(0.01, h.totalFallSeconds),
          0,
          1,
        );
        h.warningProgress = progress;

        // Trajetória parabólica da garra da águia até (targetS, laneX, landingFloorY)
        const easeHoriz = 1 - Math.pow(1 - progress, 1.35);
        h.currentS = h.launchS + (h.targetS - h.launchS) * easeHoriz;
        h.currentX = h.launchLaneX + (h.laneX - h.launchLaneX) * easeHoriz;

        const arcLift = Math.sin(progress * Math.PI) * 1.45;
        const gravDrop = h.startHeightY - (h.startHeightY - h.landingFloorY) * (progress * progress);
        h.currentHeightY = Math.max(h.landingFloorY, gravDrop + arcLift * (1 - progress * 0.65));

        if (h.remainingFallSeconds <= 0) {
          h.landed = true;
          h.warningProgress = 1;
          h.currentS = h.targetS;
          h.currentX = h.laneX;
          h.currentHeightY = h.landingFloorY;
          h.landingBounceTimer = 0.24;
          dropLanded = h;
        }
      } else if (h.landingBounceTimer > 0) {
        h.landingBounceTimer = Math.max(0, h.landingBounceTimer - dt);
      }

      if (!h.dodgedAwarded && totalDistanceMeters > h.targetS + 1.5) {
        h.dodgedAwarded = true;
        dropsDodgedCount += 1;
        this.dodgedAttacksCount += 1;
        this.frustrationLevel += 1;
      }

      if (totalDistanceMeters - h.targetS >= EAGLE_EVENT_BALANCE.dropHazardDespawnBehindMeters) {
        h.active = false;
      }
    }

    const isEagle = this.currentType === ChaserType.PREDATOR_EAGLE;
    const prevLat = this.lateralOffsetX;

    if (this.phase === 'APPROACHING_INTRO') {
      this.introElapsedSeconds += dt;
      const t = clamp(this.introElapsedSeconds / this.introDurationSeconds, 0, 1);

      this.distanceBehind =
        CHASER_INTRO_START_DISTANCE - (CHASER_INTRO_START_DISTANCE - CHASER_SPAWN_DISTANCE) * t;

      const prevStage = this.introStage;
      const nextStage: ChaserIntroStage =
        t < 0.34 ? 'CLUE' : t < 0.72 ? 'EMERGING' : 'STALKING';

      if (isEagle) {
        this.eagleBossState = 'APPROACH';
        if (nextStage === 'CLUE') {
          this.eagleState = 'SHADOW_PASS';
          this.altitudeMeters = 15.5 - (t / 0.34) * 3.0;
          this.shadowForwardOffsetMeters = 22.0 - (t / 0.34) * 12.0;
          this.visualForwardOffsetMeters = 32.0 - (t / 0.34) * 6.0;
          this.lateralOffsetX = -4.2 + (t / 0.34) * 7.2;
          this.pitchAngleRad = -0.14;
        } else if (nextStage === 'EMERGING') {
          this.eagleState = 'SKY_APPROACH';
          const localT = (t - 0.34) / 0.38;
          this.altitudeMeters = 12.5 - localT * 4.5;
          this.shadowForwardOffsetMeters = 10.0 * (1 - localT);
          this.visualForwardOffsetMeters = 26.0 - localT * 4.0;
          this.lateralOffsetX = 3.0 - localT * 5.2;
          this.pitchAngleRad = -0.2;
        } else {
          this.eagleState = 'SKY_APPROACH';
          const localT = (t - 0.72) / 0.28;
          this.altitudeMeters = 8.0 - localT * 1.4;
          this.shadowForwardOffsetMeters = 0;
          this.visualForwardOffsetMeters = 22.0 - localT * 2.0;
          this.lateralOffsetX = -2.2 + localT * 2.2;
          this.pitchAngleRad = -0.12;
        }
      }

      if (nextStage !== prevStage) {
        this.introStage = nextStage;
        stageChanged = nextStage;
        if (nextStage === 'EMERGING') {
          roarDue = true;
        }
      }

      this.stepCueTimer -= dt;
      if (this.stepCueTimer <= 0) {
        if (isEagle) {
          wingbeatDue = true;
        } else {
          stepSoundDue = true;
        }
        this.stepCueTimer = nextStage === 'CLUE' ? 0.62 : 0.45;
      }

      if (t >= 1) {
        this.phase = 'ACTIVE';
        this.introStage = 'ACTIVE';
        stageChanged = 'ACTIVE';
        this.distanceBehind = CHASER_SPAWN_DISTANCE;
        started = this.currentType;
        roarDue = true;
        this.roarCueTimer = 4.4;
        if (isEagle) {
          this.eagleState = 'PURSUIT';
          this.eagleBossState = 'CIRCLING';
          this.altitudeMeters = 6.8;
          this.shadowForwardOffsetMeters = 0;
          this.visualForwardOffsetMeters = 20;
        }
      }
    } else if (this.phase === 'ACTIVE') {
      this.elapsedSeconds += dt;
      this.circlePhaseTimer += dt;

      const distState = this.getDistanceState();
      const mistakeAccel = Math.min(3, this.consecutiveMistakes) * 0.42;
      let baseCreep = isEagle
        ? distState === 'PERIGO'
          ? 0.95
          : distState === 'APROXIMACAO'
            ? 0.78
            : 0.62
        : distState === 'PERIGO'
          ? 1.4
          : distState === 'APROXIMACAO'
            ? 1.12
            : 0.88;

      if (isEagle) {
        // Processa lançamento escalonado (DOUBLE_STAGGERED) com folga justa
        if (this.pendingStaggeredDrop && !isInTunnel) {
          this.pendingStaggeredDrop.delaySeconds -= dt;
          if (this.pendingStaggeredDrop.delaySeconds <= 0) {
            const pending = this.pendingStaggeredDrop;
            this.pendingStaggeredDrop = null;
            const secondDrop = this.spawnEagleDropHazard(
              totalDistanceMeters,
              preferredLane,
              existingObstacles,
              0.68,
              segments,
              pending.biomeId,
              {
                pattern: 'DOUBLE_STAGGERED',
                overrideTargetS: Math.max(
                  pending.firstTargetS + 11.5,
                  totalDistanceMeters +
                    computeEagleDropLeadDistance(playerSpeed, difficultyFactor, 0.7),
                ),
                excludeLane: pending.excludedLane,
                playerSpeed,
                difficultyFactor,
              },
            );
            if (secondDrop && !dropSpawned) {
              dropSpawned = secondDrop;
            }
          }
        }

        const frustrated =
          this.frustrationLevel >= EAGLE_EVENT_BALANCE.frustrationRetreatThreshold &&
          this.elapsedSeconds >= 8.0 &&
          this.diveActiveTimer <= 0 &&
          this.carryTimer <= 0 &&
          this.prepareAttackTimer <= 0 &&
          !this.pendingStaggeredDrop;

        const durationExpired =
          this.elapsedSeconds >= this.durationSeconds &&
          this.diveActiveTimer <= 0 &&
          this.carryTimer <= 0 &&
          this.prepareAttackTimer <= 0;

        if (!this.isFinalRetreat && (frustrated || durationExpired)) {
          this.isFinalRetreat = true;
          this.finalRetreatTimer = Math.min(1.8, EAGLE_EVENT_BALANCE.retreatExitDurationSeconds);
          this.carryingDebrisType = null;
          this.pendingStaggeredDrop = null;
          this.eagleState = 'RETREAT';
          this.eagleBossState = 'RETREAT';
        }

        if (this.isFinalRetreat) {
          this.finalRetreatTimer = Math.max(0, this.finalRetreatTimer - dt);
          this.eagleState = 'RETREAT';
          this.eagleBossState = 'RETREAT';
          this.altitudeMeters += (18.5 - this.altitudeMeters) * Math.min(1, dt * 3.4);
          this.visualForwardOffsetMeters +=
            (46 - this.visualForwardOffsetMeters) * Math.min(1, dt * 2.8);
          this.lateralOffsetX += (6.8 - this.lateralOffsetX) * Math.min(1, dt * 2.6);
          this.pitchAngleRad = 0.38;
          baseCreep = -8.5;
        } else if (isInTunnel) {
          this.diveActiveTimer = 0;
          this.carryTimer = 0;
          this.prepareAttackTimer = 0;
          this.carryingDebrisType = null;
          this.pendingStaggeredDrop = null;
          this.eagleState = 'RETREAT';
          this.eagleBossState = 'RETREAT';
          this.altitudeMeters += (10.5 - this.altitudeMeters) * Math.min(1, dt * 4);
          this.visualForwardOffsetMeters +=
            (26 - this.visualForwardOffsetMeters) * Math.min(1, dt * 3);
          this.lateralOffsetX += (0 - this.lateralOffsetX) * Math.min(1, dt * 3);
          this.pitchAngleRad = 0.28;
          baseCreep = -0.8;
        } else if (this.retreatTimer > 0) {
          this.retreatTimer = Math.max(0, this.retreatTimer - dt);
          this.eagleState = 'RETREAT';
          this.eagleBossState = this.recoverTimer > 0 ? 'RECOVER' : 'RETREAT';
          this.recoverTimer = Math.max(0, this.recoverTimer - dt);
          this.altitudeMeters += (8.8 - this.altitudeMeters) * Math.min(1, dt * 3.5);
          this.visualForwardOffsetMeters +=
            (25 - this.visualForwardOffsetMeters) * Math.min(1, dt * 3.5);
          this.lateralOffsetX +=
            (Math.sin(this.circlePhaseTimer * 1.4) * 3.8 - this.lateralOffsetX) *
            Math.min(1, dt * 3.2);
          this.pitchAngleRad = 0.28;
          baseCreep = -1.4;
          if (this.retreatTimer <= 0) {
            this.eagleState = 'PURSUIT';
            this.eagleBossState = 'CIRCLING';
          }
        } else if (this.carryTimer > 0) {
          this.carryTimer = Math.max(0, this.carryTimer - dt);
          this.eagleState = 'CARRY_AND_DROP';
          this.eagleBossState = 'DROP_OBJECT';
          this.altitudeMeters += (8.2 - this.altitudeMeters) * Math.min(1, dt * 4.5);
          this.visualForwardOffsetMeters +=
            (22 - this.visualForwardOffsetMeters) * Math.min(1, dt * 5);
          const targetLat = getLaneX(this.plannedTargetLane);
          this.lateralOffsetX += (targetLat - this.lateralOffsetX) * Math.min(1, dt * 5.2);
          this.pitchAngleRad = -0.18;
          baseCreep = 0.45;
          if (this.carryTimer <= 0) {
            this.carryingDebrisType = null;
            this.eagleState = 'PURSUIT';
            this.eagleBossState = 'RECOVER';
            this.recoverTimer = 0.9;
          }
        } else if (this.prepareAttackTimer > 0) {
          this.prepareAttackTimer = Math.max(0, this.prepareAttackTimer - dt);
          this.eagleBossState = 'PREPARING_ATTACK';
          this.eagleState =
            this.plannedAttackPattern === 'DIVE_SWOOP' ? 'PURSUIT' : 'CARRY_AND_DROP';
          this.altitudeMeters += (8.6 - this.altitudeMeters) * Math.min(1, dt * 4.2);
          const forwardAttackOffset = clamp(playerSpeed * 0.72 + 10, 22, 34);
          this.visualForwardOffsetMeters +=
            (forwardAttackOffset - this.visualForwardOffsetMeters) * Math.min(1, dt * 4.5);
          const targetLat = getLaneX(this.plannedTargetLane);
          this.lateralOffsetX += (targetLat - this.lateralOffsetX) * Math.min(1, dt * 4.8);
          this.pitchAngleRad = -0.26;
          baseCreep = 0.75;

          if (this.prepareAttackTimer <= 0) {
            if (this.plannedAttackPattern === 'DIVE_SWOOP') {
              this.eagleState = 'DIVE_ATTACK';
              this.eagleBossState = 'DIVE_ATTACK';
              this.carryingDebrisType = null;
              this.diveActiveTimer = 2.05;
              diveStarted = true;
              roarDue = true;
              this.roarCueTimer = 3.4;
            } else {
              const spawned = this.spawnEagleDropHazard(
                totalDistanceMeters,
                this.plannedTargetLane,
                existingObstacles,
                Math.random(),
                segments,
                biomeId,
                {
                  pattern: this.plannedAttackPattern,
                  playerSpeed,
                  difficultyFactor,
                },
              );
              if (spawned) {
                dropSpawned = spawned;
                roarDue = true;
                if (this.plannedAttackPattern === 'DOUBLE_STAGGERED') {
                  this.pendingStaggeredDrop = {
                    delaySeconds: 0.48,
                    firstTargetS: spawned.targetS,
                    excludedLane: spawned.targetLane,
                    biomeId,
                  };
                }
              } else {
                this.carryingDebrisType = null;
                this.eagleState = 'PURSUIT';
                this.eagleBossState = 'CIRCLING';
              }
            }
          }
        } else if (this.diveActiveTimer > 0) {
          this.diveActiveTimer = Math.max(0, this.diveActiveTimer - dt);
          this.eagleState = 'DIVE_ATTACK';
          this.eagleBossState = 'DIVE_ATTACK';
          this.altitudeMeters += (1.45 - this.altitudeMeters) * Math.min(1, dt * 6.5);
          // Mergulho rasante cruzando do alto à frente em direção à cobra
          this.visualForwardOffsetMeters +=
            (3.2 - this.visualForwardOffsetMeters) * Math.min(1, dt * 3.8);
          const targetLat = getLaneX(this.plannedTargetLane);
          this.lateralOffsetX += (targetLat - this.lateralOffsetX) * Math.min(1, dt * 5.0);
          this.pitchAngleRad = -0.52;
          baseCreep = 2.55;
          if (this.diveActiveTimer <= 0) {
            this.eagleState = 'PURSUIT';
            this.eagleBossState = 'RECOVER';
            this.recoverTimer = 1.0;
            this.diveCooldownTimer = 5.0;
            this.dodgedAttacksCount += 1;
            this.frustrationLevel += 1;
          }
        } else {
          this.eagleState = 'PURSUIT';
          if (this.recoverTimer > 0) {
            this.recoverTimer = Math.max(0, this.recoverTimer - dt);
            this.eagleBossState = 'RECOVER';
          } else {
            this.eagleBossState = distState === 'PERIGO' ? 'PURSUIT' : 'CIRCLING';
          }
          const targetAlt = distState === 'PERIGO' ? 5.2 : 7.4 + Math.sin(this.circlePhaseTimer * 1.3) * 1.1;
          this.altitudeMeters += (targetAlt - this.altitudeMeters) * Math.min(1, dt * 3.5);
          const desiredForward =
            distState === 'PERIGO'
              ? 13.5
              : 20.5 + Math.cos(this.circlePhaseTimer * 1.15) * 3.5;
          this.visualForwardOffsetMeters +=
            (desiredForward - this.visualForwardOffsetMeters) * Math.min(1, dt * 3.2);
          const circleTargetX = Math.sin(this.circlePhaseTimer * 1.65) * 4.4;
          this.lateralOffsetX += (circleTargetX - this.lateralOffsetX) * Math.min(1, dt * 3.0);
          this.pitchAngleRad = -0.08;

          this.dropCooldownTimer -= dt;
          this.diveCooldownTimer -= dt;

          const activeDropCount = this.getActiveDropHazards().length;
          if (this.dropCooldownTimer <= 0 && activeDropCount < 2) {
            const pattern = this.pickNextAttackPattern(totalDistanceMeters, segments);
            this.plannedAttackPattern = pattern;
            this.plannedTargetLane = preferredLane;

            if (pattern === 'DIVE_SWOOP') {
              this.carryingDebrisType = null;
              this.prepareAttackTimer = 0.55;
              this.diveCooldownTimer = 5.5;
            } else {
              const pool = getEagleDebrisPoolForBiome(biomeId);
              this.carryingDebrisType = pool[this.attackCycleCount % pool.length] ?? 'ROCK';
              this.carryingDebrisSize = this.attackCycleCount % 3 === 0 ? 'LARGE' : 'MEDIUM';
              this.prepareAttackTimer = 0.62;
            }
            this.dropCooldownTimer =
              EAGLE_EVENT_BALANCE.dropIntervalMinSeconds +
              Math.random() *
                (EAGLE_EVENT_BALANCE.dropIntervalMaxSeconds -
                  EAGLE_EVENT_BALANCE.dropIntervalMinSeconds);
          } else if (this.diveCooldownTimer <= 0 && this.distanceBehind <= 28.0) {
            // Todo ataque em mergulho passa obrigatoriamente por PREPARING_ATTACK (telegrafia legível)
            this.plannedAttackPattern = 'DIVE_SWOOP';
            this.plannedTargetLane = preferredLane;
            this.carryingDebrisType = null;
            this.prepareAttackTimer = 0.55;
            this.eagleBossState = 'PREPARING_ATTACK';
            this.eagleState = 'PURSUIT';
            this.diveCooldownTimer = 5.5;
            roarDue = true;
            this.roarCueTimer = 3.4;
          }
        }
      }

      this.distanceBehind = clamp(
        this.distanceBehind - (baseCreep + mistakeAccel) * dt,
        0.5,
        CHASER_MAX_DISTANCE,
      );

      this.stepCueTimer -= dt;
      if (this.stepCueTimer <= 0) {
        if (isEagle) {
          wingbeatDue = true;
          this.stepCueTimer =
            this.eagleState === 'DIVE_ATTACK' ? 0.24 : distState === 'PERIGO' ? 0.34 : 0.48;
        } else {
          stepSoundDue = true;
          this.stepCueTimer =
            distState === 'PERIGO' ? 0.24 : distState === 'APROXIMACAO' ? 0.36 : 0.52;
        }
      }

      this.roarCueTimer -= dt;
      if (this.roarCueTimer <= 0 && (distState === 'PERIGO' || distState === 'APROXIMACAO')) {
        roarDue = true;
        this.roarCueTimer = distState === 'PERIGO' ? 2.8 : 5.0;
      }

      if (!this.isFinalRetreat && this.distanceBehind <= CHASER_CAPTURE_DISTANCE_METERS) {
        this.phase = 'CAPTURED';
        if (isEagle) {
          this.eagleState = 'CAPTURE';
          this.eagleBossState = 'RETREAT';
          this.altitudeMeters = 0.85;
          this.visualForwardOffsetMeters = 0.6;
        }
        caughtPlayer = true;
      } else if (
        isEagle
          ? this.isFinalRetreat && this.finalRetreatTimer <= 0
          : this.elapsedSeconds >= this.durationSeconds ||
            (this.elapsedSeconds >= 5.0 && this.distanceBehind >= CHASER_ESCAPE_DISTANCE_METERS)
      ) {
        const spec = CHASER_CATALOG[this.currentType];
        escaped = {
          type: this.currentType,
          rewardCrystals: spec.rewardCrystals,
          usedShield: this.usedShieldDuringChase,
        };
        this.phase = 'INACTIVE';
        this.eagleState = 'NONE';
        this.eagleBossState = 'EVENT_COMPLETE';
        this.isFinalRetreat = false;
        this.finalRetreatTimer = 0;
        this.carryingDebrisType = null;
        this.pendingStaggeredDrop = null;
        this.prepareAttackTimer = 0;
        this.diveActiveTimer = 0;
        this.carryTimer = 0;
        // Limpa quaisquer projéteis ainda no ar que não chegaram a pousar ao encerrar o evento
        for (let i = 0; i < this.dropPool.length; i++) {
          if (this.dropPool[i].active && !this.dropPool[i].landed) {
            this.dropPool[i].active = false;
          }
        }
        this.cooldownUntilDistance = totalDistanceMeters + EAGLE_COOLDOWN_AFTER_ENCOUNTER_METERS;
      }
    }

    if (dt > 0.0001) {
      const latVel = (this.lateralOffsetX - prevLat) / dt;
      const targetBank = clamp(-latVel * 0.095, -0.58, 0.58);
      this.bankAngleRad += (targetBank - this.bankAngleRad) * Math.min(1, dt * 8);
    }
    this.prevLateralOffsetX = this.lateralOffsetX;

    return {
      clueStarted,
      introStarted,
      stageChanged,
      started,
      escaped,
      caughtPlayer,
      stepSoundDue,
      roarDue,
      diveStarted,
      wingbeatDue,
      dropSpawned,
      dropLanded,
      dropsDodgedCount,
    };
  }

  getSnapshot(): ChaserSnapshot {
    const spec = CHASER_CATALOG[this.currentType];
    const isVisible = this.phase !== 'INACTIVE';
    const isEagle = this.currentType === ChaserType.PREDATOR_EAGLE;
    const distanceState = isVisible ? this.getDistanceState() : 'DISTANTE';
    const proximityPercent = isVisible
      ? Math.round(
          clamp(
            (CHASER_MAX_DISTANCE - this.distanceBehind) /
              (CHASER_MAX_DISTANCE - CHASER_CAPTURE_DISTANCE_METERS),
            0,
            1,
          ) * 100,
        )
      : 0;
    const dangerLevel: ChaserSnapshot['dangerLevel'] = !isVisible
      ? 'NONE'
      : distanceState === 'PERIGO' ||
          distanceState === 'CAPTURE' ||
          (isEagle &&
            (this.eagleState === 'DIVE_ATTACK' ||
              this.eagleState === 'CARRY_AND_DROP' ||
              this.eagleBossState === 'PREPARING_ATTACK'))
        ? 'CRITICAL'
        : 'ALERT';

    let distanceLabel = DISTANCE_BAND_LABELS[distanceState];
    if (isEagle && this.eagleState !== 'NONE') {
      distanceLabel =
        EAGLE_BOSS_STATE_LABELS[this.eagleBossState] ?? EAGLE_STATE_LABELS[this.eagleState];
    } else if (this.phase === 'APPROACHING_INTRO') {
      distanceLabel =
        this.introStage === 'CLUE'
          ? 'INDÍCIO NA TRILHA'
          : this.introStage === 'EMERGING'
            ? 'SURGINDO AO LONGE'
            : 'ALINHADO PARA CAÇA';
    }

    return {
      active: isVisible,
      phase: this.phase,
      introStage: this.introStage,
      distanceState,
      eagleState: isEagle ? this.eagleState : 'NONE',
      eagleBossState: isEagle ? this.eagleBossState : 'IDLE',
      behaviorState: this.getBehaviorState(),
      altitudeMeters: Math.round(this.altitudeMeters * 10) / 10,
      shadowForwardOffsetMeters: this.shadowForwardOffsetMeters,
      visualForwardOffsetMeters: Math.round(this.visualForwardOffsetMeters * 10) / 10,
      lateralOffsetX: Math.round(this.lateralOffsetX * 100) / 100,
      bankAngleRad: this.bankAngleRad,
      pitchAngleRad: this.pitchAngleRad,
      carryingDebrisType: this.carryingDebrisType,
      carryingDebrisSize: this.carryingDebrisSize,
      activeAttackPattern: this.activeAttackPattern,
      activeDropHazardCount: this.getActiveDropHazards().length,
      frustrationLevel: this.frustrationLevel,
      dodgedAttacksCount: this.dodgedAttacksCount,
      distanceLabel,
      type: this.currentType,
      name: spec.name,
      proximityPercent,
      distanceBehindMeters: Math.round(this.distanceBehind * 10) / 10,
      remainingSeconds: Math.max(0, Math.ceil(this.durationSeconds - this.elapsedSeconds)),
      durationSeconds: this.durationSeconds,
      dangerLevel,
      consecutiveMistakes: this.consecutiveMistakes,
    };
  }
}
