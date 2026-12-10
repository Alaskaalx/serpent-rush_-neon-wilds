import test from 'node:test';
import assert from 'node:assert/strict';
import { LaneIndex } from '../src/config/gameConfig';
import { CollectibleType, createCollectibleInstance } from '../src/game/Collectible';
import { CollisionSystem } from '../src/game/CollisionSystem';
import {
  ObstacleType,
  createObstacleInstance,
  getObstacleWorldHitbox,
} from '../src/game/Obstacle';
import { PlayerSnake } from '../src/game/PlayerSnake';

test('CollisionSystem detects standing collision on HIGH_GATE but clears when sliding', () => {
  const snake = new PlayerSnake();
  const collision = new CollisionSystem();
  const gate = createObstacleInstance('gate_1', ObstacleType.HIGH_GATE, LaneIndex.CENTER, 0);

  // Standing snake (height 1.1) collides with HIGH_GATE (clearanceBelowY 0.76)
  const standRes = collision.resolve(snake.getWorldHitbox(), 0, [gate], []);
  assert.equal(standRes.hitObstacle?.id, 'gate_1');

  // Sliding snake (height 0.52 < 0.76) clears cleanly underneath
  snake.slide();
  const slideRes = collision.resolve(snake.getWorldHitbox(), 0, [gate], []);
  assert.equal(slideRes.hitObstacle, null);
});

test('CollisionSystem detects ROCK hit on ground and clears when jumping', () => {
  const snake = new PlayerSnake();
  const collision = new CollisionSystem();
  const rock = createObstacleInstance('rock_1', ObstacleType.ROCK, LaneIndex.CENTER, 0);

  const groundRes = collision.resolve(snake.getWorldHitbox(), 0, [rock], []);
  assert.equal(groundRes.hitObstacle?.id, 'rock_1');

  // Jump high enough to clear rock height (1.15)
  snake.jump();
  for (let i = 0; i < 8; i++) {
    snake.update(0.03);
  }
  const airHitbox = snake.getWorldHitbox();
  const airRes = collision.resolve(
    { ...airHitbox, minZ: -0.6, maxZ: 0.6 },
    0,
    [rock],
    [],
  );
  assert.equal(airRes.hitObstacle, null);
});

test('CollisionSystem collects crystals once and awards dodge bonuses after passing', () => {
  const snake = new PlayerSnake();
  const collision = new CollisionSystem();
  const crystal = createCollectibleInstance('c_1', CollectibleType.RARE_CRYSTAL, LaneIndex.CENTER, 0);
  const sideObs = createObstacleInstance('obs_side', ObstacleType.SIDE_BARRIER, LaneIndex.LEFT, 0);

  const obsBox = getObstacleWorldHitbox(sideObs);
  assert.equal(obsBox.minX < -1.5, true); // centered on LEFT lane (-3)

  // Collect crystal at Z = 0, then pass side obstacle at Z = -3
  const res1 = collision.resolve(snake.getWorldHitbox(), 0, [sideObs], [crystal]);
  assert.equal(res1.hitObstacle, null);
  assert.equal(res1.collectedItems.length, 1);
  assert.equal(crystal.collected, true);

  const res2 = collision.resolve(
    { ...snake.getWorldHitbox(), minZ: -4, maxZ: -2.5 },
    -3.2,
    [sideObs],
    [crystal],
  );
  assert.equal(res2.collectedItems.length, 0);
  assert.equal(res2.dodgedObstacles.length, 1);
});
