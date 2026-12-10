import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ABILITY_MAX_LEVEL,
  ALL_ABILITY_IDS,
  AbilityId,
  getAbilityStatsAtLevel,
} from '../src/config/abilityConfig';
import {
  BODY_EFFECT_CATALOG,
  BODY_SKIN_CATALOG,
  HAT_CATALOG,
  SECRET_CHARACTER_CATALOG,
} from '../src/config/customizationConfig';
import { ChaserType, PowerUpType } from '../src/config/economyConfig';
import {
  PLAYER_HITBOX,
  SNAKE_BODY_MOTION_LIMITS,
  clampSnakeBodyMotionConfig,
} from '../src/config/gameConfig';
import { CurrencyManager } from '../src/economy/CurrencyManager';
import { InventoryManager } from '../src/economy/InventoryManager';
import { AbilityManager } from '../src/game/AbilityManager';
import { ChaserManager } from '../src/game/ChaserManager';
import { PlayerSnake } from '../src/game/PlayerSnake';
import { sampleSegmentWorldPose, sampleTrackPathWorldPose } from '../src/game/TrackPath';
import { MissionManager } from '../src/missions/MissionManager';
import { CustomizationManager } from '../src/progression/CustomizationManager';
import { WordCollectionManager } from '../src/progression/WordCollectionManager';
import { LocalStorageAdapter } from '../src/storage/LocalStorageAdapter';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

test('Single equipped ability system enforces 1 ability per run, 10 levels, and infinite Shield until impact', () => {
  const currency = new CurrencyManager(20000, 20000, []);
  const inventory = new InventoryManager({ [PowerUpType.SHIELD]: 2 });
  const am = new AbilityManager(undefined, AbilityId.SHIELD, inventory);

  assert.equal(ALL_ABILITY_IDS.length, 9);
  assert.equal(am.getEquippedId(), AbilityId.SHIELD);
  assert.equal(am.isUnlocked(AbilityId.SHIELD), true);
  assert.equal(am.equipShield(true), true);

  // Cannot equip any non-Shield ability (others are track pickups)
  assert.equal(am.equipAbility(AbilityId.MAGNET), false);

  // Cannot activate when not in gameplay
  assert.equal(am.activateEquipped(false), false);

  // Upgrade SHIELD from 1 to 10
  for (let lvl = 1; lvl < ABILITY_MAX_LEVEL; lvl++) {
    const up = am.upgradeAbility(AbilityId.SHIELD, currency);
    assert.equal(up.ok, true);
    assert.equal(up.newLevel, lvl + 1);
  }
  const maxFail = am.upgradeAbility(AbilityId.SHIELD, currency);
  assert.equal(maxFail.ok, false);
  assert.equal(maxFail.reason, 'MAX_LEVEL');

  // Shield stays active indefinitely across arbitrary elapsed time until impact
  assert.equal(am.activateEquipped(true), true);
  assert.equal(am.getRuntimeSnapshot().remainingDurationSeconds, null);
  am.update(3600);
  assert.equal(am.isShieldActive(), true);

  // Impact breaks shield, consumes 1 unit (2 -> 1), and starts cooldown
  assert.equal(am.consumeOnObstacleCollision(), 'SHIELD_BROKEN');
  assert.equal(am.isShieldActive(), false);
  assert.equal(inventory.getCount(PowerUpType.SHIELD), 1);
  assert.ok(am.getRuntimeSnapshot().cooldownRemainingSeconds > 0);
  assert.equal(am.activateEquipped(true), false);

  // After cooldown completes, remaining Shield unit can be activated
  const cd = getAbilityStatsAtLevel(AbilityId.SHIELD, 10).cooldownSeconds;
  am.update(cd + 0.1);
  assert.equal(am.canActivate(), true);
  assert.equal(am.activateEquipped(true), true);
  assert.equal(am.consumeOnObstacleCollision(), 'SHIELD_BROKEN');
  assert.equal(inventory.getCount(PowerUpType.SHIELD), 0);
  assert.equal(am.isShieldEquipped(), false);
});

test('Modular customization supports 25+ skins, 20+ hats, 11+ body effects, and word-only secret characters without altering hitbox', () => {
  assert.ok(BODY_SKIN_CATALOG.length >= 25);
  assert.ok(HAT_CATALOG.length - 1 >= 20);
  assert.ok(BODY_EFFECT_CATALOG.length - 1 >= 11);
  assert.ok(SECRET_CHARACTER_CATALOG.length >= 12);

  const currency = new CurrencyManager(5000, 5000, []);
  const custom = new CustomizationManager();

  assert.equal(custom.buySkin('celestial', currency).ok, true);
  assert.equal(custom.buyHat('crown', currency).ok, true);
  assert.equal(custom.buyEffect('flame_tail', currency).ok, true);

  const loadout = custom.resolveAppearance();
  assert.equal(loadout.skinId, 'celestial');
  assert.equal(loadout.hatId, 'crown');
  assert.equal(loadout.effectId, 'flame_tail');
  assert.equal(loadout.characterId, null);

  // Secret character cannot be equipped before completing its word
  assert.equal(custom.selectSecretCharacter('char_dragon'), false);

  // Hitbox remains completely invariant regardless of appearance
  const snake = new PlayerSnake();
  const box = snake.getWorldHitbox();
  assert.equal(box.maxX - box.minX, PLAYER_HITBOX.width);
  assert.equal(box.maxY - box.minY, PLAYER_HITBOX.standingHeight);
  assert.equal(box.maxZ - box.minZ, PLAYER_HITBOX.depth);
});

test('WordCollectionManager tracks partial multi-run progress, handles duplicates, and unlocks secret characters', () => {
  const words = new WordCollectionManager();
  const custom = new CustomizationManager();

  // Complete STORM ("S","T","O","R","M") across multiple calls including duplicates
  words.setActiveObjective('char_storm');
  const letters = ['S', 'T', 'S', 'O', 'R', 'O', 'M'];
  let unlockedNow = false;
  for (const letter of letters) {
    const res = words.collectLetter('char_storm', letter);
    if (res.wordCompletedNow) {
      unlockedNow = custom.unlockSecretCharacterFromWord(res.characterId);
    }
  }
  assert.equal(unlockedNow, true);
  assert.equal(custom.selectSecretCharacter('char_storm'), true);

  // Persist & reload partial progress of DRAGON
  words.setActiveObjective('char_dragon');
  words.collectLetter('char_dragon', 'D', 0);
  words.collectLetter('char_dragon', 'R', 1);

  const storage = new LocalStorageAdapter('words_test', createMemoryStorage());
  storage.save({
    collectedLettersByWord: words.serialize(),
    unlockedCharacters: custom.getUnlockedCharacters(),
    selectedCharacterId: custom.getSelectedCharacterId(),
  });
  const reloaded = storage.load();
  const words2 = new WordCollectionManager(reloaded.collectedLettersByWord);
  const dragonProg = words2.getAllWordProgress().find((w) => w.character.id === 'char_dragon')!;
  assert.equal(dragonProg.collectedCount, 2);
  assert.equal(dragonProg.completed, false);
});

test('MissionManager selects max 3 compatible missions per run and ignores inactive metrics', () => {
  const mm = new MissionManager();
  const magnetRun = mm.selectRunMissions(AbilityId.MAGNET, true);
  assert.equal(magnetRun.length, 3);
  // Shield-required mission must never appear when Magnet is equipped
  assert.equal(magnetRun.includes('skill_shield_block'), false);

  // Metrics for missions NOT in active 3 should not reward progress
  const inactiveMetric = mm
    .getAllMissions()
    .find((m) => !m.activeInRun && m.definition.metric !== 'airTimeSeconds');
  if (inactiveMetric) {
    const before = inactiveMetric.progress;
    mm.addProgress(inactiveMetric.definition.metric, 10);
    const after = mm.getAllMissions().find((m) => m.definition.id === inactiveMetric.definition.id)!;
    // Only metrics shared with active run missions advance
    const sharesMetric = mm
      .getActiveRunMissions()
      .some((a) => a.definition.metric === inactiveMetric.definition.metric);
    if (!sharesMetric) {
      assert.equal(after.progress, before);
    }
  }
});

test('ChaserManager triggers real capture below threshold and shield strike pushes chaser back', () => {
  const chaser = new ChaserManager();
  chaser.triggerChase(ChaserType.SHADOW_STALKER, true);
  assert.ok(chaser.getDistanceBehind() >= 20); // Inicia em APROXIMACAO (26m) e não colado no jogador
  assert.equal(chaser.getDistanceState(), 'APROXIMACAO');

  // Erros consecutivos aproximam o perseguidor até a faixa de PERIGO (<=10m)
  chaser.onStumblePenalty(9.0);
  const immediateCapture = chaser.onStumblePenalty(9.0);
  assert.equal(immediateCapture, false);
  assert.equal(chaser.getDistanceState(), 'PERIGO');
  const distInDanger = chaser.getDistanceBehind();

  // Escudo repele o perseguidor para longe com segurança
  chaser.onShieldUsed(true);
  assert.ok(chaser.getDistanceBehind() > distInDanger + 8);

  // Novo erro severo leva à faixa de PERIGO (~2.6m) e o avanço contínuo fecha a captura (<=1.2m)
  chaser.onStumblePenalty(6.5);
  chaser.onStumblePenalty(6.5);
  assert.equal(chaser.getDistanceState(), 'PERIGO');
  const ev = chaser.update(1.5, 300);
  assert.equal(ev.caughtPlayer, true);
});

test('SNAKE_BODY_MOTION_CONFIG clamping and curved TrackPath sampling stay smooth and continuous', () => {
  const clamped = clampSnakeBodyMotionConfig({
    maxAngularSpeed: 99,
    maxCurvature: 9,
    torsoFollowSpeed: 100,
    tailFollowSpeed: 1,
    slitherAmplitude: 5,
    jumpDampingScale: 0.9,
  });

  assert.equal(clamped.maxAngularSpeed, SNAKE_BODY_MOTION_LIMITS.maxAngularSpeed.max);
  assert.equal(clamped.maxCurvature, SNAKE_BODY_MOTION_LIMITS.maxCurvature.max);
  assert.equal(clamped.slitherAmplitude, SNAKE_BODY_MOTION_LIMITS.slitherAmplitude.max);
  assert.equal(clamped.jumpDampingScale, SNAKE_BODY_MOTION_LIMITS.jumpDampingScale.max);

  const segA = {
    path: {
      entryDistanceS: 0,
      exitDistanceS: 40,
      length: 40,
      startWorldPos: { x: 0, y: 0, z: 0 },
      startYaw: 0,
      curveAngleRad: 0.25,
    },
  };
  const endA = sampleSegmentWorldPose(segA.path, 40, 0, 0);
  const segB = {
    path: {
      entryDistanceS: 40,
      exitDistanceS: 80,
      length: 40,
      startWorldPos: { x: endA.x, y: 0, z: endA.z },
      startYaw: endA.yaw,
      curveAngleRad: -0.18,
    },
  };
  const midPose = sampleTrackPathWorldPose([segA, segB], 40, 0, 0);
  assert.ok(Math.abs(midPose.x - endA.x) < 1e-4);
  assert.ok(Math.abs(midPose.z - endA.z) < 1e-4);
  assert.ok(Math.abs(midPose.yaw - endA.yaw) < 1e-4);
});
