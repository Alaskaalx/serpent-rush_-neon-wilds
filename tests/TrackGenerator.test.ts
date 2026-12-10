import test from 'node:test';
import assert from 'node:assert/strict';
import { LaneIndex } from '../src/config/gameConfig';
import { EnvironmentRegistry } from '../src/environments/EnvironmentRegistry';
import { EnvironmentValidator } from '../src/environments/EnvironmentValidator';
import {
  ALL_ENVIRONMENTS,
  ENVIRONMENT_PROGRESSION_ORDER,
  SEGMENTS_PER_BIOME,
} from '../src/environments/themes/environmentCatalog';
import { DifficultyManager } from '../src/game/DifficultyManager';
import { ObstacleType, createObstacleInstance } from '../src/game/Obstacle';
import { ObstacleDifficultyManager } from '../src/game/ObstacleDifficultyManager';
import { ObstaclePathValidator } from '../src/game/ObstaclePathValidator';
import { TrackGenerator, verifyRowSolvable } from '../src/game/TrackGenerator';
import { getSegmentEndPose } from '../src/game/TrackPath';
import { WordCollectionManager } from '../src/progression/WordCollectionManager';

test('TrackGenerator produces continuous C1 curved & straight valid segments across all 20 biomes and 6 stages', () => {
  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) {
    registry.register(env);
  }

  const diff = new DifficultyManager();
  diff.update(60);
  const profile = diff.getProfile(800);

  const gen1 = new TrackGenerator(registry, 777, new WordCollectionManager());
  const gen2 = new TrackGenerator(registry, 777, new WordCollectionManager());

  const seenThemes = new Set<string>();
  const seenStages = new Set<string>();
  let prevSeg = null;
  const totalSegments = ENVIRONMENT_PROGRESSION_ORDER.length * SEGMENTS_PER_BIOME;

  assert.equal(ENVIRONMENT_PROGRESSION_ORDER.length, 20);
  assert.equal(SEGMENTS_PER_BIOME, 24);

  for (let i = 0; i < totalSegments; i++) {
    const seg1 = gen1.generateNextSegment(profile);
    const seg2 = gen2.generateNextSegment(profile);

    assert.equal(seg1.spec.id, seg2.spec.id);
    assert.equal(seg1.obstacles.length, seg2.obstacles.length);
    assert.equal(seg1.collectibles.length, seg2.collectibles.length);
    assert.equal(seg1.path.curveAngleRad, seg2.path.curveAngleRad);

    if (i === 0) {
      // Safe opening: no obstacles inside first 32 meters (Z > -32) and straight start
      assert.equal(seg1.path.curveAngleRad, 0);
      for (const obs of seg1.obstacles) {
        assert.ok(obs.z <= -32, `First segment obstacle too close at z=${obs.z}`);
      }
    }

    assert.equal(EnvironmentValidator.validateSegment(seg1.spec).valid, true);
    if (prevSeg) {
      assert.equal(EnvironmentValidator.validateContinuity(prevSeg.spec, seg1.spec).valid, true);
      const prevEnd = getSegmentEndPose(prevSeg.path);
      assert.ok(Math.abs(prevEnd.x - seg1.path.startWorldPos.x) < 1e-4);
      assert.ok(Math.abs(prevEnd.z - seg1.path.startWorldPos.z) < 1e-4);
      assert.ok(Math.abs(prevEnd.yaw - seg1.path.startYaw) < 1e-4);
    }

    prevSeg = seg1;
    seenThemes.add(seg1.themeId);
    seenStages.add(seg1.biomeStage);

    const rowsByZ = new Map<number, typeof seg1.obstacles>();
    for (const obs of seg1.obstacles) {
      const list = rowsByZ.get(obs.z) ?? [];
      list.push(obs);
      rowsByZ.set(obs.z, list);
    }
    for (const row of rowsByZ.values()) {
      assert.equal(verifyRowSolvable(row).hasValidRoute, true);
      // On sharp curves, complexity is kept fair (max 1 obstacle per row)
      if (Math.abs(seg1.path.curveAngleRad) >= 0.16) {
        assert.ok(row.length <= 1);
      }
    }
  }

  assert.equal(seenThemes.size, 20);
  assert.equal(seenStages.size, 6);
});

test('ObstaclePathValidator repairs impossible 3-lane full blocks and checks cross-row spacing', () => {
  const impossibleRow = [
    createObstacleInstance('b1', ObstacleType.SIDE_BARRIER, LaneIndex.LEFT, -80),
    createObstacleInstance('b2', ObstacleType.HAZARD_CRYSTAL, LaneIndex.CENTER, -80),
    createObstacleInstance('b3', ObstacleType.MAGMA_PILLAR, LaneIndex.RIGHT, -80),
  ];

  assert.equal(ObstaclePathValidator.validateSequence([], impossibleRow, 20, 22).isValid, false);
  const repaired = ObstaclePathValidator.enforceSolvableRow([], impossibleRow, 20, 22);
  assert.equal(ObstaclePathValidator.validateSequence([], repaired, 20, 22).isValid, true);

  const rowLeftOpen = [
    createObstacleInstance('p1', ObstacleType.SIDE_BARRIER, LaneIndex.CENTER, -60),
    createObstacleInstance('p2', ObstacleType.SIDE_BARRIER, LaneIndex.RIGHT, -60),
  ];
  const rowRightOpen = [
    createObstacleInstance('n1', ObstacleType.SIDE_BARRIER, LaneIndex.LEFT, -64),
    createObstacleInstance('n2', ObstacleType.SIDE_BARRIER, LaneIndex.CENTER, -64),
  ];
  assert.equal(ObstaclePathValidator.validateSequence(rowLeftOpen, rowRightOpen, 4, 32).isValid, false);
  assert.equal(ObstaclePathValidator.validateSequence(rowLeftOpen, rowRightOpen, 26, 20).isValid, true);
});

test('ObstacleDifficultyManager scales spacing and complexity cleanly with speed and progression', () => {
  const diff = new DifficultyManager();
  const baseEarly = diff.getProfile(40);
  diff.update(75);
  const baseLate = diff.getProfile(1800);

  const mgr = new ObstacleDifficultyManager();
  const early = mgr.evaluate(baseEarly, 40, baseEarly.speed);
  const late = mgr.evaluate(baseLate, 1800, baseLate.speed);

  assert.equal(early.maxBlockedLanes, 1);
  assert.equal(late.maxBlockedLanes, 2);
  assert.ok(late.minRowSpacingMeters >= 16);
  assert.ok(late.obstacleRowsPerSegment >= early.obstacleRowsPerSegment);
});
