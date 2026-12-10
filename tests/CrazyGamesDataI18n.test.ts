import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioManager } from '../src/audio/AudioManager';
import { SECRET_CHARACTER_CATALOG, BODY_SKIN_CATALOG } from '../src/config/customizationConfig';
import { i18n, DEFAULT_LOCALE, SUPPORTED_LOCALES } from '../src/i18n';
import { translateSecretCharacter } from '../src/i18n/catalogTranslations';
import { EN_MESSAGES, type TranslationKey } from '../src/i18n/locales/en';
import { PT_BR_MESSAGES } from '../src/i18n/locales/pt-BR';
import { CrazyGamesAdapter } from '../src/platform/CrazyGamesAdapter';
import { buildPublicPlayerProfile, RankingService } from '../src/ranking/RankingService';
import {
  LocalStorageAdapter,
  SAVE_SCHEMA_VERSION,
  type PersistedPlayerData,
} from '../src/storage/LocalStorageAdapter';
import { SaveManager } from '../src/storage/SaveManager';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function withMockBrowserEnv<T>(
  setup: {
    localStorage?: Storage;
    search?: string;
    crazyGamesSdk?: Record<string, unknown>;
  },
  fn: () => T | Promise<T>,
): Promise<T> {
  const g = globalThis as unknown as {
    window?: Record<string, unknown>;
    localStorage?: Storage;
  };
  const prevWindow = g.window;
  const prevLocalStorage = g.localStorage;

  const memStorage = setup.localStorage ?? createMemoryStorage();
  const mockWindow: Record<string, unknown> = {
    localStorage: memStorage,
    location: { search: setup.search ?? '' },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };
  if (setup.crazyGamesSdk) {
    mockWindow.CrazyGames = { SDK: setup.crazyGamesSdk };
  }

  g.window = mockWindow;
  g.localStorage = memStorage;

  return Promise.resolve()
    .then(fn)
    .finally(() => {
      if (prevWindow === undefined) {
        delete g.window;
      } else {
        g.window = prevWindow;
      }
      if (prevLocalStorage === undefined) {
        delete g.localStorage;
      } else {
        g.localStorage = prevLocalStorage;
      }
      i18n.setLocale(DEFAULT_LOCALE);
    });
}

test('1-5. First launch defaults to English, switches to pt-BR, persists across reload, and switches back to en', async () => {
  const memStorage = createMemoryStorage();

  await withMockBrowserEnv({ localStorage: memStorage }, () => {
    const adapter1 = new LocalStorageAdapter();
    const save1 = new SaveManager(adapter1);
    const initial = save1.load();

    // 1. Default language on first launch is English ('en')
    assert.equal(DEFAULT_LOCALE, 'en');
    assert.deepEqual(SUPPORTED_LOCALES, ['en', 'pt-BR']);
    assert.equal(initial.language, 'en');
    assert.equal(initial.languageExplicitlySet, false);
    assert.equal(initial.schemaVersion, SAVE_SCHEMA_VERSION);

    i18n.setLocale(initial.language ?? 'en');
    assert.equal(i18n.getLocale(), 'en');
    assert.equal(i18n.t('menu.play'), 'Play');
    assert.equal(i18n.t('settings.languageTitle'), 'Language / Idioma');

    // 2. Switch to Portuguese (Brazil) immediately updates translations
    i18n.setLocale('pt-BR');
    save1.save({ language: 'pt-BR', languageExplicitlySet: true });
    assert.equal(i18n.getLocale(), 'pt-BR');
    assert.equal(i18n.t('menu.play'), 'Jogar');

    // 3. Reloading page preserves pt-BR
    const save2 = new SaveManager(new LocalStorageAdapter());
    const reloadedPt = save2.load();
    assert.equal(reloadedPt.language, 'pt-BR');
    assert.equal(reloadedPt.languageExplicitlySet, true);
    i18n.setLocale(reloadedPt.language ?? 'en');
    assert.equal(i18n.t('menu.play'), 'Jogar');

    // 4. Switch back to English
    i18n.setLocale('en');
    save2.save({ language: 'en', languageExplicitlySet: true });
    assert.equal(i18n.t('menu.play'), 'Play');

    // 5. Reloading page preserves English
    const save3 = new SaveManager(new LocalStorageAdapter());
    const reloadedEn = save3.load();
    assert.equal(reloadedEn.language, 'en');
    assert.equal(reloadedEn.languageExplicitlySet, true);
  });
});

test('6. Guest player persistence uses official CrazyGames SDK.data methods (getItem, setItem, removeItem, clear)', async () => {
  const sdkStore = new Map<string, string>();
  const calledMethods: string[] = [];
  const localMem = createMemoryStorage();

  const mockSdk = {
    environment: 'crazygames',
    init: async () => {
      calledMethods.push('init');
    },
    user: {
      isUserAccountAvailable: true,
      getUser: async () => null, // Guest player
    },
    data: {
      getItem: (key: string) => {
        calledMethods.push('data.getItem');
        return sdkStore.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        calledMethods.push('data.setItem');
        sdkStore.set(key, value);
      },
      removeItem: (key: string) => {
        calledMethods.push('data.removeItem');
        sdkStore.delete(key);
      },
      clear: () => {
        calledMethods.push('data.clear');
        sdkStore.clear();
      },
    },
  };

  await withMockBrowserEnv({ localStorage: localMem, crazyGamesSdk: mockSdk }, async () => {
    const cg = new CrazyGamesAdapter();
    const initRes = await cg.init();
    assert.equal(initRes.available, true);
    assert.equal(await cg.getUser(), null);
    assert.equal(cg.isDataStorageAvailable(), true);

    const save = new SaveManager(new LocalStorageAdapter(), cg);
    assert.equal(save.getActiveBackend(), 'crazygames_data');

    save.save({
      walletCrystals: 420,
      totalCrystals: 420,
      highScore: 18500,
      language: 'pt-BR',
      languageExplicitlySet: true,
      selectedSkinId: 'wild',
      unlockedSkins: ['emerald', 'wild'],
    });

    assert.ok(calledMethods.includes('init'));
    assert.ok(calledMethods.includes('data.setItem'));
    assert.equal(localMem.length, 0, 'When SDK.data succeeds, parallel localStorage writes should not conflict');

    // Simulate reload with new SaveManager reading from SDK.data
    const reloadedSave = new SaveManager(new LocalStorageAdapter(), cg);
    const loaded = reloadedSave.load();
    assert.equal(loaded.walletCrystals, 420);
    assert.equal(loaded.totalCrystals, 420);
    assert.equal(loaded.highScore, 18500);
    assert.equal(loaded.language, 'pt-BR');
    assert.equal(loaded.selectedSkinId, 'wild');

    // Reset uses removeItem; clearAllData uses clear
    reloadedSave.reset();
    assert.ok(calledMethods.includes('data.removeItem'));
    reloadedSave.clearAllData();
    assert.ok(calledMethods.includes('data.clear'));
  });
});

test('7-8. Authenticated CrazyGames user cloud sync merges local & cloud safely without duplicating purchases/rewards', async () => {
  const sdkStore = new Map<string, string>();
  let authCallback: ((user: { username?: string; profilePictureUrl?: string } | null) => void) | null = null;
  const localAdapter = new LocalStorageAdapter();
  const storageKey = localAdapter.getStorageKey();

  const cloudData: PersistedPlayerData = localAdapter.applyPartial(localAdapter.createDefaultData(), {
    walletCrystals: 900,
    totalCrystals: 1200,
    highScore: 45000,
    level: 7,
    xp: 240,
    unlockedSkins: ['emerald', 'wild', 'arctic'],
    unlockedHats: ['none', 'crown'],
    unlockedCharacters: ['char_ancient'],
    collectedLettersByWord: {
      char_ancient: [true, true, false, false, false, false, false],
    },
    language: 'pt-BR',
    languageExplicitlySet: true,
    updatedAtMs: 2_000_000,
    purchaseHistory: [
      { id: 'tx_shared', kind: 'SKIN', itemId: 'wild', cost: 250, timestamp: 1_500_000 },
      { id: 'tx_cloud', kind: 'SKIN', itemId: 'arctic', cost: 500, timestamp: 1_800_000 },
    ],
    processedRewardTxIds: ['rw_1', 'rw_cloud'],
  });
  sdkStore.set(storageKey, JSON.stringify(cloudData));

  const mockSdk = {
    environment: 'crazygames',
    init: async () => {},
    user: {
      isUserAccountAvailable: true,
      getUser: async () => ({
        username: 'NeonRunner42',
        profilePictureUrl: 'https://images.crazygames.com/avatar.png',
      }),
      addAuthListener: (cb: (user: { username?: string; profilePictureUrl?: string } | null) => void) => {
        authCallback = cb;
      },
      removeAuthListener: () => {
        authCallback = null;
      },
    },
    data: {
      getItem: (k: string) => sdkStore.get(k) ?? null,
      setItem: (k: string, v: string) => sdkStore.set(k, v),
      removeItem: (k: string) => sdkStore.delete(k),
      clear: () => sdkStore.clear(),
    },
  };

  const localMem = createMemoryStorage();
  await withMockBrowserEnv({ localStorage: localMem, crazyGamesSdk: mockSdk }, async () => {
    const adapter = new LocalStorageAdapter();
    // Local guest session had extra progress before signing in
    adapter.save({
      walletCrystals: 300,
      totalCrystals: 700,
      highScore: 62000,
      unlockedSkins: ['emerald', 'volcanic'],
      collectedLettersByWord: {
        char_ancient: [false, true, true, false, false, false, false],
      },
      language: 'en',
      languageExplicitlySet: false,
      updatedAtMs: 1_000_000,
      purchaseHistory: [
        { id: 'tx_shared', kind: 'SKIN', itemId: 'wild', cost: 250, timestamp: 1_500_000 },
        { id: 'tx_local', kind: 'SKIN', itemId: 'volcanic', cost: 400, timestamp: 1_600_000 },
      ],
      processedRewardTxIds: ['rw_1', 'rw_local'],
    });

    const cg = new CrazyGamesAdapter({ userAuthEnabled: true });
    await cg.init();
    const user = await cg.getUser();
    assert.equal(user?.username, 'NeonRunner42');
    assert.equal(user?.isGuest, false);

    let authSyncedName = '';
    const unsub = cg.subscribeAuthChanges((u) => {
      authSyncedName = u?.username ?? '';
    });
    assert.ok(authCallback !== null);
    authCallback!({ username: 'NeonRunner42' });
    assert.equal(authSyncedName, 'NeonRunner42');
    unsub();

    const save = new SaveManager(adapter, cg);
    const merged = save.syncFromPlatform();

    // Preserves best highScore (local 62k) + higher cloud walletCrystals (900) + union of unlocks + explicit cloud language
    assert.equal(merged.highScore, 62000);
    assert.equal(merged.walletCrystals, 900);
    assert.equal(merged.totalCrystals, 1200);
    assert.equal(merged.level, 7);
    assert.equal(merged.language, 'pt-BR');
    assert.equal(merged.languageExplicitlySet, true);
    assert.ok(merged.unlockedSkins.includes('volcanic'));
    assert.ok(merged.unlockedSkins.includes('arctic'));
    assert.ok(merged.unlockedCharacters.includes('char_ancient'));
    assert.deepEqual(merged.collectedLettersByWord.char_ancient?.slice(0, 3), [true, true, true]);

    // Deduplicated purchases & rewards (no duplicate tx_shared or rw_1)
    const txIds = merged.purchaseHistory.map((p) => p.id);
    assert.equal(txIds.length, 3);
    assert.equal(new Set(txIds).size, 3);
    const rewardIds = merged.processedRewardTxIds ?? [];
    assert.equal(rewardIds.length, 3);
    assert.equal(new Set(rewardIds).size, 3);
  });
});

test('9. Offline / SDK unavailable falls back to LocalStorageAdapter, and corrupted remote JSON never overwrites valid progress', async () => {
  const localMem = createMemoryStorage();
  await withMockBrowserEnv({ localStorage: localMem }, async () => {
    const cgOffline = new CrazyGamesAdapter();
    const initRes = await cgOffline.init();
    assert.equal(initRes.available, false);

    const adapter = new LocalStorageAdapter();
    const save = new SaveManager(adapter, cgOffline);
    assert.equal(save.getActiveBackend(), 'local_storage');

    save.save({
      walletCrystals: 555,
      totalCrystals: 555,
      highScore: 12345,
      language: 'pt-BR',
      languageExplicitlySet: true,
    });
    const reloaded = new SaveManager(new LocalStorageAdapter(), cgOffline).load();
    assert.equal(reloaded.walletCrystals, 555);
    assert.equal(reloaded.highScore, 12345);
    assert.equal(reloaded.language, 'pt-BR');
  });

  // Now simulate SDK available, but remote getItem returns corrupted JSON
  const corruptSdk = {
    environment: 'crazygames',
    init: async () => {},
    data: {
      getItem: () => '{CORRUPT_JSON!!!',
      setItem: () => {
        throw new Error('Transient write error');
      },
      removeItem: () => {},
      clear: () => {},
    },
  };

  await withMockBrowserEnv({ localStorage: localMem, crazyGamesSdk: corruptSdk }, async () => {
    const cg = new CrazyGamesAdapter();
    await cg.init();
    const save = new SaveManager(new LocalStorageAdapter(), cg);

    const synced = save.syncFromPlatform();
    // Must preserve valid local progress (555 walletCrystals, 12345 score, pt-BR)
    assert.equal(synced.walletCrystals, 555);
    assert.equal(synced.highScore, 12345);
    assert.equal(synced.language, 'pt-BR');

    // Saving when remote setItem throws still persists safely to localStorage fallback
    const saved = save.save({ walletCrystals: 600 });
    assert.equal(saved.walletCrystals, 600);
    assert.equal(new LocalStorageAdapter().load().walletCrystals, 600);
  });
});

test('10. Legacy save without language field defaults cleanly to English (en)', async () => {
  const localMem = createMemoryStorage();
  const adapter = new LocalStorageAdapter();
  // Legacy v1 save payload with NO language field
  localMem.setItem(
    adapter.getStorageKey(),
    JSON.stringify({
      highScore: 9999,
      walletCrystals: 210,
      totalCrystals: 210,
      unlockedSkins: ['emerald', 'wild'],
      selectedSkinId: 'wild',
    }),
  );

  await withMockBrowserEnv({ localStorage: localMem }, () => {
    const loaded = new LocalStorageAdapter().load();
    assert.equal(loaded.highScore, 9999);
    assert.equal(loaded.walletCrystals, 210);
    assert.equal(loaded.language, 'en');
    assert.equal(loaded.languageExplicitlySet, false);
    assert.equal(loaded.schemaVersion, SAVE_SCHEMA_VERSION);
  });
});

test('11-12. Missing i18n keys fall back cleanly, en & pt-BR have 100% key parity, and zero secret words/hints leak in either locale', () => {
  // 100% key parity between en and pt-BR
  assert.deepEqual(i18n.getMissingKeys('en'), []);
  assert.deepEqual(i18n.getMissingKeys('pt-BR'), []);
  assert.equal(Object.keys(EN_MESSAGES).length, Object.keys(PT_BR_MESSAGES).length);
  assert.ok(i18n.getKeyCount() > 250, `Expected comprehensive i18n dictionary, got ${i18n.getKeyCount()}`);

  // Missing key never leaks raw dotted key
  const unknown = i18n.t('nonexistent.section.sample_key' as TranslationKey, undefined, 'pt-BR');
  assert.equal(unknown.includes('nonexistent.section'), false);
  assert.ok(unknown.length > 0);

  // Interpolation works cleanly
  assert.equal(i18n.t('menu.levelBadge', { level: 12 }, 'en'), 'Lv. 12');
  assert.equal(i18n.t('menu.levelBadge', { level: 12 }, 'pt-BR'), 'Nv. 12');

  // Strict secrecy verification across BOTH locales for locked & public profile secret characters
  const defaultData = new LocalStorageAdapter().createDefaultData();
  for (const loc of SUPPORTED_LOCALES) {
    i18n.setLocale(loc);
    for (const secretChar of SECRET_CHARACTER_CATALOG) {
      const lockedCopy = translateSecretCharacter(secretChar, false, loc);
      const blob = `${lockedCopy.name} ${lockedCopy.title} ${lockedCopy.lore}`.toUpperCase();
      assert.equal(
        blob.includes(secretChar.word.toUpperCase()),
        false,
        `Locked secret character leaked word ${secretChar.word} in ${loc}`,
      );
      assert.equal(
        blob.includes(secretChar.hint.toUpperCase()),
        false,
        `Locked secret character leaked hint for ${secretChar.id} in ${loc}`,
      );
      assert.equal(
        blob.includes(secretChar.name.toUpperCase()),
        false,
        `Locked secret character leaked real name ${secretChar.name} in ${loc}`,
      );
    }

    const ranking = new RankingService(defaultData.rankingState!);
    const profile = buildPublicPlayerProfile({
      displayName: 'AuditPlayer',
      isPlatformAuthenticated: false,
      selectedSkinId: 'emerald',
      level: 4,
      rankingState: ranking.getState(),
      stats: defaultData.stats,
      unlockedSkinIds: [BODY_SKIN_CATALOG[0].id],
      unlockedCharacterIds: [SECRET_CHARACTER_CATALOG[0].id],
    });
    const serialized = JSON.stringify(profile).toUpperCase();
    for (const secretChar of SECRET_CHARACTER_CATALOG) {
      assert.equal(
        serialized.includes(secretChar.word.toUpperCase()),
        false,
        `Public profile leaked secret word ${secretChar.word} in ${loc}`,
      );
      assert.equal(
        serialized.includes(secretChar.hint.toUpperCase()),
        false,
        `Public profile leaked hint for ${secretChar.id} in ${loc}`,
      );
    }
    const lockedEntry = profile.collection.find((c) => c.id === 'secret_slot_2');
    assert.equal(lockedEntry?.displayName, loc === 'en' ? 'Secret Silhouette' : 'Silhueta Secreta');
  }
  i18n.setLocale(DEFAULT_LOCALE);
});

test('13-15. Platform mute (muteAudio) enforces strict priority across race music, eagle battle crossfades, SFX, ads, pause, and resume', async () => {
  let settingsListener: ((settings: { muteAudio?: boolean; disableChat?: boolean }) => void) | null = null;
  const mockSdk = {
    environment: 'crazygames',
    init: async () => {},
    game: {
      settings: { muteAudio: true, disableChat: false },
      addSettingsChangeListener: (cb: (settings: { muteAudio?: boolean; disableChat?: boolean }) => void) => {
        settingsListener = cb;
      },
      removeSettingsChangeListener: () => {
        settingsListener = null;
      },
    },
  };

  await withMockBrowserEnv({ crazyGamesSdk: mockSdk }, async () => {
    const cg = new CrazyGamesAdapter();
    await cg.init();

    const audio = new AudioManager();
    const initialSettings = cg.getGameSettings();
    assert.equal(initialSettings.muteAudio, true);

    audio.setPlatformMuted(initialSettings.muteAudio);
    const unsub = cg.subscribeSettingsChanges((next) => {
      audio.setPlatformMuted(next.muteAudio);
    });

    // 13. Platform mute overrides internal unmute, volume adjustments, and SFX
    audio.setMuted(false);
    audio.setMasterVolume(1);
    audio.setMusicVolume(1);
    audio.setSfxVolume(1);
    audio.startMusic();

    assert.equal(audio.isPlatformMuted(), true);
    assert.equal(audio.isEffectivelyMuted(), true, 'Effective mute MUST be true while platformMuted is true');
    assert.equal(audio.getMusicState(), 'MUSIC_MUTED');
    assert.equal(audio.getAudioStatus(), 'MUTED');

    // 14. Eagle battle music & crossfade transitions must never re-enable audio while platformMuted is true
    audio.setEagleMusicActive(true);
    audio.update(0.5);
    assert.equal(audio.isEffectivelyMuted(), true);
    assert.equal(audio.getMusicState(), 'MUSIC_MUTED');
    audio.setEagleMusicActive(false);
    audio.update(0.5);
    assert.equal(audio.isEffectivelyMuted(), true);
    assert.equal(audio.getMusicState(), 'MUSIC_MUTED');

    // 15. Ad mute + pause + resume cycle keeps platform mute priority intact
    audio.setAdMuted(true);
    audio.pauseMusic(false);
    audio.resumeMusic();
    audio.setAdMuted(false);
    assert.equal(audio.isPlatformMuted(), true);
    assert.equal(audio.isEffectivelyMuted(), true, 'Ending an ad or resuming MUST NOT unmute when platform mute is active');
    assert.equal(audio.getMusicState(), 'MUSIC_MUTED');

    // When platform disables muteAudio via official listener, internal audio restores cleanly
    assert.ok(settingsListener !== null);
    settingsListener!({ muteAudio: false });
    assert.equal(audio.isPlatformMuted(), false);
    assert.equal(audio.isEffectivelyMuted(), false, 'Internal unmuted state restores once platform mute turns off');
    assert.equal(audio.getMusicState(), 'RACE_MUSIC');

    // Re-enabling platform mute mid-battle silences again immediately without leaving duplicate instances
    audio.setEagleMusicActive(true);
    audio.update(0.3);
    assert.equal(audio.getMusicState(), 'BATTLE_TRANSITION_IN');
    settingsListener!({ muteAudio: true });
    assert.equal(audio.isPlatformMuted(), true);
    assert.equal(audio.isEffectivelyMuted(), true);
    assert.equal(audio.getMusicState(), 'MUSIC_MUTED');

    unsub();
    audio.dispose();
  });

  // Also test local ?muteAudio=true query flag simulation outside CrazyGames
  await withMockBrowserEnv({ search: '?muteAudio=true' }, async () => {
    const cgLocal = new CrazyGamesAdapter();
    await cgLocal.init();
    assert.equal(cgLocal.getGameSettings().muteAudio, true);
  });
});

test('16. Regression: non-language local save before SDK.init() never overwrites cloud pt-BR preference on reload', async () => {
  const localMem = createMemoryStorage();
  const cloudMem = new Map<string, string>();
  const mockSdk = {
    environment: 'local',
    init: async () => {},
    data: {
      getItem: (k: string) => cloudMem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        cloudMem.set(k, v);
      },
      removeItem: (k: string) => {
        cloudMem.delete(k);
      },
      clear: () => {
        cloudMem.clear();
      },
    },
  };

  await withMockBrowserEnv({ crazyGamesSdk: mockSdk }, async () => {
    const cg1 = new CrazyGamesAdapter();
    await cg1.init();
    const sm1 = new SaveManager(new LocalStorageAdapter('test_key', localMem), cg1);
    sm1.save({ language: 'pt-BR', languageExplicitlySet: true });

    // Simulate reload: fresh SaveManager saves a non-language field BEFORE SDK.init() finishes
    const cg2 = new CrazyGamesAdapter();
    const sm2 = new SaveManager(new LocalStorageAdapter('test_key', localMem), cg2);
    sm2.load();
    const preSync = sm2.save({ highScore: 120, runsSinceLastLetter: 5 });
    assert.equal(preSync.languageExplicitlySet, false, 'Non-language save must not mark default en as explicit');

    // Now SDK.init() finishes and syncFromPlatform() merges local + cloud
    await cg2.init();
    const synced = sm2.syncFromPlatform();
    assert.equal(synced.language, 'pt-BR', 'Explicit cloud pt-BR preference must win over uninitialized default en');
    assert.equal(synced.languageExplicitlySet, true);
    assert.equal(synced.highScore, 120, 'Local progress must still be preserved during merge');
  });
});

