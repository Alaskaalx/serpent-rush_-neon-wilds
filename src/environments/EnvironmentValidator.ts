import { COORDINATE_SYSTEM, PLAYER_HITBOX } from '../config/gameConfig';
import { ObjectCategory, WORLD_CONFIG } from '../config/worldConfig';
import { isFiniteNumber } from '../utils/math';
import { isNonEmptyString, isPositiveFinite, isValidVec3 } from '../utils/validation';
import type { TrackSegmentSpec, WorldObjectSpec } from './EnvironmentSchema';

export interface ValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

function approxEqual(a: number, b: number, tolerance = WORLD_CONFIG.continuityTolerance): boolean {
  return Math.abs(a - b) <= tolerance;
}

function validateWorldObject(
  obj: WorldObjectSpec,
  segment: TrackSegmentSpec,
  seenIds: Set<string>,
  errors: string[],
): void {
  if (!isNonEmptyString(obj.id)) {
    errors.push('Objeto sem identificador único válido.');
  } else if (seenIds.has(obj.id)) {
    errors.push(`Identificador duplicado detectado no segmento "${segment.id}": ${obj.id}`);
  } else {
    seenIds.add(obj.id);
  }

  if (!isNonEmptyString(obj.visual?.modelId)) {
    errors.push(`Objeto "${obj.id}" sem modelId visual.`);
  }

  if (
    !isValidVec3(obj.transform?.position) ||
    !isValidVec3(obj.transform?.rotation) ||
    !isValidVec3(obj.transform?.scale)
  ) {
    errors.push(`Objeto "${obj.id}" possui transformação espacial com valores não finitos.`);
    return;
  }

  if (obj.transform.scale.x <= 0 || obj.transform.scale.y <= 0 || obj.transform.scale.z <= 0) {
    errors.push(`Objeto "${obj.id}" possui escala inválida (<= 0).`);
  }

  const { x, y, z } = obj.transform.position;
  const halfTrack = segment.width / 2;
  const minZ = Math.min(segment.entryZ, segment.exitZ);
  const maxZ = Math.max(segment.entryZ, segment.exitZ);

  if (obj.category === ObjectCategory.OBSTACLE) {
    if (!obj.collision?.enabled || obj.collision.shape === 'none') {
      errors.push(`Obstáculo "${obj.id}" deve possuir volume de colisão explícito habilitado.`);
    }
    if (
      !isValidVec3(obj.collision?.halfExtents) ||
      obj.collision.halfExtents.x <= 0 ||
      obj.collision.halfExtents.y <= 0 ||
      obj.collision.halfExtents.z <= 0
    ) {
      errors.push(`Obstáculo "${obj.id}" possui halfExtents inválidos.`);
    }
    if (Math.abs(x) > halfTrack) {
      errors.push(`Obstáculo "${obj.id}" fora da largura da pista (x=${x}).`);
    }
    if (z < minZ - 0.001 || z > maxZ + 0.001) {
      errors.push(`Obstáculo "${obj.id}" fora dos limites longitudinais do segmento (z=${z}).`);
    }
    if (y + (obj.collision?.halfExtents?.y ?? 0) < segment.floorHeight - 0.5) {
      errors.push(`Obstáculo "${obj.id}" atravessa abaixo do piso (y=${y}).`);
    }
  }

  if (obj.category === ObjectCategory.DECORATION) {
    const insideAnyLane = segment.lanes.some(
      (laneX) => Math.abs(x - laneX) < WORLD_CONFIG.safeLaneClearanceHalfWidth,
    );
    const heightClearance = y - segment.floorHeight;
    const blocksSnakeCorridor =
      insideAnyLane && heightClearance >= -0.2 && heightClearance < PLAYER_HITBOX.standingHeight + 1.8;

    if (blocksSnakeCorridor) {
      errors.push(
        `Decoração "${obj.id}" invade a trajetória jogável da serpente em (x=${x}, y=${y}).`,
      );
    }
  }
}

export class EnvironmentValidator {
  static validateSegment(segment: TrackSegmentSpec): ValidationResult {
    const errors: string[] = [];

    if (!isNonEmptyString(segment.id)) {
      errors.push('Segmento deve possuir id válido.');
    }

    if (!approxEqual(segment.width, COORDINATE_SYSTEM.trackWidth)) {
      errors.push(
        `Largura do segmento "${segment.id}" (${segment.width}) diverge da largura padrão (${COORDINATE_SYSTEM.trackWidth}).`,
      );
    }

    if (!isPositiveFinite(segment.length)) {
      errors.push(`Comprimento do segmento "${segment.id}" deve ser finito e positivo.`);
    }

    if (!isFiniteNumber(segment.floorHeight)) {
      errors.push(`Altura do piso do segmento "${segment.id}" deve ser finita.`);
    }

    if (
      !Array.isArray(segment.lanes) ||
      segment.lanes.length !== COORDINATE_SYSTEM.lanes.length ||
      segment.lanes.some((laneX, idx) => !approxEqual(laneX, COORDINATE_SYSTEM.lanes[idx]))
    ) {
      errors.push(
        `Pistas do segmento "${segment.id}" não correspondem ao padrão universal [${COORDINATE_SYSTEM.lanes.join(', ')}].`,
      );
    }

    if (!isFiniteNumber(segment.entryZ) || !isFiniteNumber(segment.exitZ)) {
      errors.push(`entryZ/exitZ do segmento "${segment.id}" devem ser finitos.`);
    } else if (!approxEqual(segment.exitZ, segment.entryZ - segment.length)) {
      errors.push(
        `Direção de progressão inválida no segmento "${segment.id}": exitZ (${segment.exitZ}) deve ser entryZ - length (${segment.entryZ - segment.length}).`,
      );
    }

    const seenIds = new Set<string>();
    const allItems = [
      ...segment.objects,
      ...segment.obstacles,
      ...segment.collectibles,
      ...segment.collisionZones,
      ...segment.decorations,
    ];
    for (const item of allItems) {
      validateWorldObject(item, segment, seenIds, errors);
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  static validateContinuity(
    previous: TrackSegmentSpec,
    next: TrackSegmentSpec,
    expectedWorldEntryZ?: number,
  ): ValidationResult {
    const errors: string[] = [];

    if (!approxEqual(previous.width, next.width)) {
      errors.push(
        `Incompatibilidade de largura entre "${previous.id}" (${previous.width}) e "${next.id}" (${next.width}).`,
      );
    }

    if (!approxEqual(previous.floorHeight, next.floorHeight)) {
      errors.push(
        `Incompatibilidade de altura do piso entre "${previous.id}" (${previous.floorHeight}) e "${next.id}" (${next.floorHeight}).`,
      );
    }

    for (let i = 0; i < COORDINATE_SYSTEM.lanes.length; i++) {
      if (!approxEqual(previous.lanes[i], next.lanes[i])) {
        errors.push(
          `Desalinhamento na pista ${i} entre "${previous.id}" e "${next.id}".`,
        );
      }
    }

    const expectedZ = expectedWorldEntryZ ?? previous.exitZ;
    if (!approxEqual(expectedZ, next.entryZ)) {
      errors.push(
        `Descontinuidade de conexão Z entre "${previous.id}" (exitZ=${expectedZ}) e "${next.id}" (entryZ=${next.entryZ}).`,
      );
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}
