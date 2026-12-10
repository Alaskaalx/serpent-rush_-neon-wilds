import {
  SECRET_CHARACTER_CATALOG,
  type SecretWordCharacterSpec,
} from '../config/customizationConfig';

export type LetterCountMap = Record<string, number>;

export interface SecretWordValidationResult {
  readonly wordId: string;
  readonly characterId: string;
  readonly word: string;
  readonly requiredCounts: LetterCountMap;
  readonly collectedCounts: LetterCountMap;
  readonly missingCounts: LetterCountMap;
  readonly collectedSlots: readonly boolean[];
  readonly missingSlotIndices: readonly number[];
  readonly totalRequired: number;
  readonly totalCollected: number;
  readonly isValidWord: boolean;
  readonly isComplete: boolean;
  readonly canUnlockNow: boolean;
  readonly incompleteReason: string | null;
}

export interface SecretWordDiagnosticEntry {
  readonly wordId: string;
  readonly characterId: string;
  readonly characterName: string;
  readonly word: string;
  readonly requiredCounts: LetterCountMap;
  readonly collectedCounts: LetterCountMap;
  readonly missingCounts: LetterCountMap;
  readonly inFlightSlotIndices: readonly number[];
  readonly totalRequired: number;
  readonly totalCollected: number;
  readonly completed: boolean;
  readonly unlocked: boolean;
  readonly incompleteReason: string | null;
}

export interface SecretUnlockReconciliationResult {
  readonly reconciledUnlockedIds: string[];
  readonly newlyUnlockedIds: string[];
}

export interface CatalogIntegrityReport {
  readonly valid: boolean;
  readonly checkedCount: number;
  readonly errors: readonly string[];
}

const CATALOG_BY_ID = new Map<string, SecretWordCharacterSpec>(
  SECRET_CHARACTER_CATALOG.map((spec) => [spec.id, spec]),
);

const CATALOG_BY_WORD = new Map<string, SecretWordCharacterSpec>(
  SECRET_CHARACTER_CATALOG.map((spec) => [spec.word.toUpperCase(), spec]),
);

const VALID_WORD_REGEX = /^[A-Z]{2,}$/;

export function normalizeSecretLetter(raw: string): string {
  return raw.trim().toUpperCase();
}

export function validateCatalogIntegrity(
  catalog: readonly SecretWordCharacterSpec[] = SECRET_CHARACTER_CATALOG,
): CatalogIntegrityReport {
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const seenWords = new Set<string>();

  for (let i = 0; i < catalog.length; i++) {
    const spec = catalog[i];
    const id = typeof spec.id === 'string' ? spec.id.trim() : '';
    const name = typeof spec.name === 'string' ? spec.name.trim() : '';
    const word = typeof spec.word === 'string' ? spec.word.trim().toUpperCase() : '';

    if (!id) {
      errors.push(`Entry #${i} has empty snake ID.`);
    } else if (seenIds.has(id)) {
      errors.push(`Duplicate snake ID detected: "${id}".`);
    } else {
      seenIds.add(id);
    }

    if (!name) {
      errors.push(`Snake "${id || `#${i}`}" has empty display name.`);
    }

    if (!VALID_WORD_REGEX.test(word)) {
      errors.push(`Snake "${id || `#${i}`}" has invalid secret word "${spec.word}".`);
    } else if (seenWords.has(word)) {
      errors.push(`Duplicate secret word "${word}" assigned to snake "${id}".`);
    } else {
      seenWords.add(word);
    }
  }

  return {
    valid: errors.length === 0,
    checkedCount: catalog.length,
    errors,
  };
}

export function countLetterOccurrences(word: string): LetterCountMap {
  const counts: LetterCountMap = {};
  const normalized = word.trim().toUpperCase();
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    counts[ch] = (counts[ch] ?? 0) + 1;
  }
  return counts;
}

export function getSecretCharacterSpecById(
  characterId: string,
  catalog: readonly SecretWordCharacterSpec[] = SECRET_CHARACTER_CATALOG,
): SecretWordCharacterSpec | null {
  if (catalog === SECRET_CHARACTER_CATALOG) {
    return CATALOG_BY_ID.get(characterId) ?? null;
  }
  return catalog.find((c) => c.id === characterId) ?? null;
}

export function getSecretCharacterSpecByWord(
  word: string,
  catalog: readonly SecretWordCharacterSpec[] = SECRET_CHARACTER_CATALOG,
): SecretWordCharacterSpec | null {
  const normalized = word.trim().toUpperCase();
  if (catalog === SECRET_CHARACTER_CATALOG) {
    return CATALOG_BY_WORD.get(normalized) ?? null;
  }
  return catalog.find((c) => c.word.toUpperCase() === normalized) ?? null;
}

/**
 * Safely migrates persisted secret-word progress from current or legacy formats:
 * - Current format: `Record<characterId, boolean[]>`
 * - Legacy letter-array format: `Record<characterId | word, string[]>` (e.g. `['A', 'N', 'N']`)
 * - Legacy index-array format: `Record<characterId | word, number[]>` (e.g. `[0, 2, 4]`)
 * - Legacy count-map format: `Record<characterId | word, Record<string, number>>`
 * - Corrupt / truncated / over-length / unknown entries are cleanly ignored without crashing
 *   or corrupting other valid words.
 */
export function migrateLegacyWordProgress(
  raw: unknown,
  fallback?: Record<string, readonly boolean[]>,
  catalog: readonly SecretWordCharacterSpec[] = SECRET_CHARACTER_CATALOG,
): Record<string, boolean[]> {
  const byId =
    catalog === SECRET_CHARACTER_CATALOG
      ? CATALOG_BY_ID
      : new Map<string, SecretWordCharacterSpec>(catalog.map((s) => [s.id, s]));
  const byWord =
    catalog === SECRET_CHARACTER_CATALOG
      ? CATALOG_BY_WORD
      : new Map<string, SecretWordCharacterSpec>(catalog.map((s) => [s.word.toUpperCase(), s]));

  const out: Record<string, boolean[]> = {};
  for (const spec of catalog) {
    out[spec.id] = new Array<boolean>(spec.word.length).fill(false);
    const fb = fallback?.[spec.id];
    if (Array.isArray(fb)) {
      for (let i = 0; i < spec.word.length; i++) {
        out[spec.id][i] = fb[i] === true;
      }
    }
  }

  if (typeof raw !== 'object' || raw === null) {
    return out;
  }

  const record = raw as Record<string, unknown>;
  for (const [key, value] of Object.entries(record)) {
    const spec =
      byId.get(key) ??
      byWord.get(key.trim().toUpperCase()) ??
      null;
    if (!spec) continue;

    const slots = out[spec.id];
    const word = spec.word.toUpperCase();

    if (Array.isArray(value)) {
      if (value.length === 0) continue;

      const allBooleans = value.every((v) => typeof v === 'boolean');
      if (allBooleans) {
        for (let i = 0; i < word.length; i++) {
          if (value[i] === true) {
            slots[i] = true;
          }
        }
        continue;
      }

      // Legacy array of collected letter strings, e.g. ['I', 'N', 'I']
      if (value.some((v) => typeof v === 'string')) {
        for (const item of value) {
          if (typeof item !== 'string') continue;
          const letter = normalizeSecretLetter(item);
          if (letter.length !== 1) continue;
          for (let i = 0; i < word.length; i++) {
            if (word[i] === letter && !slots[i]) {
              slots[i] = true;
              break;
            }
          }
        }
        continue;
      }

      // Legacy array of numeric slot indices, e.g. [0, 3, 5]
      if (value.some((v) => typeof v === 'number')) {
        for (const item of value) {
          if (
            typeof item === 'number' &&
            Number.isInteger(item) &&
            item >= 0 &&
            item < word.length
          ) {
            slots[item] = true;
          }
        }
        continue;
      }
    } else if (typeof value === 'object' && value !== null) {
      // Legacy letter occurrence count map: { A: 1, N: 2 }
      const countObj = value as Record<string, unknown>;
      for (const [rawLetter, rawCount] of Object.entries(countObj)) {
        const letter = normalizeSecretLetter(rawLetter);
        if (letter.length !== 1) continue;
        if (typeof rawCount !== 'number' || !Number.isFinite(rawCount) || rawCount <= 0) continue;
        let remaining = Math.floor(rawCount);
        for (let i = 0; i < word.length && remaining > 0; i++) {
          if (word[i] === letter && !slots[i]) {
            slots[i] = true;
            remaining -= 1;
          }
        }
      }
    }
  }

  return out;
}

/**
 * Centralized word validation service.
 * Explicitly verifies:
 * 1. Word ID & character spec exist in the official catalog.
 * 2. Exact required letter occurrences (including legitimate repeated letters such as
 *    ANCIENT [2x N], TEMPEST [2x T, 2x E], INFINITY [3x I, 2x N]).
 * 3. Exact collected letter occurrences without allowing over-counting or duplication.
 * 4. Completion status and single-time unlock eligibility.
 */
export function validateSecretWordProgress(
  characterId: string,
  rawSlots: readonly boolean[] | undefined,
  unlockedCharacterIds: readonly string[] = [],
  catalog: readonly SecretWordCharacterSpec[] = SECRET_CHARACTER_CATALOG,
): SecretWordValidationResult {
  const spec = getSecretCharacterSpecById(characterId, catalog);
  if (!spec) {
    return {
      wordId: characterId,
      characterId,
      word: '',
      requiredCounts: {},
      collectedCounts: {},
      missingCounts: {},
      collectedSlots: [],
      missingSlotIndices: [],
      totalRequired: 0,
      totalCollected: 0,
      isValidWord: false,
      isComplete: false,
      canUnlockNow: false,
      incompleteReason: 'UNKNOWN_WORD_ID',
    };
  }

  const word = spec.word.toUpperCase();
  const requiredCounts = countLetterOccurrences(word);
  const collectedCounts: LetterCountMap = {};
  const collectedSlots: boolean[] = new Array<boolean>(word.length).fill(false);
  const missingSlotIndices: number[] = [];

  for (let i = 0; i < word.length; i++) {
    const ch = word[i];
    const filled = Array.isArray(rawSlots) && rawSlots[i] === true;
    collectedSlots[i] = filled;
    if (filled) {
      collectedCounts[ch] = (collectedCounts[ch] ?? 0) + 1;
    } else {
      missingSlotIndices.push(i);
    }
  }

  const missingCounts: LetterCountMap = {};
  let totalCollected = 0;
  let allOccurrencesMet = true;

  for (const [letter, requiredQty] of Object.entries(requiredCounts)) {
    const haveQty = Math.min(requiredQty, collectedCounts[letter] ?? 0);
    totalCollected += haveQty;
    const missingQty = requiredQty - haveQty;
    if (missingQty > 0) {
      missingCounts[letter] = missingQty;
      allOccurrencesMet = false;
    }
  }

  const isComplete =
    word.length > 0 &&
    allOccurrencesMet &&
    missingSlotIndices.length === 0 &&
    totalCollected === word.length;

  const alreadyUnlocked = unlockedCharacterIds.includes(spec.id);
  const canUnlockNow = isComplete && !alreadyUnlocked;

  let incompleteReason: string | null = null;
  if (!isComplete) {
    if (totalCollected === 0) {
      incompleteReason = 'NOT_STARTED';
    } else {
      const missingSummary = Object.entries(missingCounts)
        .map(([ch, qty]) => (qty > 1 ? `${ch}x${qty}` : ch))
        .join(', ');
      incompleteReason = `MISSING_LETTERS: ${missingSummary}`;
    }
  } else if (!alreadyUnlocked) {
    incompleteReason = 'COMPLETED_PENDING_UNLOCK_SYNC';
  }

  return {
    wordId: spec.id,
    characterId: spec.id,
    word,
    requiredCounts,
    collectedCounts,
    missingCounts,
    collectedSlots,
    missingSlotIndices,
    totalRequired: word.length,
    totalCollected,
    isValidWord: true,
    isComplete,
    canUnlockNow,
    incompleteReason,
  };
}

/**
 * Atomically reconciles completed secret words with the unlocked secret characters list.
 * Guarantees that any word whose required letter occurrences are 100% collected is ALWAYS
 * present in `unlockedCharacterIds` (fixing legacy or interrupted saves) and never duplicated.
 */
export function reconcileSecretCharacterUnlocks(
  collectedLettersByWord: Record<string, readonly boolean[]>,
  unlockedCharacterIds: readonly string[],
  catalog: readonly SecretWordCharacterSpec[] = SECRET_CHARACTER_CATALOG,
): SecretUnlockReconciliationResult {
  const validAllowedIds = new Set(catalog.map((c) => c.id));
  const unlockedSet = new Set<string>();
  for (const id of unlockedCharacterIds) {
    if (typeof id === 'string' && validAllowedIds.has(id)) {
      unlockedSet.add(id);
    }
  }

  const newlyUnlockedIds: string[] = [];
  for (const spec of catalog) {
    const validation = validateSecretWordProgress(
      spec.id,
      collectedLettersByWord[spec.id],
      Array.from(unlockedSet),
      catalog,
    );
    if (validation.isComplete && !unlockedSet.has(spec.id)) {
      unlockedSet.add(spec.id);
      newlyUnlockedIds.push(spec.id);
    }
  }

  return {
    reconciledUnlockedIds: Array.from(unlockedSet),
    newlyUnlockedIds,
  };
}

/**
 * Generates a structured DEV-only diagnostic report of every secret word.
 * Never exposed to normal player UI to preserve secret discovery.
 */
export function buildSecretWordDiagnosticsReport(
  collectedLettersByWord: Record<string, readonly boolean[]>,
  unlockedCharacterIds: readonly string[],
  inFlightSlotKeys: ReadonlySet<string> = new Set(),
  catalog: readonly SecretWordCharacterSpec[] = SECRET_CHARACTER_CATALOG,
): SecretWordDiagnosticEntry[] {
  return catalog.map((spec) => {
    const validation = validateSecretWordProgress(
      spec.id,
      collectedLettersByWord[spec.id],
      unlockedCharacterIds,
      catalog,
    );
    const inFlightSlotIndices: number[] = [];
    for (let i = 0; i < spec.word.length; i++) {
      if (inFlightSlotKeys.has(`${spec.id}:${i}`)) {
        inFlightSlotIndices.push(i);
      }
    }
    return {
      wordId: spec.id,
      characterId: spec.id,
      characterName: spec.name,
      word: spec.word,
      requiredCounts: validation.requiredCounts,
      collectedCounts: validation.collectedCounts,
      missingCounts: validation.missingCounts,
      inFlightSlotIndices,
      totalRequired: validation.totalRequired,
      totalCollected: validation.totalCollected,
      completed: validation.isComplete,
      unlocked: unlockedCharacterIds.includes(spec.id),
      incompleteReason: validation.incompleteReason,
    };
  });
}
