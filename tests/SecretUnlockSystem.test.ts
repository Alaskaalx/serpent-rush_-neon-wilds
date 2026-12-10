import test from 'node:test';
import assert from 'node:assert/strict';
import { SECRET_CHARACTER_CATALOG } from '../src/config/customizationConfig';
import { SECRET_LETTER_BALANCE } from '../src/config/balanceConfig';
import {
  buildSecretWordDiagnosticsReport,
  countLetterOccurrences,
  migrateLegacyWordProgress,
  reconcileSecretCharacterUnlocks,
  validateSecretWordProgress,
} from '../src/progression/SecretWordValidator';
import { WordCollectionManager } from '../src/progression/WordCollectionManager';
import { CustomizationManager } from '../src/progression/CustomizationManager';
import { LocalStorageAdapter } from '../src/storage/LocalStorageAdapter';
import { SaveManager } from '../src/storage/SaveManager';
import { CollisionSystem } from '../src/game/CollisionSystem';
import { CollectibleType, type CollectibleInstance } from '../src/game/Collectible';
import { LaneIndex } from '../src/config/gameConfig';
import { SeededRandom } from '../src/utils/random';

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const map = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string): void {
      map.set(key, value);
    },
    removeItem(key: string): void {
      map.delete(key);
    },
  };
}

test('SecretUnlockSystem 1: collecting missing letters advances progress cleanly without corrupting state', () => {
  const wm = new WordCollectionManager();
  const target = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'STORM')!;
  wm.setActiveObjective(target.id);
  const before = wm.getWordProgress(target.id);
  assert.equal(before.collectedCount, 0);
  assert.equal(before.completed, false);

  const res1 = wm.collectLetter(target.id, 'S', 0);
  assert.equal(Boolean(res1.invalidWordOrLetter), false);
  assert.equal(res1.progressChanged, true);
  assert.equal(res1.wasDuplicate, false);
  assert.equal(res1.progress?.collectedCount, 1);
  assert.equal(res1.wordCompleted, false);

  const res2 = wm.collectLetter(target.id, 'O', 2);
  assert.equal(res2.progressChanged, true);
  assert.equal(res2.progress?.collectedCount, 2);
  const progress = wm.getWordProgress(target.id);
  assert.deepEqual(progress.maskedSlots, ['S', null, 'O', null, null]);
});

test('SecretUnlockSystem 2: repeated duplicate collection does not corrupt or over-count progress', () => {
  const wm = new WordCollectionManager();
  const storm = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'STORM')!;
  wm.setActiveObjective(storm.id);

  const firstS = wm.collectLetter(storm.id, 'S', 0);
  assert.equal(firstS.progressChanged, true);
  assert.equal(firstS.progress?.collectedCount, 1);

  const dupS = wm.collectLetter(storm.id, 'S', 0);
  assert.equal(Boolean(dupS.invalidWordOrLetter), false);
  assert.equal(dupS.progressChanged, false);
  assert.equal(dupS.wasDuplicate, true);
  assert.equal(dupS.progress?.collectedCount, 1);
  assert.equal(dupS.wordCompletedNow, false);

  // Invalid letter not in word is rejected cleanly
  const badLetter = wm.collectLetter(storm.id, 'Z');
  assert.equal(badLetter.invalidWordOrLetter, true);
  assert.equal(badLetter.progressChanged, false);
  assert.equal(wm.getWordProgress(storm.id).collectedCount, 1);

  // Invalid characterId is rejected cleanly (never silently falls back to catalog[0])
  const badWord = wm.collectLetter('non_existent_secret_snake', 'A');
  assert.equal(badWord.invalidWordOrLetter, true);
  assert.equal(wm.getWordProgress(SECRET_CHARACTER_CATALOG[0].id).collectedCount, 0);
});

test('SecretUnlockSystem 3: words with legitimate repeated letters require exact multiplicity (ANCIENT, TEMPEST, INFINITY, CELESTIAL)', () => {
  const repeatedWordSpecs = SECRET_CHARACTER_CATALOG.filter((c) => {
    const counts = countLetterOccurrences(c.word);
    return Object.values(counts).some((n) => n > 1);
  });
  assert.ok(repeatedWordSpecs.length >= 6, 'Catalog must contain multiple words with repeated letters');

  const infinity = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'INFINITY')!;
  const wm = new WordCollectionManager();
  wm.setActiveObjective(infinity.id);

  // INFINITY has 3 'I's (slots 0, 3, 5) and 2 'N's (slots 1, 4)
  const i1 = wm.collectLetter(infinity.id, 'I');
  const i2 = wm.collectLetter(infinity.id, 'I');
  const i3 = wm.collectLetter(infinity.id, 'I');
  const i4 = wm.collectLetter(infinity.id, 'I'); // 4th 'I' must NOT advance

  assert.equal(i1.progressChanged, true);
  assert.equal(i2.progressChanged, true);
  assert.equal(i3.progressChanged, true);
  assert.equal(i4.progressChanged, false);
  assert.equal(i4.wasDuplicate, true);
  assert.equal(wm.getWordProgress(infinity.id).collectedCount, 3);
  assert.equal(wm.getWordProgress(infinity.id).completed, false);

  // Collect remaining letters: N, F, N, T, Y
  for (const ch of ['N', 'F', 'N', 'T']) {
    const r = wm.collectLetter(infinity.id, ch);
    assert.equal(r.progressChanged, true);
    assert.equal(r.wordCompletedNow, false);
  }
  const finalY = wm.collectLetter(infinity.id, 'Y');
  assert.equal(finalY.progressChanged, true);
  assert.equal(finalY.wordCompletedNow, true);
  assert.equal(finalY.wordCompleted, true);
  assert.equal(finalY.unlockedCharacterId, infinity.id);
});

test('SecretUnlockSystem 4 & 5: completing a word unlocks the secret snake immediately and makes it selectable/equippable', () => {
  const wm = new WordCollectionManager();
  const cm = new CustomizationManager();
  const eclipse = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'ECLIPSE')!;
  wm.setActiveObjective(eclipse.id);

  assert.equal(cm.selectSecretCharacter(eclipse.id), false);

  let unlockedId: string | null = null;
  for (let i = 0; i < eclipse.word.length; i++) {
    const out = wm.collectLetter(eclipse.id, eclipse.word[i], i);
    if (out.wordCompletedNow) {
      unlockedId = out.unlockedCharacterId;
      cm.unlockSecretCharacterFromWord(out.characterId);
    }
  }

  assert.equal(unlockedId, eclipse.id);
  assert.ok(cm.getUnlockedCharacters().includes(eclipse.id));
  assert.equal(cm.selectSecretCharacter(eclipse.id), true);
  assert.equal(cm.getSelectedCharacterId(), eclipse.id);
  assert.equal(cm.resolveAppearance().secretCharacter?.id, eclipse.id);
});

test('SecretUnlockSystem 6: unlocked secret snake persists across save/reload cycle', () => {
  const mem = createMemoryStorage();
  const key = 'test_secret_unlock_save';
  const adapter = new LocalStorageAdapter(key, mem);
  const saveMgr = new SaveManager(adapter);

  const wm = new WordCollectionManager();
  const cm = new CustomizationManager();
  const inferno = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'INFERNO')!;
  wm.setActiveObjective(inferno.id);

  for (let i = 0; i < inferno.word.length; i++) {
    const out = wm.collectLetter(inferno.id, inferno.word[i], i);
    if (out.wordCompletedNow) {
      cm.unlockSecretCharacterFromWord(out.characterId);
    }
  }
  cm.selectSecretCharacter(inferno.id);

  saveMgr.save({
    collectedLettersByWord: wm.serialize(),
    unlockedCharacters: cm.getUnlockedCharacters(),
    selectedCharacterId: cm.getSelectedCharacterId(),
  });

  // Simulate full reload from storage
  const reloadedAdapter = new LocalStorageAdapter(key, mem);
  const reloadedData = reloadedAdapter.load();
  const reloadedWm = new WordCollectionManager(reloadedData.collectedLettersByWord);
  const reloadedCm = new CustomizationManager({
    unlockedCharacters: reloadedData.unlockedCharacters,
    selectedCharacterId: reloadedData.selectedCharacterId,
  });

  assert.equal(reloadedWm.getWordProgress(inferno.id).completed, true);
  assert.ok(reloadedCm.getUnlockedCharacters().includes(inferno.id));
  assert.equal(reloadedCm.getSelectedCharacterId(), inferno.id);
});

test('SecretUnlockSystem 7: completed words never spawn letters again and all-completed returns null', () => {
  const wm = new WordCollectionManager();
  const rng = new SeededRandom(42);

  // Complete all except one word
  const remaining = SECRET_CHARACTER_CATALOG[SECRET_CHARACTER_CATALOG.length - 1];
  for (const spec of SECRET_CHARACTER_CATALOG) {
    if (spec.id === remaining.id) continue;
    wm.setActiveObjective(spec.id);
    for (let i = 0; i < spec.word.length; i++) {
      wm.collectLetter(spec.id, spec.word[i], i);
    }
  }
  wm.setActiveObjective(remaining.id);

  for (let attempt = 0; attempt < 25; attempt++) {
    const picked = wm.tryPickSpawnLetter(rng, { registerInFlight: false });
    assert.ok(picked !== null);
    assert.equal(picked!.characterId, remaining.id);
  }

  // Complete the final word
  for (let i = 0; i < remaining.word.length; i++) {
    wm.collectLetter(remaining.id, remaining.word[i], i);
  }

  assert.equal(wm.hasAvailableLettersToSpawn(false), false);
  assert.equal(wm.tryPickSpawnLetter(rng, { registerInFlight: true }), null);
  assert.equal(
    wm.shouldSpawnLetterOnSegment({
      distanceMeters: 1500,
      currentBiome: 'ancient_forest',
      difficultyTier: 3,
      speed: 28,
      segmentsSinceLastLetter: 20,
      metersSinceLastLetter: 900,
      lettersSpawnedInRun: 0,
      rng,
    }),
    false,
  );
});

test('SecretUnlockSystem 8: in-flight spawn tracking prevents duplicate slot spawns on pre-generated segments and releases on recycle', () => {
  const wm = new WordCollectionManager();
  const rng = new SeededRandom(99);

  // Leave only 1 letter remaining across entire catalog
  const target = SECRET_CHARACTER_CATALOG[0];
  for (const spec of SECRET_CHARACTER_CATALOG) {
    wm.setActiveObjective(spec.id);
    for (let i = 0; i < spec.word.length; i++) {
      if (spec.id === target.id && i === spec.word.length - 1) continue;
      wm.collectLetter(spec.id, spec.word[i], i);
    }
  }
  wm.setActiveObjective(target.id);

  const firstSpawn = wm.tryPickSpawnLetter(rng, { registerInFlight: true });
  assert.ok(firstSpawn !== null);
  assert.equal(wm.getInFlightCount(), 1);

  // Attempting to spawn again before collection/recycle MUST return null (no duplicate in-flight slot)
  const secondSpawn = wm.tryPickSpawnLetter(rng, { registerInFlight: true });
  assert.equal(secondSpawn, null);

  // Simulate segment recycling (player missed the letter): slot is released and can spawn again
  wm.releaseSpawnedSlot(firstSpawn!.characterId, firstSpawn!.slotIndex);
  assert.equal(wm.getInFlightCount(), 0);
  const respawned = wm.tryPickSpawnLetter(rng, { registerInFlight: true });
  assert.ok(respawned !== null);
  assert.equal(respawned!.slotIndex, firstSpawn!.slotIndex);
});

test('SecretUnlockSystem 9: multiple incomplete words progress independently without cross-interference', () => {
  const wm = new WordCollectionManager();
  const wA = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'STORM')!;
  const wB = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'TEMPEST')!;
  const wC = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'ANCIENT')!;

  wm.setActiveObjective(wA.id);
  wm.collectLetter(wA.id, 'S', 0);
  wm.setActiveObjective(wB.id);
  wm.collectLetter(wB.id, 'T', 0);
  wm.setActiveObjective(wC.id);
  wm.collectLetter(wC.id, 'N', 1);
  wm.setActiveObjective(wB.id);
  wm.collectLetter(wB.id, 'E', 1);

  assert.equal(wm.getWordProgress(wA.id).collectedCount, 1);
  assert.equal(wm.getWordProgress(wB.id).collectedCount, 2);
  assert.equal(wm.getWordProgress(wC.id).collectedCount, 1);
  assert.equal(wm.getWordProgress(wA.id).completed, false);
  assert.equal(wm.getWordProgress(wB.id).completed, false);
  assert.equal(wm.getWordProgress(wC.id).completed, false);
});

test('SecretUnlockSystem 10 & 11: probabilistic weighted selection is non-fixed and respects distance/cooldown rules', () => {
  const wm = new WordCollectionManager();
  const rng = new SeededRandom(123456);
  const pickedWordIds = new Set<string>();
  const pickedSlotOrder: number[] = [];

  for (let i = 0; i < 40; i++) {
    const pick = wm.tryPickSpawnLetter(rng, {
      currentBiome: i % 2 === 0 ? 'ancient_forest' : 'active_volcano',
      distanceMeters: 500 + i * 100,
      registerInFlight: false,
    });
    assert.ok(pick !== null);
    pickedWordIds.add(pick!.characterId);
    pickedSlotOrder.push(pick!.slotIndex);
  }

  const activeId = wm.getActiveObjectiveSnakeId();
  assert.ok(activeId);
  // Must exclusively serve the active objective while varying slot positions probabilistically
  assert.equal(pickedWordIds.size, 1, 'Exclusive objective binding must emit only the active snake');
  assert.equal(pickedWordIds.has(activeId), true);
  assert.ok(new Set(pickedSlotOrder).size >= 3, 'Should pick diverse missing slot positions');

  // Below firstLetterMinDistanceMeters must never spawn
  wm.onRunStarted(77, false);
  assert.equal(
    wm.shouldSpawnLetterOnSegment({
      distanceMeters: SECRET_LETTER_BALANCE.firstLetterMinDistanceMeters - 20,
      currentBiome: 'ancient_forest',
      difficultyTier: 1,
      speed: 20,
      segmentsSinceLastLetter: 20,
      metersSinceLastLetter: 600,
      lettersSpawnedInRun: 0,
      rng,
    }),
    false,
  );
});

test('SecretUnlockSystem 12: high-speed swept-Z collision reliably collects secret letters without tunneling', () => {
  const cs = new CollisionSystem();
  const target = SECRET_CHARACTER_CATALOG[0];
  const letterItem: CollectibleInstance = {
    id: 'secret_letter_ccd',
    type: CollectibleType.SECRET_LETTER,
    lane: LaneIndex.CENTER,
    x: 0,
    y: 1.2,
    z: -100,
    active: true,
    collected: false,
    letterData: {
      objectiveId: `obj:${target.id}:gen_1`,
      snakeId: target.id,
      characterId: target.id,
      word: target.word,
      letter: target.word[0],
      slotIndex: 0,
      collectibleId: 'secret_letter_ccd',
    },
  };

  // Player jumped from prevPlayerZ = -97 to playerZ = -103 in a single high-speed spike frame
  const playerHitbox = {
    minX: -0.55,
    maxX: 0.55,
    minY: 0,
    maxY: 1.5,
    minZ: -103.6,
    maxZ: -102.4,
  };
  const res = cs.resolve(playerHitbox, -103, [], [letterItem], 0, -97);
  assert.equal(res.collectedItems.length, 1);
  assert.equal(res.collectedItems[0].id, 'secret_letter_ccd');
  assert.equal(cs.getLastCheckCount(), 1);
});

test('SecretUnlockSystem 13: legacy save migration & corrupted save reconciliation auto-unlocks completed words', () => {
  const ancient = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'ANCIENT')!;
  const storm = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'STORM')!;
  const tempest = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'TEMPEST')!;

  // Mix of legacy formats + corrupted data
  const migrated = migrateLegacyWordProgress({
    [ancient.id]: ['A', 'N', 'C', 'I', 'E', 'N', 'T'], // legacy string[] completed
    [storm.id]: [0, 2, 4, 99, -1], // legacy slot indices with out-of-range garbage
    [tempest.id]: { T: 2, E: 1, Z: 9 }, // legacy count-map with invalid letter
    bogus_id: [true, true],
  });

  assert.equal(validateSecretWordProgress(ancient.id, migrated[ancient.id]).isComplete, true);
  assert.equal(validateSecretWordProgress(storm.id, migrated[storm.id]).totalCollected, 3);
  assert.equal(validateSecretWordProgress(tempest.id, migrated[tempest.id]).totalCollected, 3);

  // Completed word missing from unlockedCharacters MUST be reconciled automatically on load/merge
  const reconciled = reconcileSecretCharacterUnlocks(migrated, []);
  assert.ok(reconciled.reconciledUnlockedIds.includes(ancient.id));
  assert.ok(reconciled.newlyUnlockedIds.includes(ancient.id));

  // Verify LocalStorageAdapter.load() reconciles completed-but-locked legacy save automatically
  const mem = createMemoryStorage();
  const legacyKey = 'serpent_rush_legacy_test';
  mem.setItem(
    legacyKey,
    JSON.stringify({
      version: 2,
      collectedLettersByWord: {
        [ancient.id]: ['A', 'N', 'C', 'I', 'E', 'N', 'T'],
      },
      unlockedCharacters: [],
    }),
  );
  const loaded = new LocalStorageAdapter(legacyKey, mem).load();
  assert.ok(loaded.unlockedCharacters.includes(ancient.id));
});

test('SecretUnlockSystem 14: DEV diagnostics report accurately reflects required/collected/missing/unlocked states', () => {
  const wm = new WordCollectionManager();
  const storm = SECRET_CHARACTER_CATALOG.find((c) => c.word === 'STORM')!;
  wm.setActiveObjective(storm.id);
  wm.collectLetter(storm.id, 'S', 0);
  wm.collectLetter(storm.id, 'T', 1);

  const report = buildSecretWordDiagnosticsReport(wm.serialize(), []);
  assert.equal(report.length, SECRET_CHARACTER_CATALOG.length);
  const stormDiag = report.find((d) => d.characterId === storm.id)!;
  assert.equal(stormDiag.totalRequired, 5);
  assert.equal(stormDiag.totalCollected, 2);
  assert.deepEqual(stormDiag.missingCounts, { O: 1, R: 1, M: 1 });
  assert.equal(stormDiag.unlocked, false);
  assert.ok(stormDiag.incompleteReason !== null && stormDiag.incompleteReason.length > 0);
});
