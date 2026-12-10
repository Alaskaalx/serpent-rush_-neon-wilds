import test from 'node:test';
import assert from 'node:assert/strict';
import { ObjectPool } from '../src/core/ObjectPool';

test('ObjectPool reuses released objects and calls reset hook', () => {
  let created = 0;
  const pool = new ObjectPool(
    () => ({ id: ++created, active: false }),
    2,
    4,
    (item) => {
      item.active = false;
    },
  );

  assert.equal(pool.availableCount, 2);
  assert.equal(pool.activeCount, 0);

  const item1 = pool.acquire();
  item1.active = true;
  const item2 = pool.acquire();
  item2.active = true;
  assert.equal(pool.activeCount, 2);
  assert.equal(pool.availableCount, 0);

  assert.equal(pool.release(item1), true);
  assert.equal(item1.active, false);
  assert.equal(pool.availableCount, 1);

  const itemReused = pool.acquire();
  assert.equal(itemReused, item1);
  assert.equal(created, 2);

  pool.releaseAll();
  assert.equal(pool.activeCount, 0);
});
