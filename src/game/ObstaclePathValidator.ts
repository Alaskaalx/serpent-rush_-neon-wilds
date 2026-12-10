import { COORDINATE_SYSTEM, LaneIndex, MOVEMENT_CONFIG } from '../config/gameConfig';
import { OBSTACLE_SPECS, type ObstacleInstance } from './Obstacle';

const ALL_LANES: readonly LaneIndex[] = [
  LaneIndex.LEFT,
  LaneIndex.CENTER,
  LaneIndex.RIGHT,
];

export interface RouteValidationResult {
  readonly isValid: boolean;
  readonly validLanes: readonly LaneIndex[];
  readonly requiresActionOnAllLanes: boolean;
}

export class ObstaclePathValidator {
  /**
   * Simula a transição entre duas linhas consecutivas considerando velocidade,
   * distância entre linhas, tempo de troca de pista, salto e deslizamento.
   */
  static validateSequence(
    prevRow: readonly ObstacleInstance[],
    nextRow: readonly ObstacleInstance[],
    rowDistanceMeters: number,
    speed: number,
  ): RouteValidationResult {
    const safeSpeed = Math.max(8, speed);
    const reactionSeconds = rowDistanceMeters / safeSpeed;

    // Tempo realista para trocar 1 pista suavemente + margem de leitura humana
    const oneLaneSwitchSeconds = 0.34;
    const maxLaneShift = reactionSeconds >= oneLaneSwitchSeconds * 2 ? 2 : reactionSeconds >= oneLaneSwitchSeconds ? 1 : 0;

    // Tempo mínimo de recuperação entre salto e deslizamento consecutivos
    const airJumpDuration = (2 * MOVEMENT_CONFIG.jumpVelocity) / MOVEMENT_CONFIG.gravity;
    const canChainAction = reactionSeconds >= Math.max(0.55, airJumpDuration * 0.72);

    const prevMap = new Map<LaneIndex, ObstacleInstance>();
    for (const obs of prevRow) {
      if (obs.active) prevMap.set(obs.lane, obs);
    }

    const nextMap = new Map<LaneIndex, ObstacleInstance>();
    for (const obs of nextRow) {
      if (obs.active) nextMap.set(obs.lane, obs);
    }

    // Verifica quais pistas de entrada de prevRow são sobrevivíveis
    const prevSurvivable: LaneIndex[] = [];
    for (const lane of ALL_LANES) {
      const obs = prevMap.get(lane);
      if (!obs) {
        prevSurvivable.push(lane);
      } else {
        const spec = OBSTACLE_SPECS[obs.type];
        if (spec.jumpable || spec.slideable) {
          prevSurvivable.push(lane);
        }
      }
    }

    if (prevSurvivable.length === 0) {
      return { isValid: false, validLanes: [], requiresActionOnAllLanes: true };
    }

    const reachableValidLanes: LaneIndex[] = [];
    let hasOpenLane = false;

    for (const targetLane of ALL_LANES) {
      const nextObs = nextMap.get(targetLane);
      const nextPassable =
        !nextObs ||
        OBSTACLE_SPECS[nextObs.type].jumpable ||
        OBSTACLE_SPECS[nextObs.type].slideable;

      if (!nextPassable) continue;
      if (!nextObs) hasOpenLane = true;

      // Confirma se existe ao menos uma pista sobrevivível anterior que alcança targetLane
      const reachable = prevSurvivable.some((fromLane) => {
        const laneDelta = Math.abs(targetLane - fromLane);
        if (laneDelta > maxLaneShift) return false;

        // Se a pista de origem exigia salto/slide e a pista de destino também exige, checa recuperação
        const prevObs = prevMap.get(fromLane);
        if (prevObs && nextObs && !canChainAction) {
          return false;
        }
        return true;
      });

      if (reachable) {
        reachableValidLanes.push(targetLane);
      }
    }

    return {
      isValid: reachableValidLanes.length > 0 && (hasOpenLane || canChainAction),
      validLanes: reachableValidLanes,
      requiresActionOnAllLanes: !hasOpenLane,
    };
  }

  /**
   * Corrige automaticamente uma linha caso não possua rota sobrevivível válida a partir de prevRow.
   */
  static enforceSolvableRow(
    prevRow: readonly ObstacleInstance[],
    candidateRow: ObstacleInstance[],
    rowDistanceMeters: number,
    speed: number,
  ): ObstacleInstance[] {
    const working = [...candidateRow];
    let check = ObstaclePathValidator.validateSequence(
      prevRow,
      working,
      rowDistanceMeters,
      speed,
    );

    // Garante pelo menos 1 pista aberta (preferencialmente alcançável) se inválido
    while (!check.isValid && working.length > 0) {
      working.pop();
      check = ObstaclePathValidator.validateSequence(
        prevRow,
        working,
        rowDistanceMeters,
        speed,
      );
    }

    // Nunca permitir obstáculos fora dos limites da pista
    return working.filter(
      (obs) =>
        Math.abs(obs.x) <= COORDINATE_SYSTEM.trackWidth * 0.5 &&
        Number.isFinite(obs.z),
    );
  }
}
