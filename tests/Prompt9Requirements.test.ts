import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AbilityId } from '../src/config/abilityConfig';
import {
  BODY_SKIN_CATALOG,
  type SnakeBodyModelStyle,
} from '../src/config/customizationConfig';
import { ChaserType } from '../src/config/economyConfig';
import { LaneIndex, PLAYER_HITBOX } from '../src/config/gameConfig';
import { GamePhase } from '../src/core/GameState';
import { ResourceManager } from '../src/core/ResourceManager';
import { EnvironmentRegistry } from '../src/environments/EnvironmentRegistry';
import {
  BiomeBackdropController,
  VISTA_MID_MIN_CORRIDOR_CLEARANCE,
  computeMinDistanceToTrackCorridor,
} from '../src/environments/models/BiomeBackdrop';
import {
  ALL_ENVIRONMENTS,
  type EnvironmentThemeId,
} from '../src/environments/themes/environmentCatalog';
import { AbilityManager, NATIVE_CRYSTAL_MAGNET } from '../src/game/AbilityManager';
import {
  CHASER_CAPTURE_DISTANCE_METERS,
  ChaserManager,
  EAGLE_LATE_DODGE_TRIGGER_PROBABILITY,
} from '../src/game/ChaserManager';
import { CollectibleType, createCollectibleInstance } from '../src/game/Collectible';
import { CollisionSystem } from '../src/game/CollisionSystem';
import { DifficultyManager } from '../src/game/DifficultyManager';
import { FrontalAdversaryManager } from '../src/game/FrontalAdversaryManager';
import { ObstacleType, createObstacleInstance } from '../src/game/Obstacle';
import { PlayerSnake } from '../src/game/PlayerSnake';
import { TrackGenerator } from '../src/game/TrackGenerator';
import { applySnakeAppearance, createSnakeVisualRig } from '../src/graphics/ModelFactory';
import { SnakeAnimationController } from '../src/graphics/SnakeAnimationController';
import { CustomizationManager } from '../src/progression/CustomizationManager';

test('Predatory Eagle triggers conditionally on late frontal dodge, runs aerial shadow/sky intro, dives, and retreats on evasion', () => {
  const cm = new ChaserManager();

  // Conditional probability: high roll does NOT guarantee Eagle every run
  const rejected = cm.evaluateLateFrontalDodgeTrigger(250, EAGLE_LATE_DODGE_TRIGGER_PROBABILITY + 0.15);
  assert.equal(rejected, false);
  assert.equal(cm.isActive(), false);

  // Valid roll triggers Eagle aerial sequence
  const accepted = cm.evaluateLateFrontalDodgeTrigger(250, EAGLE_LATE_DODGE_TRIGGER_PROBABILITY * 0.5);
  assert.equal(accepted, true);
  const startSnap = cm.getSnapshot();
  assert.equal(startSnap.active, true);
  assert.equal(startSnap.type, ChaserType.PREDATOR_EAGLE);
  assert.equal(startSnap.eagleState, 'SHADOW_PASS');
  assert.ok(startSnap.altitudeMeters >= 8);
  assert.ok(startSnap.shadowForwardOffsetMeters > 0);

  // Advance through SHADOW_PASS -> SKY_APPROACH -> PURSUIT
  const seenStates = new Set<string>([startSnap.eagleState]);
  let sawWingbeat = false;
  let sawDive = false;
  for (let i = 0; i < 140; i++) {
    const ev = cm.update(0.1, 250 + i * 2.2);
    const snap = cm.getSnapshot();
    seenStates.add(snap.eagleState);
    if (ev.wingbeatDue) sawWingbeat = true;
    if (ev.diveStarted) {
      sawDive = true;
      // Lane maneuver evasion during dive should force Eagle into RETREAT
      const retreated = cm.onLaneManeuverDodge();
      assert.equal(retreated, true);
      assert.equal(cm.getSnapshot().eagleState, 'RETREAT');
      break;
    }
  }

  assert.ok(seenStates.has('SHADOW_PASS'));
  assert.ok(seenStates.has('SKY_APPROACH'));
  assert.ok(seenStates.has('PURSUIT'));
  assert.equal(sawWingbeat, true);
  assert.equal(sawDive, true);

  // Capture distance threshold works cleanly if player fails repeatedly
  const cmCapture = new ChaserManager();
  cmCapture.triggerChase(ChaserType.PREDATOR_EAGLE, true);
  let captured = false;
  for (let i = 0; i < 8; i++) {
    cmCapture.onStumblePenalty(7.5);
    const ev = cmCapture.update(0.1, 400 + i * 2);
    if (ev.caughtPlayer || cmCapture.getDistanceBehind() <= CHASER_CAPTURE_DISTANCE_METERS) {
      captured = true;
      break;
    }
  }
  assert.equal(captured, true);
});

test('BiomeBackdropController mounts world-anchored distant landmarks that stay static as snake moves and keep track corridor clear', () => {
  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);

  const generator = new TrackGenerator(registry, 777);
  const diff = new DifficultyManager();
  const segments = [];
  for (let i = 0; i < 12; i++) {
    segments.push(generator.generateNextSegment(diff.getProfile(i * 45), i));
  }

  const scene = new THREE.Scene();
  const res = new ResourceManager();
  const backdrop = new BiomeBackdropController(scene, res);

  backdrop.update(
    'ancient_forest' as EnvironmentThemeId,
    { x: 0, y: 0, z: -30 },
    1.0,
    0.016,
    segments,
    30,
  );

  const snapshotsAt30 = backdrop.getMountedChunkWorldSnapshots();
  assert.ok(snapshotsAt30.length >= 2);
  const firstLandmark = snapshotsAt30[0].landmarks[0];
  assert.ok(firstLandmark, 'Expected mounted chunk to contain landmarks');

  // Every mounted landmark must remain safely outside the track corridor
  for (const chunk of snapshotsAt30) {
    for (const lm of chunk.landmarks) {
      const clearance = computeMinDistanceToTrackCorridor(lm.x, lm.z, segments);
      assert.ok(
        clearance >= VISTA_MID_MIN_CORRIDOR_CLEARANCE - 0.1,
        `Landmark too close to corridor: ${clearance}`,
      );
    }
  }

  // Advance snake forward across multiple frames & lane offsets -> chunk coordinates MUST NOT move
  backdrop.update(
    'ancient_forest' as EnvironmentThemeId,
    { x: 3.1, y: 2.0, z: -72 },
    2.5,
    0.016,
    segments,
    72,
  );
  const snapshotsAt72 = backdrop.getMountedChunkWorldSnapshots();
  const matchingChunk = snapshotsAt72.find((c) => c.index === snapshotsAt30[0].index);
  assert.ok(matchingChunk);
  assert.equal(matchingChunk.landmarks[0].x, firstLandmark.x);
  assert.equal(matchingChunk.landmarks[0].z, firstLandmark.z);

  res.disposeAll();
});

test('FrontalAdversaryManager locks lane without speculation and enforces HIGH_JUMP-only aerial clearance', () => {
  // 1. No spontaneous tracking or future lane prediction while DECIDING_HESITATION -> CHARGING
  const famLock = new FrontalAdversaryManager();
  famLock.spawnEncounter(100, LaneIndex.LEFT, {
    type: 'ABYSSAL_KNIGHT',
    initialLane: LaneIndex.RIGHT,
    distanceAhead: 56,
  });

  // Advance until DECIDING_HESITATION settles targetLane on player's lane (LEFT)
  let lockedLane: LaneIndex | null = null;
  let s = 100;
  for (let i = 0; i < 40; i++) {
    s += 2.2;
    famLock.update(0.1, s, LaneIndex.LEFT, 0, 22, [], false, false);
    if (famLock.getPhase() === 'DECIDING_HESITATION' && famLock.getHesitationProgress() > 0.2) {
      lockedLane = famLock.getTargetLane();
      break;
    }
  }
  assert.equal(lockedLane, LaneIndex.LEFT);

  // Player waits in LEFT until danger proximity (<= 16m), then dodges to CENTER at the last moment;
  // adversary MUST NOT switch targetLane to follow, and must report wasLastMomentDodge = true
  let wasLastMomentDodge = false;
  for (let i = 0; i < 40; i++) {
    s += 2.2;
    const ahead = famLock.getDistanceS() - s;
    const lane = ahead > 16 ? LaneIndex.LEFT : LaneIndex.CENTER;
    const ev = famLock.update(0.1, s, lane, 0, 22, [], false, false);
    if (famLock.isActive()) {
      assert.equal(famLock.getTargetLane(), LaneIndex.LEFT);
    }
    if (ev.dodgedCleanly) {
      wasLastMomentDodge = ev.dodgedCleanly.wasLastMomentDodge;
      break;
    }
  }
  assert.equal(wasLastMomentDodge, true);

  // 2. Normal jump ALWAYS collides; only active HIGH_JUMP booster clears vertically
  const snakeNormal = new PlayerSnake();
  snakeNormal.reset();
  const famNormalJump = new FrontalAdversaryManager();
  famNormalJump.spawnEncounter(0, LaneIndex.CENTER, {
    type: 'VENOM_VIPER',
    initialLane: LaneIndex.CENTER,
    distanceAhead: 56,
  });
  let hitDuringNormalJump = false;
  let jumpedNormal = false;
  for (let i = 0; i < 80; i++) {
    const gap = famNormalJump.getDistanceS() - snakeNormal.getDistanceTraveled();
    if (!jumpedNormal && famNormalJump.getPhase() === 'CHARGING' && gap < 13) {
      snakeNormal.jump();
      jumpedNormal = true;
    }
    snakeNormal.setSpeed(22);
    snakeNormal.update(0.05);
    const ev = famNormalJump.update(
      0.05,
      snakeNormal.getDistanceTraveled(),
      LaneIndex.CENTER,
      snakeNormal.getPosition().y,
      22,
      [],
      false,
      false,
    );
    if (ev.hitPlayer) {
      hitDuringNormalJump = true;
      break;
    }
  }
  assert.equal(hitDuringNormalJump, true, 'Normal jump must collide with tall frontal adversary');

  // With HIGH_JUMP booster active at the right moment, player clears overhead
  const snakeHighJump = new PlayerSnake();
  snakeHighJump.reset();
  snakeHighJump.setJumpPowerMultiplier(1.22);
  const famHighJump = new FrontalAdversaryManager();
  famHighJump.spawnEncounter(0, LaneIndex.CENTER, {
    type: 'VENOM_VIPER',
    initialLane: LaneIndex.CENTER,
    distanceAhead: 56,
  });
  let clearedWithHighJump = false;
  let jumpedBoosted = false;
  for (let i = 0; i < 80; i++) {
    const gap = famHighJump.getDistanceS() - snakeHighJump.getDistanceTraveled();
    if (!jumpedBoosted && famHighJump.getPhase() === 'CHARGING' && gap < 13) {
      snakeHighJump.jump();
      jumpedBoosted = true;
    }
    snakeHighJump.setSpeed(22);
    snakeHighJump.update(0.05);
    const ev = famHighJump.update(
      0.05,
      snakeHighJump.getDistanceTraveled(),
      LaneIndex.CENTER,
      snakeHighJump.getPosition().y,
      22,
      [],
      false,
      true,
    );
    assert.equal(ev.hitPlayer, false, 'HIGH_JUMP booster jump should not collide near apex');
    if (ev.dodgedCleanly) {
      clearedWithHighJump = true;
      break;
    }
  }
  assert.equal(clearedWithHighJump, true);
});

test('Native subtle crystal magnet gently pulls nearby crystals in 3D without pulling distant ones or duplicating collection', () => {
  const am = new AbilityManager();
  const nearCrystal = createCollectibleInstance(
    'c_near',
    CollectibleType.COMMON_CRYSTAL,
    LaneIndex.CENTER,
    -11.4,
    0.85,
  );
  nearCrystal.x = 1.1; // Dist ~1.44m (< 2.15m)
  const farCrystal = createCollectibleInstance(
    'c_far',
    CollectibleType.RARE_CRYSTAL,
    LaneIndex.RIGHT,
    -14.5,
    0.85,
  );
  const blockedCrystal = createCollectibleInstance(
    'c_blocked',
    CollectibleType.COMMON_CRYSTAL,
    LaneIndex.CENTER,
    -11.3,
    0.85,
  );
  const blocker = createObstacleInstance('obs_block', ObstacleType.ROCK, LaneIndex.CENTER, -10.8);

  const playerPos = { x: 0, y: 1.3, z: -10 }; // Player elevated slightly (jumping)
  const startFarX = farCrystal.x;
  const startFarZ = farCrystal.z;

  // Apply native magnet (no pickups active, clear corridor)
  am.applyMagnetAttraction(0.05, playerPos, [nearCrystal, farCrystal], []);

  assert.ok(nearCrystal.x < 1.1, 'Near crystal X should move toward player');
  assert.ok(nearCrystal.y > 0.85, 'Near crystal Y should track jumped player smoothly');
  assert.ok(nearCrystal.z > -11.4, 'Near crystal Z should pull toward snake');

  assert.equal(farCrystal.x, startFarX, 'Distant crystal must stay outside native 2.15m magnet');
  assert.equal(farCrystal.z, startFarZ);

  // Obstacle between snake and crystal blocks pull
  am.applyMagnetAttraction(0.05, playerPos, [blockedCrystal], [blocker]);
  assert.equal(blockedCrystal.z, -11.3, 'Solid obstacle blocks native magnet pull');

  // Pickup MAGNET extends pull significantly beyond native 2.15m
  am.collectTrackPickup(AbilityId.MAGNET);
  am.applyMagnetAttraction(0.05, playerPos, [farCrystal], []);
  assert.ok(
    farCrystal.z > startFarZ && NATIVE_CRYSTAL_MAGNET.rangeMeters < 3,
    'Active MAGNET booster must attract far crystals well beyond native radius',
  );

  // Verify no duplication upon collection
  const cs = new CollisionSystem();
  nearCrystal.x = 0;
  nearCrystal.y = 1.2;
  nearCrystal.z = -10;
  const snake = new PlayerSnake();
  snake.reset();
  const res1 = cs.resolve(
    { minX: -0.5, maxX: 0.5, minY: 0, maxY: 2.0, minZ: -10.6, maxZ: -9.4 },
    -10,
    [],
    [nearCrystal],
    0,
  );
  const res2 = cs.resolve(
    { minX: -0.5, maxX: 0.5, minY: 0, maxY: 2.0, minZ: -10.6, maxZ: -9.4 },
    -10,
    [],
    [nearCrystal],
    0,
  );
  assert.equal(res1.collectedItems.length, 1);
  assert.equal(res2.collectedItems.length, 0);
});

test('Expanded Snake collection meets all rarity/Neon minimums and builds all 10 3D anatomy styles cleanly', () => {
  const counts = BODY_SKIN_CATALOG.reduce<Record<string, number>>((acc, s) => {
    acc[s.rarity] = (acc[s.rarity] ?? 0) + 1;
    return acc;
  }, {});
  assert.ok((counts.RARA ?? 0) >= 20, `Expected RARA >= 20, got ${counts.RARA}`);
  assert.ok((counts.EPICA ?? 0) >= 15, `Expected EPICA >= 15, got ${counts.EPICA}`);
  assert.ok((counts.LENDARIA ?? 0) >= 12, `Expected LENDARIA >= 12, got ${counts.LENDARIA}`);
  assert.ok((counts.MITICA ?? 0) >= 10, `Expected MITICA >= 10, got ${counts.MITICA}`);
  assert.ok((counts.ESPECIAL ?? 0) >= 10, `Expected ESPECIAL >= 10, got ${counts.ESPECIAL}`);
  assert.ok((counts.SECRETA ?? 0) >= 10, `Expected SECRETA >= 10, got ${counts.SECRETA}`);

  const neonSkins = BODY_SKIN_CATALOG.filter((s) => s.visual.isNeonLine === true);
  assert.ok(neonSkins.length >= 8, 'Linha Neon skins must exist');

  // Verify minEagleEscaped unlock integration
  const cm = new CustomizationManager();
  const eagleSkin = BODY_SKIN_CATALOG.find((s) => (s.unlockTrigger?.minEagleEscaped ?? 0) > 0);
  assert.ok(eagleSkin, 'Expected a skin unlocked by escaping the Predatory Eagle');
  const awards = cm.evaluateProgressionUnlocks({
    level: 1,
    totalEagleEscaped: eagleSkin.unlockTrigger!.minEagleEscaped!,
  });
  assert.ok(awards.some((a) => a.id === eagleSkin.id));

  // Verify all 10 SnakeBodyModelStyle variants build valid 3D anatomy without changing PLAYER_HITBOX
  const hitboxSnapshot = { ...PLAYER_HITBOX };
  const resources = new ResourceManager();
  const rig = createSnakeVisualRig(resources);
  const anim = new SnakeAnimationController();
  const snake = new PlayerSnake();
  snake.reset();

  const expectedStyles: SnakeBodyModelStyle[] = [
    'CLASSIC',
    'NEON_PULSE',
    'CRYSTAL_FACET',
    'ARMOR_CARAPACE',
    'DRAGON_CREST',
    'BIO_TRANSLUCENT',
    'MAGMA_CORE',
    'FROST_SPIRE',
    'HOLO_CIRCUIT',
    'ANCESTRAL_SCALE',
  ];

  for (const style of expectedStyles) {
    const sample = BODY_SKIN_CATALOG.find((s) => (s.visual.bodyModelStyle ?? 'CLASSIC') === style);
    assert.ok(sample, `Missing skin for bodyModelStyle ${style}`);
    applySnakeAppearance(
      rig,
      cm.resolveAppearance({ skinId: sample.id, hatId: 'none', effectId: 'none' }),
      resources,
    );
    assert.equal(rig.bodyModelStyle, style);
    if (style !== 'CLASSIC') {
      assert.ok(rig.headAnatomyGroup.children.length >= 1);
      assert.ok(rig.segmentAnatomyGroups[0].children.length >= 1);
      assert.ok(rig.tailAnatomyGroup.children.length >= 1);
    }
    anim.sync(rig, 0.016, 1.2, GamePhase.PLAYING, snake, [], false, false);
  }

  assert.deepEqual(PLAYER_HITBOX, hitboxSnapshot);
  resources.disposeAll();
});
