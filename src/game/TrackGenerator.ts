import { TRACK_PICKUP_ABILITY_IDS } from '../config/abilityConfig';
import {
  PLATFORM_BALANCE,
  SECRET_LETTER_BALANCE,
  TUNNEL_BALANCE,
  TUNNEL_LENGTH_SEGMENTS,
  TUNNEL_STYLE_CATALOG,
  getPlatformStyleForBiome,
  type PlatformStyleId,
  type TunnelLengthCategory,
  type TunnelStyleId,
} from '../config/balanceConfig';
import { COORDINATE_SYSTEM, LaneIndex } from '../config/gameConfig';
import { WORLD_CONFIG } from '../config/worldConfig';
import { EnvironmentRegistry } from '../environments/EnvironmentRegistry';
import type { TrackSegmentSpec } from '../environments/EnvironmentSchema';
import { EnvironmentValidator } from '../environments/EnvironmentValidator';
import {
  ENVIRONMENT_PROGRESSION_ORDER,
  ENVIRONMENT_THEMES,
  SEGMENTS_PER_BIOME,
  getBiomeStage,
  type EnvironmentThemeId,
} from '../environments/themes/environmentCatalog';
import { WordCollectionManager } from '../progression/WordCollectionManager';
import { clamp } from '../utils/math';
import { SeededRandom } from '../utils/random';
import {
  CollectibleType,
  createCollectibleInstance,
  type CollectibleInstance,
} from './Collectible';
import type { DifficultyProfile } from './DifficultyManager';
import {
  OBSTACLE_SPECS,
  ObstacleType,
  createObstacleInstance,
  type ObstacleInstance,
} from './Obstacle';
import { ObstacleDifficultyManager } from './ObstacleDifficultyManager';
import { ObstaclePathValidator } from './ObstaclePathValidator';
import { getSegmentEndPose, type TrackSegmentPathMeta } from './TrackPath';
import {
  buildRuntimeSegmentSpec,
  type ActiveTrackSegment,
  type PlatformSegmentSpec,
  type TunnelLowBeamSpan,
  type TunnelSegmentSpec,
} from './TrackSegment';
import { validateTunnelCorridorNavigation } from './TrackValidation';

const ALL_LANES: readonly LaneIndex[] = [
  LaneIndex.LEFT,
  LaneIndex.CENTER,
  LaneIndex.RIGHT,
];

const JUMPABLE_OR_SLIDEABLE_OBSTACLES: readonly ObstacleType[] = [
  ObstacleType.ROCK,
  ObstacleType.LOG,
  ObstacleType.WOOD_BARRIER,
  ObstacleType.HIGH_GATE,
  ObstacleType.GAP,
  ObstacleType.ICE_SPIKE,
  ObstacleType.TECH_LASER,
];

const GROUND_JUMPABLE_OBSTACLES: readonly ObstacleType[] = [
  ObstacleType.ROCK,
  ObstacleType.LOG,
  ObstacleType.WOOD_BARRIER,
  ObstacleType.ICE_SPIKE,
];

const FULL_BLOCK_OBSTACLES: readonly ObstacleType[] = [
  ObstacleType.HAZARD_CRYSTAL,
  ObstacleType.SIDE_BARRIER,
  ObstacleType.MAGMA_PILLAR,
];

export const MIN_SEGMENTS_BETWEEN_LETTERS = SECRET_LETTER_BALANCE.minSegmentsBetweenLetters;
export const MIN_METERS_BETWEEN_LETTERS = SECRET_LETTER_BALANCE.minMetersBetweenLetters;
export const FIRST_LETTER_MIN_DISTANCE_METERS = SECRET_LETTER_BALANCE.firstLetterMinDistanceMeters;

export interface SegmentRowValidation {
  readonly hasValidRoute: boolean;
  readonly openLanes: readonly LaneIndex[];
}

export function verifyRowSolvable(rowObstacles: readonly ObstacleInstance[]): SegmentRowValidation {
  const occupied = new Map<LaneIndex, ObstacleInstance>();
  for (const obs of rowObstacles) {
    occupied.set(obs.lane, obs);
  }

  const openLanes: LaneIndex[] = [];
  let passableExists = false;

  for (const lane of ALL_LANES) {
    const obs = occupied.get(lane);
    if (!obs) {
      openLanes.push(lane);
      passableExists = true;
    } else {
      const spec = OBSTACLE_SPECS[obs.type];
      if (spec.jumpable || spec.slideable) {
        passableExists = true;
      }
    }
  }

  return {
    hasValidRoute: passableExists && openLanes.length >= 1,
    openLanes,
  };
}

interface ActiveTunnelPlan {
  readonly styleId: TunnelStyleId;
  readonly lengthCategory: TunnelLengthCategory;
  readonly totalSegments: number;
  nextIndex: number;
  readonly allowedLanes: readonly LaneIndex[];
}

interface PendingPlatformContinuation {
  readonly styleId: PlatformStyleId;
  readonly supportedLanes: readonly LaneIndex[];
  readonly deckHeight: number;
}

export class TrackGenerator {
  private readonly registry: EnvironmentRegistry;
  private readonly smartDifficulty = new ObstacleDifficultyManager();
  private wordCollection: WordCollectionManager | null;
  private rng: SeededRandom;
  private nextSegmentIndex = 0;
  private nextEntryZ = 0;
  private currentWorldPos = { x: 0, y: COORDINATE_SYSTEM.floorHeight, z: 0 };
  private currentYaw = 0;
  private previousSpec: TrackSegmentSpec | null = null;
  private lastRowObstacles: ObstacleInstance[] = [];
  private lastObstacleZ = 10;
  private uidCounter = 0;
  private lastLetterSegmentIdx = -MIN_SEGMENTS_BETWEEN_LETTERS;
  private lastLetterDistanceMeters = -MIN_METERS_BETWEEN_LETTERS;
  private lettersSpawnedInRun = 0;
  private lastAbilitySegmentIdx = -1;
  private nextAbilityPickupCooldownSegments = 3;
  private abilityPickupCycleIndex = 0;
  private lastPlatformSegmentIdx = -PLATFORM_BALANCE.minSegmentsBetweenPlatforms;
  private lastTunnelSegmentIdx = -TUNNEL_BALANCE.minSegmentsBetweenTunnels;
  private previousSegmentWasPlatform = false;
  private previousSegmentWasTunnel = false;
  private pendingPlatformContinuation: PendingPlatformContinuation | null = null;
  private activeTunnelPlan: ActiveTunnelPlan | null = null;

  constructor(
    registry: EnvironmentRegistry,
    seed: number = WORLD_CONFIG.defaultSeed,
    wordCollection: WordCollectionManager | null = null,
  ) {
    this.registry = registry;
    this.wordCollection = wordCollection;
    this.rng = new SeededRandom(seed);
  }

  setWordCollectionManager(wordCollection: WordCollectionManager | null): void {
    this.wordCollection = wordCollection;
  }

  reset(seed: number = WORLD_CONFIG.defaultSeed): void {
    this.rng = new SeededRandom(seed);
    this.nextSegmentIndex = 0;
    this.nextEntryZ = 0;
    this.currentWorldPos = { x: 0, y: COORDINATE_SYSTEM.floorHeight, z: 0 };
    this.currentYaw = 0;
    this.previousSpec = null;
    this.lastRowObstacles = [];
    this.lastObstacleZ = 10;
    this.uidCounter = 0;
    this.lastLetterSegmentIdx = -MIN_SEGMENTS_BETWEEN_LETTERS;
    this.lastLetterDistanceMeters = -MIN_METERS_BETWEEN_LETTERS;
    this.lettersSpawnedInRun = 0;
    this.lastAbilitySegmentIdx = -1;
    this.nextAbilityPickupCooldownSegments = 3;
    this.abilityPickupCycleIndex = 0;
    this.lastPlatformSegmentIdx = -PLATFORM_BALANCE.minSegmentsBetweenPlatforms;
    this.lastTunnelSegmentIdx = -TUNNEL_BALANCE.minSegmentsBetweenTunnels;
    this.previousSegmentWasPlatform = false;
    this.previousSegmentWasTunnel = false;
    this.pendingPlatformContinuation = null;
    this.activeTunnelPlan = null;
  }

  getThemeForSegmentIndex(index: number): EnvironmentThemeId {
    const biomeIdx =
      Math.floor(Math.max(0, index) / SEGMENTS_PER_BIOME) %
      ENVIRONMENT_PROGRESSION_ORDER.length;
    return ENVIRONMENT_PROGRESSION_ORDER[biomeIdx];
  }

  /**
   * Calcula o ângulo de curva suave para o segmento garantindo visibilidade frontal,
   * retorno gradual ao eixo e transições fluidas entre biomas.
   */
  private chooseCurveAngleForSegment(
    idx: number,
    stageOffset: number,
    isTransitionGateway: boolean,
  ): number {
    if (idx === 0) return 0;

    const snapCanonicalCurve = (rawAngle: number): number => {
      const snapped = Math.round(rawAngle * 1000) / 1000;
      return Math.abs(snapped) < 1e-4 ? 0 : snapped;
    };

    const maxAbsYaw = 0.58;
    if (isTransitionGateway || stageOffset === SEGMENTS_PER_BIOME - 1) {
      const targetReturn =
        this.currentYaw > 0.12
          ? -0.22
          : this.currentYaw < -0.12
            ? 0.22
            : this.rng.next() < 0.5
              ? 0.22
              : -0.22;
      const raw = clamp(this.currentYaw + targetReturn, -maxAbsYaw, maxAbsYaw) - this.currentYaw;
      return snapCanonicalCurve(raw);
    }

    const roll = this.rng.next();
    if (roll < 0.36) {
      return snapCanonicalCurve(clamp(-this.currentYaw * 0.45, -0.16, 0.16));
    }

    const desiredDelta = (roll < 0.68 ? 1 : -1) * (0.14 + this.rng.next() * 0.12);
    const nextYaw = clamp(this.currentYaw + desiredDelta, -maxAbsYaw, maxAbsYaw);
    let curve = snapCanonicalCurve(nextYaw - this.currentYaw);
    if (this.activeTunnelPlan || this.pendingPlatformContinuation) {
      curve = snapCanonicalCurve(clamp(curve, -0.14, 0.14));
    }
    return curve;
  }

  generateNextSegment(
    profile: DifficultyProfile,
    recentCleanStreak = 0,
  ): ActiveTrackSegment {
    const idx = this.nextSegmentIndex;
    const themeId = this.getThemeForSegmentIndex(idx);
    const prevThemeId = idx > 0 ? this.getThemeForSegmentIndex(idx - 1) : themeId;
    const isTransitionGateway = idx > 0 && themeId !== prevThemeId;
    const stageOffset = idx % SEGMENTS_PER_BIOME;
    const biomeStage = getBiomeStage(stageOffset);

    const env = this.registry.get(themeId) ?? this.registry.getAll()[0];
    if (!env || env.segmentSpecs.length === 0) {
      throw new Error(`Nenhum segmento registrado para o ambiente "${themeId}".`);
    }

    const template = env.segmentSpecs[0];
    const spec = buildRuntimeSegmentSpec(template, idx, this.nextEntryZ);

    const segValid = EnvironmentValidator.validateSegment(spec);
    if (!segValid.valid) {
      throw new Error(`Segmento inválido "${spec.id}": ${segValid.errors.join('; ')}`);
    }

    if (this.previousSpec) {
      const continuity = EnvironmentValidator.validateContinuity(this.previousSpec, spec);
      if (!continuity.valid) {
        throw new Error(`Falha de continuidade: ${continuity.errors.join('; ')}`);
      }
    }

    const curveAngleRad = this.chooseCurveAngleForSegment(idx, stageOffset, isTransitionGateway);
    const entryDistanceS = Math.abs(spec.entryZ);
    const exitDistanceS = entryDistanceS + spec.length;
    const path: TrackSegmentPathMeta = {
      entryDistanceS,
      exitDistanceS,
      length: spec.length,
      startWorldPos: { ...this.currentWorldPos },
      startYaw: this.currentYaw,
      curveAngleRad,
    };

    const obstacles: ObstacleInstance[] = [];
    const collectibles: CollectibleInstance[] = [];
    const distanceSoFar = entryDistanceS;
    const smartProfile = this.smartDifficulty.evaluate(
      profile,
      distanceSoFar,
      profile.speed,
      recentCleanStreak,
    );

    const isSharpCurve = Math.abs(curveAngleRad) >= 0.16;

    const platform = this.activeTunnelPlan
      ? undefined
      : this.maybeBuildPlatformSpec(
          idx,
          stageOffset,
          themeId,
          distanceSoFar,
          isTransitionGateway,
          isSharpCurve,
        );
    const tunnel = !platform
      ? this.maybeBuildTunnelSpec(
          idx,
          stageOffset,
          themeId,
          distanceSoFar,
          isTransitionGateway,
          isSharpCurve,
          curveAngleRad,
        )
      : undefined;

    const prevRowBeforeSeg = this.lastRowObstacles;

    this.populateSegmentGameplay(
      spec,
      themeId,
      idx === 0,
      isSharpCurve,
      smartProfile,
      obstacles,
      collectibles,
      idx,
      distanceSoFar,
      recentCleanStreak,
      platform,
      tunnel,
      curveAngleRad,
    );

    const endPose = getSegmentEndPose(path);
    this.currentWorldPos = { x: endPose.x, y: endPose.y, z: endPose.z };
    this.currentYaw = endPose.yaw;
    this.previousSpec = spec;
    this.nextSegmentIndex += 1;
    this.nextEntryZ = spec.exitZ;
    this.previousSegmentWasPlatform = Boolean(platform);
    this.previousSegmentWasTunnel = Boolean(tunnel);

    const builtSegment: ActiveTrackSegment = {
      uid: `seg_${idx}_${++this.uidCounter}`,
      index: idx,
      themeId,
      biomeStage,
      spec,
      path,
      isTransitionGateway,
      obstacles,
      collectibles,
      platform,
      tunnel,
    };

    if (builtSegment.tunnel) {
      const navReport = validateTunnelCorridorNavigation(builtSegment, prevRowBeforeSeg);
      if (!navReport.valid && builtSegment.obstacles.length > 0) {
        // Remove obstáculo excedente mantendo apenas posicionamentos navegáveis com folga lateral
        for (let i = builtSegment.obstacles.length - 1; i >= 0; i--) {
          builtSegment.obstacles.splice(i, 1);
          const recheck = validateTunnelCorridorNavigation(builtSegment, prevRowBeforeSeg);
          if (recheck.valid) break;
        }
        this.lastRowObstacles = builtSegment.obstacles.slice(-1);
      }
    }

    return builtSegment;
  }

  private maybeBuildPlatformSpec(
    segmentIdx: number,
    stageOffset: number,
    themeId: EnvironmentThemeId,
    distanceMeters: number,
    isTransitionGateway: boolean,
    isSharpCurve: boolean,
  ): PlatformSegmentSpec | undefined {
    // Continua ponte elevada de 2 segmentos quando programada
    if (this.pendingPlatformContinuation) {
      const cont = this.pendingPlatformContinuation;
      this.pendingPlatformContinuation = null;
      this.lastPlatformSegmentIdx = segmentIdx;
      return {
        styleId: cont.styleId,
        startLocalS: 0,
        endLocalS: PLATFORM_BALANCE.deckEndLocalS,
        rampLength: PLATFORM_BALANCE.rampLengthMeters,
        deckHeight: cont.deckHeight,
        supportedLanes: cont.supportedLanes,
        hasEntryRamp: false,
        hasExitRamp: true,
        isMultiSegment: true,
      };
    }

    if (
      segmentIdx === 0 ||
      isTransitionGateway ||
      isSharpCurve ||
      this.previousSegmentWasTunnel ||
      distanceMeters < PLATFORM_BALANCE.minDistanceMeters ||
      segmentIdx - this.lastPlatformSegmentIdx < PLATFORM_BALANCE.minSegmentsBetweenPlatforms
    ) {
      return undefined;
    }

    if (this.rng.next() >= PLATFORM_BALANCE.spawnChanceInEligibleSegment) {
      return undefined;
    }

    // Regra de rota dupla: NUNCA bloquear todas as 3 pistas térreas (>=1 faixa inferior sempre livre)
    const layouts: readonly (readonly LaneIndex[])[] = [
      [LaneIndex.LEFT, LaneIndex.CENTER],
      [LaneIndex.CENTER, LaneIndex.RIGHT],
      [LaneIndex.CENTER],
      [LaneIndex.LEFT],
      [LaneIndex.RIGHT],
    ];
    const supportedLanes = this.rng.pick(layouts) ?? [LaneIndex.LEFT, LaneIndex.CENTER];
    const styleId = getPlatformStyleForBiome(themeId);
    const deckHeight = PLATFORM_BALANCE.deckHeightMeters;
    const canStartMultiSegment =
      stageOffset < SEGMENTS_PER_BIOME - 2 &&
      this.rng.next() < PLATFORM_BALANCE.multiSegmentPlatformChance;

    this.lastPlatformSegmentIdx = segmentIdx;

    if (canStartMultiSegment) {
      this.pendingPlatformContinuation = {
        styleId,
        supportedLanes,
        deckHeight,
      };
      return {
        styleId,
        startLocalS: PLATFORM_BALANCE.deckStartLocalS,
        endLocalS: COORDINATE_SYSTEM.defaultSegmentLength,
        rampLength: PLATFORM_BALANCE.rampLengthMeters,
        deckHeight,
        supportedLanes,
        hasEntryRamp: true,
        hasExitRamp: false,
        isMultiSegment: true,
      };
    }

    return {
      styleId,
      startLocalS: PLATFORM_BALANCE.deckStartLocalS,
      endLocalS: PLATFORM_BALANCE.deckEndLocalS,
      rampLength: PLATFORM_BALANCE.rampLengthMeters,
      deckHeight,
      supportedLanes,
      hasEntryRamp: true,
      hasExitRamp: true,
      isMultiSegment: false,
    };
  }

  private chooseTunnelLengthCategory(distanceMeters: number): TunnelLengthCategory {
    const roll = this.rng.next();
    if (distanceMeters >= 680 && roll < 0.16) return 'SPECIAL';
    if (distanceMeters >= 420 && roll < 0.42) return 'LONG';
    if (roll < 0.72) return 'MEDIUM';
    return 'SHORT';
  }

  private maybeBuildTunnelSpec(
    segmentIdx: number,
    stageOffset: number,
    themeId: EnvironmentThemeId,
    distanceMeters: number,
    isTransitionGateway: boolean,
    isSharpCurve: boolean,
    curveAngleRad = 0,
  ): TunnelSegmentSpec | undefined {
    // Continua túnel multi-segmento em andamento
    if (this.activeTunnelPlan) {
      const plan = this.activeTunnelPlan;
      const segIdxInTunnel = plan.nextIndex;
      const total = plan.totalSegments;
      const isExit = segIdxInTunnel >= total - 1;
      plan.nextIndex += 1;
      if (isExit) {
        this.activeTunnelPlan = null;
      }
      const styleSpec = TUNNEL_STYLE_CATALOG[plan.styleId];
      this.lastTunnelSegmentIdx = segmentIdx;
      const isCurved = isSharpCurve || Math.abs(curveAngleRad) >= 0.08;
      const effectiveAllowedLanes = isCurved ? ALL_LANES : plan.allowedLanes;
      const hasLowBeams =
        effectiveAllowedLanes.length >= 2 && this.rng.next() < (isCurved ? 0.45 : 0.72);
      const lowBeamSpans: TunnelLowBeamSpan[] = hasLowBeams
        ? [{ startLocalS: 13.5, endLocalS: 18.5 }]
        : [];

      return {
        styleId: plan.styleId,
        lengthCategory: plan.lengthCategory,
        segmentIndexInTunnel: segIdxInTunnel,
        totalTunnelSegments: total,
        isEntrance: false,
        isExit,
        ceilingHeight: styleSpec.ceilingHeight,
        allowedLanes: effectiveAllowedLanes,
        minLightingBoost: styleSpec.minLightingBoost,
        hasLowBeams,
        lowBeamSpans,
      };
    }

    if (
      segmentIdx === 0 ||
      isTransitionGateway ||
      this.previousSegmentWasPlatform ||
      distanceMeters < TUNNEL_BALANCE.minDistanceMeters ||
      segmentIdx - this.lastTunnelSegmentIdx < TUNNEL_BALANCE.minSegmentsBetweenTunnels
    ) {
      return undefined;
    }

    if (this.rng.next() >= TUNNEL_BALANCE.spawnChanceInEligibleSegment) {
      return undefined;
    }

    const styleId = TUNNEL_BALANCE.biomeToTunnelStyle[themeId] ?? 'ROCK_CAVERN';
    const styleSpec = TUNNEL_STYLE_CATALOG[styleId];
    const isCurved = isSharpCurve || Math.abs(curveAngleRad) >= 0.08;

    const lastBlocked = new Set<LaneIndex>();
    for (const obs of this.lastRowObstacles) {
      if (!OBSTACLE_SPECS[obs.type].jumpable && !OBSTACLE_SPECS[obs.type].slideable) {
        lastBlocked.add(obs.lane);
      }
    }
    const openBeforeEntry = ALL_LANES.filter((l) => !lastBlocked.has(l));
    // Sempre garante corredor >= 2 faixas (3 em curvas) para manobrabilidade justa sem encurralamento
    const candidateCorridors: readonly (readonly LaneIndex[])[] = isCurved
      ? [
          [LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT],
        ]
      : [
          [LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT],
          [LaneIndex.LEFT, LaneIndex.CENTER],
          [LaneIndex.CENTER, LaneIndex.RIGHT],
        ];
    const alignedCorridors = candidateCorridors.filter((corridor) =>
      openBeforeEntry.some((openLane) => corridor.includes(openLane)),
    );
    const allowedLanes =
      this.rng.pick(alignedCorridors.length > 0 ? alignedCorridors : [ALL_LANES]) ?? ALL_LANES;

    let lengthCategory = this.chooseTunnelLengthCategory(distanceMeters);
    const remainingBiomeSegments = Math.max(1, SEGMENTS_PER_BIOME - stageOffset - 1);
    let totalSegments = Math.min(TUNNEL_LENGTH_SEGMENTS[lengthCategory], remainingBiomeSegments);
    if (totalSegments <= 1) {
      lengthCategory = 'SHORT';
      totalSegments = 1;
    } else if (totalSegments === 2) {
      lengthCategory = 'MEDIUM';
    } else if (totalSegments === 3) {
      lengthCategory = 'LONG';
    }

    if (totalSegments > 1) {
      this.activeTunnelPlan = {
        styleId,
        lengthCategory,
        totalSegments,
        nextIndex: 1,
        allowedLanes,
      };
    }

    this.lastTunnelSegmentIdx = segmentIdx;
    const hasLowBeams = allowedLanes.length >= 2 && this.rng.next() < (isCurved ? 0.5 : 0.72);
    const lowBeamSpans: TunnelLowBeamSpan[] = hasLowBeams
      ? [{ startLocalS: 13.5, endLocalS: 18.5 }]
      : [];

    return {
      styleId,
      lengthCategory,
      segmentIndexInTunnel: 0,
      totalTunnelSegments: totalSegments,
      isEntrance: true,
      isExit: totalSegments === 1,
      ceilingHeight: styleSpec.ceilingHeight,
      allowedLanes,
      minLightingBoost: styleSpec.minLightingBoost,
      hasLowBeams,
      lowBeamSpans,
    };
  }

  private populateSegmentGameplay(
    spec: TrackSegmentSpec,
    themeId: EnvironmentThemeId,
    isSafeOpening: boolean,
    isSharpCurve: boolean,
    profile: ReturnType<ObstacleDifficultyManager['evaluate']>,
    obstaclesOut: ObstacleInstance[],
    collectiblesOut: CollectibleInstance[],
    segmentIdx: number,
    entryDistanceMeters: number,
    recentCleanStreak: number,
    platform?: PlatformSegmentSpec,
    tunnel?: TunnelSegmentSpec,
    curveAngleRad = 0,
  ): void {
    if (platform) {
      this.populatePlatformSegment(
        spec,
        themeId,
        profile,
        obstaclesOut,
        collectiblesOut,
        segmentIdx,
        entryDistanceMeters,
        recentCleanStreak,
        platform,
      );
      return;
    }

    if (tunnel) {
      this.populateTunnelSegment(
        spec,
        themeId,
        profile,
        obstaclesOut,
        collectiblesOut,
        segmentIdx,
        entryDistanceMeters,
        recentCleanStreak,
        tunnel,
        curveAngleRad,
      );
      return;
    }

    const candidateOffsets = isSafeOpening
      ? [-33]
      : profile.obstacleRowsPerSegment === 1 || isSharpCurve
        ? [-14, -30]
        : profile.obstacleRowsPerSegment === 2
          ? [-14, -32]
          : [-9, -22, -35];

    const theme = ENVIRONMENT_THEMES[themeId];
    let spawnedLetterInSegment = false;
    let spawnedAbilityInSegment = false;

    for (let r = 0; r < candidateOffsets.length; r++) {
      const rowZ = spec.entryZ + candidateOffsets[r];
      const rowDistanceMeters = entryDistanceMeters + Math.abs(candidateOffsets[r]);
      const spacingFromPrev = Math.abs(this.lastObstacleZ - rowZ);

      if (!isSafeOpening && this.lastRowObstacles.length > 0 && spacingFromPrev < profile.minRowSpacingMeters) {
        continue;
      }

      const candidateRow = this.buildCandidateRow(
        rowZ,
        theme.exclusiveObstacles,
        profile,
        isSafeOpening,
        isSharpCurve,
      );

      const validatedRow = ObstaclePathValidator.enforceSolvableRow(
        this.lastRowObstacles,
        candidateRow,
        Math.max(profile.minRowSpacingMeters, spacingFromPrev),
        profile.speed,
      );

      obstaclesOut.push(...validatedRow);
      this.lastRowObstacles = validatedRow;
      this.lastObstacleZ = rowZ;

      const activeObjective = this.wordCollection?.getActiveObjective() ?? null;
      let letterThisRow = false;
      const allowLetterHere =
        !spawnedLetterInSegment &&
        !isSafeOpening &&
        r === 0 &&
        this.wordCollection !== null &&
        activeObjective !== null &&
        !activeObjective.completed &&
        this.wordCollection.shouldSpawnLetterOnSegment({
          distanceMeters: rowDistanceMeters,
          currentBiome: themeId,
          difficultyTier: profile.tier,
          speed: profile.speed,
          segmentsSinceLastLetter: segmentIdx - this.lastLetterSegmentIdx,
          metersSinceLastLetter: rowDistanceMeters - this.lastLetterDistanceMeters,
          lettersSpawnedInRun: this.lettersSpawnedInRun,
          rng: this.rng,
          expectedObjectiveId: activeObjective.objectiveId,
          expectedSnakeId: activeObjective.snakeId,
        });

      if (allowLetterHere) {
        letterThisRow = this.trySpawnSecretLetterForRow(
          rowZ,
          validatedRow,
          collectiblesOut,
          themeId,
          rowDistanceMeters,
          recentCleanStreak,
          COORDINATE_SYSTEM.floorHeight,
        );
        if (letterThisRow) {
          spawnedLetterInSegment = true;
          this.lettersSpawnedInRun += 1;
          this.lastLetterSegmentIdx = segmentIdx;
          this.lastLetterDistanceMeters = rowDistanceMeters;
        }
      }

      let abilityThisRow = false;
      const allowAbilityHere =
        !letterThisRow &&
        !spawnedAbilityInSegment &&
        !isSafeOpening &&
        segmentIdx - this.lastAbilitySegmentIdx >= this.nextAbilityPickupCooldownSegments;

      if (allowAbilityHere) {
        abilityThisRow = this.trySpawnAbilityPickupForRow(
          rowZ,
          validatedRow,
          collectiblesOut,
        );
        if (abilityThisRow) {
          spawnedAbilityInSegment = true;
          this.lastAbilitySegmentIdx = segmentIdx;
          this.nextAbilityPickupCooldownSegments = this.rng.int(3, 5);
        }
      }

      if (!letterThisRow && !abilityThisRow) {
        this.generateCollectiblesForRow(rowZ, validatedRow, profile, collectiblesOut);
      }
    }
  }

  private populatePlatformSegment(
    spec: TrackSegmentSpec,
    themeId: EnvironmentThemeId,
    profile: ReturnType<ObstacleDifficultyManager['evaluate']>,
    obstaclesOut: ObstacleInstance[],
    collectiblesOut: CollectibleInstance[],
    segmentIdx: number,
    entryDistanceMeters: number,
    recentCleanStreak: number,
    platform: PlatformSegmentSpec,
  ): void {
    const deckMidLocalS = (platform.startLocalS + platform.endLocalS) * 0.5;
    const deckObsZ = spec.entryZ - deckMidLocalS;
    const theme = ENVIRONMENT_THEMES[themeId];
    const deckHeight = platform.deckHeight;
    const hasEntryRamp = platform.hasEntryRamp !== false;

    const deckObstacles: ObstacleInstance[] = [];
    if (platform.supportedLanes.length >= 2) {
      const obsLane = this.rng.pick(platform.supportedLanes) ?? platform.supportedLanes[0];
      const pool = theme.exclusiveObstacles.filter((t) =>
        JUMPABLE_OR_SLIDEABLE_OBSTACLES.includes(t),
      );
      const chosenType =
        this.rng.pick(pool.length > 0 ? pool : JUMPABLE_OR_SLIDEABLE_OBSTACLES) ??
        ObstacleType.ROCK;
      const deckObs = createObstacleInstance(
        `obs_${++this.uidCounter}`,
        chosenType,
        obsLane,
        deckObsZ,
        deckHeight,
      );
      deckObstacles.push(deckObs);
      obstaclesOut.push(deckObs);
    } else if (this.rng.next() < 0.55) {
      // Deck estreito de 1 faixa usa apenas obstáculo baixo saltável
      const obsLane = platform.supportedLanes[0];
      const deckObs = createObstacleInstance(
        `obs_${++this.uidCounter}`,
        this.rng.pick(GROUND_JUMPABLE_OBSTACLES) ?? ObstacleType.ROCK,
        obsLane,
        deckObsZ,
        deckHeight,
      );
      deckObstacles.push(deckObs);
      obstaclesOut.push(deckObs);
    }

    // Faixa(s) inferior(es) sempre garantem passagem contínua e justa pelo chão
    const groundFreeLanes = ALL_LANES.filter((l) => !platform.supportedLanes.includes(l));
    if (groundFreeLanes.length >= 2) {
      const lowRowZ = spec.entryZ - 22;
      const lowLane = this.rng.pick(groundFreeLanes) ?? groundFreeLanes[0];
      const groundObs = createObstacleInstance(
        `obs_${++this.uidCounter}`,
        ObstacleType.WOOD_BARRIER,
        lowLane,
        lowRowZ,
        COORDINATE_SYSTEM.floorHeight,
      );
      obstaclesOut.push(groundObs);
    } else if (groundFreeLanes.length === 1 && this.rng.next() < 0.45) {
      const lowRowZ = spec.entryZ - 22;
      const groundObs = createObstacleInstance(
        `obs_${++this.uidCounter}`,
        this.rng.pick(GROUND_JUMPABLE_OBSTACLES) ?? ObstacleType.ROCK,
        groundFreeLanes[0],
        lowRowZ,
        COORDINATE_SYSTEM.floorHeight,
      );
      obstaclesOut.push(groundObs);
    }

    this.lastRowObstacles = deckObstacles;
    this.lastObstacleZ = deckObsZ;

    const rewardLane =
      platform.supportedLanes.find((l) => !deckObstacles.some((o) => o.lane === l)) ??
      platform.supportedLanes[0];
    const rowDistanceMeters = entryDistanceMeters + deckMidLocalS;
    const activeObjective = this.wordCollection?.getActiveObjective() ?? null;
    const canLetter =
      this.wordCollection !== null &&
      activeObjective !== null &&
      !activeObjective.completed &&
      this.wordCollection.shouldSpawnLetterOnSegment({
        distanceMeters: rowDistanceMeters,
        currentBiome: themeId,
        difficultyTier: profile.tier,
        speed: profile.speed,
        segmentsSinceLastLetter: segmentIdx - this.lastLetterSegmentIdx,
        metersSinceLastLetter: rowDistanceMeters - this.lastLetterDistanceMeters,
        lettersSpawnedInRun: this.lettersSpawnedInRun,
        rng: this.rng,
        expectedObjectiveId: activeObjective.objectiveId,
        expectedSnakeId: activeObjective.snakeId,
      });

    if (canLetter && activeObjective && rewardLane !== undefined) {
      const nextCollectibleId = `letter_${++this.uidCounter}`;
      const picked = this.wordCollection!.tryPickSpawnLetter(this.rng, {
        currentBiome: themeId,
        distanceMeters: rowDistanceMeters,
        streak: recentCleanStreak,
        registerInFlight: true,
        expectedObjectiveId: activeObjective.objectiveId,
        expectedSnakeId: activeObjective.snakeId,
        collectibleId: nextCollectibleId,
      });
      if (picked) {
        collectiblesOut.push(
          createCollectibleInstance(
            nextCollectibleId,
            CollectibleType.SECRET_LETTER,
            rewardLane,
            spec.entryZ - (platform.startLocalS + 4.5),
            deckHeight + SECRET_LETTER_BALANCE.platformDeckOffsetY,
            picked,
          ),
        );
        this.lettersSpawnedInRun += 1;
        this.lastLetterSegmentIdx = segmentIdx;
        this.lastLetterDistanceMeters = rowDistanceMeters;
      }
    }

    // Trilha visual de cristais na rampa de entrada guiando o jogador para a rota elevada
    const crystalLane = rewardLane ?? platform.supportedLanes[0];
    if (hasEntryRamp) {
      const entryStart = Math.max(0.25, platform.startLocalS - platform.rampLength);
      const span = Math.max(1, platform.startLocalS - entryStart);
      for (const frac of [0.35, 0.72]) {
        const rampS = entryStart + span * frac;
        collectiblesOut.push(
          createCollectibleInstance(
            `col_${++this.uidCounter}`,
            CollectibleType.COMMON_CRYSTAL,
            crystalLane,
            spec.entryZ - rampS,
            COORDINATE_SYSTEM.floorHeight + deckHeight * frac + 0.72,
          ),
        );
      }
    }

    // Trilha de cristais ao longo do deck elevado (e recompensa na faixa inferior livre)
    for (let k = 0; k < 3; k++) {
      const localS = platform.startLocalS + 3.2 + k * 6.5;
      const isRare = k === 2 && this.rng.next() < profile.rareCrystalChance * 0.9;
      collectiblesOut.push(
        createCollectibleInstance(
          `col_${++this.uidCounter}`,
          isRare ? CollectibleType.RARE_CRYSTAL : CollectibleType.COMMON_CRYSTAL,
          crystalLane,
          spec.entryZ - localS,
          deckHeight + 0.82,
        ),
      );
    }

    if (groundFreeLanes.length > 0) {
      const lowerGuideLane = groundFreeLanes[groundFreeLanes.length - 1];
      collectiblesOut.push(
        createCollectibleInstance(
          `col_${++this.uidCounter}`,
          CollectibleType.COMMON_CRYSTAL,
          lowerGuideLane,
          spec.entryZ - 14,
          COORDINATE_SYSTEM.floorHeight + 0.75,
        ),
      );
    }
  }

  private populateTunnelSegment(
    spec: TrackSegmentSpec,
    themeId: EnvironmentThemeId,
    profile: ReturnType<ObstacleDifficultyManager['evaluate']>,
    obstaclesOut: ObstacleInstance[],
    collectiblesOut: CollectibleInstance[],
    segmentIdx: number,
    _entryDistanceMeters: number,
    _recentCleanStreak: number,
    tunnel: TunnelSegmentSpec,
    curveAngleRad = 0,
  ): void {
    const allowed = tunnel.allowedLanes;
    const isCurved = Math.abs(curveAngleRad) >= 0.08;
    const rowOffsets = [-16, -32];
    let lastTunnelRow: ObstacleInstance[] = [];

    for (let r = 0; r < rowOffsets.length; r++) {
      const rowZ = spec.entryZ + rowOffsets[r];
      const rowObstacles: ObstacleInstance[] = [];

      if (r === 0 && tunnel.hasLowBeams) {
        // A viga baixa suspensa já é renderizada e colidida por tunnel.lowBeamSpans (faixa 13.5..18.5m)
      } else if (allowed.length >= 2) {
        // Evita colocar barreira fixa exatamente na faixa que prendia o jogador na entrada/curva
        const prevHardLanes = new Set(
          this.lastRowObstacles
            .filter((o) => !OBSTACLE_SPECS[o.type].jumpable && !OBSTACLE_SPECS[o.type].slideable)
            .map((o) => o.lane),
        );
        const safeBlockCandidates = allowed.filter((l) => !prevHardLanes.has(l));
        const blockLane =
          this.rng.pick(safeBlockCandidates.length > 0 ? safeBlockCandidates : allowed) ?? allowed[0];
        const canPlaceBarrier = allowed.length >= 3 && !isCurved && r === 1;
        const obsType =
          canPlaceBarrier && this.rng.next() < 0.45
            ? ObstacleType.SIDE_BARRIER
            : this.rng.pick(GROUND_JUMPABLE_OBSTACLES) ?? ObstacleType.ROCK;
        rowObstacles.push(
          createObstacleInstance(`obs_${++this.uidCounter}`, obsType, blockLane, rowZ),
        );
      }
      // Em corredores de apenas 1 faixa não geramos obstáculos sólidos para impedir encurralamento

      obstaclesOut.push(...rowObstacles);
      if (rowObstacles.length > 0) {
        lastTunnelRow = rowObstacles;
        this.lastObstacleZ = rowZ;
      }

      const blockedSet = new Set(rowObstacles.map((o) => o.lane));
      const cleanAllowed = allowed.filter((l) => !blockedSet.has(l));
      const guideLane = cleanAllowed[0] ?? allowed[0];

      if (
        r === 1 &&
        tunnel.segmentIndexInTunnel >= 1 &&
        segmentIdx - this.lastAbilitySegmentIdx >= this.nextAbilityPickupCooldownSegments
      ) {
        const abilityId =
          TRACK_PICKUP_ABILITY_IDS[this.abilityPickupCycleIndex % TRACK_PICKUP_ABILITY_IDS.length];
        this.abilityPickupCycleIndex += 1;
        this.lastAbilitySegmentIdx = segmentIdx;
        this.nextAbilityPickupCooldownSegments = this.rng.int(3, 5);
        collectiblesOut.push(
          createCollectibleInstance(
            `ability_${++this.uidCounter}`,
            CollectibleType.ABILITY_PICKUP,
            guideLane,
            rowZ + 3.2,
            COORDINATE_SYSTEM.floorHeight + 0.95,
            undefined,
            abilityId,
          ),
        );
      } else {
        for (let c = 0; c < 2; c++) {
          collectiblesOut.push(
            createCollectibleInstance(
              `col_${++this.uidCounter}`,
              c === 1 && this.rng.next() < profile.rareCrystalChance * 0.65
                ? CollectibleType.RARE_CRYSTAL
                : CollectibleType.COMMON_CRYSTAL,
              guideLane,
              rowZ + 4.0 - c * 2.4,
              COORDINATE_SYSTEM.floorHeight + (r === 0 && tunnel.hasLowBeams ? 0.48 : 0.74),
            ),
          );
        }
      }
    }

    this.lastRowObstacles = lastTunnelRow;
  }

  private trySpawnSecretLetterForRow(
    rowZ: number,
    rowObstacles: readonly ObstacleInstance[],
    collectiblesOut: CollectibleInstance[],
    themeId: EnvironmentThemeId,
    distanceMeters: number,
    streak: number,
    baseY = COORDINATE_SYSTEM.floorHeight,
  ): boolean {
    if (!this.wordCollection) return false;
    const occupiedMap = new Map<LaneIndex, ObstacleInstance>();
    for (const obs of rowObstacles) {
      occupiedMap.set(obs.lane, obs);
    }
    const openLanes = ALL_LANES.filter((l) => !occupiedMap.has(l));
    if (openLanes.length === 0) return false;

    // Prioriza pistas laterais mais estratégicas em vez do centro óbvio quando disponíveis
    const lateralOpen = openLanes.filter((l) => l !== LaneIndex.CENTER);
    const chosenLane =
      (lateralOpen.length > 0 && this.rng.next() < 0.78
        ? this.rng.pick(lateralOpen)
        : this.rng.pick(openLanes)) ?? LaneIndex.CENTER;

    const activeObjective = this.wordCollection.getActiveObjective();
    if (!activeObjective || activeObjective.completed) return false;

    const nextCollectibleId = `letter_${++this.uidCounter}`;
    const picked = this.wordCollection.tryPickSpawnLetter(this.rng, {
      currentBiome: themeId,
      distanceMeters,
      streak,
      registerInFlight: true,
      expectedObjectiveId: activeObjective.objectiveId,
      expectedSnakeId: activeObjective.snakeId,
      collectibleId: nextCollectibleId,
    });
    if (!picked) return false;
    const heightOffset =
      this.rng.next() < 0.34
        ? baseY + SECRET_LETTER_BALANCE.elevatedJumpHeightY
        : baseY + SECRET_LETTER_BALANCE.normalHeightY;

    collectiblesOut.push(
      createCollectibleInstance(
        nextCollectibleId,
        CollectibleType.SECRET_LETTER,
        chosenLane,
        rowZ - 1.5,
        heightOffset,
        picked,
      ),
    );
    return true;
  }

  private trySpawnAbilityPickupForRow(
    rowZ: number,
    rowObstacles: readonly ObstacleInstance[],
    collectiblesOut: CollectibleInstance[],
  ): boolean {
    const occupiedMap = new Map<LaneIndex, ObstacleInstance>();
    for (const obs of rowObstacles) {
      occupiedMap.set(obs.lane, obs);
    }
    const openLanes = ALL_LANES.filter((l) => !occupiedMap.has(l));
    if (openLanes.length === 0) return false;

    const chosenLane = this.rng.pick(openLanes) ?? LaneIndex.CENTER;
    const abilityId =
      TRACK_PICKUP_ABILITY_IDS[this.abilityPickupCycleIndex % TRACK_PICKUP_ABILITY_IDS.length];
    this.abilityPickupCycleIndex += 1;

    collectiblesOut.push(
      createCollectibleInstance(
        `ability_${++this.uidCounter}`,
        CollectibleType.ABILITY_PICKUP,
        chosenLane,
        rowZ - 2.0,
        0.95,
        undefined,
        abilityId,
      ),
    );
    return true;
  }

  private buildCandidateRow(
    rowZ: number,
    biomeObstacles: readonly ObstacleType[],
    profile: ReturnType<ObstacleDifficultyManager['evaluate']>,
    isSafeOpening: boolean,
    isSharpCurve: boolean,
  ): ObstacleInstance[] {
    const rowObstacles: ObstacleInstance[] = [];
    const shuffledLanes = [...ALL_LANES];

    for (let i = shuffledLanes.length - 1; i > 0; i--) {
      const j = this.rng.int(0, i);
      const tmp = shuffledLanes[i];
      shuffledLanes[i] = shuffledLanes[j];
      shuffledLanes[j] = tmp;
    }

    const blockCount =
      isSafeOpening || isSharpCurve
        ? 1
        : profile.maxBlockedLanes === 2 && this.rng.next() < profile.multiLaneChance
          ? 2
          : 1;

    const guaranteedOpenLane = isSafeOpening ? LaneIndex.CENTER : shuffledLanes[0];

    for (let i = 0; i < shuffledLanes.length && rowObstacles.length < blockCount; i++) {
      const lane = shuffledLanes[i];
      if (lane === guaranteedOpenLane) continue;

      let chosenType: ObstacleType;
      if (isSafeOpening) {
        chosenType = this.rng.pick([ObstacleType.ROCK, ObstacleType.LOG]) ?? ObstacleType.ROCK;
      } else if (i === 1 && profile.allowCombinedSequences && !isSharpCurve && this.rng.next() < 0.36) {
        const biomeHard = biomeObstacles.filter((t) => FULL_BLOCK_OBSTACLES.includes(t));
        const pool = biomeHard.length > 0 ? biomeHard : FULL_BLOCK_OBSTACLES;
        chosenType = this.rng.pick(pool) ?? ObstacleType.SIDE_BARRIER;
      } else {
        const biomePassable = biomeObstacles.filter((t) =>
          JUMPABLE_OR_SLIDEABLE_OBSTACLES.includes(t),
        );
        const pool =
          biomePassable.length > 0 && this.rng.next() < 0.72
            ? biomePassable
            : JUMPABLE_OR_SLIDEABLE_OBSTACLES;
        chosenType = this.rng.pick(pool) ?? ObstacleType.ROCK;
      }

      rowObstacles.push(
        createObstacleInstance(`obs_${++this.uidCounter}`, chosenType, lane, rowZ),
      );
    }

    const validation = verifyRowSolvable(rowObstacles);
    if (!validation.hasValidRoute && rowObstacles.length > 0) {
      rowObstacles.pop();
    }

    return rowObstacles;
  }

  private generateCollectiblesForRow(
    rowZ: number,
    rowObstacles: readonly ObstacleInstance[],
    profile: DifficultyProfile,
    collectiblesOut: CollectibleInstance[],
  ): void {
    const occupiedMap = new Map<LaneIndex, ObstacleInstance>();
    for (const obs of rowObstacles) {
      occupiedMap.set(obs.lane, obs);
    }

    const jumpableObs = rowObstacles.find((o) => OBSTACLE_SPECS[o.type].jumpable);
    if (jumpableObs && this.rng.next() < profile.rareCrystalChance) {
      const rare = this.rng.next() < profile.rareCrystalChance;
      collectiblesOut.push(
        createCollectibleInstance(
          `col_${++this.uidCounter}`,
          rare ? CollectibleType.RARE_CRYSTAL : CollectibleType.COMMON_CRYSTAL,
          jumpableObs.lane,
          rowZ,
          2.15,
        ),
      );
      return;
    }

    const openLanes = ALL_LANES.filter((l) => !occupiedMap.has(l));
    if (openLanes.length === 0) return;

    const chosenLane = this.rng.pick(openLanes) ?? LaneIndex.CENTER;
    const trailCount = this.rng.int(2, 3);
    for (let k = 0; k < trailCount; k++) {
      const zPos = rowZ + 2.5 - k * 2.5;
      const isRare = k === trailCount - 1 && this.rng.next() < profile.rareCrystalChance * 0.65;
      collectiblesOut.push(
        createCollectibleInstance(
          `col_${++this.uidCounter}`,
          isRare ? CollectibleType.RARE_CRYSTAL : CollectibleType.COMMON_CRYSTAL,
          chosenLane,
          zPos,
          COORDINATE_SYSTEM.floorHeight + 0.78,
        ),
      );
    }
  }
}
