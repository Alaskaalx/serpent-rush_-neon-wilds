import test from 'node:test';
import assert from 'node:assert/strict';
import { aabbIntersects, clamp, damp, sanitizeFinite } from '../src/utils/math';
import { SeededRandom } from '../src/utils/random';

test('Math utilities reject non-finite values safely', () => {
  assert.equal(sanitizeFinite(Number.NaN, 5), 5);
  assert.equal(sanitizeFinite(Number.POSITIVE_INFINITY, 2), 2);
  assert.equal(clamp(Number.NaN, 0, 10), 0);
  assert.equal(clamp(15, 0, 10), 10);

  const damped = damp(0, 10, 8, 0.016);
  assert.ok(damped > 0 && damped < 10);
});

test('AABB intersection detects overlaps accurately', () => {
  const a = { minX: -1, maxX: 1, minY: 0, maxY: 2, minZ: -1, maxZ: 1 };
  const b = { minX: 0.5, maxX: 2, minY: 1, maxY: 3, minZ: 0, maxZ: 2 };
  const c = { minX: 2, maxX: 4, minY: 0, maxY: 2, minZ: 0, maxZ: 2 };

  assert.equal(aabbIntersects(a, b), true);
  assert.equal(aabbIntersects(a, c), false);
});

test('SeededRandom generates reproducible sequences for identical seeds', () => {
  const rng1 = new SeededRandom(12345);
  const rng2 = new SeededRandom(12345);

  const seq1 = [rng1.next(), rng1.int(0, 10), rng1.range(-3, 3)];
  const seq2 = [rng2.next(), rng2.int(0, 10), rng2.range(-3, 3)];

  assert.deepEqual(seq1, seq2);
});
