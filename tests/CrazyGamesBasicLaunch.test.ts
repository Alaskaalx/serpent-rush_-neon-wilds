import assert from 'node:assert/strict';
import test from 'node:test';
import { AudioManager } from '../src/audio/AudioManager';
import {
  CRAZYGAMES_BASIC_LAUNCH,
  CRAZYGAMES_DATA_MAX_BYTES,
  getDefaultPlatformPublicationPolicy,
} from '../src/config/platformConfig';
import { CrazyGamesAdapter } from '../src/platform/CrazyGamesAdapter';
import { LocalStorageAdapter } from '../src/storage/LocalStorageAdapter';
import {
  getUtf8ByteLength,
  SaveManager,
  serializeWithinDataLimit,
} from '../src/storage/SaveManager';
import { classifyDeviceProfile } from '../src/utils/deviceDetection';

test('Basic Launch publication flag disables ads, banners, user auth prompts, and leaderboard submit by default', () => {
  assert.equal(CRAZYGAMES_BASIC_LAUNCH, true);
  const policy = getDefaultPlatformPublicationPolicy();
  assert.equal(policy.basicLaunch, true);
  assert.equal(policy.adsEnabled, false);
  assert.equal(policy.bannersEnabled, false);
  assert.equal(policy.userAuthEnabled, false);
  assert.equal(policy.leaderboardEnabled, false);
});

test('CrazyGamesAdapter deduplicates SDK.init() and invokes zero ad/user/leaderboard APIs in Basic Launch', async () => {
  const g = globalThis as unknown as { window?: Record<string, unknown> };
  const prevWindow = g.window;

  let initCalls = 0;
  const forbiddenCalls: string[] = [];
  const lifecycleCalls: string[] = [];
  const cloudStore = new Map<string, string>();

  try {
    g.window = {
      CrazyGames: {
        SDK: {
          environment: 'crazygames',
          systemInfo: { device: { type: 'desktop' } },
          init: async () => {
            initCalls += 1;
            await new Promise((r) => setTimeout(r, 15));
          },
          game: {
            loadingStart: () => lifecycleCalls.push('loadingStart'),
            loadingStop: () => lifecycleCalls.push('loadingStop'),
            gameplayStart: () => lifecycleCalls.push('gameplayStart'),
            gameplayStop: () => lifecycleCalls.push('gameplayStop'),
            settings: { muteAudio: false },
          },
          ad: {
            hasAdblock: async () => {
              forbiddenCalls.push('ad.hasAdblock');
              return false;
            },
            requestAd: () => {
              forbiddenCalls.push('ad.requestAd');
            },
          },
          user: {
            isUserAccountAvailable: async () => {
              forbiddenCalls.push('user.isUserAccountAvailable');
              return true;
            },
            getUser: async () => {
              forbiddenCalls.push('user.getUser');
              return { username: 'ShouldNotBeCalled' };
            },
            addAuthListener: () => {
              forbiddenCalls.push('user.addAuthListener');
            },
          },
          leaderboard: {
            submitScore: async () => {
              forbiddenCalls.push('leaderboard.submitScore');
            },
          },
          data: {
            getItem: (k: string) => cloudStore.get(k) ?? null,
            setItem: (k: string, v: string) => {
              cloudStore.set(k, v);
            },
            removeItem: (k: string) => {
              cloudStore.delete(k);
            },
            clear: () => {
              forbiddenCalls.push('data.clear');
              cloudStore.clear();
            },
          },
        },
      },
    };

    const adapter = new CrazyGamesAdapter();
    assert.equal(adapter.isBasicLaunchMode(), true);

    // No lifecycle call before init() should fire
    adapter.loadingStart();
    adapter.gameplayStart();
    assert.deepEqual(lifecycleCalls, []);

    // Concurrent + sequential init() calls must invoke SDK.init() strictly ONCE
    const [r1, r2] = await Promise.all([adapter.init(), adapter.init()]);
    const r3 = await adapter.init();
    assert.equal(initCalls, 1, 'SDK.init() must be invoked strictly once');
    assert.equal(r1.available, true);
    assert.equal(r2.available, true);
    assert.equal(r3.available, true);
    assert.equal(adapter.getMode(), 'crazygames');
    assert.equal(adapter.getDeviceType(), 'desktop');

    // Attempt all disallowed Basic Launch calls -> must return safe disabled states without touching SDK
    assert.equal(await adapter.hasAdblock(), false);
    assert.equal(adapter.isMidgameAdAvailable(), false);
    assert.equal(adapter.isRewardedAdAvailable(), false);
    const adRes = await adapter.requestAd('rewarded');
    assert.equal(adRes.ok, false);
    assert.equal(adRes.reason, 'ADS_DISABLED');

    assert.equal(await adapter.isUserAccountAvailable(), false);
    assert.equal(await adapter.getUser(), null);
    const unsubAuth = adapter.subscribeAuthChanges(() => {});
    unsubAuth();

    assert.equal(adapter.isLeaderboardConfigured(), false);
    const lbRes = await adapter.submitDistanceLeaderboard(500);
    assert.equal(lbRes.ok, false);
    assert.equal(lbRes.reason, 'LEADERBOARD_DISABLED');

    // Data Module remains active for guest cloud/local persistence without calling data.clear()
    assert.equal(adapter.isDataStorageAvailable(), true);
    const save = new SaveManager(new LocalStorageAdapter('srnw_bl_test', null), adapter);
    save.syncFromPlatform();
    save.save({ highScore: 777, walletCrystals: 50 });
    assert.ok(cloudStore.has('srnw_bl_test'));

    // Lifecycle transitions are clean and non-duplicated
    adapter.loadingStart();
    adapter.loadingStop();
    adapter.gameplayStart();
    adapter.gameplayStart();
    adapter.gameplayStop();
    adapter.gameplayStart();
    assert.deepEqual(lifecycleCalls, [
      'loadingStart',
      'loadingStop',
      'gameplayStart',
      'gameplayStop',
      'gameplayStart',
    ]);

    assert.deepEqual(
      forbiddenCalls,
      [],
      `No forbidden Basic Launch SDK calls should execute, got: ${forbiddenCalls.join(', ')}`,
    );
  } finally {
    g.window = prevWindow;
  }
});

test('SaveManager enforces CrazyGames Data Module 1 MB limit with automatic history compaction', () => {
  const local = new LocalStorageAdapter('srnw_size_test', null);
  const base = local.createDefaultData();

  // Normal payload is tiny (well under 1 MB)
  const normalPayload = serializeWithinDataLimit(base, CRAZYGAMES_DATA_MAX_BYTES);
  assert.ok(normalPayload !== null);
  assert.equal(normalPayload.compacted, false);
  assert.ok(normalPayload.byteLength < 32_768, `Expected compact base save, got ${normalPayload.byteLength} bytes`);

  // Simulate a huge purchase history exceeding a tight custom byte budget (e.g. 8 KB) -> compacts safely
  const bloatedPurchases = Array.from({ length: 120 }, (_, i) => ({
    id: `tx_${i}_${'x'.repeat(60)}`,
    itemId: `skin_${i}`,
    kind: 'SKIN' as const,
    cost: 100,
    timestamp: 1_700_000_000_000 + i,
  }));
  const bloated = {
    ...base,
    highScore: 99999,
    walletCrystals: 540,
    purchaseHistory: bloatedPurchases,
  };
  const bloatedBytes = getUtf8ByteLength(JSON.stringify(bloated));
  const tightLimit = bloatedBytes - 2000;
  const compacted = serializeWithinDataLimit(bloated, tightLimit);
  assert.ok(compacted !== null, 'Compaction should shrink history to fit within byte budget');
  assert.equal(compacted.compacted, true);
  assert.ok(compacted.byteLength <= tightLimit);
  const parsed = JSON.parse(compacted.json) as { highScore: number; walletCrystals: number };
  assert.equal(parsed.highScore, 99999, 'Core player highScore must never be lost during compaction');
  assert.equal(parsed.walletCrystals, 540, 'Core walletCrystals must never be lost during compaction');
});

test('AudioManager recovers from iOS interrupted AudioContext state while strictly honoring platformMuted', () => {
  const g = globalThis as unknown as { window?: Record<string, unknown> };
  const prevWindow = g.window;
  let resumeCalls = 0;

  class MockAudioContext {
    state: string = 'interrupted';
    currentTime = 0;
    destination = {};
    onstatechange: (() => void) | null = null;
    createGain() {
      return {
        gain: {
          value: 1,
          cancelScheduledValues: () => {},
          setTargetAtTime: () => {},
          setValueAtTime: () => {},
        },
        connect: () => {},
      };
    }
    resume() {
      resumeCalls += 1;
      this.state = 'running';
      this.onstatechange?.();
      return Promise.resolve();
    }
    close() {
      this.state = 'closed';
      return Promise.resolve();
    }
  }

  try {
    g.window = { AudioContext: MockAudioContext };
    const audio = new AudioManager();
    audio.unlockFromUserGesture();
    assert.ok(resumeCalls >= 1, 'Interrupted AudioContext must trigger resume on gesture');

    // Simulate iOS interruption returning context to 'interrupted'
    const ctxRef = (audio as unknown as { ctx: MockAudioContext }).ctx;
    ctxRef.state = 'interrupted';
    const before = resumeCalls;
    audio.recoverFromInterruption();
    assert.equal(resumeCalls, before + 1, 'recoverFromInterruption must resume interrupted AudioContext');
    assert.equal(ctxRef.state, 'running');

    // Platform mute remains authoritative even after recovery
    audio.setPlatformMuted(true);
    audio.recoverFromInterruption();
    assert.equal(audio.isEffectivelyMuted(), true);
    audio.dispose();
  } finally {
    g.window = prevWindow;
  }
});

test('Multi-signal device classification distinguishes touchscreen laptops from phones and tablets', () => {
  // Touchscreen laptop (1366x768, fine mouse + hover available) -> desktop!
  const touchLaptop = classifyDeviceProfile({
    viewportWidth: 1366,
    viewportHeight: 768,
    hasCoarsePrimaryPointer: false,
    hasNoHoverPrimary: false,
    hasFineAnyPointer: true,
    hasHoverAnyPointer: true,
  });
  assert.equal(touchLaptop.category, 'desktop');
  assert.equal(touchLaptop.isTouchPrimary, false);

  // Portrait smartphone (390x844, coarse pointer, no hover) -> mobile
  const phonePortrait = classifyDeviceProfile({
    viewportWidth: 390,
    viewportHeight: 844,
    hasCoarsePrimaryPointer: true,
    hasNoHoverPrimary: true,
    hasFineAnyPointer: false,
    hasHoverAnyPointer: false,
  });
  assert.equal(phonePortrait.category, 'mobile');
  assert.equal(phonePortrait.isTouchPrimary, true);
  assert.equal(phonePortrait.isLandscape, false);

  // Landscape smartphone (844x390, coarse pointer, no hover) -> mobile landscape
  const phoneLandscape = classifyDeviceProfile({
    viewportWidth: 844,
    viewportHeight: 390,
    hasCoarsePrimaryPointer: true,
    hasNoHoverPrimary: true,
    hasFineAnyPointer: false,
    hasHoverAnyPointer: false,
  });
  assert.equal(phoneLandscape.category, 'mobile');
  assert.equal(phoneLandscape.isLandscape, true);
  assert.equal(phoneLandscape.isTouchPrimary, true);

  // Small CrazyGames desktop iframe (800x450, fine mouse + hover) -> desktop + compact viewport
  const smallIframeDesktop = classifyDeviceProfile({
    viewportWidth: 800,
    viewportHeight: 450,
    hasCoarsePrimaryPointer: false,
    hasNoHoverPrimary: false,
    hasFineAnyPointer: true,
    hasHoverAnyPointer: true,
  });
  assert.equal(smallIframeDesktop.category, 'desktop');
  assert.equal(smallIframeDesktop.isCompactViewport, true);

  // CrazyGames SDK systemInfo override respected when present
  const sdkTablet = classifyDeviceProfile({
    viewportWidth: 1024,
    viewportHeight: 768,
    hasCoarsePrimaryPointer: true,
    hasNoHoverPrimary: true,
    hasFineAnyPointer: false,
    hasHoverAnyPointer: false,
    platformDeviceType: 'tablet',
  });
  assert.equal(sdkTablet.category, 'tablet');
  assert.equal(sdkTablet.isTouchPrimary, true);
});

test('CrazyGamesAdapter handles official SDK v3 (key, value) muteAudio listener and user.systemInfo.device.type', async () => {
  const g = globalThis as unknown as { window?: Record<string, unknown> };
  const prevWindow = g.window;
  const holder: { cb: ((keyOrObj: unknown, value?: unknown) => void) | null } = { cb: null };
  const mockSettings = { muteAudio: false, disableChat: false };

  try {
    g.window = {
      CrazyGames: {
        SDK: {
          environment: 'crazygames',
          init: async () => {},
          game: {
            settings: mockSettings,
            addSettingsChangeListener: (fn: (k: unknown, v?: unknown) => void) => {
              holder.cb = fn;
            },
            removeSettingsChangeListener: () => {
              holder.cb = null;
            },
          },
          user: {
            systemInfo: { device: { type: 'desktop' } },
          },
          data: {
            getItem: () => null,
            setItem: () => {},
          },
        },
      },
    };

    const adapter = new CrazyGamesAdapter();
    await adapter.init();
    assert.equal(adapter.getDeviceType(), 'desktop');

    const observed: boolean[] = [];
    const unsubscribe = adapter.subscribeSettingsChanges((s) => observed.push(s.muteAudio));
    assert.ok(holder.cb !== null, 'Settings change listener should be registered');

    // Official CrazyGames SDK v3 signature: (key, value)
    mockSettings.muteAudio = true;
    holder.cb('muteAudio', true);
    mockSettings.muteAudio = false;
    holder.cb('muteAudio', false);

    // Object signature compatibility
    holder.cb({ muteAudio: true, disableChat: false });

    assert.deepEqual(observed, [true, false, true]);
    unsubscribe();
  } finally {
    g.window = prevWindow;
  }
});

