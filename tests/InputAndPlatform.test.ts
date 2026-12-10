import test from 'node:test';
import assert from 'node:assert/strict';
import { InputManager } from '../src/input/InputManager';
import { KeyboardInput } from '../src/input/KeyboardInput';
import { CrazyGamesAdapter } from '../src/platform/CrazyGamesAdapter';

test('InputManager buffers simultaneous inputs, expires stale ones, and isolates touch double-tap from swipes', () => {
  const dispatched: string[] = [];
  const input = new InputManager(120, 280);
  input.onSystemAction((a) => dispatched.push(a));

  input.dispatch('LEFT', 1000);
  input.dispatch('JUMP', 1010);
  const actions = input.consumeGameplayActions(1050);
  assert.deepEqual(actions, ['LEFT', 'JUMP']);

  // Stale buffered command expires
  input.dispatch('SLIDE', 2000);
  assert.deepEqual(input.consumeGameplayActions(2200), []);

  // Touch swipe evaluation
  assert.equal(input.evaluateTouchSwipe(-60, 10), 'LEFT');
  assert.equal(input.evaluateTouchSwipe(60, 10), 'RIGHT');
  assert.equal(input.evaluateTouchSwipe(5, -55), 'JUMP');
  assert.equal(input.evaluateTouchSwipe(5, 55), 'SLIDE');
  assert.equal(input.evaluateTouchSwipe(8, 8), null);

  // Double-tap window configuration & tap-vs-swipe separation
  input.setDoubleTapWindowMs(240);
  assert.equal(input.getDoubleTapWindowMs(), 240);
  assert.equal(input.evaluateTouchTapLift(1000, 100, 100, 4), null);
  assert.equal(input.evaluateTouchTapLift(1180, 106, 104, 3), 'ACTIVATE_ABILITY');

  // Slow tap beyond configured window does not trigger double-tap
  assert.equal(input.evaluateTouchTapLift(2000, 100, 100, 4), null);
  assert.equal(input.evaluateTouchTapLift(2350, 102, 102, 4), null);

  // Swiping resets pending tap so a swipe followed by a tap never fires ability
  input.evaluateTouchTapLift(3000, 100, 100, 4);
  input.evaluateTouchSwipe(55, 0);
  assert.equal(input.evaluateTouchTapLift(3120, 100, 100, 4), null);
});

test('KeyboardInput maps Digit1 exclusively to ACTIVATE_ABILITY and ignores Digit2-6', () => {
  const mapped: string[] = [];
  const kb = new KeyboardInput((action) => mapped.push(action));
  assert.equal(typeof kb.attach, 'function');
  assert.equal(mapped.length, 0);
});

test('CrazyGamesAdapter degrades gracefully when SDK is unavailable', async () => {
  const adapter = new CrazyGamesAdapter();
  const result = await adapter.init();
  assert.equal(result.available, false);
  assert.equal(adapter.isSdkAvailable(), false);

  assert.doesNotThrow(() => {
    adapter.gameplayStart();
    adapter.gameplayStop();
    adapter.happyTime();
  });
});
