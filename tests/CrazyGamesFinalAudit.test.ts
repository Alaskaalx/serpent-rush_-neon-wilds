import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  EAGLE_MUSIC_TRACK_URL,
  RUN_MUSIC_TRACK_URL,
} from '../src/audio/AudioManager';
import { RANKING_CONFIG } from '../src/config/balanceConfig';
import { BODY_SKIN_CATALOG } from '../src/config/customizationConfig';
import { CrazyGamesAdapter } from '../src/platform/CrazyGamesAdapter';
import { RankingService } from '../src/ranking/RankingService';
import {
  OnlineServiceClient,
  validateOnlineEndpointUrl,
} from '../src/services/OnlineServiceClient';
import { LocalStorageAdapter } from '../src/storage/LocalStorageAdapter';
import { SaveManager } from '../src/storage/SaveManager';
import { PUBLIC_LEGAL_DOCS } from '../src/ui/LegalModal';
import {
  CRAZYGAMES_INTRO_VIDEO_URL,
  CRAZYGAMES_LOGO_WHITE_URL,
} from '../src/ui/StartupSequence';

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
    rawMap: map,
  };
}

test('CrazyGames SDK v3 adapter enforces init, environment, adblock, user auth listener, and cloud data sync without losing local progress', async () => {
  const g = globalThis as unknown as { window?: Record<string, unknown> };
  const prevWindow = g.window;

  const events: string[] = [];
  const cloudStore = new Map<string, string>();
  const authListeners: Array<(user: { username?: string; profilePictureUrl?: string } | null) => void> = [];

  try {
    // 1. SDK disabled environment -> degrades safely
    g.window = {
      CrazyGames: {
        SDK: {
          environment: 'disabled',
          init: async () => {
            events.push('init:disabled');
          },
        },
      },
    };
    const disabledAdapter = new CrazyGamesAdapter();
    const disabledRes = await disabledAdapter.init();
    assert.equal(disabledRes.available, false);
    assert.equal(disabledAdapter.isSdkAvailable(), false);

    // 2. Active CrazyGames SDK v3 environment
    g.window = {
      CrazyGames: {
        SDK: {
          environment: 'crazygames',
          init: async () => {
            events.push('init');
          },
          game: {
            loadingStart: () => events.push('loadingStart'),
            loadingStop: () => events.push('loadingStop'),
            gameplayStart: () => events.push('gameplayStart'),
            gameplayStop: () => events.push('gameplayStop'),
            happytime: () => events.push('happytime'),
          },
          ad: {
            hasAdblock: async () => false,
            requestAd: (
              type: 'midgame' | 'rewarded',
              cb: {
                adStarted?: () => void;
                adFinished?: () => void;
                adError?: () => void;
              },
            ) => {
              events.push(`adRequest:${type}`);
              if (type === 'rewarded') {
                cb.adStarted?.();
                cb.adFinished?.();
              } else {
                cb.adError?.();
              }
            },
          },
          user: {
            isUserAccountAvailable: async () => true,
            getUser: async () => ({
              username: 'NeonRunnerCG',
              profilePictureUrl: 'https://images.crazygames.com/avatar.png',
            }),
            addAuthListener: (
              fn: (user: { username?: string; profilePictureUrl?: string } | null) => void,
            ) => {
              authListeners.push(fn);
            },
            removeAuthListener: (
              fn: (user: { username?: string; profilePictureUrl?: string } | null) => void,
            ) => {
              const idx = authListeners.indexOf(fn);
              if (idx >= 0) authListeners.splice(idx, 1);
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
          },
        },
      },
    };

    // 2a. Basic Launch default: ads disabled, lifecycle idempotent
    const basicLaunchAdapter = new CrazyGamesAdapter();
    const basicInitRes = await basicLaunchAdapter.init();
    assert.equal(basicInitRes.available, true);
    assert.equal(basicLaunchAdapter.isSdkAvailable(), true);
    assert.equal(basicLaunchAdapter.isRewardedAdAvailable(), false);
    assert.equal(basicLaunchAdapter.isMidgameAdAvailable(), false);
    const basicAdRes = await basicLaunchAdapter.requestAd('rewarded');
    assert.equal(basicAdRes.ok, false);
    assert.equal(basicAdRes.reason, 'ADS_DISABLED');

    events.length = 1; // keep only init:disabled at index 0

    // 2b. Full adapter with adsEnabled + userAuthEnabled for Full Launch regression verification
    const adapter = new CrazyGamesAdapter({ adsEnabled: true, userAuthEnabled: true });
    const initRes = await adapter.init();
    assert.equal(initRes.available, true);
    assert.equal(adapter.isSdkAvailable(), true);
    assert.equal(adapter.isRewardedAdAvailable(), true);
    assert.equal(adapter.isDataStorageAvailable(), true);

    adapter.loadingStart();
    adapter.loadingStart(); // idempotent duplicate must be ignored
    adapter.loadingStop();
    adapter.loadingStop(); // idempotent duplicate must be ignored
    adapter.gameplayStart();
    adapter.gameplayStart(); // idempotent duplicate must be ignored
    adapter.gameplayStop();
    adapter.gameplayStop(); // idempotent duplicate must be ignored
    assert.deepEqual(events.slice(1, 6), [
      'init',
      'loadingStart',
      'loadingStop',
      'gameplayStart',
      'gameplayStop',
    ]);

    // User profile & auth listener
    const user = await adapter.getUser();
    assert.equal(user?.username, 'NeonRunnerCG');
    let latestAuthName: string | null = null;
    const unsub = adapter.subscribeAuthChanges((u) => {
      latestAuthName = u?.username ?? null;
    });
    assert.equal(authListeners.length, 1, 'addAuthListener should be registered');
    authListeners[0]({ username: 'UpdatedCGUser' });
    assert.equal(latestAuthName, 'UpdatedCGUser');
    unsub();

    // Ad callbacks: adStarted fires only when ad actually starts; adError returns ok=false
    let startedCount = 0;
    const rewardedRes = await adapter.requestAd('rewarded', {
      onAdStarted: () => {
        startedCount += 1;
      },
    });
    assert.equal(rewardedRes.ok, true);
    assert.equal(startedCount, 1);

    let midgameStarted = 0;
    const midgameErr = await adapter.requestAd('midgame', {
      onAdStarted: () => {
        midgameStarted += 1;
      },
    });
    assert.equal(midgameErr.ok, false);
    assert.equal(midgameErr.reason, 'AD_ERROR');
    assert.equal(midgameStarted, 0, 'Audio/controls must not mute on failed ad before adStarted');

    // Cloud save merge preserves highest progress across local & CrazyGames SDK.data
    const skinA = BODY_SKIN_CATALOG[1].id;
    const skinB = BODY_SKIN_CATALOG[2].id;
    const localMem = createMemoryStorage();
    const localAdapter = new LocalStorageAdapter('srnw_audit_save', localMem);
    localAdapter.save({
      highScore: 4200,
      walletCrystals: 85,
      unlockedSkins: ['emerald', skinA],
    });
    cloudStore.set(
      'srnw_audit_save',
      JSON.stringify({
        highScore: 2900,
        walletCrystals: 120,
        unlockedSkins: ['emerald', skinB],
      }),
    );

    const saveManager = new SaveManager(localAdapter, adapter);
    const merged = saveManager.syncFromPlatform();
    assert.equal(merged.highScore, 4200, 'Must preserve higher local highScore');
    assert.equal(merged.walletCrystals, 120, 'Must preserve higher cloud walletCrystals');
    assert.ok(merged.unlockedSkins.includes(skinA));
    assert.ok(merged.unlockedSkins.includes(skinB));
    assert.ok(cloudStore.get('srnw_audit_save')?.includes('4200'));
  } finally {
    g.window = prevWindow;
  }
});

test('OnlineServiceClient & RankingService pass online, offline, 503, invalid JSON, timeout, reconnect flush, deduplication, and HTTPS enforcement', async () => {
  // HTTPS enforcement
  assert.equal(validateOnlineEndpointUrl('http://api.example.com', false).url, null);
  assert.equal(
    validateOnlineEndpointUrl('http://api.example.com', false).errorCode,
    'INSECURE_ENDPOINT',
  );
  assert.equal(
    validateOnlineEndpointUrl('https://api.example.com/', false).url,
    'https://api.example.com',
  );
  assert.equal(
    validateOnlineEndpointUrl('http://localhost:4000', true).url,
    'http://localhost:4000',
  );

  // 1. Online success + duplicate submission block
  let postCount = 0;
  const okClient = new OnlineServiceClient({
    baseUrl: 'https://ranking.serpentrush.example',
    fetchImpl: (async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'POST') {
        postCount += 1;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          entries: [
            {
              playerId: 'p1',
              displayName: 'RunnerOne',
              distanceMeters: 1500,
              score: 9800,
              skinId: 'emerald',
              integrityStatus: 'VALID',
            },
          ],
        }),
        { status: 200 },
      );
    }) as typeof fetch,
  });

  const lbOk = await okClient.fetchLeaderboard('2026-W47', 'DISTANCE');
  assert.equal(lbOk.ok, true);
  assert.equal(lbOk.data?.length, 1);

  const subPayload = {
    runId: 'run_unique_001',
    seasonKey: '2026-W47',
    playerName: 'Tester',
    distanceMeters: 520,
    score: 2100,
    durationSeconds: 32,
    timestampMs: Date.now(),
    skinId: 'emerald',
    integrityStatus: 'VALID' as const,
    gameVersion: '1.0.0',
  };
  const firstSub = await okClient.submitRunScore(subPayload);
  const dupSub = await okClient.submitRunScore(subPayload);
  assert.equal(firstSub.ok, true);
  assert.equal(dupSub.ok, false);
  assert.equal(dupSub.errorCode, 'DUPLICATE_SUBMISSION');
  assert.equal(postCount, 1, 'Repeated submission of same runId must be blocked');

  // 2. Offline -> queued -> Reconnect -> flushed cleanly
  let onlineFlag = false;
  let reconnectPosts = 0;
  const offlineClient = new OnlineServiceClient({
    baseUrl: 'https://ranking.serpentrush.example',
    isOnline: () => onlineFlag,
    fetchImpl: (async () => {
      reconnectPosts += 1;
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as typeof fetch,
  });
  const offRes = await offlineClient.submitRunScore({ ...subPayload, runId: 'run_offline_1' });
  assert.equal(offRes.ok, false);
  assert.equal(offRes.errorCode, 'OFFLINE');
  assert.equal(offlineClient.getPendingCount(), 1);

  onlineFlag = true;
  const flushRes = await offlineClient.flushPendingSubmissions();
  assert.equal(flushRes.flushed, 1);
  assert.equal(flushRes.remaining, 0);
  assert.equal(reconnectPosts, 1);

  // 3. Server 503 unavailable
  const serverDownClient = new OnlineServiceClient({
    baseUrl: 'https://ranking.serpentrush.example',
    fetchImpl: (async () => new Response('Service Unavailable', { status: 503 })) as typeof fetch,
  });
  const downRes = await serverDownClient.fetchLeaderboard('2026-W47', 'SCORE');
  assert.equal(downRes.ok, false);
  assert.equal(downRes.errorCode, 'HTTP_ERROR');
  assert.equal(downRes.status, 503);

  // 4. Invalid JSON response
  const invalidJsonClient = new OnlineServiceClient({
    baseUrl: 'https://ranking.serpentrush.example',
    fetchImpl: (async () => new Response('not-json{{{', { status: 200 })) as typeof fetch,
  });
  const invRes = await invalidJsonClient.fetchLeaderboard('2026-W47', 'DISTANCE');
  assert.equal(invRes.ok, false);
  assert.equal(invRes.errorCode, 'INVALID_RESPONSE');

  // 5. Timeout abort
  const timeoutClient = new OnlineServiceClient({
    baseUrl: 'https://ranking.serpentrush.example',
    timeoutMs: 220,
    fetchImpl: ((_url: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const err = new Error('Aborted');
          err.name = 'AbortError';
          reject(err);
        });
      })) as typeof fetch,
  });
  const toRes = await timeoutClient.fetchLeaderboard('2026-W47', 'DISTANCE');
  assert.equal(toRes.ok, false);
  assert.equal(toRes.errorCode, 'TIMEOUT');

  // 6. Local ranking persistence survives offline failure & page reopen
  const rankingStorage = createMemoryStorage();
  const storageAdapter = new LocalStorageAdapter('srnw_rank_persist', rankingStorage);
  const ranking = new RankingService(storageAdapter.load().rankingState!, Date.now(), serverDownClient);
  const rec = ranking.recordRun({
    runId: 'run_local_safe_1',
    distanceMeters: 640,
    score: 3400,
    durationSeconds: 38,
    collectedCrystals: 14,
    gameVersion: RANKING_CONFIG.gameVersion,
    playerName: 'LocalPlayer',
    skinId: 'emerald',
  });
  assert.equal(rec.accepted, true);
  storageAdapter.save({ rankingState: rec.state });
  // Simulate reload/reopen
  const reloaded = new LocalStorageAdapter('srnw_rank_persist', rankingStorage).load();
  assert.equal(reloaded.rankingState?.allTimeBestDistance, 640);
  assert.equal(reloaded.rankingState?.allTimeBestScore, 3400);
});

test('CrazyGames technical path compliance and legal documents separation/integrity checks pass', () => {
  // All bundled asset URLs must be relative (./...) for CrazyGames CDN subpath safety
  const urls = [
    RUN_MUSIC_TRACK_URL,
    EAGLE_MUSIC_TRACK_URL,
    CRAZYGAMES_LOGO_WHITE_URL,
    CRAZYGAMES_INTRO_VIDEO_URL,
    ...PUBLIC_LEGAL_DOCS.map((d) => d.href),
  ];
  for (const url of urls) {
    assert.ok(url.startsWith('./'), `Asset/legal URL must be relative (./...), got: ${url}`);
  }

  // Private administrative contracts MUST NEVER be exposed in PUBLIC_LEGAL_DOCS
  for (const doc of PUBLIC_LEGAL_DOCS) {
    assert.equal(doc.href.includes('contrato-licenca-musical'), false);
    assert.equal(doc.href.includes('autorizacao-de-uso-de-imagem'), false);
  }

  // Verify all 6 requested HTML documents exist in public/legal/ + exclusivity report in legal/
  const requiredLegalFiles = [
    'public/legal/termos-de-uso.html',
    'public/legal/politica-de-privacidade.html',
    'public/legal/aviso-de-direitos-autorais.html',
    'public/legal/autorizacao-de-uso-de-imagem.html',
    'public/legal/contrato-licenca-musical-remuneracao.html',
    'public/legal/creditos-e-licencas.html',
    'legal/RELATORIO_DISTRIBUICAO_E_EXCLUSIVIDADE.md',
  ];
  for (const rel of requiredLegalFiles) {
    const full = path.resolve(process.cwd(), rel);
    assert.equal(fs.existsSync(full), true, `Missing required legal file: ${rel}`);
  }

  // Verify music license draft marks MINUTA, 10%, AlaskaLx, Beda Beda, SoundCloud, both tracks, PREENCHER
  const musicDraft = fs.readFileSync(
    path.resolve(process.cwd(), 'public/legal/contrato-licenca-musical-remuneracao.html'),
    'utf8',
  );
  assert.ok(musicDraft.includes('MINUTA PARA NEGOCIAÇÃO E ASSINATURA'));
  assert.ok(musicDraft.includes('10%'));
  assert.ok(musicDraft.includes('AlaskaLx'));
  assert.ok(musicDraft.includes('Beda Beda'));
  assert.ok(musicDraft.includes('https://soundcloud.com/beda-beda1'));
  assert.ok(musicDraft.includes('Trilha de corrida 1.wav'));
  assert.ok(musicDraft.includes('trilha de aparicação da aguia.wav'));
  assert.ok(musicDraft.includes('CrazyGames'));
  assert.ok(musicDraft.includes('Apple App Store'));
  assert.ok(musicDraft.includes('Google Play Store'));
  assert.ok(musicDraft.includes('PREENCHER'));

  // Verify credits HTML lists exact 9 testers + Beda Beda + AlaskaLx
  const creditsHtml = fs.readFileSync(
    path.resolve(process.cwd(), 'public/legal/creditos-e-licencas.html'),
    'utf8',
  );
  for (const name of [
    'Beda Beda',
    'Piruleta',
    'Darking',
    'Diego E',
    'Geminis',
    'Leonardo Leal',
    'Paloma Borges',
    'Molina',
    'Manu',
    'AlaskaLx',
    'https://soundcloud.com/beda-beda1',
    'https://github.com/Alaskaalx',
  ]) {
    assert.ok(creditsHtml.includes(name), `Credits HTML missing: ${name}`);
  }

  // Verify image release explicitly states credits do not presume authorization
  const imgAuth = fs.readFileSync(
    path.resolve(process.cwd(), 'public/legal/autorizacao-de-uso-de-imagem.html'),
    'utf8',
  );
  assert.ok(imgAuth.includes('PREENCHER'));
  assert.ok(imgAuth.includes('NÃO representa'));

  // Verify duplicate unused WAV files are gone from public/assets/aistudio
  assert.equal(
    fs.existsSync(path.resolve(process.cwd(), 'public/assets/aistudio/Trilha_de_corrida_1_0c48d356.wav')),
    false,
  );
  assert.equal(
    fs.existsSync(
      path.resolve(process.cwd(), 'public/assets/aistudio/trilha_de_aparica__o_da_aguia_4f18359c.wav'),
    ),
    false,
  );
});
