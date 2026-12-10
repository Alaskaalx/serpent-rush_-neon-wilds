import { COORDINATE_SYSTEM } from '../../config/gameConfig';
import { ObjectCategory } from '../../config/worldConfig';
import type { EnvironmentDefinition, TrackSegmentSpec } from '../EnvironmentSchema';

export const ANCIENT_RUINS_STARTER_SEGMENT: TrackSegmentSpec = {
  id: 'ancient_ruins_starter_01',
  themeId: 'ancient_ruins',
  width: COORDINATE_SYSTEM.trackWidth,
  length: COORDINATE_SYSTEM.defaultSegmentLength,
  floorHeight: COORDINATE_SYSTEM.floorHeight,
  lanes: [...COORDINATE_SYSTEM.lanes],
  entryZ: 0,
  exitZ: -COORDINATE_SYSTEM.defaultSegmentLength,
  objects: [
    {
      id: 'starter_deck_floor',
      category: ObjectCategory.FLOOR,
      active: true,
      transform: {
        position: { x: 0, y: -0.4, z: -20 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      },
      visual: { modelId: 'ruins_deck_slab' },
      collision: {
        enabled: true,
        shape: 'box',
        halfExtents: { x: 6, y: 0.4, z: 20 },
      },
    },
  ],
  obstacles: [],
  collectibles: [],
  collisionZones: [],
  decorations: [
    {
      id: 'ruin_pillar_left_01',
      category: ObjectCategory.DECORATION,
      active: true,
      transform: {
        position: { x: -7.4, y: 0, z: -10 },
        rotation: { x: 0, y: 0.15, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      },
      visual: { modelId: 'ancient_pillar_crystal' },
      collision: { enabled: false, shape: 'none', halfExtents: { x: 0, y: 0, z: 0 } },
    },
    {
      id: 'ruin_pillar_right_01',
      category: ObjectCategory.DECORATION,
      active: true,
      transform: {
        position: { x: 7.4, y: 0, z: -10 },
        rotation: { x: 0, y: -0.15, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      },
      visual: { modelId: 'ancient_pillar_crystal' },
      collision: { enabled: false, shape: 'none', halfExtents: { x: 0, y: 0, z: 0 } },
    },
    {
      id: 'ruin_pillar_left_02',
      category: ObjectCategory.DECORATION,
      active: true,
      transform: {
        position: { x: -7.4, y: 0, z: -28 },
        rotation: { x: 0, y: -0.1, z: 0 },
        scale: { x: 1, y: 1.15, z: 1 },
      },
      visual: { modelId: 'ancient_pillar_crystal' },
      collision: { enabled: false, shape: 'none', halfExtents: { x: 0, y: 0, z: 0 } },
    },
    {
      id: 'ruin_pillar_right_02',
      category: ObjectCategory.DECORATION,
      active: true,
      transform: {
        position: { x: 7.4, y: 0, z: -28 },
        rotation: { x: 0, y: 0.1, z: 0 },
        scale: { x: 1, y: 1.15, z: 1 },
      },
      visual: { modelId: 'ancient_pillar_crystal' },
      collision: { enabled: false, shape: 'none', halfExtents: { x: 0, y: 0, z: 0 } },
    },
  ],
};

export const ANCIENT_RUINS_ENVIRONMENT: EnvironmentDefinition = {
  id: 'ancient_ruins',
  name: 'Ruínas Ancestrais Bioluminescentes',
  paletteId: 'neon_wilds',
  segmentSpecs: [ANCIENT_RUINS_STARTER_SEGMENT],
};
