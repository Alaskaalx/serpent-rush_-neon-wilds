import { COORDINATE_SYSTEM, LaneIndex, getLaneX } from '../config/gameConfig';
import {
  getObstacleWorldHitbox,
  OBSTACLE_SPECS,
  ObstacleType,
  type ObstacleInstance,
} from './Obstacle';
import {
  findSegmentAtDistance,
  samplePlatformStructureAt,
  sampleTrackSurfaceState,
  sampleTunnelConstraints,
} from './TrackPath';
import type { ActiveTrackSegment } from './TrackSegment';
import { aabbIntersects, clamp, damp, type AABB } from '../utils/math';
import type { EnemyBehaviorState } from './EnemyBehaviorState';

export type FrontalAdversaryType =
  | 'CHARGER_BEAST'
  | 'IRON_RAM'
  | 'VENOM_VIPER'
  | 'ABYSSAL_KNIGHT';

export type FrontalAdversaryPhase =
  | 'INACTIVE'
  | 'SPAWNED_DISTANT'
  | 'OBSERVING'
  | 'DECIDING_HESITATION'
  | 'CHARGING'
  | 'RECOVERING'
  | 'RETREATING'
  | 'PASSED'
  | 'HIT';

export type FrontalEventMode = 'SOLO_HUNTER' | 'CORNER_PRESSURE';

export interface FrontalAdversarySpec {
  readonly type: FrontalAdversaryType;
  readonly name: string;
  readonly primaryColor: number;
  readonly accentColor: number;
  readonly eyeColor: number;
  readonly chargeSpeed: number;
  readonly jumpClearHeight: number;
}

export const FRONTAL_ADVERSARY_CATALOG: Record<FrontalAdversaryType, FrontalAdversarySpec> = {
  CHARGER_BEAST: {
    type: 'CHARGER_BEAST',
    name: 'Fera Investidora',
    primaryColor: 0x991b1b,
    accentColor: 0xf59e0b,
    eyeColor: 0xfef08a,
    chargeSpeed: 13.5,
    jumpClearHeight: 2.75,
  },
  IRON_RAM: {
    type: 'IRON_RAM',
    name: 'Aríete Cibernético',
    primaryColor: 0x334155,
    accentColor: 0x06b6d4,
    eyeColor: 0xf43f5e,
    chargeSpeed: 15.0,
    jumpClearHeight: 2.72,
  },
  VENOM_VIPER: {
    type: 'VENOM_VIPER',
    name: 'Víbora Frontal',
    primaryColor: 0x166534,
    accentColor: 0xa3e635,
    eyeColor: 0xfacc15,
    chargeSpeed: 14.5,
    jumpClearHeight: 2.65,
  },
  ABYSSAL_KNIGHT: {
    type: 'ABYSSAL_KNIGHT',
    name: 'Sentinela Abissal',
    primaryColor: 0x312e81,
    accentColor: 0xc084fc,
    eyeColor: 0x22d3ee,
    chargeSpeed: 15.8,
    jumpClearHeight: 2.85,
  },
};

const ADVERSARY_ROTATION: readonly FrontalAdversaryType[] = [
  'CHARGER_BEAST',
  'IRON_RAM',
  'VENOM_VIPER',
  'ABYSSAL_KNIGHT',
];

export interface FrontalAdversarySnapshot {
  readonly active: boolean;
  readonly phase: FrontalAdversaryPhase;
  readonly behaviorState: EnemyBehaviorState;
  readonly type: FrontalAdversaryType;
  readonly name: string;
  readonly eventMode: FrontalEventMode;
  readonly distanceAheadMeters: number;
  readonly lane: LaneIndex;
  readonly targetLane: LaneIndex;
  readonly laneX: number;
  readonly currentY: number;
  readonly surfaceSlopeRad: number;
  readonly hesitationProgress: number;
  readonly retreatProgress: number;
  readonly shieldRecoil: boolean;
  readonly warningSide: 'LEFT' | 'CENTER' | 'RIGHT';
}

export interface FrontalAdversaryEvents {
  readonly spawned: FrontalAdversaryType | null;
  readonly hesitationStarted: FrontalAdversaryType | null;
  readonly chargeStarted: { type: FrontalAdversaryType; lane: LaneIndex } | null;
  readonly dodgedCleanly: {
    type: FrontalAdversaryType;
    rewardCrystals: number;
    wasLastMomentDodge: boolean;
  } | null;
  readonly hitPlayer: boolean;
  readonly repositionStarted?: boolean;
  readonly recoverStarted?: boolean;
  readonly retreatStarted?: boolean;
}

export interface SpatialValidationResult {
  readonly valid: boolean;
  readonly floorY: number;
  readonly slopeRad: number;
  readonly onRamp: boolean;
  readonly onPlatform: boolean;
  readonly inTunnel: boolean;
  readonly allowedLanes: readonly LaneIndex[];
  readonly blockedReason:
    | 'NONE'
    | 'TRACK_BOUNDS'
    | 'TUNNEL_WALL'
    | 'STRUCTURE_WALL_OR_UNDERSIDE'
    | 'UNREACHABLE_HEIGHT_STEP'
    | 'SOLID_OBSTACLE';
}

const ALL_LANES: readonly LaneIndex[] = [LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT];

const ADVERSARY_HALF_WIDTH = 0.72;
const ADVERSARY_HEIGHT = 2.45;
const ADVERSARY_HALF_DEPTH = 0.9;
const MAX_WALKABLE_STEP_UP = 0.68;
const MIN_TELEGRAPH_SECONDS = 0.52;
const RECOVER_DURATION_SECONDS = 0.45;
const RETREAT_DURATION_SECONDS = 0.58;

function laneFromX(x: number): LaneIndex {
  if (Math.abs(x - getLaneX(LaneIndex.LEFT)) <= Math.abs(x - getLaneX(LaneIndex.CENTER))) {
    return LaneIndex.LEFT;
  }
  if (Math.abs(x - getLaneX(LaneIndex.RIGHT)) < Math.abs(x - getLaneX(LaneIndex.CENTER))) {
    return LaneIndex.RIGHT;
  }
  return LaneIndex.CENTER;
}

export class FrontalAdversaryManager {
  private phase: FrontalAdversaryPhase = 'INACTIVE';
  private behaviorState: EnemyBehaviorState = 'IDLE';
  private type: FrontalAdversaryType = 'CHARGER_BEAST';
  private eventMode: FrontalEventMode = 'SOLO_HUNTER';
  private adversaryS = 0;
  private currentLane: LaneIndex = LaneIndex.CENTER;
  private targetLane: LaneIndex = LaneIndex.CENTER;
  private currentLaneX = 0;
  private currentY = COORDINATE_SYSTEM.floorHeight;
  private surfaceSlopeRad = 0;
  private hesitationTimer = 0;
  private readonly hesitationDuration = 0.8;
  private recoverTimer = 0;
  private retreatTimer = 0;
  private shieldRecoil = false;
  private attackHitResolved = false;
  private dodgeAwardedThisEncounter = false;
  private nextSpawnDistance = 150;
  private spawnCounter = 0;
  private spawnInitialDistAhead = 88;
  private wasInDangerInTargetLane = false;

  reset(): void {
    this.phase = 'INACTIVE';
    this.behaviorState = 'IDLE';
    this.type = 'CHARGER_BEAST';
    this.eventMode = 'SOLO_HUNTER';
    this.adversaryS = 0;
    this.currentLane = LaneIndex.CENTER;
    this.targetLane = LaneIndex.CENTER;
    this.currentLaneX = 0;
    this.currentY = COORDINATE_SYSTEM.floorHeight;
    this.surfaceSlopeRad = 0;
    this.hesitationTimer = 0;
    this.recoverTimer = 0;
    this.retreatTimer = 0;
    this.shieldRecoil = false;
    this.attackHitResolved = false;
    this.dodgeAwardedThisEncounter = false;
    this.nextSpawnDistance = 150;
    this.spawnCounter = 0;
    this.wasInDangerInTargetLane = false;
  }

  isActive(): boolean {
    return this.phase !== 'INACTIVE' && this.phase !== 'PASSED' && this.phase !== 'HIT';
  }

  getPhase(): FrontalAdversaryPhase {
    return this.phase;
  }

  getBehaviorState(): EnemyBehaviorState {
    return this.behaviorState;
  }

  /**
   * Called when the player's Shield / Guard absorbs this enemy's strike.
   * Transitions the adversary into a visible recoil (RECOVER -> RETREAT -> EVENT_COMPLETE)
   * instead of vanishing instantaneously, while locking out duplicate hits.
   */
  onShieldBlocked(): void {
    if (this.phase === 'INACTIVE' || this.phase === 'PASSED') return;
    this.attackHitResolved = true;
    this.dodgeAwardedThisEncounter = true;
    this.shieldRecoil = true;
    this.phase = 'RECOVERING';
    this.behaviorState = 'RECOVER';
    this.recoverTimer = 0.55;
    this.retreatTimer = RETREAT_DURATION_SECONDS;
  }

  getCurrentType(): FrontalAdversaryType {
    return this.type;
  }

  getDistanceS(): number {
    return this.adversaryS;
  }

  getLaneX(): number {
    return this.currentLaneX;
  }

  getCurrentY(): number {
    return this.currentY;
  }

  getSurfaceSlopeRad(): number {
    return this.surfaceSlopeRad;
  }

  getLane(): LaneIndex {
    return this.currentLane;
  }

  getTargetLane(): LaneIndex {
    return this.targetLane;
  }

  getWorldHitbox(): AABB {
    return {
      minX: this.currentLaneX - ADVERSARY_HALF_WIDTH,
      maxX: this.currentLaneX + ADVERSARY_HALF_WIDTH,
      minY: this.currentY,
      maxY: this.currentY + ADVERSARY_HEIGHT,
      minZ: -this.adversaryS - ADVERSARY_HALF_DEPTH,
      maxZ: -this.adversaryS + ADVERSARY_HALF_DEPTH,
    };
  }

  getHesitationProgress(): number {
    if (this.phase !== 'DECIDING_HESITATION') return this.phase === 'CHARGING' ? 1 : 0;
    return clamp(1 - this.hesitationTimer / this.hesitationDuration, 0, 1);
  }

  getRetreatProgress(): number {
    if (this.phase !== 'RETREATING') return this.phase === 'PASSED' ? 1 : 0;
    return clamp(1 - this.retreatTimer / RETREAT_DURATION_SECONDS, 0, 1);
  }

  /**
   * Consulta centralizada de colisão e navegabilidade do volume físico real do inimigo frontal:
   * 1. Limites da pista e paredes de túnel
   * 2. Paredes laterais, pilares e parte inferior de plataformas elevadas (nunca entra por baixo)
   * 3. Acesso a plataformas exclusivamente via rampa válida (sem salto vertical irreal)
   * 4. Obstáculos sólidos, barreiras e pilares na faixa/volume ocupado
   */
  evaluateSpatialPosition(
    distanceS: number,
    candidateX: number,
    referenceY: number,
    segments: readonly ActiveTrackSegment[],
    obstacles: readonly ObstacleInstance[],
    options?: {
      readonly checkObstacles?: boolean;
      readonly forwardMargin?: number;
      readonly allowAnyJumpable?: boolean;
    },
  ): SpatialValidationResult {
    const checkObstacles = options?.checkObstacles ?? true;
    const forwardMargin = options?.forwardMargin ?? ADVERSARY_HALF_DEPTH;
    const allowAnyJumpable = options?.allowAnyJumpable ?? false;

    const maxTrackX = COORDINATE_SYSTEM.trackWidth * 0.5 - ADVERSARY_HALF_WIDTH - 0.15;
    if (Math.abs(candidateX) > maxTrackX) {
      return {
        valid: false,
        floorY: referenceY,
        slopeRad: 0,
        onRamp: false,
        onPlatform: false,
        inTunnel: false,
        allowedLanes: ALL_LANES,
        blockedReason: 'TRACK_BOUNDS',
      };
    }

    const tunnel =
      segments.length > 0
        ? sampleTunnelConstraints(segments, distanceS)
        : { inTunnel: false, allowedLanes: ALL_LANES };

    if (tunnel.inTunnel && tunnel.allowedLanes.length > 0) {
      const minAllowedX = getLaneX(Math.min(...tunnel.allowedLanes)) - 0.45;
      const maxAllowedX = getLaneX(Math.max(...tunnel.allowedLanes)) + 0.45;
      if (candidateX < minAllowedX || candidateX > maxAllowedX) {
        return {
          valid: false,
          floorY: referenceY,
          slopeRad: 0,
          onRamp: false,
          onPlatform: false,
          inTunnel: true,
          allowedLanes: tunnel.allowedLanes,
          blockedReason: 'TUNNEL_WALL',
        };
      }
    }

    let floorY: number = COORDINATE_SYSTEM.floorHeight;
    let slopeRad = 0;
    let onRamp = false;
    let onPlatform = false;

    if (segments.length > 0) {
      // 1. Checa colisão do volume completo contra paredes laterais, pilares e parte inferior de plataformas
      const struct = samplePlatformStructureAt(
        segments,
        distanceS,
        candidateX,
        referenceY,
        ADVERSARY_HALF_WIDTH,
      );
      if (struct.blockedByStructureWallOrUnderside) {
        return {
          valid: false,
          floorY: referenceY,
          slopeRad: 0,
          onRamp: struct.onRampZone,
          onPlatform: false,
          inTunnel: tunnel.inTunnel,
          allowedLanes: tunnel.allowedLanes,
          blockedReason: 'STRUCTURE_WALL_OR_UNDERSIDE',
        };
      }

      // 2. Amostra a superfície real caminhável no centro do inimigo
      const surf = sampleTrackSurfaceState(segments, distanceS, candidateX, referenceY + MAX_WALKABLE_STEP_UP);
      floorY = surf.floorY;
      slopeRad = surf.surfaceSlopeRad;
      onRamp = surf.onRamp;
      onPlatform = surf.onPlatform;

      // 3. Impede subida vertical direta (sem rampa) para cima de plataformas ou degraus > MAX_WALKABLE_STEP_UP
      if (Number.isFinite(referenceY) && floorY - referenceY > MAX_WALKABLE_STEP_UP) {
        return {
          valid: false,
          floorY: referenceY,
          slopeRad: 0,
          onRamp,
          onPlatform: false,
          inTunnel: tunnel.inTunnel,
          allowedLanes: tunnel.allowedLanes,
          blockedReason: 'UNREACHABLE_HEIGHT_STEP',
        };
      }

      // 4. Se o inimigo já está sobre o deck elevado, impede atravessar lateralmente para o vazio caso haja
      // parede lateral/desnível brusco quando não é rampa de descida (evita queda irreal de lado da ponte)
      if (
        Number.isFinite(referenceY) &&
        referenceY > COORDINATE_SYSTEM.floorHeight + 0.9 &&
        !onPlatform &&
        !onRamp &&
        struct.hasPlatformAtS &&
        struct.onFlatDeckZone
      ) {
        return {
          valid: false,
          floorY: referenceY,
          slopeRad: 0,
          onRamp: false,
          onPlatform: true,
          inTunnel: tunnel.inTunnel,
          allowedLanes: tunnel.allowedLanes,
          blockedReason: 'STRUCTURE_WALL_OR_UNDERSIDE',
        };
      }
    }

    if (checkObstacles && obstacles.length > 0) {
      const probeBox: AABB = {
        minX: candidateX - ADVERSARY_HALF_WIDTH,
        maxX: candidateX + ADVERSARY_HALF_WIDTH,
        minY: floorY + 0.05,
        maxY: floorY + ADVERSARY_HEIGHT,
        minZ: -distanceS - forwardMargin,
        maxZ: -distanceS + forwardMargin,
      };
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        if (!obs.active || obs.type === ObstacleType.GAP) continue;
        if (allowAnyJumpable && OBSTACLE_SPECS[obs.type].jumpable) continue;
        if (Math.abs(obs.x - candidateX) > 2.2) continue;
        const obsBox = getObstacleWorldHitbox(obs);
        if (aabbIntersects(probeBox, obsBox)) {
          return {
            valid: false,
            floorY,
            slopeRad,
            onRamp,
            onPlatform,
            inTunnel: tunnel.inTunnel,
            allowedLanes: tunnel.allowedLanes,
            blockedReason: 'SOLID_OBSTACLE',
          };
        }
      }
    }

    return {
      valid: true,
      floorY,
      slopeRad,
      onRamp,
      onPlatform,
      inTunnel: tunnel.inTunnel,
      allowedLanes: tunnel.allowedLanes,
      blockedReason: 'NONE',
    };
  }

  /**
   * Verifica de forma contínua se a transição lateral entre `fromX` e `toX` está fisicamente livre
   * de construções, paredes de plataforma, pilares, túneis e obstáculos sólidos (nunca atravessa nem teleporta).
   */
  canTransitionLaterally(
    fromX: number,
    toX: number,
    distanceS: number,
    currentY: number,
    segments: readonly ActiveTrackSegment[],
    obstacles: readonly ObstacleInstance[],
  ): boolean {
    const deltaX = toX - fromX;
    if (Math.abs(deltaX) < 0.02) return true;

    const lateralSamples = Math.max(2, Math.ceil(Math.abs(deltaX) / 0.45));
    // Verifica também a profundidade imediata à frente no deslocamento (-S) para não entrar na quina de uma estrutura
    const longitudinalOffsets = [0, -1.2, -2.4];

    for (let li = 0; li < longitudinalOffsets.length; li++) {
      const checkS = Math.max(0, distanceS + longitudinalOffsets[li]);
      let trackingY = currentY;
      for (let si = 1; si <= lateralSamples; si++) {
        const x = fromX + (deltaX * si) / lateralSamples;
        const res = this.evaluateSpatialPosition(checkS, x, trackingY, segments, obstacles, {
          checkObstacles: true,
          forwardMargin: 0.95,
          allowAnyJumpable: false,
        });
        if (!res.valid) {
          return false;
        }
        trackingY = res.floorY;
      }
    }
    return true;
  }

  /**
   * Verifica se uma faixa oferece acesso físico válido por rampa ao aproximar-se de uma plataforma
   * (no sentido real do inimigo frontal, -S).
   */
  hasValidRampAccessAhead(
    lane: LaneIndex,
    fromS: number,
    currentY: number,
    segments: readonly ActiveTrackSegment[],
    obstacles: readonly ObstacleInstance[],
  ): boolean {
    if (segments.length === 0) return false;
    const lx = getLaneX(lane);
    let simY = currentY;
    let sawRamp = false;

    // Simula a aproximação em passos de 1.0m ao longo de 16m à frente do inimigo (-S)
    for (let step = 1; step <= 16; step++) {
      const checkS = Math.max(0, fromS - step);
      const res = this.evaluateSpatialPosition(checkS, lx, simY, segments, obstacles, {
        checkObstacles: true,
        forwardMargin: 0.75,
        allowAnyJumpable: true,
      });
      if (!res.valid) return false;
      if (res.onRamp) sawRamp = true;
      simY = res.floorY;
    }
    return sawRamp;
  }

  private isSpawnPathCompatible(
    playerDistanceS: number,
    ahead: number,
    segments: readonly ActiveTrackSegment[],
    obstacles: readonly ObstacleInstance[],
  ): boolean {
    if (segments.length === 0) return true;
    const spawnS = playerDistanceS + ahead;
    const crossMidS = playerDistanceS + ahead * 0.45;

    for (const checkS of [crossMidS, spawnS]) {
      const tunnel = sampleTunnelConstraints(segments, checkS);
      if (tunnel.inTunnel && tunnel.allowedLanes.length < 3) {
        return false;
      }
      const seg = findSegmentAtDistance(segments, checkS);
      if (seg && Math.abs(seg.path.curveAngleRad) >= 0.16 && tunnel.inTunnel) {
        return false;
      }
    }

    // Garante pelo menos 2 faixas desobstruídas no ponto de surgimento
    const blockedAtSpawn = new Set<LaneIndex>();
    for (const obs of obstacles) {
      if (!obs.active) continue;
      if (Math.abs(Math.abs(obs.z) - spawnS) <= 6) {
        blockedAtSpawn.add(obs.lane);
      }
    }
    return blockedAtSpawn.size < 3;
  }

  spawnEncounter(
    playerDistanceS: number,
    playerLane: LaneIndex,
    options?: {
      type?: FrontalAdversaryType;
      mode?: FrontalEventMode;
      initialLane?: LaneIndex;
      distanceAhead?: number;
      segments?: readonly ActiveTrackSegment[];
      obstacles?: readonly ObstacleInstance[];
    },
  ): void {
    const chosenType = options?.type ?? ADVERSARY_ROTATION[this.spawnCounter % ADVERSARY_ROTATION.length];
    this.spawnCounter += 1;
    this.type = chosenType;
    this.eventMode =
      options?.mode ?? (this.spawnCounter % 2 === 0 ? 'CORNER_PRESSURE' : 'SOLO_HUNTER');
    const ahead = options?.distanceAhead ?? 88;
    this.spawnInitialDistAhead = ahead;
    this.adversaryS = playerDistanceS + ahead;
    const segs = options?.segments ?? [];
    const obstacles = options?.obstacles ?? [];

    const tunnelAtSpawn = segs.length > 0 ? sampleTunnelConstraints(segs, this.adversaryS) : null;
    const allowedAtSpawn = tunnelAtSpawn ? tunnelAtSpawn.allowedLanes : ALL_LANES;

    let startLane = options?.initialLane ?? playerLane;
    if (!allowedAtSpawn.includes(startLane)) {
      startLane = allowedAtSpawn[0] ?? LaneIndex.CENTER;
    }

    const startSurface =
      segs.length > 0
        ? sampleTrackSurfaceState(segs, this.adversaryS, getLaneX(startLane), Infinity)
        : null;
    let resolvedY = startSurface ? startSurface.floorY : COORDINATE_SYSTEM.floorHeight;
    let resolvedSlope = startSurface ? startSurface.surfaceSlopeRad : 0;

    const initCheck = this.evaluateSpatialPosition(
      this.adversaryS,
      getLaneX(startLane),
      resolvedY,
      segs,
      obstacles,
      { checkObstacles: true, forwardMargin: 2.8 },
    );

    if (!initCheck.valid) {
      const clearAlt = allowedAtSpawn.find((l) => {
        const s =
          segs.length > 0
            ? sampleTrackSurfaceState(segs, this.adversaryS, getLaneX(l), Infinity)
            : null;
        const y = s ? s.floorY : COORDINATE_SYSTEM.floorHeight;
        return this.evaluateSpatialPosition(this.adversaryS, getLaneX(l), y, segs, obstacles, {
          checkObstacles: true,
          forwardMargin: 2.8,
        }).valid;
      });
      if (clearAlt !== undefined) {
        startLane = clearAlt;
        const altSurf =
          segs.length > 0
            ? sampleTrackSurfaceState(segs, this.adversaryS, getLaneX(startLane), Infinity)
            : null;
        resolvedY = altSurf ? altSurf.floorY : COORDINATE_SYSTEM.floorHeight;
        resolvedSlope = altSurf ? altSurf.surfaceSlopeRad : 0;
      }
    }

    this.currentLane = startLane;
    this.targetLane = startLane;
    this.currentLaneX = getLaneX(startLane);
    this.currentY = resolvedY;
    this.surfaceSlopeRad = resolvedSlope;
    this.hesitationTimer = this.hesitationDuration;
    this.recoverTimer = 0;
    this.retreatTimer = 0;
    this.shieldRecoil = false;
    this.attackHitResolved = false;
    this.dodgeAwardedThisEncounter = false;
    this.wasInDangerInTargetLane = false;
    this.phase = 'SPAWNED_DISTANT';
    this.behaviorState = 'DETECT_PLAYER';
  }

  /**
   * Avalia obstáculos, plataformas, paredes, túneis e rampas no corredor do encontro:
   * - Nunca fecha a única pista de fuga do jogador
   * - Nunca ordena mudança lateral para faixa bloqueada por construção/plataforma/obstáculo
   * - Prefere rotas fisicamente acessíveis (incluindo rampas válidas quando conectam à plataforma)
   */
  chooseTacticalLane(
    playerLane: LaneIndex,
    obstacles: readonly ObstacleInstance[],
    crossS: number,
    segments: readonly ActiveTrackSegment[] = [],
  ): LaneIndex {
    const tunnelAtCross = segments.length > 0 ? sampleTunnelConstraints(segments, crossS) : null;
    const allowedLanes = tunnelAtCross ? tunnelAtCross.allowedLanes : ALL_LANES;

    const blockedByObstacle = new Set<LaneIndex>();
    const corridorMinS = crossS - 13;
    const corridorMaxS = Math.max(
      crossS + 13,
      this.isActive() ? this.adversaryS + 14 : crossS + 13,
    );
    for (const obs of obstacles) {
      if (!obs.active) continue;
      if (obs.type === ObstacleType.GAP) continue;
      const obsS = Math.abs(obs.z);
      if (obsS >= corridorMinS && obsS <= corridorMaxS) {
        blockedByObstacle.add(obs.lane);
      }
    }

    const openLanes = allowedLanes.filter((l) => !blockedByObstacle.has(l));

    // Filtra apenas faixas fisicamente alcançáveis sem atravessar construções/plataformas/paredes
    const reachableLanes = this.isActive()
      ? openLanes.filter(
          (l) =>
            l === this.currentLane ||
            this.canTransitionLaterally(
              this.currentLaneX,
              getLaneX(l),
              this.adversaryS,
              this.currentY,
              segments,
              obstacles,
            ),
        )
      : openLanes;

    const candidatePool = reachableLanes.length > 0 ? reachableLanes : openLanes;

    if (openLanes.length <= 1) {
      const safeKeep = openLanes[0] ?? allowedLanes[0] ?? LaneIndex.CENTER;
      const fallbackBlock = allowedLanes.find(
        (l) =>
          l !== safeKeep &&
          (!this.isActive() ||
            l === this.currentLane ||
            this.canTransitionLaterally(
              this.currentLaneX,
              getLaneX(l),
              this.adversaryS,
              this.currentY,
              segments,
              obstacles,
            )),
      );
      return fallbackBlock ?? (this.isActive() ? this.currentLane : safeKeep);
    }

    if (candidatePool.includes(playerLane)) {
      return playerLane;
    }

    // Se existe uma faixa com rampa válida alinhada ao trajeto, prioriza-a antes de desistir
    if (this.isActive() && segments.length > 0) {
      const rampLane = candidatePool.find((l) =>
        this.hasValidRampAccessAhead(l, this.adversaryS, this.currentY, segments, obstacles),
      );
      if (rampLane !== undefined) {
        return rampLane;
      }
    }

    if (candidatePool.includes(this.currentLane)) {
      return this.currentLane;
    }
    return candidatePool[0] ?? this.currentLane;
  }

  private findAccessibleBypassLane(
    blockedLane: LaneIndex,
    distanceS: number,
    currentY: number,
    segments: readonly ActiveTrackSegment[],
    obstacles: readonly ObstacleInstance[],
  ): LaneIndex | null {
    const ordered = ALL_LANES.filter((l) => l !== blockedLane).sort(
      (a, b) => Math.abs(getLaneX(a) - this.currentLaneX) - Math.abs(getLaneX(b) - this.currentLaneX),
    );
    for (const lane of ordered) {
      const targetX = getLaneX(lane);
      if (!this.canTransitionLaterally(this.currentLaneX, targetX, distanceS, currentY, segments, obstacles)) {
        continue;
      }
      const aheadCheck = this.evaluateSpatialPosition(
        Math.max(0, distanceS - 2.4),
        targetX,
        currentY,
        segments,
        obstacles,
        { checkObstacles: true, forwardMargin: 1.0, allowAnyJumpable: true },
      );
      if (aheadCheck.valid) {
        return lane;
      }
    }
    return null;
  }

  update(
    dt: number,
    playerDistanceS: number,
    playerLane: LaneIndex,
    playerY: number,
    playerSpeed: number,
    obstacles: readonly ObstacleInstance[],
    isPlayerInvulnerable: boolean,
    hasJumpBooster = false,
    segments: readonly ActiveTrackSegment[] = [],
    playerSpatial?: {
      readonly playerHitbox?: AABB;
      readonly playerX?: number;
    },
  ): FrontalAdversaryEvents {
    let spawned: FrontalAdversaryType | null = null;
    let hesitationStarted: FrontalAdversaryType | null = null;
    let chargeStarted: { type: FrontalAdversaryType; lane: LaneIndex } | null = null;
    let dodgedCleanly: FrontalAdversaryEvents['dodgedCleanly'] = null;
    let hitPlayer = false;
    let repositionStarted = false;
    let recoverStarted = false;
    let retreatStarted = false;

    if (!this.isActive()) {
      if (playerDistanceS >= this.nextSpawnDistance) {
        if (this.isSpawnPathCompatible(playerDistanceS, 88, segments, obstacles)) {
          this.spawnEncounter(playerDistanceS, playerLane, {
            segments,
            obstacles,
          });
          spawned = this.type;
          this.nextSpawnDistance = playerDistanceS + 235;
        } else {
          // Adia levemente o spawn até sair de túnel estreito ou curva cega
          this.nextSpawnDistance = playerDistanceS + 26;
        }
      }
      return {
        spawned,
        hesitationStarted,
        chargeStarted,
        dodgedCleanly,
        hitPlayer,
        repositionStarted,
        recoverStarted,
        retreatStarted,
      };
    }

    const spec = FRONTAL_ADVERSARY_CATALOG[this.type];

    // Estados pós-ataque: RECOVER (recuo/desaceleração) -> RETREAT (saída limpa) -> EVENT_COMPLETE
    if (this.phase === 'RECOVERING') {
      this.behaviorState = 'RECOVER';
      this.recoverTimer = Math.max(0, this.recoverTimer - dt);
      if (this.shieldRecoil) {
        // Recuo físico curto em +S quando bloqueado pelo Escudo
        const recoilS = this.adversaryS + 4.5 * dt;
        const recoilCheck = this.evaluateSpatialPosition(
          recoilS,
          this.currentLaneX,
          this.currentY,
          segments,
          obstacles,
          { checkObstacles: false },
        );
        if (recoilCheck.valid) {
          this.adversaryS = recoilS;
          this.currentY = recoilCheck.floorY;
          this.surfaceSlopeRad = recoilCheck.slopeRad;
        }
      }
      if (this.recoverTimer <= 0) {
        this.phase = 'RETREATING';
        this.behaviorState = 'RETREAT';
        this.retreatTimer = RETREAT_DURATION_SECONDS;
        retreatStarted = true;
      }
      return {
        spawned,
        hesitationStarted,
        chargeStarted,
        dodgedCleanly,
        hitPlayer,
        repositionStarted,
        recoverStarted,
        retreatStarted,
      };
    }

    if (this.phase === 'RETREATING') {
      this.behaviorState = 'RETREAT';
      this.retreatTimer = Math.max(0, this.retreatTimer - dt);
      if (this.retreatTimer <= 0) {
        this.phase = 'PASSED';
        this.behaviorState = 'EVENT_COMPLETE';
      }
      return {
        spawned,
        hesitationStarted,
        chargeStarted,
        dodgedCleanly,
        hitPlayer,
        repositionStarted,
        recoverStarted,
        retreatStarted,
      };
    }

    const distAhead = this.adversaryS - playerDistanceS;

    const currentSpatial = this.evaluateSpatialPosition(
      this.adversaryS,
      this.currentLaneX,
      this.currentY,
      segments,
      obstacles,
      { checkObstacles: false },
    );

    if (
      currentSpatial.inTunnel &&
      currentSpatial.allowedLanes.length < 2 &&
      this.phase !== 'CHARGING'
    ) {
      this.phase = 'PASSED';
      this.behaviorState = 'EVENT_COMPLETE';
      retreatStarted = true;
      return {
        spawned,
        hesitationStarted,
        chargeStarted,
        dodgedCleanly,
        hitPlayer,
        repositionStarted,
        recoverStarted,
        retreatStarted,
      };
    }

    let speedScale = 0.35;
    let desiredLaneX = getLaneX(this.currentLane);
    let lateralDampSpeed = 8.5;

    if (this.phase === 'SPAWNED_DISTANT') {
      speedScale = 0.35;
      this.behaviorState = distAhead > 76 ? 'DETECT_PLAYER' : 'APPROACH';
      if (distAhead <= 64) {
        this.phase = 'OBSERVING';
        this.behaviorState = 'OBSERVE';
      }
    } else if (this.phase === 'OBSERVING') {
      speedScale = 0.45;
      this.behaviorState =
        Math.abs(getLaneX(this.targetLane) - this.currentLaneX) > 0.2 ? 'REPOSITION' : 'OBSERVE';
      if (distAhead <= 46) {
        this.phase = 'DECIDING_HESITATION';
        this.behaviorState = 'PREPARE_ATTACK';
        this.hesitationTimer = this.hesitationDuration;
        const timeToCross = distAhead / Math.max(12, playerSpeed + spec.chargeSpeed);
        const estimatedCrossS = playerDistanceS + playerSpeed * timeToCross;
        this.targetLane = this.chooseTacticalLane(playerLane, obstacles, estimatedCrossS, segments);
        this.wasInDangerInTargetLane = false;
        hesitationStarted = this.type;
      }
    } else if (this.phase === 'DECIDING_HESITATION') {
      speedScale = 0.25;
      this.behaviorState = 'PREPARE_ATTACK';
      this.hesitationTimer = Math.max(0, this.hesitationTimer - dt);
      desiredLaneX = getLaneX(this.targetLane);
      lateralDampSpeed = 7.5;

      const elapsedTelegraph = this.hesitationDuration - this.hesitationTimer;
      // Garante telegrafia legível mínima antes de qualquer investida normal (nunca ataca instantaneamente)
      const telegraphReady =
        this.hesitationTimer <= 0 ||
        (distAhead <= 30 && elapsedTelegraph >= MIN_TELEGRAPH_SECONDS) ||
        (this.spawnInitialDistAhead < 10 && distAhead <= 3.5);

      if (telegraphReady) {
        // Revalida antes de confirmar a faixa de investida para nunca travar contra uma estrutura lateral
        if (
          this.targetLane !== this.currentLane &&
          !this.canTransitionLaterally(
            this.currentLaneX,
            getLaneX(this.targetLane),
            this.adversaryS,
            this.currentY,
            segments,
            obstacles,
          )
        ) {
          this.targetLane = this.currentLane;
        }
        this.phase = 'CHARGING';
        this.behaviorState = 'ATTACK';
        this.currentLane = laneFromX(this.currentLaneX);
        chargeStarted = { type: this.type, lane: this.targetLane };
      }
    } else if (this.phase === 'CHARGING') {
      speedScale = 1.0;
      this.behaviorState = 'ATTACK';
      desiredLaneX = getLaneX(this.targetLane);
      lateralDampSpeed = 14;
    }

    // Regra de bloqueio lateral centralizada: se o deslocamento desejado invadir construção,
    // plataforma elevada, pilar, parede de túnel ou obstáculo sólido, CANCELA a mudança lateral!
    if (Math.abs(desiredLaneX - this.currentLaneX) > 0.05) {
      const lateralClear = this.canTransitionLaterally(
        this.currentLaneX,
        desiredLaneX,
        this.adversaryS,
        this.currentY,
        segments,
        obstacles,
      );
      if (!lateralClear) {
        // Cancela a mudança lateral bloqueada e mantém trajetória fisicamente válida na faixa atual
        this.targetLane = laneFromX(this.currentLaneX);
        this.currentLane = this.targetLane;
        desiredLaneX = getLaneX(this.currentLane);
        if (
          !this.evaluateSpatialPosition(
            this.adversaryS,
            desiredLaneX,
            this.currentY,
            segments,
            obstacles,
            { checkObstacles: false },
          ).valid
        ) {
          desiredLaneX = this.currentLaneX;
        }
      }
    }

    // Deslocamento lateral contínuo respeitando velocidade máxima física (zero teleporte)
    const maxStepX = 7.5 * dt;
    const dampedX = damp(this.currentLaneX, desiredLaneX, lateralDampSpeed, dt);
    let nextLaneX = this.currentLaneX + clamp(dampedX - this.currentLaneX, -maxStepX, maxStepX);
    if (currentSpatial.inTunnel && currentSpatial.allowedLanes.length > 0) {
      const minX = getLaneX(Math.min(...currentSpatial.allowedLanes));
      const maxX = getLaneX(Math.max(...currentSpatial.allowedLanes));
      nextLaneX = clamp(nextLaneX, minX, maxX);
    }

    // Sub-step longitudinal + lateral contínuo (<= 0.45m) validando construções, plataformas, rampas e obstáculos
    const totalAdvance = spec.chargeSpeed * speedScale * dt;
    const steps = Math.max(1, Math.ceil(totalAdvance / 0.45));
    const stepAdvance = totalAdvance / steps;
    let stepLaneXDelta = (nextLaneX - this.currentLaneX) / steps;

    let blockedBySolidStructure = false;
    let sweptAheadMin = Infinity;
    let sweptAheadMax = -Infinity;
    let sweptSMin = this.adversaryS;
    let sweptSMax = this.adversaryS;

    for (let i = 0; i < steps; i++) {
      const candidateS = this.adversaryS - stepAdvance;
      let candidateX = this.currentLaneX + stepLaneXDelta;

      let stepEval = this.evaluateSpatialPosition(
        candidateS,
        candidateX,
        this.currentY,
        segments,
        obstacles,
        {
          checkObstacles: true,
          forwardMargin: 0.9,
          allowAnyJumpable: true,
        },
      );

      // Se apenas a componente lateral bloqueou contra parede/construção, mantém X atual e tenta seguir reto
      if (!stepEval.valid && Math.abs(stepLaneXDelta) > 1e-4) {
        const straightEval = this.evaluateSpatialPosition(
          candidateS,
          this.currentLaneX,
          this.currentY,
          segments,
          obstacles,
          {
            checkObstacles: true,
            forwardMargin: 0.9,
            allowAnyJumpable: true,
          },
        );
        if (straightEval.valid) {
          candidateX = this.currentLaneX;
          stepLaneXDelta = 0;
          this.targetLane = laneFromX(this.currentLaneX);
          stepEval = straightEval;
        }
      }

      // Se o caminho longitudinal imediato tem uma construção/barreira sólida na frente, busca rota lateral válida
      if (!stepEval.valid) {
        const bypassLane = this.findAccessibleBypassLane(
          laneFromX(this.currentLaneX),
          this.adversaryS,
          this.currentY,
          segments,
          obstacles,
        );
        if (bypassLane !== null && this.phase !== 'CHARGING') {
          this.targetLane = bypassLane;
          this.currentLane = bypassLane;
          this.behaviorState = 'REPOSITION';
          repositionStarted = true;
          // Desloca lateralmente em direção à rota livre sem avançar para dentro da estrutura
          const bypassDir = Math.sign(getLaneX(bypassLane) - this.currentLaneX);
          const nudgeX =
            this.currentLaneX +
            bypassDir * Math.min(0.32, Math.abs(getLaneX(bypassLane) - this.currentLaneX));
          const nudgeEval = this.evaluateSpatialPosition(
            this.adversaryS,
            nudgeX,
            this.currentY,
            segments,
            obstacles,
            { checkObstacles: true, forwardMargin: 0.85, allowAnyJumpable: true },
          );
          if (nudgeEval.valid) {
            this.currentLaneX = nudgeX;
            this.currentY = nudgeEval.floorY;
            this.surfaceSlopeRad = nudgeEval.slopeRad;
            break;
          }
        }
        blockedBySolidStructure = true;
        break;
      }

      this.adversaryS = candidateS;
      this.currentLaneX = candidateX;
      this.currentY = stepEval.floorY;
      this.surfaceSlopeRad = stepEval.slopeRad;
      this.currentLane = laneFromX(this.currentLaneX);

      sweptSMin = Math.min(sweptSMin, this.adversaryS);
      sweptSMax = Math.max(sweptSMax, this.adversaryS);
      const relAhead = this.adversaryS - playerDistanceS;
      sweptAheadMin = Math.min(sweptAheadMin, relAhead);
      sweptAheadMax = Math.max(sweptAheadMax, relAhead);
    }

    if (blockedBySolidStructure) {
      // Nunca atravessa construções, plataformas ou obstáculos sólidos: entra em recuperação e recua sem clipping
      this.phase = 'RECOVERING';
      this.behaviorState = 'RECOVER';
      this.recoverTimer = RECOVER_DURATION_SECONDS * 0.75;
      this.retreatTimer = RETREAT_DURATION_SECONDS;
      this.attackHitResolved = true;
      recoverStarted = true;
      if (!this.dodgeAwardedThisEncounter) {
        this.dodgeAwardedThisEncounter = true;
        dodgedCleanly = {
          type: this.type,
          rewardCrystals: 0,
          wasLastMomentDodge: false,
        };
      }
      return {
        spawned,
        hesitationStarted,
        chargeStarted,
        dodgedCleanly,
        hitPlayer,
        repositionStarted,
        recoverStarted,
        retreatStarted,
      };
    }

    const updatedAhead = this.adversaryS - playerDistanceS;

    if (
      (this.phase === 'DECIDING_HESITATION' || this.phase === 'CHARGING') &&
      playerLane === this.targetLane &&
      updatedAhead <= 22 &&
      updatedAhead > 1.2
    ) {
      this.wasInDangerInTargetLane = true;
    }

    // Checagem física contínua (swept AABB real vs hitbox do jogador + guarda contra multi-hit)
    const clearedByBoosterJump = hasJumpBooster && playerY - this.currentY >= spec.jumpClearHeight;
    let overlapsPlayer = false;

    if (this.phase === 'CHARGING' && !this.attackHitResolved && !isPlayerInvulnerable && !clearedByBoosterJump) {
      if (playerSpatial?.playerHitbox) {
        const sweptBox: AABB = {
          minX: this.currentLaneX - ADVERSARY_HALF_WIDTH,
          maxX: this.currentLaneX + ADVERSARY_HALF_WIDTH,
          minY: this.currentY,
          maxY: this.currentY + ADVERSARY_HEIGHT,
          minZ: -sweptSMax - ADVERSARY_HALF_DEPTH,
          maxZ: -sweptSMin + ADVERSARY_HALF_DEPTH,
        };
        overlapsPlayer = aabbIntersects(sweptBox, playerSpatial.playerHitbox);
      } else {
        const effectivePlayerX = playerSpatial?.playerX ?? getLaneX(playerLane);
        const verticalGap = Math.abs(playerY - this.currentY);
        const sameElevationBand = playerY >= this.currentY - 0.85 && playerY <= this.currentY + 2.65;
        const sweptOverlapZ =
          (sweptAheadMin <= 1.2 && sweptAheadMax >= -1.2) || Math.abs(updatedAhead) <= 1.2;
        overlapsPlayer =
          sweptOverlapZ &&
          sameElevationBand &&
          verticalGap < 3.0 &&
          Math.abs(this.currentLaneX - effectivePlayerX) <= 0.95;
      }
    }

    if (overlapsPlayer) {
      this.attackHitResolved = true;
      this.phase = 'HIT';
      this.behaviorState = 'ATTACK';
      hitPlayer = true;
    } else if (updatedAhead < -2.4 && this.phase !== 'HIT') {
      // Desvio limpo: concede recompensa única e transita por RECOVER -> RETREAT -> EVENT_COMPLETE
      this.attackHitResolved = true;
      this.phase = 'RECOVERING';
      this.behaviorState = 'RECOVER';
      this.recoverTimer = RECOVER_DURATION_SECONDS;
      this.retreatTimer = RETREAT_DURATION_SECONDS;
      recoverStarted = true;
      if (!this.dodgeAwardedThisEncounter) {
        this.dodgeAwardedThisEncounter = true;
        dodgedCleanly = {
          type: this.type,
          rewardCrystals: 0,
          wasLastMomentDodge: this.wasInDangerInTargetLane && playerLane !== this.targetLane,
        };
      }
    }

    return {
      spawned,
      hesitationStarted,
      chargeStarted,
      dodgedCleanly,
      hitPlayer,
      repositionStarted,
      recoverStarted,
      retreatStarted,
    };
  }

  getSnapshot(playerDistanceS: number): FrontalAdversarySnapshot {
    const spec = FRONTAL_ADVERSARY_CATALOG[this.type];
    const active = this.isActive();
    const distanceAheadMeters = active
      ? Math.max(0, Math.round((this.adversaryS - playerDistanceS) * 10) / 10)
      : 0;
    const warningSide: FrontalAdversarySnapshot['warningSide'] =
      this.targetLane === LaneIndex.LEFT
        ? 'LEFT'
        : this.targetLane === LaneIndex.RIGHT
          ? 'RIGHT'
          : 'CENTER';

    return {
      active,
      phase: this.phase,
      behaviorState: this.behaviorState,
      type: this.type,
      name: spec.name,
      eventMode: this.eventMode,
      distanceAheadMeters,
      lane: this.currentLane,
      targetLane: this.targetLane,
      laneX: this.currentLaneX,
      currentY: Math.round(this.currentY * 100) / 100,
      surfaceSlopeRad: this.surfaceSlopeRad,
      hesitationProgress: this.getHesitationProgress(),
      retreatProgress: this.getRetreatProgress(),
      shieldRecoil: this.shieldRecoil,
      warningSide,
    };
  }
}
