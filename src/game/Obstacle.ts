import { COORDINATE_SYSTEM, LaneIndex, getLaneX } from '../config/gameConfig';
import type { AABB } from '../utils/math';

export enum ObstacleType {
  ROCK = 'ROCK',
  LOG = 'LOG',
  WOOD_BARRIER = 'WOOD_BARRIER',
  HAZARD_CRYSTAL = 'HAZARD_CRYSTAL',
  HIGH_GATE = 'HIGH_GATE',
  GAP = 'GAP',
  SIDE_BARRIER = 'SIDE_BARRIER',
  MAGMA_PILLAR = 'MAGMA_PILLAR',
  ICE_SPIKE = 'ICE_SPIKE',
  TECH_LASER = 'TECH_LASER',
}

export interface ObstacleDimensionSpec {
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly clearanceBelowY: number;
  readonly jumpable: boolean;
  readonly slideable: boolean;
}

export const OBSTACLE_SPECS: Record<ObstacleType, ObstacleDimensionSpec> = {
  [ObstacleType.ROCK]: {
    width: 1.9,
    height: 1.15,
    depth: 1.6,
    clearanceBelowY: 0,
    jumpable: true,
    slideable: false,
  },
  [ObstacleType.LOG]: {
    width: 2.3,
    height: 0.95,
    depth: 1.2,
    clearanceBelowY: 0,
    jumpable: true,
    slideable: false,
  },
  [ObstacleType.WOOD_BARRIER]: {
    width: 2.35,
    height: 1.1,
    depth: 0.75,
    clearanceBelowY: 0,
    jumpable: true,
    slideable: false,
  },
  [ObstacleType.HAZARD_CRYSTAL]: {
    width: 1.7,
    height: 1.85,
    depth: 1.5,
    clearanceBelowY: 0,
    jumpable: false,
    slideable: false,
  },
  [ObstacleType.HIGH_GATE]: {
    width: 2.6,
    height: 1.45,
    depth: 0.95,
    clearanceBelowY: 0.76,
    jumpable: false,
    slideable: true,
  },
  [ObstacleType.GAP]: {
    width: 2.6,
    height: 0.9,
    depth: 3.4,
    clearanceBelowY: 0,
    jumpable: true,
    slideable: false,
  },
  [ObstacleType.SIDE_BARRIER]: {
    width: 2.4,
    height: 2.7,
    depth: 1.4,
    clearanceBelowY: 0,
    jumpable: false,
    slideable: false,
  },
  [ObstacleType.MAGMA_PILLAR]: {
    width: 1.85,
    height: 2.2,
    depth: 1.4,
    clearanceBelowY: 0,
    jumpable: false,
    slideable: false,
  },
  [ObstacleType.ICE_SPIKE]: {
    width: 1.9,
    height: 1.05,
    depth: 1.4,
    clearanceBelowY: 0,
    jumpable: true,
    slideable: false,
  },
  [ObstacleType.TECH_LASER]: {
    width: 2.6,
    height: 1.4,
    depth: 0.85,
    clearanceBelowY: 0.76,
    jumpable: false,
    slideable: true,
  },
};

export interface ObstacleInstance {
  id: string;
  type: ObstacleType;
  lane: LaneIndex;
  x: number;
  y: number;
  baseY: number;
  z: number;
  active: boolean;
  dodgeAwarded: boolean;
}

export function createObstacleInstance(
  id: string,
  type: ObstacleType,
  lane: LaneIndex,
  z: number,
  baseY: number = COORDINATE_SYSTEM.floorHeight,
): ObstacleInstance {
  const spec = OBSTACLE_SPECS[type];
  return {
    id,
    type,
    lane,
    x: getLaneX(lane),
    y: baseY + spec.clearanceBelowY,
    baseY,
    z,
    active: true,
    dodgeAwarded: false,
  };
}

export function getObstacleWorldHitbox(obs: ObstacleInstance): AABB {
  const spec = OBSTACLE_SPECS[obs.type];
  const halfW = spec.width * 0.5;
  const halfD = spec.depth * 0.5;
  return {
    minX: obs.x - halfW,
    maxX: obs.x + halfW,
    minY: obs.y,
    maxY: obs.y + spec.height,
    minZ: obs.z - halfD,
    maxZ: obs.z + halfD,
  };
}
