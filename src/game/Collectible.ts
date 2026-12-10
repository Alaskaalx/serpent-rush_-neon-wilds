import type { AbilityId } from '../config/abilityConfig';
import { COORDINATE_SYSTEM, LaneIndex, getLaneX } from '../config/gameConfig';
import type { AABB } from '../utils/math';

export enum CollectibleType {
  COMMON_CRYSTAL = 'COMMON_CRYSTAL',
  RARE_CRYSTAL = 'RARE_CRYSTAL',
  SECRET_LETTER = 'SECRET_LETTER',
  ABILITY_PICKUP = 'ABILITY_PICKUP',
}

export interface SecretLetterMetadata {
  readonly objectiveId: string;
  readonly snakeId: string;
  readonly characterId: string;
  readonly word: string;
  readonly letter: string;
  readonly slotIndex: number;
  readonly collectibleId?: string;
}

export interface CollectibleInstance {
  id: string;
  type: CollectibleType;
  lane: LaneIndex;
  x: number;
  y: number;
  z: number;
  active: boolean;
  collected: boolean;
  letterData?: SecretLetterMetadata;
  abilityId?: AbilityId;
}

export const COLLECTIBLE_HITBOX_HALF = {
  x: 0.72,
  y: 0.85,
  z: 0.72,
} as const;

export function createCollectibleInstance(
  id: string,
  type: CollectibleType,
  lane: LaneIndex,
  z: number,
  heightOffset = 0.75,
  letterData?: SecretLetterMetadata,
  abilityId?: AbilityId,
): CollectibleInstance {
  const stampedLetterData: SecretLetterMetadata | undefined = letterData
    ? {
        ...letterData,
        snakeId: letterData.snakeId || letterData.characterId,
        collectibleId: letterData.collectibleId ?? id,
      }
    : undefined;
  return {
    id,
    type,
    lane,
    x: getLaneX(lane),
    y: COORDINATE_SYSTEM.floorHeight + heightOffset,
    z,
    active: true,
    collected: false,
    letterData: stampedLetterData,
    abilityId,
  };
}

export function getCollectibleWorldHitbox(
  item: CollectibleInstance,
  radiusBonus = 0,
): AABB {
  return {
    minX: item.x - (COLLECTIBLE_HITBOX_HALF.x + radiusBonus),
    maxX: item.x + (COLLECTIBLE_HITBOX_HALF.x + radiusBonus),
    minY: item.y - (COLLECTIBLE_HITBOX_HALF.y + radiusBonus * 0.5),
    maxY: item.y + (COLLECTIBLE_HITBOX_HALF.y + radiusBonus * 0.5),
    minZ: item.z - (COLLECTIBLE_HITBOX_HALF.z + radiusBonus),
    maxZ: item.z + (COLLECTIBLE_HITBOX_HALF.z + radiusBonus),
  };
}
