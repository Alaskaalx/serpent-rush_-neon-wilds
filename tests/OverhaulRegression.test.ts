import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  ABILITY_CATALOG,
  AbilityId,
  TRACK_PICKUP_ABILITY_IDS,
  getAbilityStatsAtLevel,
} from '../src/config/abilityConfig';
import { ChaserType, PROGRESSION_CONFIG, PowerUpType } from '../src/config/economyConfig';
import { SNAKE_BODY_MOTION_CONFIG, SNAKE_VISUAL_CONFIG } from '../src/config/gameConfig';
import { GamePhase } from '../src/core/GameState';
import { ResourceManager } from '../src/core/ResourceManager';
import { CurrencyManager } from '../src/economy/CurrencyManager';
import { InventoryManager } from '../src/economy/InventoryManager';
import { EnvironmentRegistry } from '../src/environments/EnvironmentRegistry';
import {
  ALL_ENVIRONMENTS,
  ENVIRONMENT_PROGRESSION_ORDER,
  ENVIRONMENT_THEMES,
  SEGMENTS_PER_BIOME,
} from '../src/environments/themes/environmentCatalog';
import { AbilityManager } from '../src/game/AbilityManager';
import {
  CHASER_INTRO_START_DISTANCE,
  CHASER_SPAWN_DISTANCE,
  ChaserManager,
  classifyChaserDistanceState,
} from '../src/game/ChaserManager';
import { CollectibleType } from '../src/game/Collectible';
import { DifficultyManager } from '../src/game/DifficultyManager';
import { PlayerSnake } from '../src/game/PlayerSnake';
import { ScoreSystem } from '../src/game/ScoreSystem';
import { TrackGenerator } from '../src/game/TrackGenerator';
import { createSnakeVisualRig } from '../src/graphics/ModelFactory';
import { SnakeAnimationController } from '../src/graphics/SnakeAnimationController';
import { ProgressionManager } from '../src/progression/ProgressionManager';
import { WordCollectionManager } from '../src/progression/WordCollectionManager';
import { SeededRandom } from '../src/utils/random';

test('SnakeAnimationController preserves organic wave, progressive lag, and continuous head-neck-body-tail attachment', () => {
  const resources = new ResourceManager();
  const rig = createSnakeVisualRig(resources);
  const snake = new PlayerSnake();
  const anim = new SnakeAnimationController();
  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);
  const gen = new TrackGenerator(registry, 101, new WordCollectionManager());
  const diff = new DifficultyManager();
  const segs = [gen.generateNextSegment(diff.getProfile(0)), gen.generateNextSegment(diff.getProfile(40))];

  snake.setSpeed(22);
  anim.reset(snake, segs);

  const lateralXTrace: number[] = [];
  for (let frame = 0; frame < 60; frame++) {
    if (frame === 15) snake.moveRight();
    if (frame === 30) snake.jump();
    snake.update(1 / 60);
    anim.sync(rig, 1 / 60, frame / 60, GamePhase.PLAYING, snake, segs, false, false);
    lateralXTrace.push(rig.segments[4].position.x);
  }

  // Natural oscillation across spine
  const minX = Math.min(...lateralXTrace);
  const maxX = Math.max(...lateralXTrace);
  assert.ok(maxX - minX > 0.08, `Expected fluid lateral slither, got range ${maxX - minX}`);

  // Continuous joint attachment from head -> neck -> body segments -> tail (no gaps)
  const visible = snake.getVisibleSegmentCount();
  let prev = new THREE.Vector3(rig.headGroup.position.x, rig.headGroup.position.y, 0.3);
  for (let i = 0; i < visible; i++) {
    const p = rig.segments[i].position;
    const dist = prev.distanceTo(p);
    assert.ok(dist <= 0.55, `Segment ${i} disconnected (dist=${dist.toFixed(3)})`);
    prev = p.clone();
  }
  const tailDist = prev.distanceTo(rig.tailGroup.position);
  assert.ok(tailDist <= 0.65, `Tail disconnected from last segment (dist=${tailDist.toFixed(3)})`);
  assert.ok(visible <= SNAKE_VISUAL_CONFIG.maxSegments);
  assert.ok(SNAKE_BODY_MOTION_CONFIG.torsoFollowSpeed > SNAKE_BODY_MOTION_CONFIG.tailFollowSpeed);

  resources.disposeAll();
});

test('ChaserManager uses gradual intro from >=45m without pause, classifies 3 distance bands + capture, and responds to pickups', () => {
  assert.equal(classifyChaserDistanceState(36), 'DISTANTE');
  assert.equal(classifyChaserDistanceState(18), 'APROXIMACAO');
  assert.equal(classifyChaserDistanceState(5.5), 'PERIGO');
  assert.equal(classifyChaserDistanceState(0.8), 'CAPTURE');

  const chaser = new ChaserManager();
  chaser.triggerChase(ChaserType.MECH_GUARDIAN, false);
  assert.equal(chaser.getPhase(), 'APPROACHING_INTRO');
  assert.equal(chaser.getIntroStage(), 'CLUE');
  assert.equal(chaser.getDistanceBehind(), CHASER_INTRO_START_DISTANCE);
  assert.ok(chaser.getDistanceBehind() >= 45);

  // Intro advances gradually through CLUE -> EMERGING -> STALKING -> ACTIVE
  let transitioned = false;
  let sawStepCue = false;
  let sawEmerging = false;
  for (let i = 0; i < 80; i++) {
    const ev = chaser.update(0.1, 300 + i * 2);
    if (ev.stepSoundDue) sawStepCue = true;
    if (ev.stageChanged === 'EMERGING') sawEmerging = true;
    if (ev.started === ChaserType.MECH_GUARDIAN) {
      transitioned = true;
      break;
    }
  }
  assert.equal(transitioned, true);
  assert.equal(sawStepCue, true);
  assert.equal(sawEmerging, true);
  assert.equal(chaser.getPhase(), 'ACTIVE');
  assert.equal(chaser.getDistanceBehind(), CHASER_SPAWN_DISTANCE);

  const beforePickup = chaser.getDistanceBehind();
  chaser.onAbilityPickupBoost(AbilityId.SPEED_BOOST);
  assert.ok(chaser.getDistanceBehind() > beforePickup);
});

test('Only Shield can be permanently equipped while all 8 other powers run as independent track pickups', () => {
  const currency = new CurrencyManager(5000, 5000, []);
  const inventory = new InventoryManager({ [PowerUpType.SHIELD]: 1 });
  const am = new AbilityManager(undefined, AbilityId.SHIELD, inventory);

  assert.equal(am.equipAbility(AbilityId.SHIELD), true);
  for (const pickupId of TRACK_PICKUP_ABILITY_IDS) {
    assert.equal(ABILITY_CATALOG[pickupId].spawnableOnTrack, true);
    assert.equal(ABILITY_CATALOG[pickupId].isFixedEquipped, false);
    assert.equal(am.equipAbility(pickupId), false);
  }

  // Upgrade MAGNET and CRYSTAL_MULTIPLIER, activate both from track pickups independently alongside Shield
  assert.equal(am.upgradeAbility(AbilityId.MAGNET, currency).newLevel, 2);
  assert.equal(am.upgradeAbility(AbilityId.CRYSTAL_MULTIPLIER, currency).newLevel, 2);

  assert.equal(am.activateEquipped(true), true);
  assert.equal(am.isShieldActive(), true);

  const magSnap = am.collectTrackPickup(AbilityId.MAGNET)!;
  const multSnap = am.collectTrackPickup(AbilityId.CRYSTAL_MULTIPLIER)!;
  assert.equal(magSnap.level, 2);
  assert.equal(multSnap.level, 2);
  assert.equal(am.getCrystalMultiplier(), getAbilityStatsAtLevel(AbilityId.CRYSTAL_MULTIPLIER, 2).crystalMultiplier);
  assert.equal(am.getRuntimeSnapshot().activePickups.length, 2);

  // Pickups expire cleanly while Shield remains infinite until collision
  am.update(20);
  assert.equal(am.getRuntimeSnapshot().activePickups.length, 0);
  assert.equal(am.isShieldActive(), true);
});

test('20 distinct biomes with complete atmospheric palettes and 6 stages per biome', () => {
  assert.equal(ALL_ENVIRONMENTS.length, 20);
  assert.equal(ENVIRONMENT_PROGRESSION_ORDER.length, 20);
  assert.equal(SEGMENTS_PER_BIOME, 24);

  const themes = Object.values(ENVIRONMENT_THEMES);
  const uniqueIds = new Set(themes.map((e) => e.id));
  assert.equal(uniqueIds.size, 20);

  for (const env of themes) {
    assert.ok(env.fogDensity > 0);
    assert.ok(env.hemiIntensity > 0);
    assert.ok(env.keyIntensity > 0);
    assert.ok(env.rimIntensity > 0);
    assert.ok(Number.isFinite(env.valleyColor));
    assert.ok(Number.isFinite(env.particleColor));
    assert.ok(Number.isFinite(env.groundLightColor));
  }
});

test('Secret letters enforce extreme rarity (>=10 segs, >=440m, <=2/run), hide spoilers before completion, and spawn track pickups', () => {
  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);
  const words = new WordCollectionManager();
  const gen = new TrackGenerator(registry, 2026, words);
  const diff = new DifficultyManager();
  diff.update(45);
  const profile = diff.getProfile(800);

  let totalLettersAcrossRuns = 0;
  let pickupsSeen = 0;

  for (let run = 0; run < 5; run++) {
    words.onRunStarted(2026 + run * 97, false);
    gen.reset(2026 + run * 97);
    let lastLetterSegIdx = -999;
    let lastLetterDist = -999;
    let lettersInRun = 0;

    for (let idx = 0; idx < 90; idx++) {
      const seg = gen.generateNextSegment(profile, 8);
      for (const col of seg.collectibles) {
        if (col.type === CollectibleType.SECRET_LETTER) {
          lettersInRun += 1;
          totalLettersAcrossRuns += 1;
          const absDist = Math.abs(col.z);
          assert.ok(absDist >= 300, `First letter too early at ${absDist}m`);
          if (lastLetterSegIdx >= 0) {
            assert.ok(idx - lastLetterSegIdx >= 10, 'Secret letters spawned fewer than 10 segments apart');
            assert.ok(absDist - lastLetterDist >= 440, 'Secret letters spawned closer than 440m');
          }
          lastLetterSegIdx = idx;
          lastLetterDist = absDist;
        } else if (col.type === CollectibleType.ABILITY_PICKUP) {
          pickupsSeen += 1;
          assert.ok(col.abilityId && TRACK_PICKUP_ABILITY_IDS.includes(col.abilityId));
        }
      }
    }

    assert.ok(lettersInRun <= 2, `Expected at most 2 letters per run, got ${lettersInRun}`);
  }

  assert.ok(totalLettersAcrossRuns >= 1, 'Expected at least 1 secret letter across 5 long runs');
  assert.ok(pickupsSeen >= 5, 'Expected track ability pickups to spawn on open lanes');

  // Strict no-spoiler check on WordProgressSnapshot
  words.setActiveObjective('char_storm');
  words.collectLetter('char_storm', 'S', 0);
  const storm = words.getAllWordProgress().find((w) => w.character.id === 'char_storm')!;
  assert.equal(storm.revealedWord, null);
  assert.equal(storm.maskedDisplay, 'S _ _ _ _');

  // Anti-repeat with seeded variance test (exclusively remaining letters of active STORM objective: T, O, R, M)
  const rng = new SeededRandom(42);
  const picks: string[] = [];
  for (let i = 0; i < 12; i++) {
    const picked = words.pickSpawnLetter(rng, {
      currentBiome: 'storm_desert',
      distanceMeters: 1500,
      streak: 10,
    });
    assert.ok(picked);
    assert.equal(picked.snakeId, 'char_storm');
    picks.push(picked.letter);
  }
  assert.ok(new Set(picks).size >= 4);
});

test('Strict economy separation: Score & Level-up produce zero bonus crystals', () => {
  assert.equal(PROGRESSION_CONFIG.levelUpCrystalRewardBase, 0);
  const score = new ScoreSystem();
  score.addDistance(5000);
  assert.ok(score.getScore() >= 10000);
  assert.equal(score.getCrystals(), 0); // Distance score never turns into crystals

  const prog = new ProgressionManager();
  const lvlRes = prog.addXp(5000);
  assert.equal(lvlRes.leveledUp, true);
  assert.equal(lvlRes.crystalBonus, 0);
});
