import { TUNNEL_BALANCE } from '../config/balanceConfig';
import { COORDINATE_SYSTEM, LaneIndex, getLaneX } from '../config/gameConfig';
import { aabbIntersects, type AABB } from '../utils/math';
import {
  getDropHazardHitbox,
  type EagleDropHazard,
} from './ChaserManager';
import { getObstacleWorldHitbox, OBSTACLE_SPECS, type ObstacleInstance } from './Obstacle';
import { sampleTrackSurfaceState } from './TrackPath';
import type { ActiveTrackSegment } from './TrackSegment';

export interface CorridorWallBounds {
  readonly leftInnerWallX: number;
  readonly rightInnerWallX: number;
  readonly leftOuterWallX: number;
  readonly rightOuterWallX: number;
  readonly roofBottomY: number;
  readonly floorY: number;
}

export interface VisualCollisionValidationReport {
  readonly valid: boolean;
  readonly errors: readonly string[];
  readonly checkedObstacles: number;
  readonly checkedTunnels: number;
  readonly checkedDrops: number;
}

const ALL_LANES: readonly LaneIndex[] = [LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT];

export function computeTunnelCorridorBounds(
  allowedLanes: readonly LaneIndex[],
  ceilingHeight: number,
  floorY = COORDINATE_SYSTEM.floorHeight,
): CorridorWallBounds {
  const sorted =
    allowedLanes.length > 0 ? [...allowedLanes].sort((a, b) => a - b) : [...ALL_LANES];
  const minAllowed = sorted[0];
  const maxAllowed = sorted[sorted.length - 1];
  const leftInnerWallX = getLaneX(minAllowed) - 1.48;
  const rightInnerWallX = getLaneX(maxAllowed) + 1.48;
  const halfTrackOuter = COORDINATE_SYSTEM.trackWidth * 0.5 + 0.4;
  return {
    leftInnerWallX,
    rightInnerWallX,
    leftOuterWallX: Math.min(leftInnerWallX - 0.8, -halfTrackOuter),
    rightOuterWallX: Math.max(rightInnerWallX + 0.8, halfTrackOuter),
    roofBottomY: floorY + ceilingHeight + 0.14,
    floorY,
  };
}

export function areLanesContiguous(lanes: readonly LaneIndex[]): boolean {
  if (lanes.length === 0) return false;
  const sorted = [...new Set(lanes)].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] - sorted[i - 1] !== 1) return false;
  }
  return true;
}

function isBoxValid(box: AABB): boolean {
  return (
    Number.isFinite(box.minX) &&
    Number.isFinite(box.maxX) &&
    Number.isFinite(box.minY) &&
    Number.isFinite(box.maxY) &&
    Number.isFinite(box.minZ) &&
    Number.isFinite(box.maxZ) &&
    box.maxX > box.minX &&
    box.maxY > box.minY &&
    box.maxZ > box.minZ
  );
}

/**
 * Camada automática de validação de correspondência visual-colisão:
 * - Todo obstáculo ativo tem caixa AABB válida, dimensões proporcionais e base alinhada ao piso/plataforma
 * - Todo túnel possui corredor contíguo, paredes com largura > 0 alinhadas às faixas permitidas e zero obstáculos enterrados dentro de paredes
 * - Todo objeto lançado pela águia possui hitbox AABB alinhado à trajetória/chão e nunca fecha as 3 faixas
 */
export function validateTrackVisualCollisionConsistency(
  segments: readonly ActiveTrackSegment[],
  activeDropHazards: readonly EagleDropHazard[] = [],
): VisualCollisionValidationReport {
  const errors: string[] = [];
  let checkedObstacles = 0;
  let checkedTunnels = 0;
  let checkedDrops = 0;

  for (const seg of segments) {
    if (seg.tunnel) {
      checkedTunnels += 1;
      const t = seg.tunnel;
      if (t.allowedLanes.length === 0 || !areLanesContiguous(t.allowedLanes)) {
        errors.push(`Túnel "${seg.uid}" possui allowedLanes inválidas ou não contíguas.`);
      }
      const bounds = computeTunnelCorridorBounds(t.allowedLanes, t.ceilingHeight);
      if (bounds.rightInnerWallX - bounds.leftInnerWallX < 2.5) {
        errors.push(`Túnel "${seg.uid}" possui largura interna insuficiente.`);
      }
      if (t.ceilingHeight < TUNNEL_BALANCE.lowCeilingCollisionHeight + 2.5) {
        errors.push(`Túnel "${seg.uid}" possui teto estrutural muito baixo (${t.ceilingHeight}m).`);
      }

      for (const obs of seg.obstacles) {
        if (!t.allowedLanes.includes(obs.lane)) {
          errors.push(
            `Obstáculo "${obs.id}" na pista ${obs.lane} colide dentro da parede sólida do túnel "${seg.uid}".`,
          );
        }
      }
    }

    for (const obs of seg.obstacles) {
      checkedObstacles += 1;
      const spec = OBSTACLE_SPECS[obs.type];
      if (!spec || spec.width <= 0 || spec.height <= 0 || spec.depth <= 0) {
        errors.push(`Obstáculo "${obs.id}" sem especificação dimensional válida.`);
        continue;
      }
      const box = getObstacleWorldHitbox(obs);
      if (!isBoxValid(box)) {
        errors.push(`Obstáculo "${obs.id}" possui AABB inválida.`);
      }
      if (obs.baseY < COORDINATE_SYSTEM.floorHeight - 0.05) {
        errors.push(`Obstáculo "${obs.id}" abaixo do piso base (${obs.baseY}).`);
      }
      if (Math.abs(obs.x) > COORDINATE_SYSTEM.trackWidth * 0.5) {
        errors.push(`Obstáculo "${obs.id}" fora dos limites laterais da pista.`);
      }

      const obsS = Math.abs(obs.z);
      if (obsS < seg.path.entryDistanceS - 0.5 || obsS > seg.path.exitDistanceS + 0.5) {
        errors.push(`Obstáculo "${obs.id}" fora do intervalo longitudinal do segmento "${seg.uid}".`);
      }
    }
  }

  for (const drop of activeDropHazards) {
    if (!drop.active) continue;
    checkedDrops += 1;
    const box = getDropHazardHitbox(drop);
    if (!isBoxValid(box)) {
      errors.push(`Objeto da águia "${drop.id}" possui AABB inválida.`);
    }
    if (segments.length > 0) {
      const surf = sampleTrackSurfaceState(segments, drop.targetS, drop.laneX, drop.landingFloorY + 0.5);
      if (Math.abs(drop.landingFloorY - surf.floorY) > 0.35) {
        errors.push(
          `Objeto da águia "${drop.id}" com piso divergente (drop=${drop.landingFloorY}, track=${surf.floorY}).`,
        );
      }
    }
    if (drop.landed && Math.abs(drop.currentHeightY - drop.landingFloorY) > 0.05) {
      errors.push(`Objeto da águia pousado "${drop.id}" fora da superfície de pouso.`);
    }

    // Garante que não sobrepõe com obstáculo sólido preexistente na mesma faixa/posição
    for (const seg of segments) {
      if (drop.targetS < seg.path.entryDistanceS - 4 || drop.targetS > seg.path.exitDistanceS + 4) {
        continue;
      }
      for (const obs of seg.obstacles) {
        if (!obs.active) continue;
        const obsBox = getObstacleWorldHitbox(obs);
        const landedDropBox: AABB = {
          ...box,
          minY: drop.landingFloorY,
          maxY: drop.landingFloorY + (box.maxY - box.minY),
        };
        if (aabbIntersects(obsBox, landedDropBox)) {
          errors.push(`Objeto da águia "${drop.id}" sobrepõe obstáculo existente "${obs.id}".`);
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    checkedObstacles,
    checkedTunnels,
    checkedDrops,
  };
}

export interface TunnelNavigationValidationReport {
  readonly valid: boolean;
  readonly reasons: readonly string[];
  readonly minimumFreeLanes: number;
  readonly corridorWidthMeters: number;
}

/**
 * Validação espacial e de manobrabilidade para túneis:
 * - Garante largura suficiente para o corpo da cobra + margem lateral ao lidar com obstáculos
 * - Proíbe túnel curvo apertado ou com viga baixa reduzido a apenas 1 pista
 * - Garante ao menos 1 trajetória limpa do início ao fim sem bloqueio inevitável contra paredes
 */
export function validateTunnelCorridorNavigation(
  segment: ActiveTrackSegment,
  previousRowObstacles: readonly ObstacleInstance[] = [],
): TunnelNavigationValidationReport {
  const reasons: string[] = [];
  const t = segment.tunnel;
  if (!t) {
    return {
      valid: true,
      reasons,
      minimumFreeLanes: ALL_LANES.length,
      corridorWidthMeters: COORDINATE_SYSTEM.trackWidth,
    };
  }

  const bounds = computeTunnelCorridorBounds(t.allowedLanes, t.ceilingHeight);
  const corridorWidthMeters = bounds.rightInnerWallX - bounds.leftInnerWallX;
  const isCurved = Math.abs(segment.path.curveAngleRad) >= 0.08;

  if (t.allowedLanes.length === 0 || !areLanesContiguous(t.allowedLanes)) {
    reasons.push('Faixas permitidas do túnel estão vazias ou não são contíguas.');
  }

  if (corridorWidthMeters < 2.5) {
    reasons.push(`Largura do corredor (${corridorWidthMeters.toFixed(2)}m) insuficiente para a cobra.`);
  }

  if (t.allowedLanes.length === 1 && (segment.obstacles.length > 0 || t.hasLowBeams || isCurved)) {
    reasons.push('Túnel de faixa única não deve combinar curvas, vigas baixas ou obstáculos sólidos.');
  }

  // Agrupa obstáculos por Z próximo (linhas)
  const rows: ObstacleInstance[][] = [];
  for (const obs of segment.obstacles) {
    if (!obs.active) continue;
    if (!t.allowedLanes.includes(obs.lane)) {
      reasons.push(`Obstáculo "${obs.id}" fora das faixas livres do túnel.`);
      continue;
    }
    const existing = rows.find((r) => Math.abs(r[0].z - obs.z) <= 2.2);
    if (existing) {
      existing.push(obs);
    } else {
      rows.push([obs]);
    }
  }

  let minimumFreeLanes = t.allowedLanes.length;
  let prevRow: ObstacleInstance[] = [...previousRowObstacles];

  for (const row of rows) {
    const blockedInRow = new Set(row.map((o) => o.lane));
    const freeLanes = t.allowedLanes.filter((l) => !blockedInRow.has(l));
    minimumFreeLanes = Math.min(minimumFreeLanes, freeLanes.length);

    if (freeLanes.length < 1) {
      reasons.push('Linha de obstáculos no túnel fecha todas as faixas navegáveis.');
    }

    // Evita efeito funil / encurralamento: em túnel de 2 faixas com obstáculo sólido não-saltável,
    // a linha anterior não pode bloquear exatamente a pista que restou livre em distância curta
    if (t.allowedLanes.length === 2 && prevRow.length > 0) {
      const prevHardBlocked = new Set(
        prevRow
          .filter((o) => !OBSTACLE_SPECS[o.type].jumpable && !OBSTACLE_SPECS[o.type].slideable)
          .map((o) => o.lane),
      );
      const currHardBlocked = new Set(
        row
          .filter((o) => !OBSTACLE_SPECS[o.type].jumpable && !OBSTACLE_SPECS[o.type].slideable)
          .map((o) => o.lane),
      );
      if (
        prevHardBlocked.size > 0 &&
        currHardBlocked.size > 0 &&
        freeLanes.every((l) => prevHardBlocked.has(l)) &&
        Math.abs(row[0].z - prevRow[0].z) < 16
      ) {
        reasons.push('Sequência de barreiras em pistas opostas de túnel estreito sem margem segura de troca.');
      }
    }

    if (isCurved) {
      const hardInCurve = row.filter(
        (o) => !OBSTACLE_SPECS[o.type].jumpable && !OBSTACLE_SPECS[o.type].slideable,
      );
      if (hardInCurve.length > 0 && freeLanes.length < 2) {
        reasons.push('Barreira intransponível em curva de túnel sem ao menos 2 faixas de manobra.');
      }
    }

    prevRow = row;
  }

  return {
    valid: reasons.length === 0,
    reasons,
    minimumFreeLanes,
    corridorWidthMeters,
  };
}

