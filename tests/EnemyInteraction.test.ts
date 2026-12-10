import test from 'node:test';
import assert from 'node:assert/strict';
import { LaneIndex, getLaneX } from '../src/config/gameConfig';
import { ChaserType } from '../src/config/economyConfig';
import {
  FrontalAdversaryManager,
  type FrontalAdversaryPhase,
} from '../src/game/FrontalAdversaryManager';
import {
  ChaserManager,
  computeEagleDropLeadDistance,
} from '../src/game/ChaserManager';
import type { EnemyBehaviorState } from '../src/game/EnemyBehaviorState';
import { ObstacleType, type ObstacleInstance } from '../src/game/Obstacle';
import { TrackGenerator } from '../src/game/TrackGenerator';
import { EnvironmentRegistry } from '../src/environments/EnvironmentRegistry';
import { ALL_ENVIRONMENTS } from '../src/environments/themes/environmentCatalog';
import { DifficultyManager } from '../src/game/DifficultyManager';

function makeTrackSegments(count = 14) {
  const reg = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) reg.register(env);
  const gen = new TrackGenerator(reg, 2026);
  const diff = new DifficultyManager();
  const segs = [];
  for (let i = 0; i < count; i++) {
    segs.push(gen.generateNextSegment(diff.getProfile(i * 30), 0));
  }
  return segs;
}

test('EnemyInteraction 1: FrontalAdversaryManager traverses full FSM lifecycle with mandatory telegraph before attack', () => {
  const fam = new FrontalAdversaryManager();
  const seenStates = new Set<EnemyBehaviorState>();
  const seenPhases = new Set<FrontalAdversaryPhase>();

  fam.spawnEncounter(0, LaneIndex.CENTER, {
    type: 'CHARGER_BEAST',
    initialLane: LaneIndex.CENTER,
    distanceAhead: 84,
  });
  seenStates.add(fam.getBehaviorState());

  let playerS = 0;
  let telegraphDurationSeconds = 0;
  let sawAttackBeforeTelegraph = false;
  let dodgedCount = 0;

  for (let step = 0; step < 320; step++) {
    const dt = 0.05;
    playerS += 18 * dt;
    // Dodge to RIGHT once telegraph starts
    const playerLane =
      fam.getPhase() === 'DECIDING_HESITATION' || fam.getPhase() === 'CHARGING'
        ? LaneIndex.RIGHT
        : LaneIndex.CENTER;

    if (fam.getBehaviorState() === 'PREPARE_ATTACK') {
      telegraphDurationSeconds += dt;
    }
    if (fam.getBehaviorState() === 'ATTACK' && telegraphDurationSeconds <= 0) {
      sawAttackBeforeTelegraph = true;
    }

    const ev = fam.update(dt, playerS, playerLane, 0, 18, [], false, false, []);
    if (ev.dodgedCleanly) dodgedCount += 1;
    seenStates.add(fam.getBehaviorState());
    seenPhases.add(fam.getPhase());

    if (fam.getBehaviorState() === 'EVENT_COMPLETE') break;
  }

  assert.equal(sawAttackBeforeTelegraph, false, 'Must NEVER attack without prior telegraph');
  assert.ok(telegraphDurationSeconds >= 0.5, `Telegraph must be readable (>=0.5s), got ${telegraphDurationSeconds}`);
  assert.ok(seenStates.has('DETECT_PLAYER'));
  assert.ok(seenStates.has('APPROACH'));
  assert.ok(seenStates.has('OBSERVE'));
  assert.ok(seenStates.has('PREPARE_ATTACK'));
  assert.ok(seenStates.has('ATTACK'));
  assert.ok(seenStates.has('RECOVER'));
  assert.ok(seenStates.has('RETREAT'));
  assert.ok(seenStates.has('EVENT_COMPLETE'));
  assert.equal(dodgedCount, 1, 'Clean dodge must award exactly once');
});

test('EnemyInteraction 2: real hitbox check uses continuous playerHitbox/playerX and guards against multi-hit', () => {
  const fam = new FrontalAdversaryManager();
  fam.spawnEncounter(0, LaneIndex.CENTER, {
    type: 'IRON_RAM',
    initialLane: LaneIndex.CENTER,
    distanceAhead: 45,
  });

  let playerS = 0;
  let hits = 0;
  for (let step = 0; step < 200; step++) {
    const dt = 0.04;
    playerS += 20 * dt;
    const playerHitbox = {
      minX: -0.55,
      maxX: 0.55,
      minY: 0,
      maxY: 1.5,
      minZ: -playerS - 0.6,
      maxZ: -playerS + 0.6,
    };
    const ev = fam.update(dt, playerS, LaneIndex.CENTER, 0, 20, [], false, false, [], {
      playerHitbox,
      playerX: 0,
    });
    if (ev.hitPlayer) hits += 1;
  }

  assert.equal(hits, 1, 'Single frontal charge must hit at most once');

  // Verify mid-lane-change continuous playerX outside hitbox does NOT cause phantom hit
  const famSide = new FrontalAdversaryManager();
  famSide.spawnEncounter(0, LaneIndex.CENTER, {
    type: 'IRON_RAM',
    initialLane: LaneIndex.CENTER,
    distanceAhead: 45,
  });
  let sideS = 0;
  let sideHits = 0;
  for (let step = 0; step < 200; step++) {
    const dt = 0.04;
    sideS += 20 * dt;
    // Player shifted laterally to x = +1.85 (still labeled near center/right boundary, physically clear of CENTER hitbox [-0.72..0.72])
    const px = famSide.getPhase() === 'CHARGING' ? 1.85 : 0;
    const playerHitbox = {
      minX: px - 0.55,
      maxX: px + 0.55,
      minY: 0,
      maxY: 1.5,
      minZ: -sideS - 0.6,
      maxZ: -sideS + 0.6,
    };
    const ev = famSide.update(dt, sideS, LaneIndex.CENTER, 0, 20, [], false, false, [], {
      playerHitbox,
      playerX: px,
    });
    if (ev.hitPlayer) sideHits += 1;
  }
  assert.equal(sideHits, 0, 'Physically clear playerHitbox must not trigger phantom hit');
});

test('EnemyInteraction 3: shield block triggers visible RECOVER -> RETREAT -> EVENT_COMPLETE recoil', () => {
  const fam = new FrontalAdversaryManager();
  fam.spawnEncounter(0, LaneIndex.CENTER, {
    type: 'ABYSSAL_KNIGHT',
    initialLane: LaneIndex.CENTER,
    distanceAhead: 45,
  });

  let playerS = 0;
  let blocked = false;
  let sawRecover = false;
  let sawRetreat = false;
  let sawComplete = false;

  for (let step = 0; step < 260; step++) {
    const dt = 0.04;
    playerS += 20 * dt;
    const ev = fam.update(dt, playerS, LaneIndex.CENTER, 0, 20, [], false, false, []);
    if (ev.hitPlayer && !blocked) {
      blocked = true;
      fam.onShieldBlocked();
      assert.equal(fam.getBehaviorState(), 'RECOVER');
      assert.equal(fam.getSnapshot(playerS).shieldRecoil, true);
    }
    if (blocked) {
      if (fam.getBehaviorState() === 'RECOVER') sawRecover = true;
      if (fam.getBehaviorState() === 'RETREAT') sawRetreat = true;
      if (fam.getBehaviorState() === 'EVENT_COMPLETE') {
        sawComplete = true;
        break;
      }
    }
  }

  assert.equal(blocked, true);
  assert.equal(sawRecover, true);
  assert.equal(sawRetreat, true);
  assert.equal(sawComplete, true);
});

test('EnemyInteraction 4: frontal enemy guarantees >=1 escape lane and never clips solid obstacles/structures', () => {
  const fam = new FrontalAdversaryManager();
  const obstacles: ObstacleInstance[] = [
    {
      id: 'obs_left',
      type: ObstacleType.SIDE_BARRIER,
      lane: LaneIndex.LEFT,
      x: getLaneX(LaneIndex.LEFT),
      y: 0,
      baseY: 0,
      z: -60,
      active: true,
      dodgeAwarded: false,
    },
    {
      id: 'obs_right',
      type: ObstacleType.SIDE_BARRIER,
      lane: LaneIndex.RIGHT,
      x: getLaneX(LaneIndex.RIGHT),
      y: 0,
      baseY: 0,
      z: -60,
      active: true,
      dodgeAwarded: false,
    },
  ];

  // Only CENTER is open; chooseTacticalLane must NOT lock player into a zero-escape trap
  const chosen = fam.chooseTacticalLane(LaneIndex.CENTER, obstacles, 60, []);
  assert.notEqual(chosen, LaneIndex.CENTER, 'Must preserve the sole open escape lane for the player');

  // Verify spatial validation rejects direct overlap with solid pillar
  const evalHit = fam.evaluateSpatialPosition(60, getLaneX(LaneIndex.LEFT), 0, [], obstacles);
  assert.equal(evalHit.valid, false);
  assert.equal(evalHit.blockedReason, 'SOLID_OBSTACLE');
});

test('EnemyInteraction 5: Eagle encounter ALWAYS telegraphs via PREPARING_ATTACK before DIVE_ATTACK and cleans pool on EVENT_COMPLETE', () => {
  const cm = new ChaserManager();
  const segs = makeTrackSegments(16);
  cm.triggerChase(ChaserType.PREDATOR_EAGLE, true, 0.0);

  let playerS = 200;
  let prevBossState = cm.getBossState();
  let instantDiveWithoutPrepare = false;
  const seenBehaviorStates = new Set<EnemyBehaviorState>();

  for (let step = 0; step < 900; step++) {
    const dt = 0.05;
    playerS += 22 * dt;
    const ev = cm.update(
      dt,
      playerS,
      [],
      LaneIndex.CENTER,
      false,
      segs,
      'ancient_forest',
      22,
      0.3,
    );
    const curBoss = cm.getBossState();
    seenBehaviorStates.add(cm.getBehaviorState());

    if (curBoss === 'DIVE_ATTACK' && prevBossState !== 'DIVE_ATTACK' && prevBossState !== 'PREPARING_ATTACK') {
      instantDiveWithoutPrepare = true;
    }

    if (ev.dropSpawned) {
      // Drop must ALWAYS land ahead of player (never directly on top of player)
      assert.ok(
        ev.dropSpawned.targetS > playerS + 14,
        `Drop targetS=${ev.dropSpawned.targetS} must be well ahead of playerS=${playerS}`,
      );
    }

    prevBossState = curBoss;
    if (curBoss === 'EVENT_COMPLETE') break;
  }

  assert.equal(instantDiveWithoutPrepare, false, 'Eagle dive must NEVER bypass PREPARING_ATTACK telegraph');
  assert.ok(seenBehaviorStates.has('OBSERVE') || seenBehaviorStates.has('PURSUE'));
  assert.ok(seenBehaviorStates.has('PREPARE_ATTACK'));
  assert.ok(seenBehaviorStates.has('ATTACK'));
  assert.ok(seenBehaviorStates.has('RETREAT'));
  assert.ok(seenBehaviorStates.has('EVENT_COMPLETE'));

  // No airborne unlanded drops should remain after EVENT_COMPLETE
  const lingeringAirborne = cm.getActiveDropHazards().filter((d) => !d.landed);
  assert.equal(lingeringAirborne.length, 0);

  // Verify lead distance scales positively with player speed
  const slowLead = computeEagleDropLeadDistance(16, 0, 0.5);
  const fastLead = computeEagleDropLeadDistance(34, 0.8, 0.5);
  assert.ok(fastLead > slowLead, 'Higher player speed must increase drop lead distance');
});
