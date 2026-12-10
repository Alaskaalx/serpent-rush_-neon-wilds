import { ECONOMY_BALANCE, SECRET_LETTER_BALANCE } from '../config/balanceConfig';
import {
  SECRET_CHARACTER_CATALOG,
  type SecretWordCharacterSpec,
} from '../config/customizationConfig';
import type { EnvironmentThemeId } from '../environments/themes/environmentCatalog';
import type { CollectibleInstance, SecretLetterMetadata } from '../game/Collectible';
import type { SeededRandom } from '../utils/random';
import {
  buildSecretWordDiagnosticsReport,
  getSecretCharacterSpecById,
  migrateLegacyWordProgress,
  normalizeSecretLetter,
  reconcileSecretCharacterUnlocks,
  validateSecretWordProgress,
  type LetterCountMap,
  type SecretWordDiagnosticEntry,
  type SecretWordValidationResult,
} from './SecretWordValidator';

export interface ActiveSecretObjective {
  readonly objectiveId: string;
  readonly generation: number;
  readonly snakeId: string;
  readonly characterId: string;
  readonly snakeName: string;
  readonly word: string;
  readonly requiredCounts: LetterCountMap;
  readonly collectedCounts: LetterCountMap;
  readonly missingCounts: LetterCountMap;
  readonly missingLetters: readonly string[];
  readonly collectedCount: number;
  readonly totalLetters: number;
  readonly completed: boolean;
  readonly unlocked: boolean;
}

export interface ObjectiveSwitchResult {
  readonly changed: boolean;
  readonly previousObjectiveId: string | null;
  readonly previousSnakeId: string | null;
  readonly activeObjective: ActiveSecretObjective | null;
  readonly rejectionReason: string | null;
}

export interface WordProgressSnapshot {
  readonly character: SecretWordCharacterSpec;
  readonly snakeId: string;
  readonly objectiveId: string | null;
  readonly isActiveObjective: boolean;
  readonly word: string;
  /** Masked slots shown in UI: collected letters or `null` for undiscovered runes (no spoilers) */
  readonly maskedSlots: readonly (string | null)[];
  readonly maskedDisplay: string;
  readonly collectedSlots: readonly boolean[];
  readonly collectedCount: number;
  readonly totalLetters: number;
  readonly completed: boolean;
  /** True while word is incomplete so character identity/name/lore stays hidden */
  readonly isIdentityHidden: boolean;
  /** Revealed full word ONLY after completion */
  readonly revealedWord: string | null;
  readonly displayName: string;
  readonly displayTitle: string;
  readonly displayRewardText: string;
  /** Opaque discovery code shown before unlock (e.g. "SIG-01") */
  readonly archiveCode: string;
  readonly requiredLetterCounts: LetterCountMap;
  readonly collectedLetterCounts: LetterCountMap;
  readonly missingLetterCounts: LetterCountMap;
}

export interface LetterPickupOutcome {
  readonly characterId: string;
  readonly snakeId: string;
  readonly objectiveId: string | null;
  readonly letter: string;
  readonly slotIndex: number;
  readonly wasDuplicate: boolean;
  readonly progressChanged: boolean;
  readonly invalidWordOrLetter?: boolean;
  readonly objectiveMismatch?: boolean;
  readonly rejectionReason?: string | null;
  readonly wordCompletedNow: boolean;
  readonly wordCompleted: boolean;
  readonly unlockedCharacterId: string | null;
  readonly rewardCrystals: number;
  readonly progress: WordProgressSnapshot | null;
}

export interface LetterCollectionValidationContext {
  readonly objectiveId?: string;
  readonly snakeId?: string;
  readonly collectibleId?: string;
}

export interface LetterSpawnContext {
  readonly currentBiome?: EnvironmentThemeId;
  readonly distanceMeters?: number;
  readonly streak?: number;
  readonly registerInFlight?: boolean;
  readonly nowMs?: number;
  readonly expectedObjectiveId?: string;
  readonly expectedSnakeId?: string;
  readonly collectibleId?: string;
}

export interface LetterSpawnEligibilityContext {
  readonly distanceMeters: number;
  readonly currentBiome: EnvironmentThemeId;
  readonly difficultyTier: number;
  readonly speed: number;
  readonly segmentsSinceLastLetter: number;
  readonly metersSinceLastLetter: number;
  readonly lettersSpawnedInRun: number;
  readonly rng: SeededRandom;
  readonly nowMs?: number;
  readonly expectedObjectiveId?: string;
  readonly expectedSnakeId?: string;
}

export interface WordCrossRunState {
  readonly runsSinceLastLetter: number;
  readonly lastSpawnedWordId: string | null;
  readonly lastSpawnedLetter: string | null;
  readonly lastLetterTimestampMs: number;
  readonly activeObjectiveSnakeId?: string | null;
  readonly recentSpawnedWordIds?: readonly string[];
  readonly recentSpawnedLetters?: readonly string[];
  readonly letterSpawnCounts?: Readonly<Record<string, number>>;
  readonly wordSpawnCounts?: Readonly<Record<string, number>>;
}

export interface SecretLetterDevTraceEntry {
  readonly timestampMs: number;
  readonly kind: 'SPAWN' | 'COLLECT' | 'OBJECTIVE_SWITCH';
  readonly activeSnakeId: string | null;
  readonly activeSnakeName: string | null;
  readonly objectiveId: string | null;
  readonly word: string | null;
  readonly pendingLetters: readonly string[];
  readonly selectedLetter: string | null;
  readonly letterSnakeId: string | null;
  readonly characterId: string;
  readonly letter: string;
  readonly slotIndex: number;
  readonly collectibleId?: string;
  readonly eventId?: string;
  readonly validationResult: 'ALLOWED' | 'REJECTED' | 'BLOCKED';
  readonly rejectionReason: string | null;
  readonly contributedToProgress: boolean;
  readonly reason: string;
}

const MAX_RECENT_WORDS = 6;
const MAX_RECENT_LETTERS = 10;
const MAX_PROCESSED_EVENT_IDS = 256;
const MAX_DEV_TRACE_ENTRIES = 120;

function isDevMode(): boolean {
  try {
    return Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);
  } catch (err) {
    void err;
    return false;
  }
}

function makeSlotKey(characterId: string, slotIndex: number): string {
  return `${characterId}:${slotIndex}`;
}

interface ActiveLetterCandidate {
  readonly letter: string;
  readonly availableSlotIndices: readonly number[];
  readonly missingCopies: number;
}

export class WordCollectionManager {
  private readonly catalog: readonly SecretWordCharacterSpec[];
  private readonly catalogById = new Map<string, SecretWordCharacterSpec>();
  private readonly progressByCharacter = new Map<string, boolean[]>();
  /**
   * Tracks `(snakeId, slotIndex)` currently spawned on active upcoming track segments
   * for the active objective so the generator never emits duplicate copies of the exact
   * same missing slot before the player reaches or passes it.
   */
  private readonly inFlightSlots = new Set<string>();
  /** Tracks active in-flight letter characters for the active objective. */
  private readonly inFlightLetterCounts = new Map<string, number>();
  /** Idempotency set of already-processed collectible/event IDs so duplicate collisions cannot double-count. */
  private readonly processedEventIds = new Set<string>();
  private readonly processedEventQueue: string[] = [];
  private readonly letterSpawnCounts = new Map<string, number>();
  private readonly wordSpawnCounts = new Map<string, number>();
  private readonly devTrace: SecretLetterDevTraceEntry[] = [];
  private recentSpawnedWords: string[] = [];
  private recentSpawnedLetters: string[] = [];
  private runsSinceLastLetter = 2;
  private lastSpawnedWordId: string | null = null;
  private lastSpawnedLetter: string | null = null;
  private lastLetterTimestampMs = 0;
  private currentRunSeed = 0;

  /**
   * Single authoritative reference for the active secret snake objective.
   * Both UI (HUD / SecretWordsModal) and the letter generator read exclusively from this reference.
   */
  private activeObjectiveSnakeId: string | null = null;
  private activeObjectiveGeneration = 0;
  private activeObjectiveId: string | null = null;
  private cachedActiveTargetWord: WordProgressSnapshot | null = null;
  private diagnosticsEnabled: boolean;

  constructor(
    initialProgress?: unknown,
    crossRunState?: Partial<WordCrossRunState>,
    catalog: readonly SecretWordCharacterSpec[] = SECRET_CHARACTER_CATALOG,
  ) {
    this.catalog = catalog;
    for (const char of this.catalog) {
      this.catalogById.set(char.id, char);
    }
    this.diagnosticsEnabled = isDevMode();

    const migrated = migrateLegacyWordProgress(initialProgress, undefined, this.catalog);
    for (const char of this.catalog) {
      this.progressByCharacter.set(char.id, [...(migrated[char.id] ?? [])]);
    }

    if (crossRunState) {
      if (
        typeof crossRunState.runsSinceLastLetter === 'number' &&
        Number.isFinite(crossRunState.runsSinceLastLetter) &&
        crossRunState.runsSinceLastLetter >= 0
      ) {
        this.runsSinceLastLetter = Math.floor(crossRunState.runsSinceLastLetter);
      }
      this.lastSpawnedWordId =
        typeof crossRunState.lastSpawnedWordId === 'string' &&
        this.catalogById.has(crossRunState.lastSpawnedWordId)
          ? crossRunState.lastSpawnedWordId
          : null;
      this.lastSpawnedLetter =
        typeof crossRunState.lastSpawnedLetter === 'string' &&
        crossRunState.lastSpawnedLetter.length === 1
          ? normalizeSecretLetter(crossRunState.lastSpawnedLetter)
          : null;
      if (
        typeof crossRunState.lastLetterTimestampMs === 'number' &&
        Number.isFinite(crossRunState.lastLetterTimestampMs) &&
        crossRunState.lastLetterTimestampMs >= 0
      ) {
        this.lastLetterTimestampMs = Math.floor(crossRunState.lastLetterTimestampMs);
      }

      if (Array.isArray(crossRunState.recentSpawnedWordIds)) {
        this.recentSpawnedWords = crossRunState.recentSpawnedWordIds
          .filter((id): id is string => typeof id === 'string' && this.catalogById.has(id))
          .slice(0, MAX_RECENT_WORDS);
      } else if (this.lastSpawnedWordId) {
        this.recentSpawnedWords = [this.lastSpawnedWordId];
      }

      if (Array.isArray(crossRunState.recentSpawnedLetters)) {
        this.recentSpawnedLetters = crossRunState.recentSpawnedLetters
          .map((ch) => (typeof ch === 'string' ? normalizeSecretLetter(ch) : ''))
          .filter((ch) => ch.length === 1)
          .slice(0, MAX_RECENT_LETTERS);
      } else if (this.lastSpawnedLetter) {
        this.recentSpawnedLetters = [this.lastSpawnedLetter];
      }

      if (crossRunState.letterSpawnCounts && typeof crossRunState.letterSpawnCounts === 'object') {
        for (const [key, val] of Object.entries(crossRunState.letterSpawnCounts)) {
          const ch = normalizeSecretLetter(key);
          if (ch.length === 1 && typeof val === 'number' && Number.isFinite(val) && val > 0) {
            this.letterSpawnCounts.set(ch, Math.floor(val));
          }
        }
      }

      if (crossRunState.wordSpawnCounts && typeof crossRunState.wordSpawnCounts === 'object') {
        for (const [id, val] of Object.entries(crossRunState.wordSpawnCounts)) {
          if (
            this.catalogById.has(id) &&
            typeof val === 'number' &&
            Number.isFinite(val) &&
            val > 0
          ) {
            this.wordSpawnCounts.set(id, Math.floor(val));
          }
        }
      }
    }

    // Resolve initial authoritative active objective:
    // 1. Persisted activeObjectiveSnakeId (only if present in catalog and still incomplete)
    // 2. Otherwise first incomplete snake with existing progress, or first incomplete snake in catalog
    // 3. Otherwise null (all snakes already completed)
    const persistedTarget =
      crossRunState && typeof crossRunState.activeObjectiveSnakeId === 'string'
        ? crossRunState.activeObjectiveSnakeId
        : null;
    if (
      persistedTarget &&
      this.catalogById.has(persistedTarget) &&
      !this.validateWord(persistedTarget).isComplete
    ) {
      this.assignActiveObjectiveInternal(persistedTarget);
    } else if (crossRunState && crossRunState.activeObjectiveSnakeId === null) {
      // Explicit null in crossRunState leaves active objective cleared only if all are complete;
      // otherwise pick default incomplete objective so normal gameplay always has a valid target.
      const fallback = this.resolveDefaultIncompleteSnakeId();
      if (fallback) {
        this.assignActiveObjectiveInternal(fallback);
      }
    } else {
      const fallback = this.resolveDefaultIncompleteSnakeId();
      if (fallback) {
        this.assignActiveObjectiveInternal(fallback);
      }
    }
  }

  private resolveDefaultIncompleteSnakeId(): string | null {
    // Prefer an incomplete snake that already has partial progress (highest collected count first)
    let bestInProgressId: string | null = null;
    let bestCollectedCount = 0;
    let firstIncompleteId: string | null = null;

    for (const char of this.catalog) {
      const val = this.validateWord(char.id);
      if (val.isComplete) continue;
      if (firstIncompleteId === null) {
        firstIncompleteId = char.id;
      }
      if (val.totalCollected > bestCollectedCount) {
        bestCollectedCount = val.totalCollected;
        bestInProgressId = char.id;
      }
    }

    return bestInProgressId ?? firstIncompleteId;
  }

  private assignActiveObjectiveInternal(snakeId: string | null): void {
    this.activeObjectiveGeneration += 1;
    this.activeObjectiveSnakeId = snakeId;
    this.activeObjectiveId =
      snakeId !== null ? `obj:${snakeId}:gen_${this.activeObjectiveGeneration}` : null;
    this.cachedActiveTargetWord = null;
  }

  private getPendingLettersForSnake(snakeId: string | null): string[] {
    if (!snakeId || !this.catalogById.has(snakeId)) return [];
    const validation = this.validateWord(snakeId);
    const out: string[] = [];
    for (const [letter, qty] of Object.entries(validation.missingCounts)) {
      for (let i = 0; i < qty; i++) {
        out.push(letter);
      }
    }
    return out;
  }

  private pushDevTrace(entry: SecretLetterDevTraceEntry): void {
    if (!this.diagnosticsEnabled) return;
    this.devTrace.push(entry);
    if (this.devTrace.length > MAX_DEV_TRACE_ENTRIES) {
      this.devTrace.shift();
    }
  }

  /**
   * Enables/disables diagnostic tracing (off by default in production builds; enabled in DEV or unit tests).
   */
  setDiagnosticsEnabled(enabled: boolean): void {
    this.diagnosticsEnabled = enabled;
    if (!enabled) {
      this.devTrace.length = 0;
    }
  }

  isDiagnosticsEnabled(): boolean {
    return this.diagnosticsEnabled;
  }

  getDevDiagnosticsTrace(): readonly SecretLetterDevTraceEntry[] {
    if (!this.diagnosticsEnabled) return [];
    return this.devTrace;
  }

  clearDevDiagnosticsTrace(): void {
    this.devTrace.length = 0;
  }

  private recordProcessedEventId(eventId: string): void {
    if (this.processedEventIds.has(eventId)) return;
    this.processedEventIds.add(eventId);
    this.processedEventQueue.push(eventId);
    if (this.processedEventQueue.length > MAX_PROCESSED_EVENT_IDS) {
      const oldest = this.processedEventQueue.shift();
      if (oldest) {
        this.processedEventIds.delete(oldest);
      }
    }
  }

  /**
   * Returns the single authoritative active secret snake objective (or null if none is active).
   */
  getActiveObjective(): ActiveSecretObjective | null {
    if (!this.activeObjectiveSnakeId || !this.activeObjectiveId) {
      return null;
    }
    const spec = this.catalogById.get(this.activeObjectiveSnakeId);
    if (!spec) {
      return null;
    }
    const validation = this.validateWord(spec.id);
    const missingLetters: string[] = [];
    for (const [ch, qty] of Object.entries(validation.missingCounts)) {
      for (let i = 0; i < qty; i++) {
        missingLetters.push(ch);
      }
    }
    return {
      objectiveId: this.activeObjectiveId,
      generation: this.activeObjectiveGeneration,
      snakeId: spec.id,
      characterId: spec.id,
      snakeName: spec.name,
      word: validation.word,
      requiredCounts: validation.requiredCounts,
      collectedCounts: validation.collectedCounts,
      missingCounts: validation.missingCounts,
      missingLetters,
      collectedCount: validation.totalCollected,
      totalLetters: validation.totalRequired,
      completed: validation.isComplete,
      unlocked: validation.isComplete,
    };
  }

  getActiveObjectiveId(): string | null {
    return this.activeObjectiveId;
  }

  getActiveObjectiveSnakeId(): string | null {
    return this.activeObjectiveSnakeId;
  }

  /**
   * Validates whether an objective token captured earlier (e.g. by a timer or async spawn callback)
   * still matches the current active objective.
   */
  isObjectiveTokenValid(objectiveId: string, snakeId?: string): boolean {
    if (!this.activeObjectiveId || !this.activeObjectiveSnakeId) return false;
    if (objectiveId !== this.activeObjectiveId) return false;
    if (snakeId !== undefined && snakeId !== this.activeObjectiveSnakeId) return false;
    const activeValidation = this.validateWord(this.activeObjectiveSnakeId);
    return activeValidation.isValidWord && !activeValidation.isComplete;
  }

  /**
   * Creates a closure guard bound to the current active objective generation.
   * Any delayed callback invoking this guard after an objective switch or completion will receive `false`.
   */
  createObjectiveSpawnGuard(): () => boolean {
    const capturedObjectiveId = this.activeObjectiveId;
    const capturedSnakeId = this.activeObjectiveSnakeId;
    return () => {
      if (!capturedObjectiveId || !capturedSnakeId) return false;
      return this.isObjectiveTokenValid(capturedObjectiveId, capturedSnakeId);
    };
  }

  /**
   * Explicitly switches the active secret snake objective by its real catalog ID.
   * - Rejects unknown/unavailable/removed snake IDs and already-completed snakes.
   * - Invalidates all previous objective tokens, in-flight spawn queues, and temporary recency state.
   * - Preserves 100% of independent saved progress for every snake without cross-contamination.
   */
  setActiveObjective(snakeId: string | null): ObjectiveSwitchResult {
    const previousObjectiveId = this.activeObjectiveId;
    const previousSnakeId = this.activeObjectiveSnakeId;
    const nowMs = Date.now();

    if (snakeId === null) {
      this.clearInFlightSpawns();
      this.recentSpawnedLetters = [];
      this.lastSpawnedLetter = null;
      this.assignActiveObjectiveInternal(null);
      this.pushDevTrace({
        timestampMs: nowMs,
        kind: 'OBJECTIVE_SWITCH',
        activeSnakeId: null,
        activeSnakeName: null,
        objectiveId: null,
        word: null,
        pendingLetters: [],
        selectedLetter: null,
        letterSnakeId: null,
        characterId: '',
        letter: '',
        slotIndex: -1,
        validationResult: 'ALLOWED',
        rejectionReason: null,
        contributedToProgress: false,
        reason: 'cleared_active_objective',
      });
      return {
        changed: previousSnakeId !== null || previousObjectiveId !== null,
        previousObjectiveId,
        previousSnakeId,
        activeObjective: null,
        rejectionReason: null,
      };
    }

    const spec = this.catalogById.get(snakeId);
    if (!spec) {
      this.pushDevTrace({
        timestampMs: nowMs,
        kind: 'OBJECTIVE_SWITCH',
        activeSnakeId: this.activeObjectiveSnakeId,
        activeSnakeName: this.activeObjectiveSnakeId
          ? (this.catalogById.get(this.activeObjectiveSnakeId)?.name ?? null)
          : null,
        objectiveId: this.activeObjectiveId,
        word: this.activeObjectiveSnakeId
          ? (this.catalogById.get(this.activeObjectiveSnakeId)?.word ?? null)
          : null,
        pendingLetters: this.getPendingLettersForSnake(this.activeObjectiveSnakeId),
        selectedLetter: null,
        letterSnakeId: snakeId,
        characterId: snakeId,
        letter: '',
        slotIndex: -1,
        validationResult: 'REJECTED',
        rejectionReason: 'UNAVAILABLE_SNAKE_ID',
        contributedToProgress: false,
        reason: 'unavailable_snake_id',
      });
      return {
        changed: false,
        previousObjectiveId,
        previousSnakeId,
        activeObjective: this.getActiveObjective(),
        rejectionReason: 'UNAVAILABLE_SNAKE_ID',
      };
    }

    const validation = this.validateWord(spec.id);
    if (validation.isComplete) {
      this.pushDevTrace({
        timestampMs: nowMs,
        kind: 'OBJECTIVE_SWITCH',
        activeSnakeId: this.activeObjectiveSnakeId,
        activeSnakeName: this.activeObjectiveSnakeId
          ? (this.catalogById.get(this.activeObjectiveSnakeId)?.name ?? null)
          : null,
        objectiveId: this.activeObjectiveId,
        word: this.activeObjectiveSnakeId
          ? (this.catalogById.get(this.activeObjectiveSnakeId)?.word ?? null)
          : null,
        pendingLetters: this.getPendingLettersForSnake(this.activeObjectiveSnakeId),
        selectedLetter: null,
        letterSnakeId: spec.id,
        characterId: spec.id,
        letter: '',
        slotIndex: -1,
        validationResult: 'REJECTED',
        rejectionReason: 'OBJECTIVE_ALREADY_COMPLETED',
        contributedToProgress: false,
        reason: 'objective_already_completed',
      });
      return {
        changed: false,
        previousObjectiveId,
        previousSnakeId,
        activeObjective: this.getActiveObjective(),
        rejectionReason: 'OBJECTIVE_ALREADY_COMPLETED',
      };
    }

    // Cleanly invalidate previous objective queues & per-objective recency while preserving all saved progress
    // (keep lastSpawnedLetter as a soft anti-repeat hint so switching objectives avoids an immediate duplicate when alternatives exist)
    this.clearInFlightSpawns();
    this.recentSpawnedLetters = [];
    this.assignActiveObjectiveInternal(spec.id);

    const nextActive = this.getActiveObjective();
    this.pushDevTrace({
      timestampMs: nowMs,
      kind: 'OBJECTIVE_SWITCH',
      activeSnakeId: spec.id,
      activeSnakeName: spec.name,
      objectiveId: this.activeObjectiveId,
      word: spec.word,
      pendingLetters: nextActive?.missingLetters ?? [],
      selectedLetter: null,
      letterSnakeId: spec.id,
      characterId: spec.id,
      letter: '',
      slotIndex: -1,
      validationResult: 'ALLOWED',
      rejectionReason: null,
      contributedToProgress: false,
      reason: `switched_from_${previousSnakeId ?? 'none'}_to_${spec.id}`,
    });

    return {
      changed: true,
      previousObjectiveId,
      previousSnakeId,
      activeObjective: nextActive,
      rejectionReason: null,
    };
  }

  /**
   * Advances to the next incomplete available snake objective (used on new run start if current is complete).
   */
  selectNextIncompleteObjective(): ActiveSecretObjective | null {
    const nextId = this.resolveDefaultIncompleteSnakeId();
    if (!nextId) {
      this.setActiveObjective(null);
      return null;
    }
    this.setActiveObjective(nextId);
    return this.getActiveObjective();
  }

  onRunStarted(seed: number, spawnedLetterInPreviousRun = false): void {
    this.currentRunSeed = seed;
    this.clearInFlightSpawns();
    this.cachedActiveTargetWord = null;
    if (spawnedLetterInPreviousRun) {
      this.runsSinceLastLetter = 0;
    } else {
      this.runsSinceLastLetter = Math.min(12, this.runsSinceLastLetter + 1);
    }

    // If current active objective is missing, unavailable, or already completed, bind cleanly to the next incomplete snake.
    if (
      !this.activeObjectiveSnakeId ||
      !this.catalogById.has(this.activeObjectiveSnakeId) ||
      this.validateWord(this.activeObjectiveSnakeId).isComplete
    ) {
      const nextId = this.resolveDefaultIncompleteSnakeId();
      this.assignActiveObjectiveInternal(nextId);
      this.recentSpawnedLetters = [];
      this.lastSpawnedLetter = null;
      return;
    }

    // Preserve cross-run anti-repetition history strictly for letters belonging to the active objective word
    const activeSpec = this.catalogById.get(this.activeObjectiveSnakeId);
    if (activeSpec) {
      const activeWordUpper = activeSpec.word.toUpperCase();
      if (this.lastSpawnedLetter && !activeWordUpper.includes(this.lastSpawnedLetter)) {
        this.lastSpawnedLetter = null;
      }
      this.recentSpawnedLetters = this.recentSpawnedLetters.filter((ch) =>
        activeWordUpper.includes(ch),
      );
      if (this.lastSpawnedLetter && this.recentSpawnedLetters[0] !== this.lastSpawnedLetter) {
        this.recentSpawnedLetters = [this.lastSpawnedLetter, ...this.recentSpawnedLetters].slice(
          0,
          MAX_RECENT_LETTERS,
        );
      }
    }
  }

  rotateRunFocus(seed: number): void {
    this.onRunStarted(seed, false);
  }

  private recordSpawnHistory(
    characterId: string,
    letter: string,
    timestampMs: number,
  ): void {
    const normalized = normalizeSecretLetter(letter);
    this.lastSpawnedWordId = characterId;
    this.lastSpawnedLetter = normalized.length === 1 ? normalized : null;
    this.lastLetterTimestampMs = timestampMs;
    this.recentSpawnedWords = [characterId, ...this.recentSpawnedWords].slice(0, MAX_RECENT_WORDS);
    this.wordSpawnCounts.set(characterId, (this.wordSpawnCounts.get(characterId) ?? 0) + 1);
    if (normalized.length === 1) {
      this.recentSpawnedLetters = [normalized, ...this.recentSpawnedLetters].slice(
        0,
        MAX_RECENT_LETTERS,
      );
      this.letterSpawnCounts.set(normalized, (this.letterSpawnCounts.get(normalized) ?? 0) + 1);
    }
  }

  recordLetterSpawned(
    characterId: string,
    letter: string,
    timestampMs: number = Date.now(),
  ): void {
    this.runsSinceLastLetter = 0;
    this.recordSpawnHistory(characterId, letter, timestampMs);
  }

  registerSpawnedSlot(characterId: string, slotIndex: number): void {
    const spec = this.catalogById.get(characterId);
    if (!spec || slotIndex < 0 || slotIndex >= spec.word.length) return;
    // Never register in-flight slots for an inactive objective
    if (this.activeObjectiveSnakeId !== null && characterId !== this.activeObjectiveSnakeId) {
      return;
    }
    const key = makeSlotKey(characterId, slotIndex);
    if (this.inFlightSlots.has(key)) return;
    this.inFlightSlots.add(key);
    const ch = spec.word[slotIndex];
    this.inFlightLetterCounts.set(ch, (this.inFlightLetterCounts.get(ch) ?? 0) + 1);
  }

  releaseSpawnedSlot(characterId: string, slotIndex: number): void {
    const key = makeSlotKey(characterId, slotIndex);
    if (!this.inFlightSlots.delete(key)) return;
    const spec = this.catalogById.get(characterId);
    if (spec && slotIndex >= 0 && slotIndex < spec.word.length) {
      const ch = spec.word[slotIndex];
      const nextCount = (this.inFlightLetterCounts.get(ch) ?? 1) - 1;
      if (nextCount <= 0) {
        this.inFlightLetterCounts.delete(ch);
      } else {
        this.inFlightLetterCounts.set(ch, nextCount);
      }
    }
  }

  releaseSegmentLetters(collectibles: readonly CollectibleInstance[]): void {
    for (let i = 0; i < collectibles.length; i++) {
      const col = collectibles[i];
      if (col.letterData && !col.collected) {
        this.releaseSpawnedSlot(col.letterData.characterId, col.letterData.slotIndex);
      }
    }
  }

  clearInFlightSpawns(): void {
    this.inFlightSlots.clear();
    this.inFlightLetterCounts.clear();
  }

  getInFlightCount(): number {
    return this.inFlightSlots.size;
  }

  serialize(): Record<string, boolean[]> {
    const out: Record<string, boolean[]> = {};
    for (const [id, slots] of this.progressByCharacter.entries()) {
      out[id] = [...slots];
    }
    return out;
  }

  serializeCrossRunState(): WordCrossRunState {
    const letterSpawnCounts: Record<string, number> = {};
    for (const [ch, count] of this.letterSpawnCounts.entries()) {
      letterSpawnCounts[ch] = count;
    }
    const wordSpawnCounts: Record<string, number> = {};
    for (const [id, count] of this.wordSpawnCounts.entries()) {
      wordSpawnCounts[id] = count;
    }
    return {
      runsSinceLastLetter: this.runsSinceLastLetter,
      lastSpawnedWordId: this.lastSpawnedWordId,
      lastSpawnedLetter: this.lastSpawnedLetter,
      lastLetterTimestampMs: this.lastLetterTimestampMs,
      activeObjectiveSnakeId: this.activeObjectiveSnakeId,
      recentSpawnedWordIds: [...this.recentSpawnedWords],
      recentSpawnedLetters: [...this.recentSpawnedLetters],
      letterSpawnCounts,
      wordSpawnCounts,
    };
  }

  validateWord(
    characterId: string,
    unlockedCharacterIds: readonly string[] = [],
  ): SecretWordValidationResult {
    return validateSecretWordProgress(
      characterId,
      this.progressByCharacter.get(characterId),
      unlockedCharacterIds,
      this.catalog,
    );
  }

  getCompletedCharacterIds(): string[] {
    const completed: string[] = [];
    for (const char of this.catalog) {
      if (this.validateWord(char.id).isComplete) {
        completed.push(char.id);
      }
    }
    return completed;
  }

  reconcileWithUnlocked(unlockedCharacterIds: readonly string[]): {
    readonly reconciledUnlockedIds: string[];
    readonly newlyUnlockedIds: string[];
  } {
    return reconcileSecretCharacterUnlocks(this.serialize(), unlockedCharacterIds, this.catalog);
  }

  getDiagnostics(unlockedCharacterIds: readonly string[]): SecretWordDiagnosticEntry[] {
    return buildSecretWordDiagnosticsReport(
      this.serialize(),
      unlockedCharacterIds,
      this.inFlightSlots,
      this.catalog,
    );
  }

  getWordProgress(characterId: string): WordProgressSnapshot {
    const idx = this.catalog.findIndex((c) => c.id === characterId);
    const safeIdx = idx >= 0 ? idx : 0;
    const char = this.catalog[safeIdx];
    const validation = this.validateWord(char.id);
    const maskedSlots = validation.collectedSlots.map((found, slotIdx) =>
      found ? char.word[slotIdx] : null,
    );
    const isActiveObjective = this.activeObjectiveSnakeId === char.id;

    return {
      character: char,
      snakeId: char.id,
      objectiveId: isActiveObjective ? this.activeObjectiveId : null,
      isActiveObjective,
      word: char.word,
      maskedSlots,
      maskedDisplay: maskedSlots.map((s) => s ?? '_').join(' '),
      collectedSlots: validation.collectedSlots,
      collectedCount: validation.totalCollected,
      totalLetters: validation.totalRequired,
      completed: validation.isComplete,
      isIdentityHidden: !validation.isComplete,
      revealedWord: validation.isComplete ? char.word : null,
      displayName: validation.isComplete ? char.name : `Entidade Oculta #${safeIdx + 1}`,
      displayTitle: validation.isComplete ? char.title : 'Identidade Sigilosa',
      displayRewardText: validation.isComplete
        ? `${char.name} (${char.rarity})`
        : 'Recompensa Oculta',
      archiveCode: `SIG-${String(safeIdx + 1).padStart(2, '0')}`,
      requiredLetterCounts: validation.requiredCounts,
      collectedLetterCounts: validation.collectedCounts,
      missingLetterCounts: validation.missingCounts,
    };
  }

  getAllWordProgress(): WordProgressSnapshot[] {
    return this.catalog.map((c) => this.getWordProgress(c.id));
  }

  /**
   * Returns the WordProgressSnapshot for the SINGLE active secret snake objective.
   * Both HUD and letter generator share this exact active objective reference.
   */
  getActiveTargetWord(): WordProgressSnapshot | null {
    if (this.cachedActiveTargetWord) {
      return this.cachedActiveTargetWord;
    }
    if (!this.activeObjectiveSnakeId || !this.catalogById.has(this.activeObjectiveSnakeId)) {
      return null;
    }
    this.cachedActiveTargetWord = this.getWordProgress(this.activeObjectiveSnakeId);
    return this.cachedActiveTargetWord;
  }

  hasAnyIncompleteWord(): boolean {
    for (const char of this.catalog) {
      if (!this.validateWord(char.id).isComplete) return true;
    }
    return false;
  }

  private getAvailableMissingIndices(
    characterId: string,
    respectInFlight: boolean,
  ): number[] {
    const validation = this.validateWord(characterId);
    if (!validation.isValidWord || validation.isComplete) return [];
    if (!respectInFlight) {
      return [...validation.missingSlotIndices];
    }
    return validation.missingSlotIndices.filter(
      (idx) => !this.inFlightSlots.has(makeSlotKey(characterId, idx)),
    );
  }

  /**
   * Checks strictly whether the ACTIVE objective still has available missing slots to spawn.
   * Never considers inactive, completed, or unavailable snakes.
   */
  hasAvailableLettersToSpawn(respectInFlight = true): boolean {
    if (!this.activeObjectiveSnakeId || !this.catalogById.has(this.activeObjectiveSnakeId)) {
      return false;
    }
    return this.getAvailableMissingIndices(this.activeObjectiveSnakeId, respectInFlight).length > 0;
  }

  /**
   * Evaluates probabilistic spawn eligibility strictly for the ACTIVE secret snake objective.
   * Blocks generation immediately if:
   * - No active objective exists or active objective is complete/unavailable.
   * - Callback token (`expectedObjectiveId` / `expectedSnakeId`) is stale after an objective switch.
   * - All remaining slots of the active objective are already in-flight on track segments.
   */
  shouldSpawnLetterOnSegment(ctx: LetterSpawnEligibilityContext): boolean {
    if (
      ctx.expectedObjectiveId !== undefined &&
      ctx.expectedObjectiveId !== this.activeObjectiveId
    ) {
      return false;
    }
    if (
      ctx.expectedSnakeId !== undefined &&
      ctx.expectedSnakeId !== this.activeObjectiveSnakeId
    ) {
      return false;
    }
    if (!this.activeObjectiveSnakeId || !this.activeObjectiveId) {
      return false;
    }
    const activeSpec = this.catalogById.get(this.activeObjectiveSnakeId);
    if (!activeSpec) {
      return false;
    }
    if (!this.hasAvailableLettersToSpawn(true)) {
      return false;
    }
    if (ctx.distanceMeters < SECRET_LETTER_BALANCE.firstLetterMinDistanceMeters) {
      return false;
    }
    if (ctx.lettersSpawnedInRun >= SECRET_LETTER_BALANCE.maxLettersPerRun) {
      return false;
    }
    if (ctx.segmentsSinceLastLetter < SECRET_LETTER_BALANCE.minSegmentsBetweenLetters) {
      return false;
    }
    if (ctx.metersSinceLastLetter < SECRET_LETTER_BALANCE.minMetersBetweenLetters) {
      return false;
    }

    const activeProgress = this.getWordProgress(activeSpec.id);
    if (activeProgress.completed) return false;

    let probability = SECRET_LETTER_BALANCE.baseSpawnProbability;

    if (this.runsSinceLastLetter === 0) {
      probability *= SECRET_LETTER_BALANCE.consecutiveRunCooldownFactor;
    } else if (this.runsSinceLastLetter >= 2) {
      const recoveryBoost = Math.min(
        SECRET_LETTER_BALANCE.maxDryRunRecoveryBoost,
        1 + (this.runsSinceLastLetter - 1) * SECRET_LETTER_BALANCE.dryRunRecoveryStep,
      );
      probability *= recoveryBoost;
    }

    const nowMs = ctx.nowMs ?? Date.now();
    if (this.lastLetterTimestampMs > 0 && nowMs > this.lastLetterTimestampMs) {
      const elapsedSec = (nowMs - this.lastLetterTimestampMs) / 1000;
      if (elapsedSec < 30) {
        probability *= 0.72;
      } else if (elapsedSec > 180) {
        probability *= Math.min(1.35, 1 + (elapsedSec - 180) / 900);
      }
    }

    const distanceBonus = 1 + Math.min(0.45, (ctx.distanceMeters - 300) / 2600);
    probability *= distanceBonus;

    if (ctx.speed >= 26) {
      probability *= SECRET_LETTER_BALANCE.highSpeedBonusFactor;
    }

    if (activeSpec.preferredBiomes.includes(ctx.currentBiome)) {
      probability *= 1.18;
    }

    if (activeProgress.collectedCount > 0) {
      probability *= SECRET_LETTER_BALANCE.lowWordBacklogFactor;
    }

    const clampedProb = Math.min(SECRET_LETTER_BALANCE.maxSpawnProbability, probability);
    return ctx.rng.next() < clampedProb;
  }

  /**
   * Exclusive active-objective letter picker.
   *
   * Strict invariants:
   * 1. Identifies ONLY the currently active secret snake by its real catalog ID (`activeObjectiveSnakeId`).
   * 2. Validates optional `expectedObjectiveId` / `expectedSnakeId` to reject delayed/stale callbacks.
   * 3. Computes ONLY the remaining missing letters of the active snake's word (respecting multiplicity).
   * 4. Randomly selects ONLY among those pending letters (never letters of any other snake, never completed letters).
   * 5. Stamps every generated letter with `{ objectiveId, snakeId, characterId, word, letter, slotIndex, collectibleId }`.
   * 6. Enforces a final hard invariant check before returning; blocks and logs if an external letter ever appeared.
   */
  tryPickSpawnLetter(
    rng: SeededRandom,
    context: LetterSpawnContext = {},
  ): SecretLetterMetadata | null {
    const registerInFlight = context.registerInFlight ?? true;
    const nowMs = context.nowMs ?? Date.now();

    // Reject stale callbacks from a previous objective generation
    if (
      context.expectedObjectiveId !== undefined &&
      context.expectedObjectiveId !== this.activeObjectiveId
    ) {
      this.pushDevTrace({
        timestampMs: nowMs,
        kind: 'SPAWN',
        activeSnakeId: this.activeObjectiveSnakeId,
        activeSnakeName: this.activeObjectiveSnakeId
          ? (this.catalogById.get(this.activeObjectiveSnakeId)?.name ?? null)
          : null,
        objectiveId: context.expectedObjectiveId,
        word: this.activeObjectiveSnakeId
          ? (this.catalogById.get(this.activeObjectiveSnakeId)?.word ?? null)
          : null,
        pendingLetters: this.getPendingLettersForSnake(this.activeObjectiveSnakeId),
        selectedLetter: null,
        letterSnakeId: context.expectedSnakeId ?? null,
        characterId: context.expectedSnakeId ?? '',
        letter: '',
        slotIndex: -1,
        collectibleId: context.collectibleId,
        validationResult: 'BLOCKED',
        rejectionReason: 'STALE_OBJECTIVE_CALLBACK',
        contributedToProgress: false,
        reason: 'stale_objective_callback',
      });
      return null;
    }

    if (
      context.expectedSnakeId !== undefined &&
      context.expectedSnakeId !== this.activeObjectiveSnakeId
    ) {
      this.pushDevTrace({
        timestampMs: nowMs,
        kind: 'SPAWN',
        activeSnakeId: this.activeObjectiveSnakeId,
        activeSnakeName: this.activeObjectiveSnakeId
          ? (this.catalogById.get(this.activeObjectiveSnakeId)?.name ?? null)
          : null,
        objectiveId: this.activeObjectiveId,
        word: this.activeObjectiveSnakeId
          ? (this.catalogById.get(this.activeObjectiveSnakeId)?.word ?? null)
          : null,
        pendingLetters: this.getPendingLettersForSnake(this.activeObjectiveSnakeId),
        selectedLetter: null,
        letterSnakeId: context.expectedSnakeId,
        characterId: context.expectedSnakeId,
        letter: '',
        slotIndex: -1,
        collectibleId: context.collectibleId,
        validationResult: 'BLOCKED',
        rejectionReason: 'SNAKE_ID_MISMATCH',
        contributedToProgress: false,
        reason: 'snake_id_mismatch',
      });
      return null;
    }

    if (!this.activeObjectiveSnakeId || !this.activeObjectiveId) {
      this.pushDevTrace({
        timestampMs: nowMs,
        kind: 'SPAWN',
        activeSnakeId: null,
        activeSnakeName: null,
        objectiveId: null,
        word: null,
        pendingLetters: [],
        selectedLetter: null,
        letterSnakeId: null,
        characterId: '',
        letter: '',
        slotIndex: -1,
        collectibleId: context.collectibleId,
        validationResult: 'BLOCKED',
        rejectionReason: 'NO_ACTIVE_OBJECTIVE',
        contributedToProgress: false,
        reason: 'no_active_objective',
      });
      return null;
    }

    const activeSpec = this.catalogById.get(this.activeObjectiveSnakeId);
    if (!activeSpec) {
      this.pushDevTrace({
        timestampMs: nowMs,
        kind: 'SPAWN',
        activeSnakeId: this.activeObjectiveSnakeId,
        activeSnakeName: null,
        objectiveId: this.activeObjectiveId,
        word: null,
        pendingLetters: [],
        selectedLetter: null,
        letterSnakeId: this.activeObjectiveSnakeId,
        characterId: this.activeObjectiveSnakeId,
        letter: '',
        slotIndex: -1,
        collectibleId: context.collectibleId,
        validationResult: 'BLOCKED',
        rejectionReason: 'UNAVAILABLE_SNAKE',
        contributedToProgress: false,
        reason: 'unavailable_snake',
      });
      return null;
    }

    const activeValidation = this.validateWord(activeSpec.id);
    if (!activeValidation.isValidWord || activeValidation.isComplete) {
      this.pushDevTrace({
        timestampMs: nowMs,
        kind: 'SPAWN',
        activeSnakeId: activeSpec.id,
        activeSnakeName: activeSpec.name,
        objectiveId: this.activeObjectiveId,
        word: activeSpec.word,
        pendingLetters: [],
        selectedLetter: null,
        letterSnakeId: activeSpec.id,
        characterId: activeSpec.id,
        letter: '',
        slotIndex: -1,
        collectibleId: context.collectibleId,
        validationResult: 'BLOCKED',
        rejectionReason: 'OBJECTIVE_COMPLETED',
        contributedToProgress: false,
        reason: 'objective_completed',
      });
      return null;
    }

    const missingIndices = this.getAvailableMissingIndices(activeSpec.id, registerInFlight);
    if (missingIndices.length === 0) {
      this.pushDevTrace({
        timestampMs: nowMs,
        kind: 'SPAWN',
        activeSnakeId: activeSpec.id,
        activeSnakeName: activeSpec.name,
        objectiveId: this.activeObjectiveId,
        word: activeSpec.word,
        pendingLetters: this.getPendingLettersForSnake(activeSpec.id),
        selectedLetter: null,
        letterSnakeId: activeSpec.id,
        characterId: activeSpec.id,
        letter: '',
        slotIndex: -1,
        collectibleId: context.collectibleId,
        validationResult: 'BLOCKED',
        rejectionReason: 'ALL_PENDING_SLOTS_IN_FLIGHT',
        contributedToProgress: false,
        reason: 'all_pending_slots_in_flight',
      });
      return null;
    }

    const activeWordUpper = activeSpec.word.toUpperCase();
    const pendingLettersSnapshot = this.getPendingLettersForSnake(activeSpec.id);

    // Group ONLY the active snake's missing slots by letter
    const slotsByLetter = new Map<string, number[]>();
    for (let i = 0; i < missingIndices.length; i++) {
      const slotIdx = missingIndices[i];
      const ch = activeWordUpper[slotIdx];
      if (!ch || (activeValidation.missingCounts[ch] ?? 0) <= 0) continue;
      const bucket = slotsByLetter.get(ch);
      if (bucket) {
        bucket.push(slotIdx);
      } else {
        slotsByLetter.set(ch, [slotIdx]);
      }
    }

    const allCandidates: ActiveLetterCandidate[] = [];
    for (const [ch, slotIndices] of slotsByLetter.entries()) {
      allCandidates.push({
        letter: ch,
        availableSlotIndices: slotIndices,
        missingCopies: activeValidation.missingCounts[ch] ?? slotIndices.length,
      });
    }

    if (allCandidates.length === 0) {
      return null;
    }

    // Anti-repetition strictly INSIDE the active snake's own pending letters:
    // Layer A: Prefer pending letters not already in-flight on active track segments.
    let candidatePool = allCandidates;
    if (registerInFlight && this.inFlightLetterCounts.size > 0) {
      const notInFlight = candidatePool.filter(
        (c) => (this.inFlightLetterCounts.get(c.letter) ?? 0) === 0,
      );
      if (notInFlight.length > 0) {
        candidatePool = notInFlight;
      }
    }

    // Layer B: Avoid immediately repeating the last spawned letter (and recent 2) when other pending letters exist.
    if (candidatePool.length > 1) {
      const recent2 = new Set<string>(this.recentSpawnedLetters.slice(0, 2));
      if (this.lastSpawnedLetter) {
        recent2.add(this.lastSpawnedLetter);
      }
      const nonRecent2 = candidatePool.filter((c) => !recent2.has(c.letter));
      if (nonRecent2.length > 0) {
        candidatePool = nonRecent2;
      } else if (this.lastSpawnedLetter) {
        const nonLast = candidatePool.filter((c) => c.letter !== this.lastSpawnedLetter);
        if (nonLast.length > 0) {
          candidatePool = nonLast;
        }
      }
    }

    // Score remaining pending letters of the active objective cleanly
    const weights = new Array<number>(candidatePool.length);
    let totalWeight = 0;
    for (let i = 0; i < candidatePool.length; i++) {
      const cand = candidatePool[i];
      let score = 1.0;
      // Mild bonus when multiple copies of this letter are still needed in the active word
      if (cand.missingCopies > 1) {
        score *= 1 + Math.min(0.4, (cand.missingCopies - 1) * 0.2);
      }
      const recentIdx = this.recentSpawnedLetters.indexOf(cand.letter);
      if (recentIdx >= 0) {
        score *= 0.2 + recentIdx * 0.08;
      }
      const histCount = this.letterSpawnCounts.get(cand.letter) ?? 0;
      score /= 1 + histCount * 0.35;
      const clamped = Math.max(0.01, score);
      weights[i] = clamped;
      totalWeight += clamped;
    }

    let roll = rng.next() * totalWeight;
    let pickedCandidate = candidatePool[candidatePool.length - 1];
    for (let i = 0; i < candidatePool.length; i++) {
      roll -= weights[i];
      if (roll <= 0) {
        pickedCandidate = candidatePool[i];
        break;
      }
    }

    // Pick randomly among still-missing slots of this letter within the active word
    const slotChoices = pickedCandidate.availableSlotIndices;
    const chosenSlotIdx =
      slotChoices.length === 1
        ? slotChoices[0]
        : slotChoices[Math.min(slotChoices.length - 1, Math.floor(rng.next() * slotChoices.length))];

    const pickedLetter = pickedCandidate.letter;
    const pickedSnakeId = activeSpec.id;
    const pickedObjectiveId = this.activeObjectiveId;

    // HARD RUNTIME GUARD: block generation and log error if an external or already-filled letter were ever chosen
    const letterBelongsToActiveWord =
      pickedSnakeId === this.activeObjectiveSnakeId &&
      chosenSlotIdx >= 0 &&
      chosenSlotIdx < activeWordUpper.length &&
      activeWordUpper[chosenSlotIdx] === pickedLetter &&
      (activeValidation.missingCounts[pickedLetter] ?? 0) > 0;

    if (!letterBelongsToActiveWord) {
      this.pushDevTrace({
        timestampMs: nowMs,
        kind: 'SPAWN',
        activeSnakeId: activeSpec.id,
        activeSnakeName: activeSpec.name,
        objectiveId: pickedObjectiveId,
        word: activeSpec.word,
        pendingLetters: pendingLettersSnapshot,
        selectedLetter: pickedLetter,
        letterSnakeId: pickedSnakeId,
        characterId: pickedSnakeId,
        letter: pickedLetter,
        slotIndex: chosenSlotIdx,
        collectibleId: context.collectibleId,
        validationResult: 'BLOCKED',
        rejectionReason: 'EXTERNAL_OR_INVALID_LETTER_BLOCKED',
        contributedToProgress: false,
        reason: 'invariant_violation_blocked',
      });
      return null;
    }

    this.recordSpawnHistory(pickedSnakeId, pickedLetter, nowMs);

    if (registerInFlight) {
      this.registerSpawnedSlot(pickedSnakeId, chosenSlotIdx);
    }

    this.pushDevTrace({
      timestampMs: nowMs,
      kind: 'SPAWN',
      activeSnakeId: activeSpec.id,
      activeSnakeName: activeSpec.name,
      objectiveId: pickedObjectiveId,
      word: activeSpec.word,
      pendingLetters: pendingLettersSnapshot,
      selectedLetter: pickedLetter,
      letterSnakeId: pickedSnakeId,
      characterId: pickedSnakeId,
      letter: pickedLetter,
      slotIndex: chosenSlotIdx,
      collectibleId: context.collectibleId,
      validationResult: 'ALLOWED',
      rejectionReason: null,
      contributedToProgress: false,
      reason: `selected_exclusively_from_active_objective_${candidatePool.length}_candidates`,
    });

    return {
      objectiveId: pickedObjectiveId,
      snakeId: pickedSnakeId,
      characterId: pickedSnakeId,
      word: activeSpec.word,
      letter: pickedLetter,
      slotIndex: chosenSlotIdx,
      collectibleId: context.collectibleId,
    };
  }

  /**
   * Backward-compatible spawn picker helper.
   * Strictly obeys active-objective exclusivity and returns `null` if no pending letter exists for the active objective.
   */
  pickSpawnLetter(
    rng: SeededRandom,
    context: LetterSpawnContext = {},
  ): SecretLetterMetadata | null {
    return this.tryPickSpawnLetter(rng, {
      ...context,
      registerInFlight: context.registerInFlight ?? false,
    });
  }

  /**
   * Validates and collects a spawned collectible's full `SecretLetterMetadata` against the active objective.
   */
  collectLetterMetadata(
    letterData: SecretLetterMetadata,
    collectibleId?: string,
  ): LetterPickupOutcome {
    const resolvedCollectibleId = collectibleId ?? letterData.collectibleId;
    const resolvedSnakeId = letterData.snakeId || letterData.characterId;
    return this.collectLetter(
      letterData.characterId,
      letterData.letter,
      letterData.slotIndex,
      resolvedCollectibleId,
      {
        objectiveId: letterData.objectiveId,
        snakeId: resolvedSnakeId,
        collectibleId: resolvedCollectibleId,
      },
    );
  }

  /**
   * Strictly validates and records a collected secret letter EXCLUSIVELY against the active objective.
   * - Verifies an active objective exists.
   * - Verifies `snakeId` / `characterId` matches `activeObjectiveSnakeId` (never contaminates another snake).
   * - Verifies `objectiveId` (when supplied) matches `activeObjectiveId` (rejects letters spawned for previous objectives).
   * - Deduplicates pickup instances via `eventId` / `collectibleId`.
   * - Validates letter belongs to the active snake's word and respects exact multiplicity.
   * - Never mutates progress or awards unlock when validation fails.
   */
  collectLetter(
    characterId: string,
    letter: string,
    preferredSlotIndex?: number,
    eventId?: string,
    validationContext?: LetterCollectionValidationContext,
  ): LetterPickupOutcome {
    const normalized = normalizeSecretLetter(letter);
    const nowMs = Date.now();
    const effectiveSnakeId = validationContext?.snakeId ?? characterId;
    const suppliedObjectiveId = validationContext?.objectiveId;
    const effectiveEventId = eventId ?? validationContext?.collectibleId;
    const activeSpec = this.activeObjectiveSnakeId
      ? (this.catalogById.get(this.activeObjectiveSnakeId) ?? null)
      : null;
    const activePending = this.getPendingLettersForSnake(this.activeObjectiveSnakeId);

    if (preferredSlotIndex !== undefined) {
      this.releaseSpawnedSlot(characterId, preferredSlotIndex);
    }

    const reject = (
      reason: string,
      opts: {
        invalidWordOrLetter?: boolean;
        objectiveMismatch?: boolean;
        slotIndex?: number;
        progress?: WordProgressSnapshot | null;
      } = {},
    ): LetterPickupOutcome => {
      const progress = opts.progress ?? null;
      this.pushDevTrace({
        timestampMs: nowMs,
        kind: 'COLLECT',
        activeSnakeId: this.activeObjectiveSnakeId,
        activeSnakeName: activeSpec?.name ?? null,
        objectiveId: suppliedObjectiveId ?? this.activeObjectiveId,
        word: activeSpec?.word ?? null,
        pendingLetters: activePending,
        selectedLetter: normalized || null,
        letterSnakeId: effectiveSnakeId || null,
        characterId,
        letter: normalized,
        slotIndex: opts.slotIndex ?? preferredSlotIndex ?? -1,
        collectibleId: validationContext?.collectibleId,
        eventId: effectiveEventId,
        validationResult: 'REJECTED',
        rejectionReason: reason,
        contributedToProgress: false,
        reason,
      });
      return {
        characterId,
        snakeId: effectiveSnakeId,
        objectiveId: suppliedObjectiveId ?? this.activeObjectiveId,
        letter: normalized,
        slotIndex: opts.slotIndex ?? preferredSlotIndex ?? -1,
        wasDuplicate: true,
        progressChanged: false,
        invalidWordOrLetter: opts.invalidWordOrLetter,
        objectiveMismatch: opts.objectiveMismatch,
        rejectionReason: reason,
        wordCompletedNow: false,
        wordCompleted: progress?.completed ?? false,
        unlockedCharacterId: null,
        rewardCrystals: 0,
        progress,
      };
    };

    // 1. Idempotency check by eventId / collectibleId
    if (effectiveEventId && this.processedEventIds.has(effectiveEventId)) {
      const existingProgress = this.catalogById.has(characterId)
        ? this.getWordProgress(characterId)
        : null;
      return reject('DUPLICATE_EVENT_ID', { progress: existingProgress });
    }

    // 2. Validate catalog presence first so bogus/removed snake IDs are always flagged invalid
    const requestedSpec =
      this.catalogById.get(characterId) ?? getSecretCharacterSpecById(characterId, this.catalog);
    if (!requestedSpec || normalized.length !== 1) {
      return reject('INVALID_CHARACTER_OR_LETTER', {
        invalidWordOrLetter: true,
        objectiveMismatch: true,
        slotIndex: -1,
      });
    }

    // 3. Must have a valid active objective
    if (!this.activeObjectiveSnakeId || !this.activeObjectiveId || !activeSpec) {
      return reject('NO_ACTIVE_OBJECTIVE', { objectiveMismatch: true });
    }

    // 4. Snake ID & characterId MUST match the currently active objective snake
    if (
      characterId !== this.activeObjectiveSnakeId ||
      effectiveSnakeId !== this.activeObjectiveSnakeId
    ) {
      return reject('SNAKE_ID_MISMATCH', {
        objectiveMismatch: true,
        progress: this.getWordProgress(activeSpec.id),
      });
    }

    // 5. Objective ID (when carried by spawned collectible) MUST match the active objective generation
    if (suppliedObjectiveId !== undefined && suppliedObjectiveId !== this.activeObjectiveId) {
      return reject('STALE_OBJECTIVE_ID', {
        objectiveMismatch: true,
        progress: this.getWordProgress(activeSpec.id),
      });
    }

    const char = requestedSpec;

    const slots =
      this.progressByCharacter.get(char.id) ??
      new Array<boolean>(char.word.length).fill(false);
    this.progressByCharacter.set(char.id, slots);

    const beforeValidation = this.validateWord(char.id);
    const wordUpper = char.word.toUpperCase();

    // 6. Verify letter actually belongs to the active snake's word
    if (!wordUpper.includes(normalized)) {
      return reject('LETTER_NOT_IN_ACTIVE_WORD', {
        invalidWordOrLetter: true,
        slotIndex: -1,
        progress: this.getWordProgress(char.id),
      });
    }

    if (effectiveEventId) {
      this.recordProcessedEventId(effectiveEventId);
    }

    // 7. If active word is already complete, do not mutate or double-unlock
    if (beforeValidation.isComplete) {
      const slotRef =
        preferredSlotIndex !== undefined &&
        preferredSlotIndex >= 0 &&
        preferredSlotIndex < wordUpper.length
          ? preferredSlotIndex
          : wordUpper.indexOf(normalized);
      return reject('OBJECTIVE_ALREADY_COMPLETE', {
        slotIndex: slotRef,
        progress: this.getWordProgress(char.id),
      });
    }

    // 8. Resolve exact unfilled slot, supporting repeated letters accurately (e.g., 2nd N in ANCIENT)
    let targetSlot = -1;
    if (
      preferredSlotIndex !== undefined &&
      preferredSlotIndex >= 0 &&
      preferredSlotIndex < wordUpper.length &&
      wordUpper[preferredSlotIndex] === normalized &&
      !slots[preferredSlotIndex]
    ) {
      targetSlot = preferredSlotIndex;
    } else {
      for (let i = 0; i < wordUpper.length; i++) {
        if (wordUpper[i] === normalized && !slots[i]) {
          targetSlot = i;
          break;
        }
      }
    }

    if (targetSlot === -1) {
      const slotRef = wordUpper.indexOf(normalized);
      return reject('LETTER_MULTIPLICITY_ALREADY_FILLED', {
        slotIndex: slotRef,
        progress: this.getWordProgress(char.id),
      });
    }

    // 9. Apply valid collection exclusively to the active objective
    slots[targetSlot] = true;
    this.releaseSpawnedSlot(char.id, targetSlot);
    this.cachedActiveTargetWord = null;

    const afterValidation = this.validateWord(char.id);
    const wordCompletedNow = !beforeValidation.isComplete && afterValidation.isComplete;
    const acceptedObjectiveId = this.activeObjectiveId;

    // Once completed: clear all leftover in-flight reservations and advance generation
    // so stale on-track letters of this now-completed objective cannot re-fire.
    if (afterValidation.isComplete) {
      this.clearInFlightSpawns();
      this.activeObjectiveGeneration += 1;
      this.activeObjectiveId = `obj:${char.id}:gen_${this.activeObjectiveGeneration}`;
      this.cachedActiveTargetWord = null;
    }

    const rewardCrystals = wordCompletedNow
      ? ECONOMY_BALANCE.secretWordCompleteCrystalBonus
      : ECONOMY_BALANCE.secretLetterCrystalBonus;

    this.pushDevTrace({
      timestampMs: nowMs,
      kind: 'COLLECT',
      activeSnakeId: char.id,
      activeSnakeName: char.name,
      objectiveId: acceptedObjectiveId,
      word: char.word,
      pendingLetters: this.getPendingLettersForSnake(char.id),
      selectedLetter: normalized,
      letterSnakeId: char.id,
      characterId: char.id,
      letter: normalized,
      slotIndex: targetSlot,
      collectibleId: validationContext?.collectibleId,
      eventId: effectiveEventId,
      validationResult: 'ALLOWED',
      rejectionReason: null,
      contributedToProgress: true,
      reason: wordCompletedNow ? 'completed_active_objective' : 'filled_active_objective_slot',
    });

    return {
      characterId: char.id,
      snakeId: char.id,
      objectiveId: acceptedObjectiveId,
      letter: normalized,
      slotIndex: targetSlot,
      wasDuplicate: false,
      progressChanged: true,
      rejectionReason: null,
      wordCompletedNow,
      wordCompleted: afterValidation.isComplete,
      unlockedCharacterId: wordCompletedNow ? char.id : null,
      rewardCrystals,
      progress: this.getWordProgress(char.id),
    };
  }
}
