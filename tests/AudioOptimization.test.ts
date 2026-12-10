import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  AudioManager,
  EAGLE_MUSIC_FALLBACK_URL,
  EAGLE_MUSIC_TRACK_URL,
  RUN_MUSIC_FALLBACK_URL,
  RUN_MUSIC_TRACK_URL,
  getTrackUrlsForFormat,
} from '../src/audio/AudioManager';

async function withMockFetch<T>(
  handler: (url: string) => Promise<Response>,
  fn: () => Promise<T>,
): Promise<T> {
  const prevFetch = globalThis.fetch;
  (globalThis as unknown as { fetch: typeof fetch }).fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input.toString();
    return handler(url);
  }) as typeof fetch;
  try {
    return await fn();
  } finally {
    (globalThis as unknown as { fetch: typeof fetch }).fetch = prevFetch;
  }
}

test('Compressed Ogg Opus + M4A fallback audio assets exist, replace WAVs in public/audio, and keep lossless WAV backups', () => {
  const root = process.cwd();
  const runOgg = path.resolve(root, 'public/audio/trilha-corrida-1.ogg');
  const runM4a = path.resolve(root, 'public/audio/trilha-corrida-1.m4a');
  const eagleOgg = path.resolve(root, 'public/audio/trilha-aparicao-aguia.ogg');
  const eagleM4a = path.resolve(root, 'public/audio/trilha-aparicao-aguia.m4a');

  const runWavPublic = path.resolve(root, 'public/audio/trilha-corrida-1.wav');
  const eagleWavPublic = path.resolve(root, 'public/audio/trilha-aparicao-aguia.wav');

  const runWavBackup = path.resolve(root, 'audio-backups/trilha-corrida-1.wav');
  const eagleWavBackup = path.resolve(root, 'audio-backups/trilha-aparicao-aguia.wav');

  assert.equal(fs.existsSync(runOgg), true, 'Missing public/audio/trilha-corrida-1.ogg');
  assert.equal(fs.existsSync(runM4a), true, 'Missing public/audio/trilha-corrida-1.m4a');
  assert.equal(fs.existsSync(eagleOgg), true, 'Missing public/audio/trilha-aparicao-aguia.ogg');
  assert.equal(fs.existsSync(eagleM4a), true, 'Missing public/audio/trilha-aparicao-aguia.m4a');

  assert.equal(fs.existsSync(runWavPublic), false, 'Original WAV must NOT ship inside public/audio');
  assert.equal(fs.existsSync(eagleWavPublic), false, 'Original WAV must NOT ship inside public/audio');

  assert.equal(fs.existsSync(runWavBackup), true, 'Original WAV backup must be preserved in audio-backups/');
  assert.equal(fs.existsSync(eagleWavBackup), true, 'Original WAV backup must be preserved in audio-backups/');

  const runWavSize = fs.statSync(runWavBackup).size;
  const eagleWavSize = fs.statSync(eagleWavBackup).size;
  const runOggSize = fs.statSync(runOgg).size;
  const eagleOggSize = fs.statSync(eagleOgg).size;

  // Expect >= 85% reduction on both tracks
  assert.ok(runOggSize < runWavSize * 0.15, `Run Ogg (${runOggSize}) should be <15% of WAV (${runWavSize})`);
  assert.ok(eagleOggSize < eagleWavSize * 0.15, `Eagle Ogg (${eagleOggSize}) should be <15% of WAV (${eagleWavSize})`);

  // Relative paths required for CrazyGames CDN
  assert.equal(RUN_MUSIC_TRACK_URL, './audio/trilha-corrida-1.ogg');
  assert.equal(RUN_MUSIC_FALLBACK_URL, './audio/trilha-corrida-1.m4a');
  assert.equal(EAGLE_MUSIC_TRACK_URL, './audio/trilha-aparicao-aguia.ogg');
  assert.equal(EAGLE_MUSIC_FALLBACK_URL, './audio/trilha-aparicao-aguia.m4a');

  assert.deepEqual(getTrackUrlsForFormat('RUN', 'ogg'), [RUN_MUSIC_TRACK_URL, RUN_MUSIC_FALLBACK_URL]);
  assert.deepEqual(getTrackUrlsForFormat('RUN', 'm4a'), [RUN_MUSIC_FALLBACK_URL, RUN_MUSIC_TRACK_URL]);
  assert.deepEqual(getTrackUrlsForFormat('EAGLE', 'ogg'), [EAGLE_MUSIC_TRACK_URL, EAGLE_MUSIC_FALLBACK_URL]);
  assert.deepEqual(getTrackUrlsForFormat('EAGLE', 'm4a'), [EAGLE_MUSIC_FALLBACK_URL, EAGLE_MUSIC_TRACK_URL]);
});

test('AudioManager loads race music on demand, NEVER downloads eagle music at init, deduplicates requests, and caches across restarts', async () => {
  const requestedUrls: string[] = [];

  await withMockFetch(
    async (url) => {
      requestedUrls.push(url);
      // Slight async delay to test concurrent deduplication
      await new Promise((r) => setTimeout(r, 15));
      return new Response(new Uint8Array([0x4f, 0x67, 0x67, 0x53, 1, 2, 3, 4]), {
        status: 200,
        headers: { 'content-type': 'audio/ogg' },
      });
    },
    async () => {
      const audio = new AudioManager();

      // 1. Fresh initialization makes ZERO network requests
      assert.equal(requestedUrls.length, 0);
      assert.equal(audio.getTrackLoadState('RUN'), 'IDLE');
      assert.equal(audio.getTrackLoadState('EAGLE'), 'IDLE');
      assert.equal(audio.isTrackLoaded('RUN'), false);
      assert.equal(audio.isTrackLoaded('EAGLE'), false);

      // 2. Starting music triggers on-demand fetch for RUN only (NEVER EAGLE)
      audio.startMusic();
      // Concurrent call must NOT issue a duplicate fetch
      const [okA, okB] = await Promise.all([
        audio.ensureTrackLoaded('RUN'),
        audio.ensureTrackLoaded('RUN'),
      ]);
      assert.equal(okA, true);
      assert.equal(okB, true);
      assert.deepEqual(requestedUrls, [RUN_MUSIC_TRACK_URL]);
      assert.equal(audio.isTrackLoaded('RUN'), true);
      assert.equal(audio.getTrackLoadState('RUN'), 'READY');
      assert.equal(audio.isTrackLoaded('EAGLE'), false);
      assert.equal(audio.getTrackLoadState('EAGLE'), 'IDLE');

      // 3. Even calling preloadMusicAssets() must NEVER download eagle track
      await audio.preloadMusicAssets();
      assert.deepEqual(requestedUrls, [RUN_MUSIC_TRACK_URL]);

      // 4. Restarting the game reuses cached race music (0 extra requests)
      audio.stopMusic();
      audio.startMusic();
      await audio.ensureTrackLoaded('RUN');
      assert.deepEqual(requestedUrls, [RUN_MUSIC_TRACK_URL]);

      // 5. Activating eagle event downloads EAGLE track on demand ONCE
      audio.setEagleMusicActive(true);
      const [eagleOk1, eagleOk2] = await Promise.all([
        audio.ensureTrackLoaded('EAGLE'),
        audio.ensureTrackLoaded('EAGLE'),
      ]);
      assert.equal(eagleOk1, true);
      assert.equal(eagleOk2, true);
      assert.deepEqual(requestedUrls, [RUN_MUSIC_TRACK_URL, EAGLE_MUSIC_TRACK_URL]);
      assert.equal(audio.isTrackLoaded('EAGLE'), true);
      assert.equal(audio.getTrackLoadState('EAGLE'), 'READY');

      // 6. Returning to race music and activating a 2nd eagle event makes ZERO extra fetches
      audio.setEagleMusicActive(false);
      audio.update(2.0);
      assert.equal(audio.getMusicState(), 'RACE_MUSIC');
      audio.setEagleMusicActive(true);
      await audio.ensureTrackLoaded('EAGLE');
      assert.deepEqual(requestedUrls, [RUN_MUSIC_TRACK_URL, EAGLE_MUSIC_TRACK_URL]);

      audio.dispose();
    },
  );
});

test('AudioManager falls back to M4A if OGG fails and handles total network failure gracefully without throwing', async () => {
  const requestedUrls: string[] = [];

  // Case A: Primary OGG returns 404 -> falls back automatically to M4A
  await withMockFetch(
    async (url) => {
      requestedUrls.push(url);
      if (url.endsWith('.ogg')) {
        return new Response(null, { status: 404 });
      }
      return new Response(new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70]), {
        status: 200,
        headers: { 'content-type': 'audio/mp4' },
      });
    },
    async () => {
      const audio = new AudioManager();
      const loaded = await audio.ensureTrackLoaded('EAGLE');
      assert.equal(loaded, true);
      assert.equal(audio.getTrackLoadState('EAGLE'), 'READY');
      assert.deepEqual(requestedUrls, [EAGLE_MUSIC_TRACK_URL, EAGLE_MUSIC_FALLBACK_URL]);
      audio.dispose();
    },
  );

  // Case B: Both OGG and M4A fail -> marks FAILED gracefully without crashing
  const failUrls: string[] = [];
  await withMockFetch(
    async (url) => {
      failUrls.push(url);
      throw new Error('Network offline');
    },
    async () => {
      const audio = new AudioManager();
      const loaded = await audio.ensureTrackLoaded('RUN');
      assert.equal(loaded, false);
      assert.equal(audio.getTrackLoadState('RUN'), 'FAILED');
      assert.deepEqual(failUrls, [RUN_MUSIC_TRACK_URL, RUN_MUSIC_FALLBACK_URL]);

      // Retry cooldown suppresses immediate spam requests
      const immediateRetry = await audio.ensureTrackLoaded('RUN');
      assert.equal(immediateRetry, false);
      assert.equal(failUrls.length, 2);

      audio.dispose();
    },
  );
});
