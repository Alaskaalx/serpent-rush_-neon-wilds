import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVEMENT_CONFIG } from '../src/config/gameConfig';
import { CollectibleType } from '../src/game/Collectible';
import { DifficultyManager } from '../src/game/DifficultyManager';
import { ScoreSystem } from '../src/game/ScoreSystem';

test('ScoreSystem accumulates distance, crystal multiplier, dodges, and missions', () => {
  const score = new ScoreSystem();
  score.addDistance(50);
  assert.equal(score.getDistanceMeters(), 50);
  assert.equal(score.getScore(), 100);

  // Collect 8 common crystals to reach x2 multiplier
  for (let i = 0; i < 8; i++) {
    score.addCrystal(CollectibleType.COMMON_CRYSTAL);
  }
  assert.equal(score.getMultiplier(), 2);
  assert.equal(score.getCrystals(), 8);

  // Reach 15 crystals to complete first mission (+250 bonus)
  const beforeMission = score.getScore();
  for (let i = 0; i < 7; i++) {
    score.addCrystal(CollectibleType.COMMON_CRYSTAL);
  }
  assert.equal(score.getCompletedMissionsCount(), 1);
  assert.ok(score.getScore() > beforeMission + 250);

  score.reset();
  assert.equal(score.getScore(), 0);
  assert.equal(score.getMultiplier(), 1);
});

test('DifficultyManager ramps speed smoothly up to maxSpeed', () => {
  const diff = new DifficultyManager();
  const start = diff.getProfile(0);
  assert.equal(start.speed, MOVEMENT_CONFIG.baseSpeed);
  assert.equal(start.obstacleRowsPerSegment, 1);

  diff.update(40);
  const mid = diff.getProfile(400);
  assert.ok(mid.speed > start.speed && mid.speed <= MOVEMENT_CONFIG.maxSpeed);

  diff.update(200);
  const max = diff.getProfile(2500);
  assert.equal(max.speed, MOVEMENT_CONFIG.maxSpeed);
  assert.equal(max.obstacleRowsPerSegment, 3);
});
