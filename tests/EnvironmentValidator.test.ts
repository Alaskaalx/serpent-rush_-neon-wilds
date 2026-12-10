import test from 'node:test';
import assert from 'node:assert/strict';
import { ObjectCategory } from '../src/config/worldConfig';
import { EnvironmentRegistry } from '../src/environments/EnvironmentRegistry';
import type { TrackSegmentSpec } from '../src/environments/EnvironmentSchema';
import { EnvironmentValidator } from '../src/environments/EnvironmentValidator';
import {
  ANCIENT_RUINS_ENVIRONMENT,
  ANCIENT_RUINS_STARTER_SEGMENT,
} from '../src/environments/segments/starterFoundation';

test('ANCIENT_RUINS_STARTER_SEGMENT passes geometric validation and registers cleanly', () => {
  const result = EnvironmentValidator.validateSegment(ANCIENT_RUINS_STARTER_SEGMENT);
  assert.equal(result.valid, true, result.errors.join('; '));

  const registry = new EnvironmentRegistry();
  registry.register(ANCIENT_RUINS_ENVIRONMENT);
  assert.equal(registry.getAll().length, 1);
  assert.equal(
    registry.getSegment('ancient_ruins', 'ancient_ruins_starter_01')?.id,
    'ancient_ruins_starter_01',
  );
});

test('EnvironmentValidator rejects misaligned lanes, wrong exitZ, and non-finite transforms', () => {
  const broken: TrackSegmentSpec = {
    ...ANCIENT_RUINS_STARTER_SEGMENT,
    id: 'broken_seg',
    lanes: [-4, 0, 4],
    exitZ: -20,
    obstacles: [
      {
        id: 'bad_rock',
        category: ObjectCategory.OBSTACLE,
        active: true,
        transform: {
          position: { x: Number.NaN, y: 0, z: -10 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        visual: { modelId: 'rock_01' },
        collision: { enabled: true, shape: 'box', halfExtents: { x: 0.5, y: 0.5, z: 0.5 } },
      },
    ],
  };

  const result = EnvironmentValidator.validateSegment(broken);
  assert.equal(result.valid, false);
  assert.ok(result.errors.length >= 3);
});

test('EnvironmentValidator rejects decorations blocking playable snake lanes', () => {
  const invadingDeco: TrackSegmentSpec = {
    ...ANCIENT_RUINS_STARTER_SEGMENT,
    decorations: [
      {
        id: 'blocking_tree',
        category: ObjectCategory.DECORATION,
        active: true,
        transform: {
          position: { x: 0, y: 0, z: -15 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        visual: { modelId: 'tree_01' },
        collision: { enabled: false, shape: 'none', halfExtents: { x: 0, y: 0, z: 0 } },
      },
    ],
  };

  const result = EnvironmentValidator.validateSegment(invadingDeco);
  assert.equal(result.valid, false);
  assert.match(result.errors[0], /invade a trajetória/i);
});

test('EnvironmentValidator validates segment-to-segment continuity', () => {
  const segA: TrackSegmentSpec = { ...ANCIENT_RUINS_STARTER_SEGMENT, entryZ: 0, exitZ: -40 };
  const segBValid: TrackSegmentSpec = {
    ...ANCIENT_RUINS_STARTER_SEGMENT,
    id: 'seg_b',
    entryZ: -40,
    exitZ: -80,
  };
  const segBBroken: TrackSegmentSpec = {
    ...ANCIENT_RUINS_STARTER_SEGMENT,
    id: 'seg_c',
    entryZ: -45,
    exitZ: -85,
  };

  assert.equal(EnvironmentValidator.validateContinuity(segA, segBValid).valid, true);
  assert.equal(EnvironmentValidator.validateContinuity(segA, segBBroken).valid, false);
});
