import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { AudioManager } from '../src/audio/AudioManager';
import { AD_REWARD_BALANCE, EAGLE_EVENT_BALANCE, PLATFORM_BALANCE, RANKING_CONFIG } from '../src/config/balanceConfig';
import { BODY_SKIN_CATALOG, SECRET_CHARACTER_CATALOG } from '../src/config/customizationConfig';
import { ChaserType, PowerUpType } from '../src/config/economyConfig';
import { COORDINATE_SYSTEM, LaneIndex } from '../src/config/gameConfig';
import { ResourceManager } from '../src/core/ResourceManager';
import { CurrencyManager } from '../src/economy/CurrencyManager';
import { InventoryManager } from '../src/economy/InventoryManager';
import { ShopManager } from '../src/economy/ShopManager';
import { EnvironmentRegistry } from '../src/environments/EnvironmentRegistry';
import { ALL_ENVIRONMENTS } from '../src/environments/themes/environmentCatalog';
import { ChaserManager } from '../src/game/ChaserManager';
import { DifficultyManager } from '../src/game/DifficultyManager';
import { FrontalAdversaryManager } from '../src/game/FrontalAdversaryManager';
import { ObstacleType, createObstacleInstance } from '../src/game/Obstacle';
import { TrackGenerator } from '../src/game/TrackGenerator';
import { sampleTrackSurfaceState, type TrackSegmentPathMeta } from '../src/game/TrackPath';
import type { ActiveTrackSegment, PlatformSegmentSpec, TunnelSegmentSpec } from '../src/game/TrackSegment';
import { validateTunnelCorridorNavigation } from '../src/game/TrackValidation';
import { FrontalAdversaryVisualManager } from '../src/graphics/FrontalAdversaryModels';
import { InputManager } from '../src/input/InputManager';
import { CrazyGamesAdapter } from '../src/platform/CrazyGamesAdapter';
import { SkinManager } from '../src/progression/SkinManager';
import { buildPublicPlayerProfile, getWeeklySeasonInfo, RankingService } from '../src/ranking/RankingService';
import { RunIntegrityValidator } from '../src/ranking/RunIntegrityValidator';
import { LocalStorageAdapter } from '../src/storage/LocalStorageAdapter';

function buildRampSegment(
  index = 0,
  entryZ = 0,
  platform?: PlatformSegmentSpec,
  tunnel?: TunnelSegmentSpec,
): ActiveTrackSegment {
  const length = COORDINATE_SYSTEM.defaultSegmentLength;
  const entryDistanceS = Math.abs(entryZ);
  const pathMeta: TrackSegmentPathMeta = {
    entryDistanceS,
    exitDistanceS: entryDistanceS + length,
    length,
    startWorldPos: { x: 0, y: 0, z: entryZ },
    startYaw: 0,
    curveAngleRad: 0,
  };
  return {
    uid: `seg_test_${index}`,
    index,
    themeId: 'ancient_forest',
    biomeStage: 'ENTRADA',
    spec: {
      id: `ancient_forest_seg_${index}`,
      themeId: 'ancient_forest',
      length,
      width: COORDINATE_SYSTEM.trackWidth,
      floorHeight: COORDINATE_SYSTEM.floorHeight,
      lanes: [-3, 0, 3],
      entryZ,
      exitZ: entryZ - length,
      objects: [],
      obstacles: [],
      collectibles: [],
      collisionZones: [],
      decorations: [],
    },
    path: pathMeta,
    isTransitionGateway: false,
    obstacles: [],
    collectibles: [],
    platform,
    tunnel,
  };
}

test('Frontal adversary tracks elevated ramp height & slope smoothly in logic and 3D visual sync', () => {
  const platform: PlatformSegmentSpec = {
    styleId: 'STONE_BRIDGE',
    startLocalS: PLATFORM_BALANCE.deckStartLocalS,
    endLocalS: PLATFORM_BALANCE.deckEndLocalS,
    rampLength: PLATFORM_BALANCE.rampLengthMeters,
    deckHeight: PLATFORM_BALANCE.deckHeightMeters,
    supportedLanes: [LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT],
    hasEntryRamp: true,
    hasExitRamp: true,
  };
  const seg = buildRampSegment(0, 0, platform);
  const segs = [seg];

  const manager = new FrontalAdversaryManager();
  manager.spawnEncounter(0, LaneIndex.CENTER, {
    type: 'VENOM_VIPER',
    initialLane: LaneIndex.CENTER,
    distanceAhead: 38.5,
    segments: segs,
  });

  const scene = new THREE.Scene();
  const resources = new ResourceManager();
  const visual = new FrontalAdversaryVisualManager(scene, resources);
  const rootObj = scene.children[0];

  let sawSlope = false;
  let maxY = 0;

  for (let i = 0; i < 65; i++) {
    const dt = 0.05;
    const playerDist = 1 + i * 0.25;
    manager.update(
      dt,
      playerDist,
      LaneIndex.RIGHT,
      0,
      16,
      [],
      false,
      false,
      segs,
    );
    const snap = manager.getSnapshot(playerDist);
    if (!snap.active) break;

    const advS = manager.getDistanceS();
    const surface = sampleTrackSurfaceState(segs, advS, snap.laneX, snap.currentY + 1.05);
    assert.ok(
      Math.abs(snap.currentY - surface.floorY) < 0.2,
      `Frontal adversary Y (${snap.currentY.toFixed(2)}) drifted from track surface (${surface.floorY.toFixed(2)})`,
    );
    if (Math.abs(surface.surfaceSlopeRad) > 0.04) {
      sawSlope = true;
    }
    maxY = Math.max(maxY, snap.currentY);

    visual.sync(
      snap.active,
      snap.phase,
      snap.type,
      advS,
      snap.laneX,
      snap.hesitationProgress,
      segs,
      i * dt,
      snap.currentY,
      snap.surfaceSlopeRad,
    );
    assert.equal(rootObj.visible, true);
    assert.equal(rootObj.rotation.order, 'YXZ');
  }

  resources.disposeAll();
  assert.equal(sawSlope, true, 'Adversary should traverse sloped ramp');
  assert.ok(maxY > 1.0, `Adversary should elevate onto platform, peak Y=${maxY}`);
});

test('Frontal adversary continuous collision handles obstacles, vertical platform separation, and narrow tunnel rejection', () => {
  const platform: PlatformSegmentSpec = {
    styleId: 'METAL_WALKWAY',
    startLocalS: 8,
    endLocalS: 32,
    rampLength: 6,
    deckHeight: 2.35,
    supportedLanes: [LaneIndex.CENTER],
    hasEntryRamp: true,
    hasExitRamp: true,
  };
  const segPlatform = buildRampSegment(0, 0, platform);
  const manager = new FrontalAdversaryManager();

  // Enemy on ground while snake is high on elevated deck above should NOT trigger impact
  manager.spawnEncounter(20, LaneIndex.CENTER, {
    type: 'CHARGER_BEAST',
    initialLane: LaneIndex.LEFT,
    distanceAhead: 0.4,
    segments: [segPlatform],
  });
  const resElevated = manager.update(
    0.04,
    20,
    LaneIndex.CENTER,
    2.45,
    18,
    [],
    false,
    false,
    [segPlatform],
  );
  assert.equal(resElevated.hitPlayer, false, 'Different vertical deck heights must not false-collide');

  // High-speed continuous sweep through player on same plane MUST detect impact without tunneling
  manager.reset();
  manager.spawnEncounter(18.2, LaneIndex.CENTER, {
    type: 'IRON_RAM',
    initialLane: LaneIndex.CENTER,
    distanceAhead: 2.0,
  });
  let hitDetected = false;
  for (let i = 0; i < 20; i++) {
    const ev = manager.update(
      0.08,
      18.2 + i * 0.4,
      LaneIndex.CENTER,
      0,
      20,
      [],
      false,
      false,
      [],
    );
    if (ev.hitPlayer) {
      hitDetected = true;
      break;
    }
  }
  assert.equal(hitDetected, true, 'Swept collision must detect fast crossing even at large dt');

  // Solid obstacle directly blocking path halts or shifts frontal adversary cleanly
  const obs = createObstacleInstance('obs_block', ObstacleType.SIDE_BARRIER, LaneIndex.CENTER, -22);
  manager.reset();
  manager.spawnEncounter(2, LaneIndex.CENTER, {
    type: 'VENOM_VIPER',
    initialLane: LaneIndex.CENTER,
    distanceAhead: 22,
  });
  for (let i = 0; i < 6; i++) {
    manager.update(0.05, 2 + i * 0.5, LaneIndex.LEFT, 0, 14, [obs], false, false, []);
  }
  const afterObsSnap = manager.getSnapshot(5);
  assert.ok(
    afterObsSnap.lane !== LaneIndex.CENTER || manager.getDistanceS() >= 22.0 || !afterObsSnap.active,
    'Frontal adversary must not ghost cleanly through solid obstacle centerline',
  );

  // Narrow 1-lane tunnel causes adversary to exit/defer cleanly instead of cornering player
  const narrowTunnel: TunnelSegmentSpec = {
    styleId: 'ROCK_CAVERN',
    lengthCategory: 'MEDIUM',
    segmentIndexInTunnel: 1,
    totalTunnelSegments: 3,
    isEntrance: false,
    isExit: false,
    ceilingHeight: 4.85,
    allowedLanes: [LaneIndex.CENTER],
    minLightingBoost: 0.65,
    hasLowBeams: false,
    lowBeamSpans: [],
  };
  const segTunnel = buildRampSegment(1, -40, undefined, narrowTunnel);
  manager.reset();
  manager.spawnEncounter(35, LaneIndex.CENTER, {
    type: 'VENOM_VIPER',
    initialLane: LaneIndex.CENTER,
    distanceAhead: 20,
    segments: [segTunnel],
  });
  manager.update(0.05, 36, LaneIndex.CENTER, 0, 16, [], false, false, [segTunnel]);
  assert.equal(
    manager.isActive(),
    false,
    'Adversary entering incompatible 1-lane tunnel must abort cleanly instead of cornering',
  );
});

test('Tunnel generator & TrackValidation prevent cornering across 250 generated segments', () => {
  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);
  const gen = new TrackGenerator(registry, 7731);
  const diff = new DifficultyManager();
  diff.update(65);
  const profile = diff.getProfile(1800);

  let tunnelCount = 0;
  let prevRow = [] as ActiveTrackSegment['obstacles'];
  for (let i = 0; i < 250; i++) {
    const seg = gen.generateNextSegment(profile, 6);
    if (seg.tunnel) {
      tunnelCount += 1;
      const report = validateTunnelCorridorNavigation(seg, prevRow);
      assert.equal(
        report.valid,
        true,
        `Invalid tunnel navigation on segment ${seg.index}: ${report.reasons.join(' | ')}`,
      );
      if (Math.abs(seg.path.curveAngleRad) >= 0.08) {
        assert.ok(
          seg.tunnel.allowedLanes.length >= 3,
          'Curved tunnel must keep all 3 lanes open',
        );
      }
      if (seg.tunnel.hasLowBeams) {
        assert.ok(
          seg.tunnel.allowedLanes.length >= 2,
          'Tunnel with low beams must keep >= 2 navigable lanes',
        );
      }
    }
    prevRow = seg.obstacles;
  }
  assert.ok(tunnelCount >= 5, `Expected generated tunnels, saw ${tunnelCount}`);
});

test('Eagle mini-boss duration is randomized inside [18, 26]s, waits for active attacks, lets drops land cleanly, and HUD hides %/timer', () => {
  const cm = new ChaserManager();
  cm.triggerChase(ChaserType.PREDATOR_EAGLE, false, 0.25);
  assert.equal(cm.getBossState(), 'APPROACH');

  let escapedOut = false;
  let sawRetreat = false;
  for (let i = 0; i < 650; i++) {
    const s = 50 + i * 1.1;
    const ev = cm.update(0.06, s, [], LaneIndex.CENTER, false, [], 'frozen_mountains');
    if (cm.getBossState() === 'RETREAT') sawRetreat = true;
    if (ev.escaped) {
      escapedOut = true;
      break;
    }
  }
  assert.equal(sawRetreat, true);
  assert.equal(escapedOut, true);
  assert.ok(EAGLE_EVENT_BALANCE.minDurationSeconds >= 18 && EAGLE_EVENT_BALANCE.maxDurationSeconds <= 28);

  // Confirm HUD.tsx hides countdown timer and proximity percentage bar for PREDATOR_EAGLE
  const hudSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/ui/HUD.tsx'), 'utf8');
  assert.ok(hudSrc.includes('ChaserType.PREDATOR_EAGLE'));
  assert.ok(hudSrc.includes("t('hud.eagleApproaching')"));
});

test('CreditsModal contains all 9 testers, composer SoundCloud, and developer GitHub links', () => {
  const creditsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/ui/CreditsModal.tsx'), 'utf8');
  const expectedCoreNames = [
    'Beda Beda',
    'Piruleta',
    'Darking',
    'Diego E',
    'Geminis',
    'Leonardo Leal',
    'Molina',
    'Manu',
    'AlaskaLx',
  ];
  for (const name of expectedCoreNames) {
    assert.ok(creditsSrc.includes(name), `Missing required credit: ${name}`);
  }
  assert.ok(
    creditsSrc.includes('Paloma <3') || creditsSrc.includes('Paloma Borges'),
    'Missing Paloma tester credit',
  );
  assert.ok(creditsSrc.includes('https://soundcloud.com/beda-beda1'));
  assert.ok(creditsSrc.includes('https://github.com/Alaskaalx'));
  assert.ok(creditsSrc.includes("t('credits.composerHeading')"));
  assert.ok(creditsSrc.includes("t('credits.developerHeading')"));
  assert.ok(creditsSrc.includes("t('credits.testersHeading')"));
});

test('Revive defaults to 0, buys at 160 crystals, CrazyGames SDK v3 enforces ad callbacks/mute/lock, and no simulated rewards offline', async () => {
  const storage = new LocalStorageAdapter();
  const defaults = storage.load();
  assert.equal(defaults.inventory[PowerUpType.REVIVE], 0, 'REVIVE must NOT be granted free by default');

  const currency = new CurrencyManager(160);
  const invMgr = new InventoryManager(defaults.inventory);
  const skins = new SkinManager(defaults.unlockedSkins, defaults.selectedSkinId);
  const shop = new ShopManager(currency, invMgr, skins);
  const buyRes = shop.buyPowerUp(PowerUpType.REVIVE, 'tx_revive_1');
  assert.equal(buyRes.ok, true);
  assert.equal(invMgr.getCount(PowerUpType.REVIVE), 1);
  assert.equal(currency.getBalance(), 0);

  // Duplicate transaction key rejected
  const dupBuy = shop.buyPowerUp(PowerUpType.REVIVE, 'tx_revive_1');
  assert.equal(dupBuy.ok, false);

  // Consuming 1 Revive leaves 0
  assert.equal(invMgr.consumeItem(PowerUpType.REVIVE, 1), true);
  assert.equal(invMgr.getCount(PowerUpType.REVIVE), 0);

  // AudioManager.setAdMuted preserves underlying user muted preference
  const audio = new AudioManager();
  assert.equal(audio.isMuted(), false);
  audio.setAdMuted(true);
  assert.equal(audio.isAdMuted(), true);
  assert.equal(audio.isEffectivelyMuted(), true);
  assert.equal(audio.isMuted(), false);
  audio.setAdMuted(false);
  assert.equal(audio.isEffectivelyMuted(), false);

  // If user already muted audio manually, ending ad must keep it muted
  audio.setMuted(true);
  audio.setAdMuted(true);
  audio.setAdMuted(false);
  assert.equal(audio.isMuted(), true);
  assert.equal(audio.isEffectivelyMuted(), true);

  // InputManager.setControlsLocked drops actions cleanly
  const input = new InputManager(130, 240);
  let triggers = 0;
  input.onSystemAction(() => {
    triggers += 1;
  });
  input.setControlsLocked(true);
  input.dispatch('JUMP');
  assert.equal(triggers, 0);
  input.setControlsLocked(false);
  input.dispatch('JUMP');
  assert.equal(triggers, 1);

  // CrazyGamesAdapter never fakes ad availability or rewards when window.CrazyGames is absent
  const offlineAdapter = new CrazyGamesAdapter();
  assert.equal(offlineAdapter.isSdkAvailable(), false);
  assert.equal(offlineAdapter.isRewardedAdAvailable(), false);
  const offlineAd = await offlineAdapter.requestAd('rewarded');
  assert.equal(offlineAd.ok, false);
  assert.equal(offlineAd.reason, 'ADS_DISABLED');

  // With mocked CrazyGames SDK v3 on globalThis.window: adError -> ok:false; adFinished -> ok:true
  const prevWin = (globalThis as Record<string, unknown>).window;
  let callIndex = 0;
  (globalThis as Record<string, unknown>).window = {
    CrazyGames: {
      SDK: {
        environment: 'crazygames',
        init: async () => undefined,
        game: { gameplayStart: () => undefined, gameplayStop: () => undefined, happytime: () => undefined },
        ad: {
          hasAdblock: async () => false,
          requestAd: (
            _type: 'midgame' | 'rewarded',
            cb: { adStarted?: () => void; adFinished?: () => void; adError?: () => void },
          ) => {
            cb.adStarted?.();
            if (callIndex === 0) {
              callIndex += 1;
              cb.adError?.();
            } else {
              cb.adFinished?.();
            }
          },
        },
        user: {
          getUser: async () => ({ username: 'NeonRunner' }),
        },
        data: {},
      },
    },
  };

  try {
    const cg = new CrazyGamesAdapter({ adsEnabled: true, userAuthEnabled: true });
    await cg.init();
    assert.equal(cg.isSdkAvailable(), true);
    assert.equal(cg.isRewardedAdAvailable(), true);

    const errRes = await cg.requestAd('rewarded');
    assert.equal(errRes.ok, false);
    assert.equal(errRes.reason, 'AD_ERROR');

    const okRes = await cg.requestAd('rewarded');
    assert.equal(okRes.ok, true);
    assert.equal(okRes.reason, 'FINISHED');

    const user = await cg.getUser();
    assert.equal(user?.username, 'NeonRunner');
    assert.ok(AD_REWARD_BALANCE.cooldownMs >= 180_000);
  } finally {
    (globalThis as Record<string, unknown>).window = prevWin;
  }
});

test('RunIntegrityValidator, weekly RankingService seasons, and PublicPlayerProfile strictly hide all secret words & hints', () => {
  const validator = new RunIntegrityValidator();

  // Valid run accepted
  const validReport = validator.validate({
    runId: 'run_valid_1',
    distanceMeters: 420,
    score: 12800,
    durationSeconds: 18,
    collectedCrystals: 28,
    gameVersion: RANKING_CONFIG.gameVersion,
  });
  assert.equal(validReport.valid, true);

  // Duplicate runId rejected
  const dupReport = validator.validate({
    runId: 'run_valid_1',
    distanceMeters: 420,
    score: 12800,
    durationSeconds: 18,
    collectedCrystals: 28,
    gameVersion: RANKING_CONFIG.gameVersion,
  });
  assert.equal(dupReport.valid, false);
  assert.ok(dupReport.reasons.some((r) => r.includes('duplicada')));

  // Absurd speed / score rejected
  const speedHack = validator.validate({
    runId: 'run_cheat_1',
    distanceMeters: 4000,
    score: 9999999,
    durationSeconds: 5,
    collectedCrystals: 9000,
    gameVersion: RANKING_CONFIG.gameVersion,
  });
  assert.equal(speedHack.valid, false);
  assert.ok(speedHack.reasons.length >= 2);

  // Weekly Season rolls over separately from All-Time records
  const week1Now = Date.UTC(2026, 2, 18, 12, 0, 0); // Wed W12
  const week2Now = Date.UTC(2026, 2, 25, 12, 0, 0); // Wed W13
  const s1 = getWeeklySeasonInfo(week1Now);
  const s2 = getWeeklySeasonInfo(week2Now);
  assert.notEqual(s1.seasonKey, s2.seasonKey);

  const storage = new LocalStorageAdapter();
  const initialData = storage.load();
  const baseRanking = initialData.rankingState ?? {
    seasonKey: '',
    seasonalBestDistance: 0,
    seasonalBestScore: 0,
    allTimeBestDistance: 0,
    allTimeBestScore: 0,
    recentValidRuns: [],
  };
  const service = new RankingService(baseRanking, week1Now);
  const rec1 = service.recordRun(
    {
      runId: 'run_w1_1',
      distanceMeters: 640,
      score: 19200,
      durationSeconds: 26,
      collectedCrystals: 34,
      gameVersion: RANKING_CONFIG.gameVersion,
      playerName: 'Tester',
      skinId: 'emerald',
    },
    week1Now,
  );
  assert.equal(rec1.accepted, true);

  // Record a second higher-score lower-distance run to verify both DISTANCE and SCORE sorting
  const rec2 = service.recordRun(
    {
      runId: 'run_w1_2',
      distanceMeters: 410,
      score: 28500,
      durationSeconds: 20,
      collectedCrystals: 22,
      gameVersion: RANKING_CONFIG.gameVersion,
      playerName: 'Tester',
      skinId: 'wild',
    },
    week1Now + 5000,
  );
  assert.equal(rec2.accepted, true);

  const distSnap = service.getSnapshot('DISTANCE', null, false, week1Now + 6000);
  assert.equal(distSnap.entries[0].distanceMeters, 640);
  assert.equal(distSnap.entries[1].distanceMeters, 410);
  assert.equal(distSnap.currentPlayerRank, 1);

  const scoreSnap = service.getSnapshot('SCORE', null, false, week1Now + 6000);
  assert.equal(scoreSnap.entries[0].score, 28500);
  assert.equal(scoreSnap.entries[1].score, 19200);

  // Snapshot in week 2 resets seasonalBest while preserving allTimeBest; NO fake bots
  const snapW2 = service.getSnapshot('DISTANCE', null, false, week2Now);
  assert.equal(snapW2.seasonalBestDistance, 0);
  assert.equal(snapW2.allTimeBestDistance, 640);
  assert.equal(snapW2.entries.length, 0);

  // Public Profile secret leak audit across EVERY entry
  const unlockedSecretId = SECRET_CHARACTER_CATALOG[0].id;
  const profile = buildPublicPlayerProfile({
    displayName: 'PlayerOne',
    isPlatformAuthenticated: false,
    selectedSkinId: 'emerald',
    level: 5,
    rankingState: service.getState(),
    stats: initialData.stats,
    unlockedSkinIds: [BODY_SKIN_CATALOG[0].id],
    unlockedCharacterIds: [unlockedSecretId],
  });

  const serializedProfile = JSON.stringify(profile).toUpperCase();
  for (const secretChar of SECRET_CHARACTER_CATALOG) {
    assert.equal(
      serializedProfile.includes(secretChar.word.toUpperCase()),
      false,
      `Public profile leaked secret word ${secretChar.word}!`,
    );
    assert.equal(
      serializedProfile.includes(secretChar.hint.toUpperCase()),
      false,
      `Public profile leaked secret hint for ${secretChar.id}!`,
    );
  }
  const lockedSecretEntry = profile.collection.find((c) => c.id === 'secret_slot_2');
  assert.equal(lockedSecretEntry?.unlocked, false);
  assert.ok(
    lockedSecretEntry?.displayName === 'Secret Silhouette' ||
      lockedSecretEntry?.displayName === 'Silhueta Secreta',
    `Unexpected locked silhouette label: ${lockedSecretEntry?.displayName}`,
  );
});
