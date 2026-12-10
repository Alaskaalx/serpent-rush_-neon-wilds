import test from 'node:test';
import assert from 'node:assert/strict';
import { LaneIndex, PLAYER_HITBOX, getLaneX } from '../src/config/gameConfig';
import { PlayerSnake } from '../src/game/PlayerSnake';

test('PlayerSnake switches lanes smoothly via damping without teleporting', () => {
  const snake = new PlayerSnake();
  assert.equal(snake.getLane(), LaneIndex.CENTER);
  assert.equal(snake.getPosition().x, 0);

  assert.equal(snake.moveLeft(), true);
  assert.equal(snake.getLane(), LaneIndex.LEFT);

  // One frame shouldn't snap instantly to -3
  snake.update(0.016);
  const xAfter1Frame = snake.getPosition().x;
  assert.ok(xAfter1Frame < 0 && xAfter1Frame > getLaneX(LaneIndex.LEFT));

  // After ~0.6s it converges cleanly to -3
  for (let i = 0; i < 40; i++) {
    snake.update(0.016);
  }
  assert.equal(snake.getPosition().x, getLaneX(LaneIndex.LEFT));
  assert.equal(snake.moveLeft(), false); // cannot go beyond LEFT
});

test('PlayerSnake jump and slide adjust vertical state and hitbox accurately', () => {
  const snake = new PlayerSnake();
  const standBox = snake.getWorldHitbox();
  assert.equal(standBox.maxY - standBox.minY, PLAYER_HITBOX.standingHeight);

  // Jump rises above ground and lands back
  assert.equal(snake.jump(), true);
  assert.equal(snake.isGrounded(), false);
  assert.equal(snake.jump(), false); // no double jump in air
  snake.update(0.05);
  assert.ok(snake.getPosition().y > 0.3);

  for (let i = 0; i < 60; i++) {
    snake.update(0.02);
  }
  assert.equal(snake.isGrounded(), true);
  assert.equal(snake.getPosition().y, 0);

  // Slide lowers hitbox height to slidingHeight then recovers
  assert.equal(snake.slide(), true);
  assert.equal(snake.isSliding(), true);
  const slideBox = snake.getWorldHitbox();
  assert.equal(slideBox.maxY - slideBox.minY, PLAYER_HITBOX.slidingHeight);

  for (let i = 0; i < 45; i++) {
    snake.update(0.02);
  }
  assert.equal(snake.isSliding(), false);
});

test('Visual crystal growth increases body segments without altering primary hitbox', () => {
  const snake = new PlayerSnake();
  const baseBox = snake.getWorldHitbox();
  const baseSegments = snake.getVisibleSegmentCount();

  snake.applyCrystalGrowth(30);
  const grownBox = snake.getWorldHitbox();

  assert.ok(snake.getVisibleSegmentCount() > baseSegments);
  assert.deepEqual(grownBox, baseBox);
});
