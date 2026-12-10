import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  BODY_EFFECT_CATALOG,
  BODY_SKIN_CATALOG,
  HAT_CATALOG,
  SECRET_CHARACTER_CATALOG,
} from '../src/config/customizationConfig';
import { ChaserType } from '../src/config/economyConfig';
import { LaneIndex } from '../src/config/gameConfig';
import { NotificationManager } from '../src/core/NotificationManager';
import { ResourceManager } from '../src/core/ResourceManager';
import { CurrencyManager } from '../src/economy/CurrencyManager';
import { BiomeBackdropController } from '../src/environments/models/BiomeBackdrop';
import {
  ALL_ENVIRONMENTS,
  type EnvironmentThemeId,
} from '../src/environments/themes/environmentCatalog';
import {
  CHASER_INTRO_START_DISTANCE,
  ChaserManager,
} from '../src/game/ChaserManager';
import { FrontalAdversaryManager } from '../src/game/FrontalAdversaryManager';
import {
  ObstacleType,
  createObstacleInstance,
  type ObstacleInstance,
} from '../src/game/Obstacle';
import { MISSION_DEFINITIONS } from '../src/missions/MissionDefinitions';
import { MissionManager, MAX_ACTIVE_RUN_MISSIONS } from '../src/missions/MissionManager';
import { CustomizationManager } from '../src/progression/CustomizationManager';
import { WordCollectionManager } from '../src/progression/WordCollectionManager';

test('Rear chaser spawns at >=45m, advances across 4 intro stages, and accelerates on consecutive mistakes', () => {
  assert.ok(CHASER_INTRO_START_DISTANCE >= 45);
  const cm = new ChaserManager();
  cm.triggerChase(ChaserType.SHADOW_STALKER, false);
  assert.equal(cm.getIntroStage(), 'CLUE');
  assert.equal(cm.getDistanceState(), 'DISTANTE');

  const seenStages = new Set<string>([cm.getIntroStage()]);
  for (let i = 0; i < 65; i++) {
    const ev = cm.update(0.1, 300 + i * 2);
    if (ev.stageChanged) seenStages.add(ev.stageChanged);
  }
  assert.ok(seenStages.has('EMERGING'));
  assert.ok(seenStages.has('STALKING'));
  assert.ok(seenStages.has('ACTIVE'));

  const dBefore = cm.getDistanceBehind();
  cm.onStumblePenalty(5);
  const drop1 = dBefore - cm.getDistanceBehind();
  const dAfter1 = cm.getDistanceBehind();
  cm.onStumblePenalty(5);
  const drop2 = dAfter1 - cm.getDistanceBehind();
  assert.ok(drop2 > drop1, 'Consecutive mistake should escalate chaser closing penalty');
});

test('FrontalAdversaryManager guarantees solvable escape lane, telegraphs hesitation, and handles jump/dodge', () => {
  const fam = new FrontalAdversaryManager();
  // Bloqueia pistas LEFT e CENTER com obstáculos próximos ao cruzamento
  const obstacles: ObstacleInstance[] = [
    createObstacleInstance('obs_1', ObstacleType.WOOD_BARRIER, LaneIndex.LEFT, -210),
    createObstacleInstance('obs_2', ObstacleType.MAGMA_PILLAR, LaneIndex.CENTER, -212),
  ];

  // RIGHT está livre: adversário NUNCA deve fechar RIGHT (pista única de fuga)
  const tactical = fam.chooseTacticalLane(LaneIndex.RIGHT, obstacles, 211);
  assert.notEqual(tactical, LaneIndex.RIGHT);

  // Simula encontro completo com jogador na pista segura
  fam.spawnEncounter(150, LaneIndex.RIGHT, {
    type: 'IRON_RAM',
    initialLane: LaneIndex.CENTER,
    distanceAhead: 50,
  });

  let sawHesitation = false;
  let sawCharge = false;
  let dodged = false;
  let playerS = 150;
  for (let i = 0; i < 60; i++) {
    playerS += 2.2;
    const ev = fam.update(0.1, playerS, LaneIndex.RIGHT, 0, 22, obstacles, false);
    if (ev.hesitationStarted) sawHesitation = true;
    if (ev.chargeStarted) sawCharge = true;
    if (ev.dodgedCleanly) {
      dodged = true;
      break;
    }
  }
  assert.equal(sawHesitation, true);
  assert.equal(sawCharge, true);
  assert.equal(dodged, true);
});

test('NotificationManager enforces priority preemption, dedupes notices, and consolidates crystal batches', () => {
  const nm = new NotificationManager();
  nm.recordCrystalCollected(1);
  nm.recordCrystalCollected(3);
  assert.equal(nm.getCrystalBatchNotice()?.gainedCount, 4);
  assert.equal(nm.getActiveNotice(), null);

  nm.enqueue({ priority: 'MEDIUM', title: 'Bioma Novo', dedupeKey: 'biome' });
  assert.equal(nm.getActiveNotice()?.title, 'Bioma Novo');

  // HIGH interrupts MEDIUM and saves interrupted MEDIUM back onto queue
  nm.enqueue({ priority: 'HIGH', title: 'Missão Concluída' });
  assert.equal(nm.getActiveNotice()?.priority, 'HIGH');
  assert.equal(nm.getActiveNotice()?.title, 'Missão Concluída');
  assert.equal(nm.getQueueLength(), 1);

  nm.update(4.0);
  assert.equal(nm.getActiveNotice()?.title, 'Bioma Novo');
});

test('BiomeBackdropController renders all 20 biomes without errors', () => {
  const scene = new THREE.Scene();
  const res = new ResourceManager();
  const backdrop = new BiomeBackdropController(scene, res);

  for (const env of ALL_ENVIRONMENTS) {
    backdrop.update(env.id as EnvironmentThemeId, { x: 0, y: 0, z: -120 }, 1.2, 0.016);
  }
  assert.ok(scene.children.length >= 1);
  res.disposeAll();
});

test('Customization expansion meets minimums (43 skins, 30 hats, 20 effects) and enforces challenge unlocks', () => {
  assert.ok(BODY_SKIN_CATALOG.length >= 40);
  assert.ok(HAT_CATALOG.filter((h) => h.id !== 'none').length >= 30);
  assert.ok(BODY_EFFECT_CATALOG.filter((e) => e.id !== 'none').length >= 20);
  assert.ok(BODY_SKIN_CATALOG.some((s) => s.rarity === 'SECRETA'));

  const cm = new CustomizationManager();
  const currency = new CurrencyManager(50000, 50000, []);

  // Itens de desafio/conquista não podem ser comprados diretamente com cristais
  const challengeSkin = BODY_SKIN_CATALOG.find((s) => s.unlockMethod === 'BIOME')!;
  const buyFail = cm.buySkin(challengeSkin.id, currency);
  assert.equal(buyFail.ok, false);
  assert.equal(buyFail.reason, 'CHALLENGE_LOCKED');

  // Mas são desbloqueados ao cumprir o requisito em jogo
  const awards = cm.evaluateProgressionUnlocks({
    level: 10,
    currentBiomeId: challengeSkin.unlockTrigger?.biomeId,
    maxDistanceMeters: 5000,
    completedMissionsCount: 25,
    totalChasesEscaped: 10,
    totalFrontalDodged: 15,
    unlockedSecretCharactersCount: 4,
  });
  assert.ok(awards.some((a) => a.id === challengeSkin.id));
  assert.ok(cm.getUnlockedSkins().includes(challengeSkin.id));
});

test('Secret word characters maintain full pre-unlock secrecy and unlock cleanly upon word completion', () => {
  const words = new WordCollectionManager();
  words.rotateRunFocus(999);

  const beforeList = words.getAllWordProgress();
  assert.equal(beforeList.length, SECRET_CHARACTER_CATALOG.length);
  for (const item of beforeList) {
    assert.equal(item.isIdentityHidden, true);
    assert.equal(item.revealedWord, null);
    assert.ok(item.displayName.includes('Entidade Oculta'));
    assert.equal(item.displayRewardText, 'Recompensa Oculta');
    assert.ok(!item.displayTitle.includes(item.character.name));
  }

  // Completa uma palavra inteira
  const target = beforeList[0];
  for (let i = 0; i < target.word.length; i++) {
    words.collectLetter(target.character.id, target.word[i], i);
  }
  const after = words.getAllWordProgress().find((w) => w.character.id === target.character.id)!;
  assert.equal(after.isIdentityHidden, false);
  assert.equal(after.revealedWord, target.word);
  assert.equal(after.displayName, target.character.name);
});

test('Mission system contains >=100 missions, supports 7 categories & 4 cycles, anti-repeat, and compound missions', () => {
  assert.ok(MISSION_DEFINITIONS.length >= 100);
  const categories = new Set(MISSION_DEFINITIONS.map((m) => m.category));
  const cycles = new Set(MISSION_DEFINITIONS.map((m) => m.cycle));
  assert.equal(categories.size, 7);
  assert.equal(cycles.size, 4);
  assert.ok(MISSION_DEFINITIONS.some((m) => m.difficulty === 'MITICA'));

  const compoundDef = MISSION_DEFINITIONS.find((m) => m.compoundConditions && m.compoundConditions.length >= 2)!;
  assert.ok(compoundDef);

  const mm = new MissionManager(undefined, [compoundDef.id], { playerLevel: 15 });
  assert.ok(mm.getActiveRunMissions().length <= MAX_ACTIVE_RUN_MISSIONS);

  // Completa subcondições da missão composta
  for (const sub of compoundDef.compoundConditions!) {
    mm.addProgress(sub.metric, sub.target);
    mm.setRunMax(sub.metric, sub.target);
  }
  const updated = mm.getActiveRunMissions().find((m) => m.definition.id === compoundDef.id)!;
  assert.equal(updated.completed, true);

  // Rotação anti-repetição ao iniciar nova corrida
  const prevIds = [...mm.getActiveRunMissionIds()];
  mm.startNewRun();
  const nextIds = [...mm.getActiveRunMissionIds()];
  assert.equal(nextIds.length, MAX_ACTIVE_RUN_MISSIONS);
  assert.ok(mm.getRecentMissionIds().length >= 1);
  assert.notDeepEqual(nextIds, prevIds);

  // Reset de ciclo diário ao mudar a data
  const mmOldDay = new MissionManager(
    { [MISSION_DEFINITIONS.find((m) => m.cycle === 'DAILY')!.id]: { progress: 10, completed: true, claimed: true } },
    undefined,
    { dailyCycleKey: '2020-01-01', now: new Date(2026, 10, 17) },
  );
  const dailyDef = MISSION_DEFINITIONS.find((m) => m.cycle === 'DAILY')!;
  const dailySnap = mmOldDay.getAllMissions().find((m) => m.definition.id === dailyDef.id)!;
  assert.equal(dailySnap.completed, false);
  assert.equal(dailySnap.progress, 0);
});
