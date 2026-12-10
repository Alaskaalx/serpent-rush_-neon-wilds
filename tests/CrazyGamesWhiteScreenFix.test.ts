import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { CrazyGamesAdapter } from '../src/platform/CrazyGamesAdapter';
import { LocalStorageAdapter } from '../src/storage/LocalStorageAdapter';

test('LocalStorageAdapter survives cross-origin iframe SecurityError when window.localStorage getter throws', () => {
  const g = globalThis as unknown as { window?: Record<string, unknown> };
  const prevWindow = g.window;

  try {
    const restrictedWindow: Record<string, unknown> = {};
    Object.defineProperty(restrictedWindow, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError: Failed to read the localStorage property from Window');
      },
    });
    g.window = restrictedWindow;

    const adapter = new LocalStorageAdapter('srnw_iframe_test_key');
    const initial = adapter.load();
    assert.equal(initial.highScore, 0);
    assert.equal(initial.language, 'en');

    const saved = adapter.save({ highScore: 777, walletCrystals: 42 });
    assert.equal(saved.highScore, 777);
    assert.equal(adapter.load().highScore, 777, 'In-memory fallback should preserve session saves');
  } finally {
    g.window = prevWindow;
  }
});

test('CrazyGamesAdapter never blocks game startup when SDK.init() hangs or rejects', async () => {
  const g = globalThis as unknown as { window?: Record<string, unknown> };
  const prevWindow = g.window;

  try {
    let hasAdblockCalled = 0;
    g.window = {
      CrazyGames: {
        SDK: {
          environment: 'crazygames',
          init: () => new Promise<void>(() => {
            // Simulates a stalled/hanging CrazyGames iframe bridge
          }),
          ad: {
            hasAdblock: async () => {
              hasAdblockCalled += 1;
              return false;
            },
          },
        },
      },
    };

    const adapter = new CrazyGamesAdapter({ initTimeoutMs: 60 });
    const start = Date.now();
    const res = await adapter.init();
    const elapsed = Date.now() - start;

    assert.equal(res.available, false);
    assert.equal(adapter.isSdkAvailable(), false);
    assert.equal(hasAdblockCalled, 0, 'Basic Launch must not invoke ad.hasAdblock');
    assert.ok(elapsed < 1000, `init() must time out promptly instead of blocking startup (took ${elapsed}ms)`);
  } finally {
    g.window = prevWindow;
  }
});

test('CrazyGamesAdapter Basic Launch mode keeps ads disabled and never invokes SDK.ad', async () => {
  const g = globalThis as unknown as { window?: Record<string, unknown> };
  const prevWindow = g.window;

  try {
    let adCalls = 0;
    g.window = {
      CrazyGames: {
        SDK: {
          environment: 'crazygames',
          init: async () => undefined,
          ad: {
            hasAdblock: async () => {
              adCalls += 1;
              return false;
            },
            requestAd: () => {
              adCalls += 1;
            },
          },
          game: {
            loadingStart: () => undefined,
            loadingStop: () => undefined,
            gameplayStart: () => undefined,
            gameplayStop: () => undefined,
          },
        },
      },
    };

    const adapter = new CrazyGamesAdapter();
    const initRes = await adapter.init();
    assert.equal(initRes.available, true);
    assert.equal(adapter.areAdsEnabled(), false);
    assert.equal(adapter.isMidgameAdAvailable(), false);
    assert.equal(adapter.isRewardedAdAvailable(), false);

    const midRes = await adapter.requestAd('midgame');
    const rewRes = await adapter.requestAd('rewarded');
    assert.equal(midRes.ok, false);
    assert.equal(midRes.reason, 'ADS_DISABLED');
    assert.equal(rewRes.ok, false);
    assert.equal(rewRes.reason, 'ADS_DISABLED');
    assert.equal(adCalls, 0, 'Basic Launch must never call SDK.ad methods');
  } finally {
    g.window = prevWindow;
  }
});

test('Zero silent empty catch {} blocks remain in src/', () => {
  const srcRoot = path.resolve(process.cwd(), 'src');
  const offending: string[] = [];

  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
        const content = fs.readFileSync(full, 'utf8');
        if (/catch\s*\{/.test(content)) {
          offending.push(path.relative(process.cwd(), full));
        }
      }
    }
  };

  walk(srcRoot);
  assert.deepEqual(offending, [], `Found silent catch blocks without error parameter: ${offending.join(', ')}`);
});
