import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { AudioManager } from '../src/audio/AudioManager';
import { BODY_SKIN_CATALOG, SECRET_CHARACTER_CATALOG } from '../src/config/customizationConfig';
import { PowerUpType } from '../src/config/economyConfig';
import { Game } from '../src/core/Game';
import { GamePhase } from '../src/core/GameState';
import { CrazyGamesAdapter } from '../src/platform/CrazyGamesAdapter';
import { computeSnakeCollectionCompletion } from '../src/platform/CrazyGamesProgressManager';
import { LocalStorageAdapter } from '../src/storage/LocalStorageAdapter';
import {
  DATA_MIGRATION_MARKER_KEY,
  LEGACY_STORAGE_KEYS,
  SaveManager,
} from '../src/storage/SaveManager';

const STORAGE_KEY = 'serpent_rush_neon_wilds_v1';

interface MockSdkLog {
  initCalls: number;
  loadingStartCalls: number;
  loadingStopCalls: number;
  gameplayStartCalls: number;
  gameplayStopCalls: number;
  happytimeCalls: number;
  completionReports: number[];
  dataGetCalls: string[];
  dataSetCalls: Array<{ key: string; bytes: number }>;
  dataRemoveCalls: string[];
  dataClearCalls: number;
  authCalls: string[];
  multiplayerCalls: string[];
  adCalls: string[];
  analyticsCalls: string[];
  leaderboardCalls: number[];
}

function createMockCrazyGamesEnv(options: {
  readonly environment?: 'crazygames' | 'local' | 'disabled';
  readonly initialMuteAudio?: boolean;
  readonly initThrows?: boolean;
  readonly initDelayMs?: number;
  readonly dataDisabled?: boolean;
  readonly initialData?: Record<string, string>;
  readonly enableLeaderboard?: boolean;
} = {}) {
  const store = new Map<string, string>(Object.entries(options.initialData ?? {}));
  let muteAudio = options.initialMuteAudio ?? false;
  let settingsListeners: Array<(key: string, value: unknown) => void> = [];

  const log: MockSdkLog = {
    initCalls: 0,
    loadingStartCalls: 0,
    loadingStopCalls: 0,
    gameplayStartCalls: 0,
    gameplayStopCalls: 0,
    happytimeCalls: 0,
    completionReports: [],
    dataGetCalls: [],
    dataSetCalls: [],
    dataRemoveCalls: [],
    dataClearCalls: 0,
    authCalls: [],
    multiplayerCalls: [],
    adCalls: [],
    analyticsCalls: [],
    leaderboardCalls: [],
  };

  const sdk = {
    environment: options.environment ?? 'crazygames',
    init: async () => {
      log.initCalls += 1;
      if (options.initDelayMs && options.initDelayMs > 0) {
        await new Promise((r) => setTimeout(r, options.initDelayMs));
      }
      if (options.initThrows) {
        throw new Error('Simulated SDK init failure');
      }
    },
    game: {
      loadingStart: () => {
        log.loadingStartCalls += 1;
      },
      loadingStop: () => {
        log.loadingStopCalls += 1;
      },
      gameplayStart: () => {
        log.gameplayStartCalls += 1;
      },
      gameplayStop: () => {
        log.gameplayStopCalls += 1;
      },
      happytime: () => {
        log.happytimeCalls += 1;
      },
      reportGameCompletedPercentage: (pct: number) => {
        log.completionReports.push(pct);
      },
      settings: {
        get muteAudio() {
          return muteAudio;
        },
        disableChat: false,
      },
      addSettingsChangeListener: (cb: (key: string, value: unknown) => void) => {
        settingsListeners.push(cb);
      },
      removeSettingsChangeListener: (cb: (key: string, value: unknown) => void) => {
        settingsListeners = settingsListeners.filter((fn) => fn !== cb);
      },
      inviteLink: () => {
        log.multiplayerCalls.push('inviteLink');
        return '';
      },
      showInviteButton: () => {
        log.multiplayerCalls.push('showInviteButton');
      },
      hideInviteButton: () => {
        log.multiplayerCalls.push('hideInviteButton');
      },
    },
    data: {
      getItem: (key: string) => {
        log.dataGetCalls.push(key);
        if (options.dataDisabled) {
          const err = new Error('Data module is disabled');
          (err as Error & { code?: string }).code = 'dataModuleDisabled';
          throw err;
        }
        return store.has(key) ? store.get(key)! : null;
      },
      setItem: (key: string, value: string) => {
        log.dataSetCalls.push({ key, bytes: new TextEncoder().encode(value).byteLength });
        if (options.dataDisabled) {
          const err = new Error('Data module is disabled');
          (err as Error & { code?: string }).code = 'dataModuleDisabled';
          throw err;
        }
        store.set(key, value);
      },
      removeItem: (key: string) => {
        log.dataRemoveCalls.push(key);
        store.delete(key);
      },
      clear: () => {
        log.dataClearCalls += 1;
        store.clear();
      },
    },
    user: {
      getUser: async () => {
        log.authCalls.push('getUser');
        return null;
      },
      showAuthPrompt: async () => {
        log.authCalls.push('showAuthPrompt');
        return null;
      },
      showAccountLinkPrompt: async () => {
        log.authCalls.push('showAccountLinkPrompt');
        return { response: 'no' };
      },
      getUserToken: async () => {
        log.authCalls.push('getUserToken');
        return '';
      },
      getXsollaUserToken: async () => {
        log.authCalls.push('getXsollaUserToken');
        return '';
      },
      addAuthListener: () => {
        log.authCalls.push('addAuthListener');
      },
      submitScore: ({ score }: { score: number }) => {
        log.leaderboardCalls.push(score);
      },
    },
    leaderboard: {
      submitScore: ({ score }: { score: number }) => {
        log.leaderboardCalls.push(score);
      },
    },
    ad: {
      requestAd: (type: string) => {
        log.adCalls.push(type);
      },
    },
    banner: {
      requestBanner: () => {
        log.adCalls.push('banner');
      },
      requestResponsiveBanner: () => {
        log.adCalls.push('responsiveBanner');
      },
    },
    analytics: {
      trackOrder: () => {
        log.analyticsCalls.push('trackOrder');
      },
    },
  };

  const setPlatformMute = (next: boolean) => {
    muteAudio = next;
    for (const cb of [...settingsListeners]) {
      cb('muteAudio', next);
    }
  };

  const prevWindow = (globalThis as Record<string, unknown>).window;
  const mockLocalStorageMap = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => (mockLocalStorageMap.has(k) ? mockLocalStorageMap.get(k)! : null),
    setItem: (k: string, v: string) => {
      mockLocalStorageMap.set(k, String(v));
    },
    removeItem: (k: string) => {
      mockLocalStorageMap.delete(k);
    },
    clear: () => {
      mockLocalStorageMap.clear();
    },
  };

  (globalThis as Record<string, unknown>).window = {
    location: { search: '', hostname: 'games.crazygames.com' },
    CrazyGames: { SDK: sdk },
    localStorage: mockLocalStorage,
    setTimeout,
    clearTimeout,
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  return {
    sdk,
    store,
    log,
    mockLocalStorageMap,
    setPlatformMute,
    restore: () => {
      if (prevWindow === undefined) {
        delete (globalThis as Record<string, unknown>).window;
      } else {
        (globalThis as Record<string, unknown>).window = prevWindow;
      }
    },
  };
}

// Scenarios 1, 2, 3, 18, 19, 20, 21: SDK init, failure fallback, pre-init guard, zero forbidden calls
test('Scenarios 1-3 & 18-21: SDK init lifecycle, failure fallback, pre-init guard, and zero forbidden SDK calls', async () => {
  const env = createMockCrazyGamesEnv({ environment: 'crazygames' });
  try {
    const adapter = new CrazyGamesAdapter({
      leaderboardEnabled: false,
      initTimeoutMs: 500,
    });

    // Scenario 3: Data module MUST NOT be called before SDK.init()
    assert.equal(adapter.isDataStorageAvailable(), false);
    assert.equal(adapter.getDataItem(STORAGE_KEY), null);
    assert.equal(adapter.setDataItem(STORAGE_KEY, '{"x":1}'), false);
    assert.equal(env.log.dataGetCalls.length, 0);
    assert.equal(env.log.dataSetCalls.length, 0);

    // Scenario 1: Normal SDK init
    const initResult = await adapter.init();
    assert.equal(initResult.available, true);
    assert.equal(initResult.environment, 'crazygames');
    assert.equal(env.log.initCalls, 1);
    assert.equal(adapter.isDataStorageAvailable(), true);

    // Scenario 18, 19, 20: Zero multiplayer, zero trackOrder, zero auth, zero ads, zero automatic clear
    assert.equal(env.log.authCalls.length, 0);
    assert.equal(env.log.multiplayerCalls.length, 0);
    assert.equal(env.log.adCalls.length, 0);
    assert.equal(env.log.analyticsCalls.length, 0);
    assert.equal(env.log.dataClearCalls, 0);

    // Scenario 21: removeItem works only on explicit controlled call
    adapter.setDataItem('obsolete_key', '1');
    assert.equal(adapter.removeDataItem('obsolete_key'), true);
    assert.deepEqual(env.log.dataRemoveCalls, ['obsolete_key']);
    assert.equal(env.log.dataClearCalls, 0);
  } finally {
    env.restore();
  }

  // Scenario 2: SDK failure / timeout must NOT crash or block startup
  const failEnv = createMockCrazyGamesEnv({ initThrows: true });
  try {
    const adapter = new CrazyGamesAdapter({ initTimeoutMs: 250 });
    const res = await adapter.init();
    assert.equal(res.available, false);
    assert.equal(adapter.isDataStorageAvailable(), false);
  } finally {
    failEnv.restore();
  }

  const slowEnv = createMockCrazyGamesEnv({ initDelayMs: 400 });
  try {
    const adapter = new CrazyGamesAdapter({ initTimeoutMs: 40 });
    const res = await adapter.init();
    assert.equal(res.available, false);
  } finally {
    slowEnv.restore();
  }
});

// Scenarios 4, 5, 6, 7, 8, 9, 10, 11, 12: Data Module persistence, migration, batching, 1 MB cap, reload recovery
test('Scenarios 4-12: Data Module load/save, legacy migration with validation, no duplication, rare/secret/inventory recovery', async () => {
  const env = createMockCrazyGamesEnv({ environment: 'crazygames' });
  const commonSkin = BODY_SKIN_CATALOG.find((s) => s.rarity === 'COMUM' && s.id !== 'emerald')!;
  const rareSkin = BODY_SKIN_CATALOG.find((s) => s.rarity === 'RARA' && s.price > 0)!;
  const secret1 = SECRET_CHARACTER_CATALOG[0]!;
  const secret2 = SECRET_CHARACTER_CATALOG[1]!;
  const secret1Letters = secret1.word.split('');
  const secret2Partial = secret2.word.slice(0, 3).split('');

  try {
    // Seed a legacy key in localStorage simulating pre-SDK player progress
    const legacyPayload = new LocalStorageAdapter().load();
    const seededLegacy = {
      ...legacyPayload,
      highScore: 18450,
      walletCrystals: 720,
      totalCrystals: 2400,
      unlockedSkins: ['emerald', commonSkin.id, rareSkin.id],
      unlockedCharacters: [secret1.id],
      collectedLettersByWord: {
        [secret1.id]: secret1Letters,
        [secret2.id]: secret2Partial,
      },
      inventory: {
        ...legacyPayload.inventory,
        [PowerUpType.SHIELD]: 4,
        [PowerUpType.REVIVE]: 2,
      },
      language: 'pt-BR',
      languageExplicitlySet: true,
    };
    env.mockLocalStorageMap.set(LEGACY_STORAGE_KEYS[0], JSON.stringify(seededLegacy));

    const adapter = new CrazyGamesAdapter();
    await adapter.init();

    const storage = new LocalStorageAdapter();
    const saveManager = new SaveManager(storage);
    saveManager.attachPlatform(adapter);

    // Scenario 4 & 6: Sync before gameplay migrates legacy data safely into CrazyGames SDK.data
    const synced = saveManager.syncFromPlatform();
    assert.equal(synced.highScore, 18450);
    assert.equal(synced.walletCrystals, 720);
    assert.equal(synced.totalCrystals, 2400);
    assert.ok(synced.unlockedSkins.includes(rareSkin.id));
    assert.ok(synced.unlockedCharacters.includes(secret1.id));
    const expectedSecret2Slots = secret2.word.split('').map((_, idx) => idx < 3);
    assert.deepEqual(synced.collectedLettersByWord[secret2.id], expectedSecret2Slots);
    assert.equal(synced.inventory[PowerUpType.SHIELD], 4);
    assert.equal(synced.inventory[PowerUpType.REVIVE], 2);
    assert.equal(synced.language, 'pt-BR');

    // Verify migration marker stored and legacy key cleaned up ONLY after post-write read verification
    assert.equal(env.store.get(DATA_MIGRATION_MARKER_KEY), '1');
    assert.equal(env.mockLocalStorageMap.has(LEGACY_STORAGE_KEYS[0]), false);
    assert.equal(env.log.dataClearCalls, 0);

    // Scenario 5: Write batching via saveDeferred merges rapid updates into one write upon flush
    const writesBefore = env.log.dataSetCalls.length;
    saveManager.saveDeferred({ masterVolume: 0.5 }, 10_000);
    saveManager.saveDeferred({ musicVolume: 0.4 }, 10_000);
    saveManager.saveDeferred({ sfxVolume: 0.6 }, 10_000);
    assert.equal(env.log.dataSetCalls.length, writesBefore, 'Deferred writes should coalesce');
    saveManager.flushPendingSave();
    assert.equal(env.log.dataSetCalls.length, writesBefore + 1, 'Flush writes exactly once');

    // Verify payload stays far below 1 MB CrazyGames limit
    const lastWrite = env.log.dataSetCalls[env.log.dataSetCalls.length - 1];
    assert.ok(lastWrite.bytes < 1024 * 1024, 'Saved payload must remain under 1 MB');
    assert.equal(adapter.setDataItem('oversized', 'x'.repeat(1_050_000)), false);

    // Scenario 7 & 8: Zero crystal or snake duplication on repeat sync / save
    const reSynced = saveManager.syncFromPlatform();
    assert.equal(reSynced.walletCrystals, 720);
    assert.equal(reSynced.totalCrystals, 2400);
    assert.equal(
      reSynced.unlockedSkins.filter((id) => id === rareSkin.id).length,
      1,
    );

    // Scenario 12: Simulate full browser reload with empty localStorage — recover 100% from SDK.data
    env.mockLocalStorageMap.clear();
    const freshSaveManager = new SaveManager(new LocalStorageAdapter());
    freshSaveManager.attachPlatform(adapter);
    const recovered = freshSaveManager.syncFromPlatform();
    assert.equal(recovered.highScore, 18450);
    assert.equal(recovered.walletCrystals, 720);
    assert.ok(recovered.unlockedSkins.includes(rareSkin.id));
    assert.ok(recovered.unlockedCharacters.includes(secret1.id));
    assert.deepEqual(recovered.collectedLettersByWord[secret2.id], expectedSecret2Slots);
    assert.equal(recovered.inventory[PowerUpType.SHIELD], 4);
    assert.equal(recovered.inventory[PowerUpType.REVIVE], 2);
    assert.equal(recovered.language, 'pt-BR');
  } finally {
    env.restore();
  }
});

// Scenario 13 & 24: Guest mode (zero auth calls) + full gameplay/economy without ads
test('Scenarios 13 & 24: Guest mode runs cleanly without login prompts and full economy works with ads disabled', async () => {
  const env = createMockCrazyGamesEnv({ environment: 'crazygames' });
  const purchasableSkin = BODY_SKIN_CATALOG.find(
    (s) => s.id !== 'emerald' && s.unlockMethod === 'PURCHASE' && s.price > 0,
  )!;
  try {
    const adapter = new CrazyGamesAdapter();
    await adapter.init();
    const game = new Game(adapter);

    assert.equal(adapter.isBasicLaunchMode(), true);
    assert.equal(adapter.isRewardedAdAvailable(), false);
    assert.equal(adapter.isMidgameAdAvailable(), false);
    assert.equal(env.log.authCalls.length, 0);
    assert.equal(env.log.adCalls.length, 0);

    // Economy & progression work completely without ads
    game.currencyManager.earn(purchasableSkin.price + 500);
    const shieldPurchase = game.buyPowerUp(PowerUpType.SHIELD);
    assert.equal(shieldPurchase.ok, true);
    assert.ok(game.inventoryManager.getCount(PowerUpType.SHIELD) >= 1);

    const buySkinRes = game.buyBodySkin(purchasableSkin.id);
    assert.equal(buySkinRes.ok, true);
    assert.ok(game.customizationManager.getUnlockedSkins().includes(purchasableSkin.id));

    assert.equal(env.log.authCalls.length, 0);
    assert.equal(env.log.adCalls.length, 0);
    game.dispose();
  } finally {
    env.restore();
  }
});

// Scenario 14: Platform muteAudio across normal music, battle music, SFX, pause/resume/restart, and restore
test('Scenario 14: Platform muteAudio overrides normal music, battle music, SFX, UI, and restores cleanly without losing player prefs', async () => {
  const env = createMockCrazyGamesEnv({ environment: 'crazygames', initialMuteAudio: false });
  try {
    const adapter = new CrazyGamesAdapter();
    await adapter.init();
    const audio = new AudioManager(false, true, 0.8, 0.75, 0.9);

    const unsub = adapter.subscribeSettingsChanges((settings) => {
      audio.setPlatformMuted(settings.muteAudio);
    });

    audio.startMusic();
    assert.equal(audio.getMusicState(), 'RACE_MUSIC');
    assert.equal(audio.isEffectivelyMuted(), false);

    // Transition to Eagle battle music
    audio.setEagleMusicActive(true);
    audio.update(2.0);
    assert.equal(audio.getMusicState(), 'BATTLE_MUSIC');

    // Platform activates muteAudio -> absolute priority across all channels
    env.setPlatformMute(true);
    assert.equal(audio.isPlatformMuted(), true);
    assert.equal(audio.isEffectivelyMuted(), true);
    assert.equal(audio.getMusicState(), 'MUSIC_MUTED');
    assert.equal(audio.getAudioStatus(), 'MUTED');

    // Player preference remains untouched!
    assert.equal(audio.isMuted(), false);
    assert.equal(audio.isMusicEnabled(), true);
    assert.equal(audio.getMasterVolume(), 0.8);

    // Pause, resume, restart while platform muted MUST stay muted
    audio.pauseMusic();
    audio.resumeMusic();
    audio.startMusic();
    assert.equal(audio.isEffectivelyMuted(), true);
    assert.equal(audio.getMusicState(), 'MUSIC_MUTED');

    // Platform unmutes -> resumes cleanly respecting saved player preferences
    env.setPlatformMute(false);
    assert.equal(audio.isPlatformMuted(), false);
    assert.equal(audio.isEffectivelyMuted(), false);
    assert.equal(audio.getMusicState(), 'BATTLE_MUSIC');
    assert.equal(audio.isMuted(), false);
    assert.equal(audio.getMasterVolume(), 0.8);

    // Also verify StartupSequence passes/respects muted prop in source
    const startupSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/ui/StartupSequence.tsx'),
      'utf8',
    );
    assert.ok(startupSrc.includes('readonly muted?: boolean'), 'StartupSequence must accept muted prop');
    assert.ok(startupSrc.includes('if (mutedRef.current)'), 'StartupSequence must honor muted before play()');

    unsub();
    audio.dispose();
  } finally {
    env.restore();
  }
});

// Scenarios 15, 16, 17: gameplayStart, gameplayStop, loadingStart/Stop, and tab-switch NOT triggering gameplayStop
test('Scenarios 15-17: Paired loading/gameplay events and tab-switch does NOT trigger gameplayStop', async () => {
  const env = createMockCrazyGamesEnv({ environment: 'crazygames' });
  try {
    const adapter = new CrazyGamesAdapter();
    await adapter.init();

    // Scenario 17: loadingStart / loadingStop strictly paired & idempotent
    adapter.loadingStart();
    adapter.loadingStart();
    assert.equal(env.log.loadingStartCalls, 1);
    adapter.loadingStop();
    adapter.loadingStop();
    assert.equal(env.log.loadingStopCalls, 1);

    // Scenario 15 & 16: gameplayStart / gameplayStop paired on start -> pause -> resume -> menu
    const game = new Game(adapter);
    game.stateMachine.transition(GamePhase.READY);

    game.startGame(false, 42);
    assert.equal(game.stateMachine.getPhase(), GamePhase.PLAYING);
    assert.equal(env.log.gameplayStartCalls, 1);
    assert.equal(env.log.gameplayStopCalls, 0);

    // Tab switch (visibilitychange hidden -> visible) MUST NOT pause or call gameplayStop()
    const prevDocument = (globalThis as Record<string, unknown>).document;
    try {
      (globalThis as Record<string, unknown>).document = { hidden: true };
      (game as unknown as { handleVisibilityChange: () => void }).handleVisibilityChange();
      assert.equal(
        game.stateMachine.getPhase(),
        GamePhase.PLAYING,
        'Tab switch must NOT transition game to PAUSED',
      );
      assert.equal(
        env.log.gameplayStopCalls,
        0,
        'Tab switch must NOT call SDK.game.gameplayStop()',
      );
      assert.equal(game.audioManager.isVisibilitySuspended(), true);

      (globalThis as Record<string, unknown>).document = { hidden: false };
      (game as unknown as { handleVisibilityChange: () => void }).handleVisibilityChange();
      assert.equal(game.audioManager.isVisibilitySuspended(), false);
      assert.equal(env.log.gameplayStartCalls, 1, 'Returning to tab must not emit duplicate gameplayStart');
    } finally {
      if (prevDocument === undefined) {
        delete (globalThis as Record<string, unknown>).document;
      } else {
        (globalThis as Record<string, unknown>).document = prevDocument;
      }
    }

    // Real pause -> gameplayStop
    game.pauseGame();
    assert.equal(game.stateMachine.getPhase(), GamePhase.PAUSED);
    assert.equal(env.log.gameplayStopCalls, 1);

    // Real resume -> gameplayStart
    game.resumeGame();
    assert.equal(game.stateMachine.getPhase(), GamePhase.PLAYING);
    assert.equal(env.log.gameplayStartCalls, 2);

    // Return to menu -> gameplayStop
    game.returnToMenu();
    assert.equal(game.stateMachine.getPhase(), GamePhase.READY);
    assert.equal(env.log.gameplayStopCalls, 2);

    game.dispose();
  } finally {
    env.restore();
  }
});

// Scenario 22: Exact snake collection completion percentage calculation & SDK reporting only on change
test('Scenario 22: Snake collection completion uses real catalogs, 70%/30% formula, and reports ONLY on real change', async () => {
  const acquirableSkins = BODY_SKIN_CATALOG.filter((s) => s.id !== 'emerald');
  const commonSkin = BODY_SKIN_CATALOG.find((s) => s.rarity === 'COMUM' && s.id !== 'emerald')!;
  const secret1 = SECRET_CHARACTER_CATALOG[0]!;
  const expectedTotalSnakes = acquirableSkins.length + SECRET_CHARACTER_CATALOG.length;
  assert.equal(expectedTotalSnakes, 119);

  // Starter only -> 0%
  const emptySnap = computeSnakeCollectionCompletion(['emerald'], []);
  assert.equal(emptySnap.unlockedAcquirableSnakes, 0);
  assert.equal(emptySnap.unlockedRareSnakes, 0);
  assert.equal(emptySnap.completionPercentage, 0);

  // Duplicate IDs & unknown IDs MUST be ignored
  const dupSnap = computeSnakeCollectionCompletion(
    ['emerald', commonSkin.id, commonSkin.id, 'fake_id_999'],
    [secret1.id, secret1.id, 'unknown_secret'],
  );
  assert.equal(dupSnap.unlockedAcquirableSnakes, 2);
  assert.equal(dupSnap.unlockedRareSnakes, 1); // commonSkin is COMUM, secret1 is RARA+

  // Exact formula verification: (snakeCollectionProgress * 0.70) + (rareCollectionProgress * 0.30)
  const expectedSnakePct = (2 / dupSnap.totalAcquirableSnakes) * 100;
  const expectedRarePct = (1 / dupSnap.totalRareSnakes) * 100;
  const expectedCombined = Math.round((expectedSnakePct * 0.7 + expectedRarePct * 0.3) * 100) / 100;
  assert.equal(dupSnap.completionPercentage, expectedCombined);

  // Full collection -> 100%
  const fullSnap = computeSnakeCollectionCompletion(
    BODY_SKIN_CATALOG.map((s) => s.id),
    SECRET_CHARACTER_CATALOG.map((c) => c.id),
  );
  assert.equal(fullSnap.completionPercentage, 100);

  // SDK reporting behavior: skip zero baseline, report on real unlock, skip duplicates/equipping
  const env = createMockCrazyGamesEnv({ environment: 'crazygames' });
  try {
    const adapter = new CrazyGamesAdapter();
    await adapter.init();

    const r0 = adapter.syncCollectionCompletion(['emerald'], []);
    assert.equal(r0.reportedToSdk, false);
    assert.equal(env.log.completionReports.length, 0);

    const r1 = adapter.syncCollectionCompletion(['emerald', commonSkin.id], []);
    assert.equal(r1.reportedToSdk, true);
    assert.equal(env.log.completionReports.length, 1);

    // Repeating same unlocked set (e.g. equipping skin or collecting crystals) -> NO report
    const r2 = adapter.syncCollectionCompletion(['emerald', commonSkin.id], []);
    assert.equal(r2.reportedToSdk, false);
    assert.equal(env.log.completionReports.length, 1);

    // Unlocking a rare secret snake -> increases completion and reports
    const r3 = adapter.syncCollectionCompletion(['emerald', commonSkin.id], [secret1.id]);
    assert.equal(r3.reportedToSdk, true);
    assert.equal(env.log.completionReports.length, 2);
    assert.ok(env.log.completionReports[1] > env.log.completionReports[0]);
  } finally {
    env.restore();
  }
});

// Scenario 23: Leaderboard disabled by default in Basic Launch; validates & deduplicates when enabled
test('Scenario 23: Leaderboard disabled in Basic Launch and validates/deduplicates when explicitly enabled', async () => {
  const env = createMockCrazyGamesEnv({ environment: 'crazygames' });
  try {
    const basicAdapter = new CrazyGamesAdapter({ leaderboardEnabled: false });
    await basicAdapter.init();
    assert.equal(basicAdapter.isLeaderboardConfigured(), false);
    const disabledRes = await basicAdapter.submitDistanceLeaderboard(500, 'run_1');
    assert.equal(disabledRes.ok, false);
    assert.equal(disabledRes.reason, 'LEADERBOARD_DISABLED');
    assert.equal(env.log.leaderboardCalls.length, 0);

    // When explicitly enabled: validates positive integer and deduplicates by runId
    const enabledAdapter = new CrazyGamesAdapter({ leaderboardEnabled: true });
    await enabledAdapter.init();
    assert.equal(enabledAdapter.isLeaderboardConfigured(), true);

    const invalidZero = await enabledAdapter.submitDistanceLeaderboard(0, 'run_0');
    assert.equal(invalidZero.ok, false);
    const invalidNaN = await enabledAdapter.submitDistanceLeaderboard(Number.NaN, 'run_nan');
    assert.equal(invalidNaN.ok, false);

    const ok1 = await enabledAdapter.submitDistanceLeaderboard(642.8, 'run_abc');
    assert.equal(ok1.ok, true);
    assert.deepEqual(env.log.leaderboardCalls, [643]);

    const dup = await enabledAdapter.submitDistanceLeaderboard(642.8, 'run_abc');
    assert.equal(dup.ok, false);
    assert.equal(dup.reason, 'DUPLICATE_RUN_SUBMISSION');
    assert.equal(env.log.leaderboardCalls.length, 1);
  } finally {
    env.restore();
  }
});

// Scenario 25: Prolonged execution stability across repeated runs without crashes or state leaks
test('Scenario 25: Prolonged execution simulation across multiple runs, pauses, restarts, and unlocks remains stable', async () => {
  const env = createMockCrazyGamesEnv({ environment: 'crazygames' });
  try {
    const adapter = new CrazyGamesAdapter();
    await adapter.init();
    const game = new Game(adapter);
    game.stateMachine.transition(GamePhase.READY);

    for (let run = 0; run < 5; run++) {
      game.startGame(false, 100 + run);
      assert.equal(game.stateMachine.getPhase(), GamePhase.PLAYING);

      // Step 120 simulated frames (~2 seconds per run, 600 frames total)
      const stepFn = (game as unknown as { tick: (dt: number, elapsed: number) => void }).tick.bind(
        game,
      );
      for (let f = 0; f < 120; f++) {
        stepFn(1 / 60, (run * 120 + f) / 60);
      }

      game.pauseGame();
      assert.equal(game.stateMachine.getPhase(), GamePhase.PAUSED);
      game.resumeGame();
      assert.equal(game.stateMachine.getPhase(), GamePhase.PLAYING);
      game.returnToMenu();
      assert.equal(game.stateMachine.getPhase(), GamePhase.READY);
    }

    assert.equal(env.log.gameplayStartCalls, env.log.gameplayStopCalls);
    assert.equal(env.log.authCalls.length, 0);
    assert.equal(env.log.multiplayerCalls.length, 0);
    assert.equal(env.log.analyticsCalls.length, 0);
    assert.equal(env.log.dataClearCalls, 0);
    game.dispose();
  } finally {
    env.restore();
  }
});
