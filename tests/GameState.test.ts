import test from 'node:test';
import assert from 'node:assert/strict';
import { GamePhase, GameStateMachine } from '../src/core/GameState';

test('GameStateMachine enforces valid transitions and rejects invalid ones', () => {
  const fsm = new GameStateMachine();
  assert.equal(fsm.getPhase(), GamePhase.LOADING);

  // Invalid direct jump from LOADING to PLAYING or PAUSED
  assert.equal(fsm.transition(GamePhase.PLAYING), false);
  assert.equal(fsm.transition(GamePhase.PAUSED), false);
  assert.equal(fsm.getPhase(), GamePhase.LOADING);

  // Valid LOADING -> READY -> PLAYING
  assert.equal(fsm.transition(GamePhase.READY), true);
  assert.equal(fsm.transition(GamePhase.PAUSED), false);
  assert.equal(fsm.transition(GamePhase.PLAYING), true);

  // PLAYING -> PAUSED -> PLAYING
  assert.equal(fsm.transition(GamePhase.PAUSED), true);
  assert.equal(fsm.transition(GamePhase.GAME_OVER), false);
  assert.equal(fsm.transition(GamePhase.PLAYING), true);

  // PLAYING -> GAME_OVER -> PLAYING (restart)
  assert.equal(fsm.transition(GamePhase.GAME_OVER), true);
  assert.equal(fsm.transition(GamePhase.PAUSED), false);
  assert.equal(fsm.transition(GamePhase.PLAYING), true);
});

test('GameStateMachine notifies subscribers only on successful state change', () => {
  const fsm = new GameStateMachine();
  const events: Array<[GamePhase, GamePhase]> = [];

  const unsubscribe = fsm.subscribe((next, prev) => {
    events.push([prev, next]);
  });

  fsm.transition(GamePhase.PLAYING); // invalid, ignored
  fsm.transition(GamePhase.READY);
  fsm.transition(GamePhase.READY); // same state, ignored
  fsm.transition(GamePhase.PLAYING);

  assert.deepEqual(events, [
    [GamePhase.LOADING, GamePhase.READY],
    [GamePhase.READY, GamePhase.PLAYING],
  ]);

  unsubscribe();
  fsm.transition(GamePhase.PAUSED);
  assert.equal(events.length, 2);
});
