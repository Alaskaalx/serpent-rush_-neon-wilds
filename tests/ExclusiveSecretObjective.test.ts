import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SECRET_CHARACTER_CATALOG,
  type SecretWordCharacterSpec,
} from '../src/config/customizationConfig';
import { ALL_ENVIRONMENTS } from '../src/environments/themes/environmentCatalog';
import { EnvironmentRegistry } from '../src/environments/EnvironmentRegistry';
import { CollectibleType } from '../src/game/Collectible';
import { DifficultyManager } from '../src/game/DifficultyManager';
import { TrackGenerator } from '../src/game/TrackGenerator';
import {
  countLetterOccurrences,
  validateCatalogIntegrity,
} from '../src/progression/SecretWordValidator';
import { WordCollectionManager } from '../src/progression/WordCollectionManager';
import { LocalStorageAdapter } from '../src/storage/LocalStorageAdapter';
import { SeededRandom } from '../src/utils/random';

function makeTestSnake(
  id: string,
  name: string,
  word: string,
): SecretWordCharacterSpec {
  const base = SECRET_CHARACTER_CATALOG[0];
  return {
    ...base,
    id,
    name,
    word,
  };
}

const ATOMIC_TEST_CATALOG: readonly SecretWordCharacterSpec[] = [
  makeTestSnake('char_atomic', 'Atomic Viper', 'ATOMIC'),
  makeTestSnake('char_cyber', 'Cyber Fang', 'CYBER'),
  makeTestSnake('char_banana', 'Banana Boa', 'BANANA'),
];

class MemoryStorage implements Storage {
  private readonly store = new Map<string, string>();

  get length(): number {
    return this.store.size;
  }

  clear(): void {
    this.store.clear();
  }

  getItem(key: string): string | null {
    return this.store.has(key) ? (this.store.get(key) ?? null) : null;
  }

  key(index: number): string | null {
    return Array.from(this.store.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
}

test('Scenario 1: ATOMIC objective spawns exclusively A, T, O, M, I, C and respects exact per-letter counts', () => {
  const wm = new WordCollectionManager(
    undefined,
    { activeObjectiveSnakeId: 'char_atomic' },
    ATOMIC_TEST_CATALOG,
  );
  const active = wm.getActiveObjective();
  assert.ok(active);
  assert.equal(active.snakeId, 'char_atomic');
  assert.equal(active.word, 'ATOMIC');

  const allowed = new Set(['A', 'T', 'O', 'M', 'I', 'C']);
  const rng = new SeededRandom(101);
  const seenLetters = new Set<string>();

  for (let i = 0; i < 60; i++) {
    const picked = wm.tryPickSpawnLetter(rng, { registerInFlight: false });
    assert.ok(picked, `Expected a spawned letter for ATOMIC at iteration ${i}`);
    assert.equal(picked.snakeId, 'char_atomic');
    assert.equal(picked.characterId, 'char_atomic');
    assert.equal(picked.word, 'ATOMIC');
    assert.equal(picked.objectiveId, active.objectiveId);
    assert.ok(allowed.has(picked.letter), `Forbidden external letter emitted: ${picked.letter}`);
    seenLetters.add(picked.letter);
  }

  // Every required letter of ATOMIC should be eligible and observed
  assert.equal(seenLetters.size, 6);

  // Once 'A' (1/1) is collected, 'A' must NEVER spawn again for ATOMIC
  const collectA = wm.collectLetter('char_atomic', 'A', undefined, 'evt_atomic_A_1', {
    objectiveId: active.objectiveId,
    snakeId: 'char_atomic',
  });
  assert.equal(collectA.progressChanged, true);
  assert.equal(collectA.wasDuplicate, false);

  for (let i = 0; i < 40; i++) {
    const picked = wm.tryPickSpawnLetter(rng, { registerInFlight: false });
    assert.ok(picked);
    assert.equal(picked.snakeId, 'char_atomic');
    assert.notEqual(picked.letter, 'A', 'Letter A already 1/1 must not spawn again');
    assert.ok(allowed.has(picked.letter));
  }
});

test('Scenario 2: Another snake objective (CYBER and real catalog STORM) spawns exclusively its own letters', () => {
  // Custom CYBER
  const wmCyber = new WordCollectionManager(
    undefined,
    { activeObjectiveSnakeId: 'char_cyber' },
    ATOMIC_TEST_CATALOG,
  );
  const cyberAllowed = new Set(['C', 'Y', 'B', 'E', 'R']);
  const rngCyber = new SeededRandom(202);
  for (let i = 0; i < 50; i++) {
    const picked = wmCyber.tryPickSpawnLetter(rngCyber, { registerInFlight: false });
    assert.ok(picked);
    assert.equal(picked.snakeId, 'char_cyber');
    assert.equal(picked.word, 'CYBER');
    assert.ok(cyberAllowed.has(picked.letter), `Unexpected letter ${picked.letter} for CYBER`);
  }

  // Real production catalog STORM
  const wmStorm = new WordCollectionManager(undefined, {
    activeObjectiveSnakeId: 'char_storm',
  });
  const stormAllowed = new Set(['S', 'T', 'O', 'R', 'M']);
  const rngStorm = new SeededRandom(203);
  for (let i = 0; i < 50; i++) {
    const picked = wmStorm.tryPickSpawnLetter(rngStorm, { registerInFlight: false });
    assert.ok(picked);
    assert.equal(picked.snakeId, 'char_storm');
    assert.equal(picked.word, 'STORM');
    assert.ok(stormAllowed.has(picked.letter), `Unexpected letter ${picked.letter} for STORM`);
  }
});

test('Scenario 3: Switching objectives mid-progress (ATOMIC -> CYBER -> ATOMIC) has zero contamination and preserves independent progress', () => {
  const wm = new WordCollectionManager(
    undefined,
    { activeObjectiveSnakeId: 'char_atomic' },
    ATOMIC_TEST_CATALOG,
  );
  const rng = new SeededRandom(303);

  // Collect 3/6 of ATOMIC: A, T, O
  const objAtomic1 = wm.getActiveObjective()!;
  for (const ch of ['A', 'T', 'O']) {
    const res = wm.collectLetter('char_atomic', ch, undefined, `a1_${ch}`, {
      objectiveId: objAtomic1.objectiveId,
      snakeId: 'char_atomic',
    });
    assert.equal(res.progressChanged, true);
  }
  assert.equal(wm.getWordProgress('char_atomic')?.collectedCount, 3);

  // Switch to CYBER
  const switchToCyber = wm.setActiveObjective('char_cyber');
  assert.equal(switchToCyber.changed, true);
  assert.equal(switchToCyber.previousSnakeId, 'char_atomic');
  assert.equal(switchToCyber.activeObjective?.snakeId, 'char_cyber');
  assert.notEqual(switchToCyber.activeObjective?.objectiveId, objAtomic1.objectiveId);

  const cyberObj = wm.getActiveObjective()!;
  const cyberAllowed = new Set(['C', 'Y', 'B', 'E', 'R']);
  for (let i = 0; i < 40; i++) {
    const picked = wm.tryPickSpawnLetter(rng, { registerInFlight: false });
    assert.ok(picked);
    assert.equal(picked.snakeId, 'char_cyber');
    assert.equal(picked.objectiveId, cyberObj.objectiveId);
    assert.ok(cyberAllowed.has(picked.letter));
  }

  // Collect 2/5 of CYBER: C, Y
  for (const ch of ['C', 'Y']) {
    const res = wm.collectLetter('char_cyber', ch, undefined, `c1_${ch}`, {
      objectiveId: cyberObj.objectiveId,
      snakeId: 'char_cyber',
    });
    assert.equal(res.progressChanged, true);
  }
  assert.equal(wm.getWordProgress('char_cyber')?.collectedCount, 2);
  // ATOMIC progress stayed intact
  assert.equal(wm.getWordProgress('char_atomic')?.collectedCount, 3);

  // Switch back to ATOMIC
  const switchBack = wm.setActiveObjective('char_atomic');
  assert.equal(switchBack.changed, true);
  assert.notEqual(switchBack.activeObjective?.objectiveId, objAtomic1.objectiveId);

  const remainingAtomic = new Set(['M', 'I', 'C']);
  for (let i = 0; i < 40; i++) {
    const picked = wm.tryPickSpawnLetter(rng, { registerInFlight: false });
    assert.ok(picked);
    assert.equal(picked.snakeId, 'char_atomic');
    assert.ok(
      remainingAtomic.has(picked.letter),
      `Expected only remaining ATOMIC letters M/I/C, got ${picked.letter}`,
    );
  }
  // CYBER progress stayed intact at 2/5
  assert.equal(wm.getWordProgress('char_cyber')?.collectedCount, 2);
});

test('Scenario 4: Collecting stale letter from a previous objective (even with shared letter character) is rejected', () => {
  const wm = new WordCollectionManager(
    undefined,
    { activeObjectiveSnakeId: 'char_atomic' },
    ATOMIC_TEST_CATALOG,
  );
  const rng = new SeededRandom(404);

  // Spawn a genuine letter for ATOMIC (and specifically craft one with shared letter 'C')
  const atomicObj = wm.getActiveObjective()!;
  const spawnedForAtomic = wm.tryPickSpawnLetter(rng, {
    registerInFlight: true,
    collectibleId: 'col_atomic_stale_1',
  });
  assert.ok(spawnedForAtomic);
  const sharedCLetterFromAtomic = {
    objectiveId: atomicObj.objectiveId,
    snakeId: 'char_atomic',
    characterId: 'char_atomic',
    word: 'ATOMIC',
    letter: 'C',
    slotIndex: 5,
    collectibleId: 'col_atomic_C_stale',
  };

  // Switch active objective to CYBER (which also needs 'C'!)
  wm.setActiveObjective('char_cyber');

  // Attempt to collect the spawned ATOMIC letter -> MUST BE REJECTED
  const staleRes1 = wm.collectLetterMetadata(spawnedForAtomic, 'col_atomic_stale_1');
  assert.equal(staleRes1.progressChanged, false);
  assert.equal(staleRes1.objectiveMismatch, true);
  assert.equal(staleRes1.rejectionReason, 'SNAKE_ID_MISMATCH');

  // Attempt to collect ATOMIC's 'C' while CYBER is active -> MUST BE REJECTED
  const staleRes2 = wm.collectLetterMetadata(sharedCLetterFromAtomic, 'col_atomic_C_stale');
  assert.equal(staleRes2.progressChanged, false);
  assert.equal(staleRes2.objectiveMismatch, true);
  assert.equal(staleRes2.rejectionReason, 'SNAKE_ID_MISMATCH');

  // Switch back to ATOMIC (new objectiveId generation!) and try to collect old generation ATOMIC letter -> MUST BE REJECTED
  wm.setActiveObjective('char_atomic');
  const staleGenRes = wm.collectLetterMetadata(sharedCLetterFromAtomic, 'col_atomic_C_oldgen');
  assert.equal(staleGenRes.progressChanged, false);
  assert.equal(staleGenRes.objectiveMismatch, true);
  assert.equal(staleGenRes.rejectionReason, 'STALE_OBJECTIVE_ID');

  // Neither snake gained any progress from stale letters
  assert.equal(wm.getWordProgress('char_atomic')?.collectedCount, 0);
  assert.equal(wm.getWordProgress('char_cyber')?.collectedCount, 0);
});

test('Scenario 5: Delayed callback / spawn guard bound to an older objective is strictly blocked', () => {
  const wm = new WordCollectionManager(
    undefined,
    { activeObjectiveSnakeId: 'char_atomic' },
    ATOMIC_TEST_CATALOG,
  );
  wm.setDiagnosticsEnabled(true);
  const rng = new SeededRandom(505);

  const oldObj = wm.getActiveObjective()!;
  const isOldGuardValid = wm.createObjectiveSpawnGuard();
  assert.equal(isOldGuardValid(), true);
  assert.equal(wm.isObjectiveTokenValid(oldObj.objectiveId, oldObj.snakeId), true);

  // Switch objective to CYBER before delayed callback fires
  wm.setActiveObjective('char_cyber');

  // Guard and token validation immediately invalidate old objective
  assert.equal(isOldGuardValid(), false);
  assert.equal(wm.isObjectiveTokenValid(oldObj.objectiveId, oldObj.snakeId), false);

  // Delayed shouldSpawnLetterOnSegment returns false
  const eligible = wm.shouldSpawnLetterOnSegment({
    distanceMeters: 400,
    currentBiome: 'ancient_forest',
    difficultyTier: 2,
    speed: 30,
    segmentsSinceLastLetter: 10,
    metersSinceLastLetter: 300,
    lettersSpawnedInRun: 0,
    rng,
    expectedObjectiveId: oldObj.objectiveId,
    expectedSnakeId: oldObj.snakeId,
  });
  assert.equal(eligible, false);

  // Delayed tryPickSpawnLetter returns null and logs BLOCKED in diagnostics
  const blockedPick = wm.tryPickSpawnLetter(rng, {
    expectedObjectiveId: oldObj.objectiveId,
    expectedSnakeId: oldObj.snakeId,
  });
  assert.equal(blockedPick, null);

  const trace = wm.getDevDiagnosticsTrace();
  const blockedEntry = trace.find((e) => e.kind === 'SPAWN' && e.validationResult === 'BLOCKED');
  assert.ok(blockedEntry, 'Expected BLOCKED trace entry for delayed stale objective callback');
  assert.equal(blockedEntry.rejectionReason, 'STALE_OBJECTIVE_CALLBACK');
});

test('Scenario 6: Repeated letters (INFINITY, ANCIENT, BANANA) respect exact occurrence multiplicity', () => {
  // Real catalog INFINITY: I(3), N(2), F(1), T(1), Y(1)
  const wmInf = new WordCollectionManager(undefined, {
    activeObjectiveSnakeId: 'char_infinity',
  });
  const infObj = wmInf.getActiveObjective()!;
  assert.deepEqual(infObj.requiredCounts, countLetterOccurrences('INFINITY'));
  assert.equal(infObj.requiredCounts.I, 3);
  assert.equal(infObj.requiredCounts.N, 2);

  // Collect all 3 copies of 'I'
  for (let i = 1; i <= 3; i++) {
    const res = wmInf.collectLetter('char_infinity', 'I', undefined, `inf_I_${i}`, {
      objectiveId: infObj.objectiveId,
      snakeId: 'char_infinity',
    });
    assert.equal(res.progressChanged, true, `Expected I #${i} to succeed`);
  }

  // 4th 'I' must be rejected as already filled
  const extraI = wmInf.collectLetter('char_infinity', 'I', undefined, 'inf_I_4', {
    objectiveId: infObj.objectiveId,
    snakeId: 'char_infinity',
  });
  assert.equal(extraI.progressChanged, false);
  assert.equal(extraI.wasDuplicate, true);
  assert.equal(extraI.rejectionReason, 'LETTER_MULTIPLICITY_ALREADY_FILLED');

  // Spawner must NEVER pick 'I' again once 3/3 are collected, while 'N' (0/2) is still eligible
  const rng = new SeededRandom(606);
  const seenAfterI = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const picked = wmInf.tryPickSpawnLetter(rng, { registerInFlight: false });
    assert.ok(picked);
    assert.equal(picked.snakeId, 'char_infinity');
    assert.notEqual(picked.letter, 'I', 'Filled repeated letter I (3/3) must never spawn again');
    seenAfterI.add(picked.letter);
  }
  assert.ok(seenAfterI.has('N'));
  assert.ok(seenAfterI.has('F'));
  assert.ok(seenAfterI.has('T'));
  assert.ok(seenAfterI.has('Y'));

  // Custom BANANA: B(1), A(3), N(2)
  const wmBan = new WordCollectionManager(
    undefined,
    { activeObjectiveSnakeId: 'char_banana' },
    ATOMIC_TEST_CATALOG,
  );
  const banObj = wmBan.getActiveObjective()!;
  for (let k = 1; k <= 3; k++) {
    const r = wmBan.collectLetter('char_banana', 'A', undefined, `ban_A_${k}`, {
      objectiveId: banObj.objectiveId,
      snakeId: 'char_banana',
    });
    assert.equal(r.progressChanged, true);
  }
  for (let i = 0; i < 40; i++) {
    const p = wmBan.tryPickSpawnLetter(rng, { registerInFlight: false });
    assert.ok(p);
    assert.ok(
      p.letter === 'B' || p.letter === 'N',
      `Expected only B or N after A(3/3), got ${p.letter}`,
    );
  }
});

test('Scenario 7: Independent per-snake progress and activeObjectiveSnakeId persist cleanly across reload', () => {
  const storage = new MemoryStorage();
  const adapter = new LocalStorageAdapter('srnw_exclusive_persist_test', storage);

  // Session 1: collect partial progress for ANCIENT and STORM, leave STORM active
  const wm1 = new WordCollectionManager(undefined, {
    activeObjectiveSnakeId: 'char_ancient',
  });
  const ancObj = wm1.getActiveObjective()!;
  wm1.collectLetter('char_ancient', 'A', undefined, 's1_anc_A', {
    objectiveId: ancObj.objectiveId,
    snakeId: 'char_ancient',
  });
  wm1.collectLetter('char_ancient', 'N', undefined, 's1_anc_N', {
    objectiveId: ancObj.objectiveId,
    snakeId: 'char_ancient',
  });

  wm1.setActiveObjective('char_storm');
  const stormObj = wm1.getActiveObjective()!;
  wm1.collectLetter('char_storm', 'S', undefined, 's1_st_S', {
    objectiveId: stormObj.objectiveId,
    snakeId: 'char_storm',
  });
  wm1.collectLetter('char_storm', 'T', undefined, 's1_st_T', {
    objectiveId: stormObj.objectiveId,
    snakeId: 'char_storm',
  });
  wm1.collectLetter('char_storm', 'O', undefined, 's1_st_O', {
    objectiveId: stormObj.objectiveId,
    snakeId: 'char_storm',
  });

  const savedData = adapter.load();
  const crossState = wm1.serializeCrossRunState();
  const persisted = {
    ...savedData,
    collectedLettersByWord: wm1.serialize(),
    activeObjectiveSnakeId: wm1.getActiveObjectiveSnakeId(),
    runsSinceLastLetter: crossState.runsSinceLastLetter,
    lastSpawnedWordId: crossState.lastSpawnedWordId,
    lastSpawnedLetter: crossState.lastSpawnedLetter,
    lastLetterTimestampMs: crossState.lastLetterTimestampMs,
    recentSpawnedWordIds: crossState.recentSpawnedWordIds,
    recentSpawnedLetters: crossState.recentSpawnedLetters,
    letterSpawnCounts: crossState.letterSpawnCounts,
    wordSpawnCounts: crossState.wordSpawnCounts,
  };
  const savedResult = adapter.save(persisted);
  assert.equal(savedResult.activeObjectiveSnakeId, 'char_storm');

  // Session 2: reload from storage
  const reloadedAdapter = new LocalStorageAdapter('srnw_exclusive_persist_test', storage);
  const reloaded = reloadedAdapter.load();
  assert.equal(reloaded.activeObjectiveSnakeId, 'char_storm');

  const wm2 = new WordCollectionManager(reloaded.collectedLettersByWord, {
    runsSinceLastLetter: reloaded.runsSinceLastLetter,
    lastSpawnedWordId: reloaded.lastSpawnedWordId,
    lastSpawnedLetter: reloaded.lastSpawnedLetter,
    lastLetterTimestampMs: reloaded.lastLetterTimestampMs,
    recentSpawnedWordIds: reloaded.recentSpawnedWordIds,
    recentSpawnedLetters: reloaded.recentSpawnedLetters,
    letterSpawnCounts: reloaded.letterSpawnCounts,
    wordSpawnCounts: reloaded.wordSpawnCounts,
    activeObjectiveSnakeId: reloaded.activeObjectiveSnakeId,
  });

  assert.equal(wm2.getActiveObjectiveSnakeId(), 'char_storm');
  assert.equal(wm2.getWordProgress('char_ancient')?.collectedCount, 2);
  assert.equal(wm2.getWordProgress('char_storm')?.collectedCount, 3);

  // Generator emits ONLY remaining letters of STORM: R or M
  const rng = new SeededRandom(707);
  for (let i = 0; i < 40; i++) {
    const picked = wm2.tryPickSpawnLetter(rng, { registerInFlight: false });
    assert.ok(picked);
    assert.equal(picked.snakeId, 'char_storm');
    assert.ok(
      picked.letter === 'R' || picked.letter === 'M',
      `Expected R or M, got ${picked.letter}`,
    );
  }
});

test('Scenario 8: Completing the active objective immediately stops generating letters for it', () => {
  const wm = new WordCollectionManager(
    undefined,
    { activeObjectiveSnakeId: 'char_atomic' },
    ATOMIC_TEST_CATALOG,
  );
  const activeObj = wm.getActiveObjective()!;
  const rng = new SeededRandom(808);

  let unlockedId: string | null = null;
  for (const ch of ['A', 'T', 'O', 'M', 'I', 'C']) {
    const out = wm.collectLetter('char_atomic', ch, undefined, `done_${ch}`, {
      objectiveId: activeObj.objectiveId,
      snakeId: 'char_atomic',
    });
    assert.equal(out.progressChanged, true);
    if (out.wordCompletedNow) {
      unlockedId = out.unlockedCharacterId;
    }
  }

  assert.equal(unlockedId, 'char_atomic');
  assert.equal(wm.getWordProgress('char_atomic')?.completed, true);
  const afterCompleteObj = wm.getActiveObjective();
  assert.ok(afterCompleteObj);
  assert.equal(afterCompleteObj.completed, true);
  assert.equal(afterCompleteObj.missingLetters.length, 0);
  assert.notEqual(
    afterCompleteObj.objectiveId,
    activeObj.objectiveId,
    'Completing objective must advance objectiveId generation to invalidate any leftover track letters',
  );

  // Must NOT spawn any letters for ATOMIC (nor leak into another snake until player/run selects one)
  assert.equal(
    wm.shouldSpawnLetterOnSegment({
      distanceMeters: 500,
      currentBiome: 'ancient_forest',
      difficultyTier: 2,
      speed: 32,
      segmentsSinceLastLetter: 20,
      metersSinceLastLetter: 500,
      lettersSpawnedInRun: 0,
      rng,
    }),
    false,
  );
  assert.equal(wm.tryPickSpawnLetter(rng), null);
});

test('Scenario 9: Unavailable, removed, invalid, or already-unlocked snake IDs never generate letters', () => {
  // Persisted snake ID that no longer exists in catalog
  const wmUnknown = new WordCollectionManager(
    undefined,
    { activeObjectiveSnakeId: 'char_removed_snake' },
    ATOMIC_TEST_CATALOG,
  );
  // Falls back safely to a valid catalog snake (never 'char_removed_snake')
  assert.notEqual(wmUnknown.getActiveObjectiveSnakeId(), 'char_removed_snake');

  // Explicitly attempting to select an unknown/removed snake is rejected
  const badSwitch = wmUnknown.setActiveObjective('char_non_existent');
  assert.equal(badSwitch.changed, false);
  assert.equal(badSwitch.rejectionReason, 'UNAVAILABLE_SNAKE_ID');

  // Clear objective -> no letters generated
  wmUnknown.setActiveObjective(null);
  assert.equal(wmUnknown.getActiveObjective(), null);
  assert.equal(wmUnknown.tryPickSpawnLetter(new SeededRandom(901)), null);

  // When ALL snakes in catalog are already completed -> active objective is null and no letters spawn
  const allCompleteProgress: Record<string, boolean[]> = {};
  for (const spec of ATOMIC_TEST_CATALOG) {
    allCompleteProgress[spec.id] = spec.word.split('').map(() => true);
  }
  const wmAllDone = new WordCollectionManager(
    allCompleteProgress,
    { activeObjectiveSnakeId: 'char_atomic' },
    ATOMIC_TEST_CATALOG,
  );
  assert.equal(wmAllDone.getActiveObjective(), null);
  assert.equal(wmAllDone.tryPickSpawnLetter(new SeededRandom(902)), null);

  // Attempting to select an already completed snake is rejected
  const completedSwitch = wmAllDone.setActiveObjective('char_atomic');
  assert.equal(completedSwitch.changed, false);
  assert.equal(completedSwitch.rejectionReason, 'OBJECTIVE_ALREADY_COMPLETED');
});

test('Scenario 10: Stress test across many random seeds and TrackGenerator segments proves zero external letters ever appear', () => {
  // 10a. Direct manager stress across ATOMIC & CYBER
  const seeds = [11, 42, 99, 1337, 2026, 7777, 9999];
  for (const seed of seeds) {
    const rng = new SeededRandom(seed);
    const wmAtomic = new WordCollectionManager(
      undefined,
      { activeObjectiveSnakeId: 'char_atomic' },
      ATOMIC_TEST_CATALOG,
    );
    const allowedAtomic = new Set('ATOMIC'.split(''));
    for (let i = 0; i < 40; i++) {
      const p = wmAtomic.tryPickSpawnLetter(rng, { registerInFlight: false });
      assert.ok(p);
      assert.equal(p.snakeId, 'char_atomic');
      assert.equal(p.word, 'ATOMIC');
      assert.ok(allowedAtomic.has(p.letter));
    }
  }

  // 10b. Real TrackGenerator integration across multiple real catalog snakes
  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);
  const diff = new DifficultyManager();
  diff.update(45);
  const profile = diff.getProfile(800);

  const testSnakes = ['char_storm', 'char_frost', 'char_phoenix', 'char_infinity'];
  for (let sIdx = 0; sIdx < testSnakes.length; sIdx++) {
    const snakeId = testSnakes[sIdx];
    const spec = SECRET_CHARACTER_CATALOG.find((c) => c.id === snakeId)!;
    const allowedLetters = new Set(spec.word.split(''));

    const wm = new WordCollectionManager(undefined, { activeObjectiveSnakeId: snakeId });
    const expectedObjId = wm.getActiveObjectiveId();
    const generator = new TrackGenerator(registry, 5000 + sIdx * 17, wm);

    let spawnedCount = 0;
    for (let run = 0; run < 3; run++) {
      wm.onRunStarted(5000 + sIdx * 100 + run * 31, false);
      generator.reset(5000 + sIdx * 100 + run * 31);
      for (let segIdx = 0; segIdx < 90; segIdx++) {
        const seg = generator.generateNextSegment(profile, 8);
        for (const col of seg.collectibles) {
          if (col.type === CollectibleType.SECRET_LETTER) {
            spawnedCount += 1;
            assert.ok(col.letterData, 'Secret letter collectible must carry letterData');
            assert.equal(
              col.letterData.snakeId,
              snakeId,
              `TrackGenerator spawned wrong snakeId ${col.letterData.snakeId} while active is ${snakeId}`,
            );
            assert.equal(col.letterData.characterId, snakeId);
            assert.equal(col.letterData.objectiveId, expectedObjId);
            assert.equal(col.letterData.word, spec.word);
            assert.ok(
              allowedLetters.has(col.letterData.letter),
              `TrackGenerator emitted external letter ${col.letterData.letter} for ${spec.word}`,
            );
          }
        }
        wm.releaseSegmentLetters(seg.collectibles);
      }
    }

    assert.ok(spawnedCount > 0, `Expected TrackGenerator to spawn secret letters for ${snakeId}`);
  }
});

test('Scenario 11: Catalog integrity validation passes for real SECRET_CHARACTER_CATALOG and rejects invalid entries', () => {
  const realReport = validateCatalogIntegrity(SECRET_CHARACTER_CATALOG);
  assert.equal(realReport.valid, true, `Catalog integrity issues: ${realReport.errors.join('; ')}`);
  assert.equal(realReport.checkedCount, SECRET_CHARACTER_CATALOG.length);
  assert.equal(realReport.errors.length, 0);

  // Verify validator detects duplicate IDs, duplicate words, empty names, and invalid characters
  const brokenCatalog: SecretWordCharacterSpec[] = [
    makeTestSnake('char_dup', 'Snake One', 'ALPHA'),
    makeTestSnake('char_dup', '', 'ALPHA'),
    makeTestSnake('char_bad_word', 'Bad Word Snake', 'A1!'),
  ];
  const brokenReport = validateCatalogIntegrity(brokenCatalog);
  assert.equal(brokenReport.valid, false);
  assert.ok(brokenReport.errors.some((m) => m.includes('Duplicate snake ID')));
  assert.ok(brokenReport.errors.some((m) => m.includes('Duplicate secret word')));
  assert.ok(brokenReport.errors.some((m) => m.includes('empty display name')));
  assert.ok(brokenReport.errors.some((m) => m.includes('invalid secret word')));
});

test('Scenario 12: Diagnostics mode is OFF when disabled and logs complete metadata when enabled', () => {
  const wm = new WordCollectionManager(
    undefined,
    { activeObjectiveSnakeId: 'char_atomic' },
    ATOMIC_TEST_CATALOG,
  );
  const rng = new SeededRandom(1212);

  // Disabled -> produces zero trace entries
  wm.setDiagnosticsEnabled(false);
  wm.clearDevDiagnosticsTrace();
  const silentPick = wm.tryPickSpawnLetter(rng, { registerInFlight: false });
  assert.ok(silentPick);
  assert.equal(wm.getDevDiagnosticsTrace().length, 0);

  // Enabled -> records full required diagnostic payload
  wm.setDiagnosticsEnabled(true);
  const activeObj = wm.getActiveObjective()!;
  const tracedPick = wm.tryPickSpawnLetter(rng, {
    registerInFlight: false,
    collectibleId: 'col_diag_1',
  });
  assert.ok(tracedPick);

  const trace = wm.getDevDiagnosticsTrace();
  assert.equal(trace.length, 1);
  const entry = trace[0];
  assert.equal(entry.kind, 'SPAWN');
  assert.equal(entry.activeSnakeId, 'char_atomic');
  assert.equal(entry.activeSnakeName, 'Atomic Viper');
  assert.equal(entry.objectiveId, activeObj.objectiveId);
  assert.equal(entry.word, 'ATOMIC');
  assert.deepEqual(entry.pendingLetters, ['A', 'T', 'O', 'M', 'I', 'C']);
  assert.equal(entry.selectedLetter, tracedPick.letter);
  assert.equal(entry.letterSnakeId, 'char_atomic');
  assert.equal(entry.validationResult, 'ALLOWED');
  assert.equal(entry.rejectionReason, null);
});
