import test from 'node:test';
import assert from 'node:assert/strict';
import { QualityLevel } from '../src/config/graphicsConfig';
import { LocalStorageAdapter } from '../src/storage/LocalStorageAdapter';

function createMemoryStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, val: string) => {
      map.set(key, val);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

test('LocalStorageAdapter recovers safely from corrupted JSON and invalid fields', () => {
  const corruptedBackend = createMemoryStorage({
    test_key: '{invalid_json',
  });
  const adapter = new LocalStorageAdapter('test_key', corruptedBackend);
  const loaded = adapter.load();

  assert.equal(loaded.highScore, 0);
  assert.equal(loaded.totalCrystals, 0);
  assert.equal(loaded.audioMuted, false);
  assert.equal(loaded.quality, QualityLevel.MEDIUM);

  // Invalid numeric/enum fields inside valid JSON
  corruptedBackend.setItem(
    'test_key',
    JSON.stringify({
      highScore: -500,
      totalCrystals: 'hack',
      audioMuted: 'yes',
      quality: 'ULTRA_BROKEN',
    }),
  );
  const sanitized = adapter.load();
  assert.equal(sanitized.highScore, 0);
  assert.equal(sanitized.totalCrystals, 0);
  assert.equal(sanitized.audioMuted, false);
  assert.equal(sanitized.quality, QualityLevel.MEDIUM);
});

test('LocalStorageAdapter persists and loads valid player settings and highScore', () => {
  const backend = createMemoryStorage();
  const adapter = new LocalStorageAdapter('test_key', backend);

  adapter.save({
    highScore: 1250,
    totalCrystals: 48,
    audioMuted: true,
    quality: QualityLevel.HIGH,
  });

  const loaded = adapter.load();
  assert.equal(loaded.highScore, 1250);
  assert.equal(loaded.totalCrystals, 48);
  assert.equal(loaded.audioMuted, true);
  assert.equal(loaded.quality, QualityLevel.HIGH);
});
