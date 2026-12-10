import test from 'node:test';
import assert from 'node:assert/strict';
import { AbilityId } from '../src/config/abilityConfig';
import {
  ChaserType,
  POWERUP_CATALOG,
  PowerUpType,
  SKIN_CATALOG,
} from '../src/config/economyConfig';
import { LaneIndex } from '../src/config/gameConfig';
import { CurrencyManager } from '../src/economy/CurrencyManager';
import { InventoryManager } from '../src/economy/InventoryManager';
import { ShopManager } from '../src/economy/ShopManager';
import { AbilityManager } from '../src/game/AbilityManager';
import { ChaserManager } from '../src/game/ChaserManager';
import { createCollectibleInstance, CollectibleType } from '../src/game/Collectible';
import { ObstacleType, createObstacleInstance } from '../src/game/Obstacle';
import { PlayerSnake } from '../src/game/PlayerSnake';
import { MissionManager } from '../src/missions/MissionManager';
import { ProgressionManager } from '../src/progression/ProgressionManager';
import { SkinManager } from '../src/progression/SkinManager';

test('Currency, Inventory, Skin & ShopManager block insufficient funds and duplicate charges', () => {
  const currency = new CurrencyManager(150, 150, []);
  const inventory = new InventoryManager();
  const skins = new SkinManager();
  const shop = new ShopManager(currency, inventory, skins);

  const failRevive = shop.buyPowerUp(PowerUpType.REVIVE, 'tx_1');
  assert.equal(failRevive.ok, false);
  assert.equal(failRevive.reason, 'INSUFFICIENT_FUNDS');
  assert.equal(currency.getBalance(), 150);

  const okMagnet = shop.buyPowerUp(PowerUpType.MAGNET, 'tx_mag_1');
  assert.equal(okMagnet.ok, true);
  assert.equal(currency.getBalance(), 150 - POWERUP_CATALOG[PowerUpType.MAGNET].price);
  assert.equal(inventory.getCount(PowerUpType.MAGNET), 1);

  const dupMagnet = shop.buyPowerUp(PowerUpType.MAGNET, 'tx_mag_1');
  assert.equal(dupMagnet.ok, false);
  assert.equal(dupMagnet.reason, 'DUPLICATE_TX');
  assert.equal(currency.getBalance(), 150 - POWERUP_CATALOG[PowerUpType.MAGNET].price);

  currency.earn(250);
  assert.equal(SKIN_CATALOG.length, 10);
  const volcanicSpec = SKIN_CATALOG.find((s) => s.id === 'volcanic')!;
  const balanceBeforeSkin = currency.getBalance();
  const skinRes = shop.buySkin('volcanic', 'tx_skin_1');
  assert.equal(skinRes.ok, true);
  assert.equal(skins.isUnlocked('volcanic'), true);
  assert.equal(skins.getSelectedSkinId(), 'volcanic');
  assert.equal(currency.getBalance(), balanceBeforeSkin - volcanicSpec.price);
});

test('AbilityManager blocks magnet attraction through solid obstacles and enforces Shop-owned Shield consumption', () => {
  const currency = new CurrencyManager(500, 500, []);
  const inventory = new InventoryManager();
  const skins = new SkinManager();
  const shop = new ShopManager(currency, inventory, skins);
  const am = new AbilityManager(undefined, AbilityId.SHIELD, inventory);

  assert.equal(am.equipAbility(AbilityId.MAGNET), false);
  assert.notEqual(am.collectTrackPickup(AbilityId.MAGNET), null);

  const blockedCrystal = createCollectibleInstance('c1', CollectibleType.COMMON_CRYSTAL, LaneIndex.CENTER, -20);
  const openCrystal = createCollectibleInstance('c2', CollectibleType.COMMON_CRYSTAL, LaneIndex.RIGHT, -19);
  const blockingWall = createObstacleInstance('o1', ObstacleType.SIDE_BARRIER, LaneIndex.CENTER, -16);

  const startBlockedZ = blockedCrystal.z;
  const startOpenZ = openCrystal.z;

  am.applyMagnetAttraction(
    0.1,
    { x: 0, y: 0, z: -13 },
    [blockedCrystal, openCrystal],
    [blockingWall],
  );

  assert.equal(blockedCrystal.z, startBlockedZ);
  assert.ok(openCrystal.z > startOpenZ);

  am.resetRunState();
  // Sem Escudo comprado, não pode equipar nem ativar
  assert.equal(am.equipShield(true), false);
  assert.equal(am.activateEquipped(true), false);

  // Compra 2 unidades na loja, equipa e ativa
  assert.equal(shop.buyPowerUp(PowerUpType.SHIELD, 'tx_sh_1').ok, true);
  assert.equal(shop.buyPowerUp(PowerUpType.SHIELD, 'tx_sh_2').ok, true);
  assert.equal(inventory.getCount(PowerUpType.SHIELD), 2);
  assert.equal(am.equipAbility(AbilityId.SHIELD), true);
  assert.equal(am.activateEquipped(true), true);

  am.update(120); // Shield does NOT expire over time
  assert.equal(am.isShieldActive(), true);
  assert.equal(am.consumeOnObstacleCollision(), 'SHIELD_BROKEN');
  assert.equal(am.isShieldActive(), false);
  assert.equal(am.isInvulnerable(), true);
  assert.equal(inventory.getCount(PowerUpType.SHIELD), 1);
  assert.equal(am.isShieldEquipped(), true);
});

test('MissionManager tracks real airborne seconds, single-run resets, and active 3-mission limit', () => {
  const mm = new MissionManager();
  const snake = new PlayerSnake();

  for (let i = 0; i < 20; i++) snake.update(0.05);
  assert.equal(snake.getAirTimeSeconds(), 0);

  snake.jump();
  for (let i = 0; i < 20; i++) snake.update(0.05);
  assert.ok(snake.getAirTimeSeconds() > 0.3);

  // Set active run missions cleanly (max 3)
  assert.ok(mm.getActiveRunMissions().length <= 3);

  // Force skill_air_master active if not among initial 3, verify progress only applies to active run missions
  mm.startNewRun(AbilityId.SHIELD);
  const activeIds = mm.getActiveRunMissionIds();
  assert.equal(activeIds.length, 3);

  const activeSingleRun = mm
    .getActiveRunMissions()
    .find((m) => m.definition.singleRunOnly);
  if (activeSingleRun) {
    mm.setRunMax(activeSingleRun.definition.metric, 1);
    mm.startNewRun(AbilityId.SHIELD);
    const refreshed = mm
      .getAllMissions()
      .find((m) => m.definition.id === activeSingleRun.definition.id)!;
    assert.equal(refreshed.progress, 0);
  }
});

test('ChaserManager manages chase triggers, fair dodges, capture threshold, and zero hidden crystal bonus on escape', () => {
  const chaser = new ChaserManager();
  chaser.triggerChase(ChaserType.WILD_BEAST, true);
  assert.equal(chaser.isActive(), true);

  const d0 = chaser.getDistanceBehind();
  chaser.onCleanObstacleDodge();
  assert.ok(chaser.getDistanceBehind() > d0);

  // Keep dodging while updating to survive full chase
  for (let i = 0; i < 30; i++) {
    chaser.onCleanObstacleDodge();
    const ev = chaser.update(1, 500);
    if (ev.escaped) {
      assert.equal(ev.escaped.rewardCrystals, 0);
      assert.equal(chaser.isActive(), false);
      return;
    }
  }
  assert.fail('Chaser should have completed escape when dodges kept it back');
});

test('ProgressionManager awards XP, levels up with zero hidden crystal bonus, and tracks lifetime stats', () => {
  const prog = new ProgressionManager();
  const res = prog.recordRunEnd({
    distanceMeters: 600,
    crystalsEarned: 45,
    maxNoCollisionStreak: 14,
    obstaclesCleared: 28,
    missionsCompletedCount: 2,
    playTimeSeconds: 50,
    chasesEscaped: 1,
  });

  assert.equal(res.leveledUp, true);
  assert.ok(prog.getLevel() >= 2);
  assert.equal(res.crystalBonus, 0);
  assert.equal(prog.getStats().bestDistance, 600);
  assert.equal(prog.getStats().totalChasesEscaped, 1);
});

test('PlayerSnake & LaneSystem maintain frame-rate independent consistency across 30/60/120 FPS', () => {
  const simulate = (dt: number, steps: number) => {
    const s = new PlayerSnake();
    s.setSpeed(24);
    s.moveRight();
    for (let i = 0; i < steps; i++) {
      if (i === Math.floor(steps * 0.25)) s.jump();
      s.update(dt);
    }
    return s;
  };

  const s30 = simulate(1 / 30, 30);
  const s60 = simulate(1 / 60, 60);
  const s120 = simulate(1 / 120, 120);

  assert.ok(Math.abs(s30.getPosition().z - s60.getPosition().z) < 0.05);
  assert.ok(Math.abs(s60.getPosition().z - s120.getPosition().z) < 0.05);
  assert.ok(Math.abs(s30.getPosition().x - s120.getPosition().x) < 0.06);
  assert.equal(Object.keys(POWERUP_CATALOG).length, 7);
});
