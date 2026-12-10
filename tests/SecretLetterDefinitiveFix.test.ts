import test from 'node:test';
import assert from 'node:assert/strict';
import { SECRET_CHARACTER_CATALOG } from '../src/config/customizationConfig';
import { WordCollectionManager } from '../src/progression/WordCollectionManager';
import { LocalStorageAdapter } from '../src/storage/LocalStorageAdapter';
import { SaveManager } from '../src/storage/SaveManager';
import { SeededRandom } from '../src/utils/random';
import { CollectibleType, createCollectibleInstance, type CollectibleInstance } from '../src/game/Collectible';
import { LaneIndex } from '../src/config/gameConfig';
import { ENVIRONMENT_PROGRESSION_ORDER } from '../src/environments/themes/environmentCatalog';

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const store = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      return store.has(key) ? store.get(key)! : null;
    },
    setItem(key: string, value: string): void {
      store.set(key, value);
    },
    removeItem(key: string): void {
      store.delete(key);
    },
  };
}

test('SecretLetterFix 1: unique-letter word progresses slot-by-slot and completes cleanly', () => {
  const wm = new WordCollectionManager();
  const storm = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'STORM')!;
  assert.ok(storm, 'STORM word should exist in catalog');
  wm.setActiveObjective(storm.id);

  const letters = ['S', 'T', 'O', 'R', 'M'];
  for (let i = 0; i < letters.length; i++) {
    const res = wm.collectLetter(storm.id, letters[i], i, `evt_storm_${i}`);
    assert.equal(Boolean(res.invalidWordOrLetter), false);
    assert.equal(res.wasDuplicate, false);
    assert.equal(res.progressChanged, true);
    assert.equal(res.progress?.collectedCount, i + 1);
    assert.equal(res.wordCompletedNow, i === letters.length - 1);
  }
  assert.equal(wm.getWordProgress(storm.id).completed, true);
  assert.deepEqual(wm.getWordProgress(storm.id).maskedSlots, ['S', 'T', 'O', 'R', 'M']);
});

test('SecretLetterFix 2: repeated-letter words (ANCIENT, TEMPEST, INFINITY) respect exact multiplicity', () => {
  const wm = new WordCollectionManager();
  const infinity = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'INFINITY')!;
  assert.ok(infinity, 'INFINITY word should exist in catalog');
  wm.setActiveObjective(infinity.id);

  // INFINITY has 3 'I's (slots 0, 3, 5) and 2 'N's (slots 1, 4)
  const i1 = wm.collectLetter(infinity.id, 'I', undefined, 'evt_inf_i1');
  const i2 = wm.collectLetter(infinity.id, 'I', undefined, 'evt_inf_i2');
  const i3 = wm.collectLetter(infinity.id, 'I', undefined, 'evt_inf_i3');
  const i4 = wm.collectLetter(infinity.id, 'I', undefined, 'evt_inf_i4'); // 4th 'I' must be duplicate!

  assert.equal(i1.progressChanged, true);
  assert.equal(i2.progressChanged, true);
  assert.equal(i3.progressChanged, true);
  assert.equal(i4.progressChanged, false);
  assert.equal(i4.wasDuplicate, true);
  const progress = wm.getWordProgress(infinity.id);
  assert.equal(progress.collectedCount, 3);
  assert.equal(progress.missingLetterCounts['I'] ?? 0, 0);
  assert.equal(progress.missingLetterCounts['N'], 2);

  // Also test TEMPEST (2 'T's and 2 'E's)
  const tempest = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'TEMPEST')!;
  wm.setActiveObjective(tempest.id);
  const t1 = wm.collectLetter(tempest.id, 'T', 0, 'evt_t1');
  const t2 = wm.collectLetter(tempest.id, 'T', 6, 'evt_t2');
  const t3 = wm.collectLetter(tempest.id, 'T', undefined, 'evt_t3');
  assert.equal(t1.progressChanged, true);
  assert.equal(t2.progressChanged, true);
  assert.equal(t3.wasDuplicate, true);
  assert.equal(t3.progressChanged, false);
});

test('SecretLetterFix 3: duplicate collection eventId NEVER fills a second slot of a repeated letter', () => {
  const wm = new WordCollectionManager();
  const ancient = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'ANCIENT')!;
  assert.ok(ancient, 'ANCIENT word should exist in catalog');
  wm.setActiveObjective(ancient.id);

  // ANCIENT has two 'N's at slots 1 and 5.
  // Receiving the same eventId twice (e.g. double collision/pickup fire) must NOT fill slot 5!
  const first = wm.collectLetter(ancient.id, 'N', 1, 'pickup_seg4_slot1');
  const duplicateEvent = wm.collectLetter(ancient.id, 'N', 1, 'pickup_seg4_slot1');
  const duplicateWithoutSlot = wm.collectLetter(ancient.id, 'N', undefined, 'pickup_seg4_slot1');

  assert.equal(first.progressChanged, true);
  assert.equal(first.wasDuplicate, false);
  assert.equal(duplicateEvent.progressChanged, false);
  assert.equal(duplicateEvent.wasDuplicate, true);
  assert.equal(duplicateWithoutSlot.progressChanged, false);
  assert.equal(duplicateWithoutSlot.wasDuplicate, true);
  assert.equal(wm.getWordProgress(ancient.id).collectedCount, 1);

  // A genuinely new pickup with a different eventId CAN fill the second 'N'
  const secondLegit = wm.collectLetter(ancient.id, 'N', 5, 'pickup_seg12_slot5');
  assert.equal(secondLegit.progressChanged, true);
  assert.equal(secondLegit.wasDuplicate, false);
  assert.equal(wm.getWordProgress(ancient.id).collectedCount, 2);
});

test('SecretLetterFix 4: cross-run persistence preserves anti-repetition history across onRunStarted()', () => {
  const wm = new WordCollectionManager();
  const rng = new SeededRandom(4242);

  // Run 1: spawn 4 letters
  wm.onRunStarted(101, false);
  const run1Letters: string[] = [];
  for (let i = 0; i < 4; i++) {
    const pick = wm.tryPickSpawnLetter(rng, {
      distanceMeters: 120 + i * 260,
      currentBiome: 'ancient_forest',
      nowMs: 1000 + i * 15000,
      registerInFlight: false,
    });
    assert.ok(pick, `Expected spawn pick ${i}`);
    run1Letters.push(pick.letter);
  }

  const stateAfterRun1 = wm.serializeCrossRunState();
  assert.ok((stateAfterRun1.recentSpawnedLetters?.length ?? 0) >= 4);
  assert.ok(Object.keys(stateAfterRun1.letterSpawnCounts ?? {}).length >= 3);

  // Start Run 2: history MUST survive (not wiped!)
  wm.onRunStarted(202, true);
  const stateStartRun2 = wm.serializeCrossRunState();
  assert.deepEqual(stateStartRun2.recentSpawnedLetters, stateAfterRun1.recentSpawnedLetters);
  assert.deepEqual(stateStartRun2.letterSpawnCounts, stateAfterRun1.letterSpawnCounts);
  assert.deepEqual(stateStartRun2.wordSpawnCounts, stateAfterRun1.wordSpawnCounts);

  // First letter of Run 2 must NOT immediately repeat the last letter of Run 1
  const run2First = wm.tryPickSpawnLetter(rng, {
    distanceMeters: 140,
    currentBiome: 'ancient_forest',
    nowMs: 90000,
    registerInFlight: false,
  });
  assert.ok(run2First);
  assert.notEqual(
    run2First.letter,
    run1Letters[run1Letters.length - 1],
    `Run 2 immediately repeated last letter '${run1Letters[run1Letters.length - 1]}' from Run 1`,
  );
});

test('SecretLetterFix 5: immediate progress update and getActiveTargetWord cache invalidation without spoilers', () => {
  const wm = new WordCollectionManager();
  const initialTarget = wm.getActiveTargetWord();
  assert.ok(initialTarget);
  assert.equal(initialTarget.collectedCount, 0);
  assert.equal(initialTarget.isIdentityHidden, true);

  // Switching active objective to FROST immediately invalidates cache and binds target to FROST
  const frost = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'FROST')!;
  wm.setActiveObjective(frost.id);
  wm.collectLetter(frost.id, 'F', 0, 'evt_f0');
  const after1 = wm.getActiveTargetWord();
  assert.ok(after1);
  assert.equal(after1.character.id, frost.id);
  assert.equal(after1.collectedCount, 1);
  assert.deepEqual(after1.maskedSlots, ['F', null, null, null, null]);
  assert.equal(after1.revealedWord, null);

  // Repeated call returns cached consistent snapshot
  const after1Again = wm.getActiveTargetWord();
  assert.ok(after1Again);
  assert.equal(after1Again.collectedCount, 1);
  assert.equal(after1Again.character.id, frost.id);

  // Collect second letter -> immediately reflects count 2
  wm.collectLetter(frost.id, 'R', 1, 'evt_f1');
  const after2 = wm.getActiveTargetWord();
  assert.ok(after2);
  assert.equal(after2.collectedCount, 2);
  assert.deepEqual(after2.maskedSlots, ['F', 'R', null, null, null]);
});

test('SecretLetterFix 6: full character unlock succeeds once and never double-unlocks', () => {
  const wm = new WordCollectionManager();
  const dragon = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'DRAGON')!;
  assert.ok(dragon, 'DRAGON word should exist in catalog');
  wm.setActiveObjective(dragon.id);

  let unlockedCount = 0;
  for (let i = 0; i < dragon.word.length; i++) {
    const res = wm.collectLetter(dragon.id, dragon.word[i], i, `evt_dragon_${i}`);
    if (res.wordCompletedNow) unlockedCount += 1;
  }
  assert.equal(unlockedCount, 1);
  assert.ok(wm.getCompletedCharacterIds().includes(dragon.id));

  // Extra collection attempts on an already unlocked character never re-unlock
  const again = wm.collectLetter(dragon.id, 'D', 0, 'evt_dragon_extra');
  assert.equal(again.wasDuplicate, true);
  assert.equal(again.wordCompletedNow, false);
  assert.equal(again.progressChanged, false);
  assert.equal(wm.getCompletedCharacterIds().filter((id) => id === dragon.id).length, 1);
});

test('SecretLetterFix 7: browser reload persistence restores collected progress and cross-run spawn history', () => {
  const storage = createMemoryStorage();
  const adapter = new LocalStorageAdapter('srnw_test_reload', storage);
  const saveManager = new SaveManager(adapter);

  const wm1 = new WordCollectionManager();
  const rng = new SeededRandom(9901);
  const pick1 = wm1.tryPickSpawnLetter(rng, {
    distanceMeters: 200,
    currentBiome: ENVIRONMENT_PROGRESSION_ORDER[1],
    nowMs: 5000,
    registerInFlight: false,
  })!;
  const pick2 = wm1.tryPickSpawnLetter(rng, {
    distanceMeters: 520,
    currentBiome: ENVIRONMENT_PROGRESSION_ORDER[2],
    nowMs: 20000,
    registerInFlight: false,
  })!;
  wm1.collectLetter(pick1.characterId, pick1.letter, pick1.slotIndex, 'evt_reload_1');

  const crossState = wm1.serializeCrossRunState();
  saveManager.save({
    collectedLettersByWord: wm1.serialize(),
    unlockedCharacters: wm1.getCompletedCharacterIds(),
    runsSinceLastLetter: crossState.runsSinceLastLetter,
    lastSpawnedWordId: crossState.lastSpawnedWordId,
    lastSpawnedLetter: crossState.lastSpawnedLetter,
    lastLetterTimestampMs: crossState.lastLetterTimestampMs,
    recentSpawnedWordIds: [...(crossState.recentSpawnedWordIds ?? [])],
    recentSpawnedLetters: [...(crossState.recentSpawnedLetters ?? [])],
    letterSpawnCounts: { ...(crossState.letterSpawnCounts ?? {}) },
    wordSpawnCounts: { ...(crossState.wordSpawnCounts ?? {}) },
  });

  // Simulate full browser reload with fresh LocalStorageAdapter + WordCollectionManager
  const reloadedAdapter = new LocalStorageAdapter('srnw_test_reload', storage);
  const reloadedData = reloadedAdapter.load();
  const wm2 = new WordCollectionManager(reloadedData.collectedLettersByWord, {
    runsSinceLastLetter: reloadedData.runsSinceLastLetter,
    lastSpawnedWordId: reloadedData.lastSpawnedWordId,
    lastSpawnedLetter: reloadedData.lastSpawnedLetter,
    lastLetterTimestampMs: reloadedData.lastLetterTimestampMs,
    recentSpawnedWordIds: reloadedData.recentSpawnedWordIds,
    recentSpawnedLetters: reloadedData.recentSpawnedLetters,
    letterSpawnCounts: reloadedData.letterSpawnCounts,
    wordSpawnCounts: reloadedData.wordSpawnCounts,
  });

  assert.equal(wm2.getWordProgress(pick1.characterId).collectedCount, 1);
  const restoredCross = wm2.serializeCrossRunState();
  assert.ok((restoredCross.recentSpawnedLetters ?? []).includes(pick1.letter));
  assert.ok((restoredCross.recentSpawnedLetters ?? []).includes(pick2.letter));
  assert.ok((restoredCross.letterSpawnCounts?.[pick1.letter] ?? 0) >= 1);
  assert.ok((restoredCross.wordSpawnCounts?.[pick1.characterId] ?? 0) >= 1);
});

test('SecretLetterFix 8: anti-repetition distribution avoids back-to-back repeats while staying strictly inside each active objective', () => {
  const wm = new WordCollectionManager();
  const rng = new SeededRandom(1337);
  const biomes = ENVIRONMENT_PROGRESSION_ORDER.slice(0, 6);
  const objectiveRotation = SECRET_CHARACTER_CATALOG.slice(0, 6);

  const spawnedLetters: string[] = [];
  const spawnedWords: string[] = [];
  let backToBackRepeats = 0;

  for (let i = 0; i < 36; i++) {
    const activeSpec = objectiveRotation[Math.floor(i / 6)];
    if (wm.getActiveObjectiveSnakeId() !== activeSpec.id) {
      wm.setActiveObjective(activeSpec.id);
    }
    const pick = wm.tryPickSpawnLetter(rng, {
      distanceMeters: 120 + i * 240,
      currentBiome: biomes[i % biomes.length],
      nowMs: 10000 + i * 18000,
      registerInFlight: false,
    });
    assert.ok(pick, `Expected valid spawn at step ${i}`);
    assert.equal(
      pick.snakeId,
      activeSpec.id,
      `Expected exclusive spawn for ${activeSpec.id}, got ${pick.snakeId}`,
    );
    if (i > 0 && pick.letter === spawnedLetters[i - 1]) {
      backToBackRepeats += 1;
    }
    spawnedLetters.push(pick.letter);
    spawnedWords.push(pick.characterId);
    if (i % 3 === 0) {
      wm.collectLetter(pick.characterId, pick.letter, pick.slotIndex, `evt_dist_${i}`);
    }
  }

  const uniqueLetters = new Set(spawnedLetters);
  const uniqueWords = new Set(spawnedWords);
  assert.equal(
    backToBackRepeats,
    0,
    `Expected zero back-to-back repeated letters when alternatives exist, got ${backToBackRepeats} (${spawnedLetters.join(',')})`,
  );
  assert.ok(
    uniqueLetters.size >= 12,
    `Expected rich letter diversity (>=12 unique letters in 36 spawns), got ${uniqueLetters.size}`,
  );
  assert.equal(
    uniqueWords.size,
    6,
    `Expected exactly the 6 explicitly activated objectives, got ${uniqueWords.size}`,
  );
});

test('SecretLetterFix 9: zero useful letters remaining cleanly halts spawning', () => {
  const allCollected: Record<string, boolean[]> = {};
  for (const ch of SECRET_CHARACTER_CATALOG) {
    allCollected[ch.id] = Array.from({ length: ch.word.length }, () => true);
  }

  const wm = new WordCollectionManager(allCollected);
  const rng = new SeededRandom(77);

  assert.equal(wm.hasAnyIncompleteWord(), false);
  assert.equal(wm.hasAvailableLettersToSpawn(), false);
  assert.equal(
    wm.shouldSpawnLetterOnSegment({
      distanceMeters: 800,
      currentBiome: 'ancient_forest',
      difficultyTier: 3,
      speed: 25,
      segmentsSinceLastLetter: 10,
      metersSinceLastLetter: 450,
      lettersSpawnedInRun: 0,
      rng,
      nowMs: 60000,
    }),
    false,
  );
  assert.equal(
    wm.tryPickSpawnLetter(rng, { distanceMeters: 800, currentBiome: 'ancient_forest', nowMs: 60000 }),
    null,
  );
});

test('SecretLetterFix 10: multiple simultaneous in-flight objectives never double-spawn same letter across active segments', () => {
  const wm = new WordCollectionManager();
  const rng = new SeededRandom(5511);

  const activeCollectibles: CollectibleInstance[] = [];
  const inFlightLetters = new Set<string>();

  // Simulate 6 consecutive segments holding uncollected letters on the track simultaneously
  for (let i = 0; i < 6; i++) {
    const pick = wm.tryPickSpawnLetter(rng, {
      distanceMeters: 200 + i * 250,
      currentBiome: 'ancient_forest',
      nowMs: 5000 + i * 9000,
      registerInFlight: true,
    });
    assert.ok(pick);
    assert.equal(
      inFlightLetters.has(pick.letter),
      false,
      `In-flight letter '${pick.letter}' was spawned again while still active on track`,
    );
    inFlightLetters.add(pick.letter);
    activeCollectibles.push(
      createCollectibleInstance(
        `col_inflight_${i}`,
        CollectibleType.SECRET_LETTER,
        LaneIndex.CENTER,
        -100 - i * 40,
        0.75,
        pick,
      ),
    );
  }

  assert.equal(wm.getInFlightCount(), 6);
  // Releasing recycled segments frees the in-flight slots cleanly
  wm.releaseSegmentLetters(activeCollectibles);
  assert.equal(wm.getInFlightCount(), 0);

  const afterRelease = wm.tryPickSpawnLetter(rng, {
    distanceMeters: 2200,
    currentBiome: ENVIRONMENT_PROGRESSION_ORDER[2],
    nowMs: 90000,
  });
  assert.ok(afterRelease);
});
