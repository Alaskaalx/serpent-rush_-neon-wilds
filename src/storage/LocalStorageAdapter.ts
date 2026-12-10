import { ALL_ABILITY_IDS, AbilityId, clampAbilityLevel } from '../config/abilityConfig';
import {
  BODY_EFFECT_CATALOG,
  BODY_SKIN_CATALOG,
  HAT_CATALOG,
  SECRET_CHARACTER_CATALOG,
} from '../config/customizationConfig';
import { ALL_POWERUP_TYPES, PowerUpType } from '../config/economyConfig';
import { GAME_CONFIG } from '../config/gameConfig';
import { GRAPHICS_CONFIG, QualityLevel } from '../config/graphicsConfig';
import {
  createDefaultAbilitiesRecord,
  type PersistedAbilitiesRecord,
} from '../game/AbilityManager';
import {
  DEFAULT_LOCALE,
  isValidLocaleId,
  type LocaleId,
} from '../i18n/types';
import {
  migrateLegacyWordProgress,
  reconcileSecretCharacterUnlocks,
} from '../progression/SecretWordValidator';
import { clamp, isFiniteNumber } from '../utils/math';
import { isNonNegativeInteger } from '../utils/validation';

export const SAVE_SCHEMA_VERSION = 3;

export interface PurchaseRecord {
  readonly id: string;
  readonly itemId: string;
  readonly kind: 'POWERUP' | 'SKIN';
  readonly cost: number;
  readonly timestamp: number;
}

export interface PersistedMissionEntry {
  readonly progress: number;
  readonly completed: boolean;
  readonly claimed: boolean;
}

export interface PersistedLifetimeStats {
  readonly bestDistance: number;
  readonly bestCrystalsInRun: number;
  readonly bestNoCollisionStreak: number;
  readonly totalObstaclesCleared: number;
  readonly totalMissionsCompleted: number;
  readonly totalRuns: number;
  readonly totalPlayTimeSeconds: number;
  readonly totalChasesEscaped: number;
  readonly totalEagleEscaped?: number;
  readonly totalFrontalDodged?: number;
}

export interface PersistedPlayerData {
  readonly highScore: number;
  readonly totalCrystals: number;
  readonly walletCrystals: number;
  readonly xp: number;
  readonly level: number;
  readonly selectedSkinId: string;
  readonly unlockedSkins: readonly string[];
  readonly selectedHatId: string;
  readonly unlockedHats: readonly string[];
  readonly selectedEffectId: string;
  readonly unlockedEffects: readonly string[];
  readonly selectedCharacterId: string | null;
  readonly unlockedCharacters: readonly string[];
  readonly collectedLettersByWord: Record<string, readonly boolean[]>;
  readonly abilities: PersistedAbilitiesRecord;
  readonly equippedAbilityId: AbilityId;
  readonly inventory: Record<PowerUpType, number>;
  readonly purchaseHistory: readonly PurchaseRecord[];
  readonly missions: Record<string, PersistedMissionEntry>;
  readonly activeRunMissionIds: readonly string[];
  readonly recentMissionIds?: readonly string[];
  readonly dailyCycleKey?: string;
  readonly weeklyCycleKey?: string;
  readonly stats: PersistedLifetimeStats;
  readonly doubleTapWindowMs: number;
  readonly audioMuted: boolean;
  readonly musicEnabled: boolean;
  readonly masterVolume: number;
  readonly musicVolume: number;
  readonly sfxVolume: number;
  readonly shieldEquipped: boolean;
  readonly shieldConsumedNotice: boolean;
  readonly quality: QualityLevel;
  readonly runsSinceLastLetter?: number;
  readonly lastSpawnedWordId?: string | null;
  readonly lastSpawnedLetter?: string | null;
  readonly lastLetterTimestampMs?: number;
  readonly activeObjectiveSnakeId?: string | null;
  readonly recentSpawnedWordIds?: readonly string[];
  readonly recentSpawnedLetters?: readonly string[];
  readonly letterSpawnCounts?: Readonly<Record<string, number>>;
  readonly wordSpawnCounts?: Readonly<Record<string, number>>;
  readonly lastRewardedAdTimestampMs?: number;
  readonly processedRewardTxIds?: readonly string[];
  readonly rankingState?: PersistedRankingState;
  readonly schemaVersion?: number;
  readonly language?: LocaleId;
  readonly languageExplicitlySet?: boolean;
  readonly updatedAtMs?: number;
}

export interface PersistedRankingEntry {
  readonly runId: string;
  readonly seasonKey: string;
  readonly playerName: string;
  readonly distanceMeters: number;
  readonly score: number;
  readonly timestampMs: number;
  readonly skinId: string;
  readonly integrityStatus: 'VALID' | 'SUSPECT';
  readonly gameVersion: string;
}

export interface PersistedRankingState {
  readonly seasonKey: string;
  readonly seasonalBestDistance: number;
  readonly seasonalBestScore: number;
  readonly allTimeBestDistance: number;
  readonly allTimeBestScore: number;
  readonly recentValidRuns: readonly PersistedRankingEntry[];
}

function createEmptyInventory(): Record<PowerUpType, number> {
  return {
    [PowerUpType.MAGNET]: 0,
    [PowerUpType.SHIELD]: 0,
    [PowerUpType.SPEED_BOOST]: 0,
    [PowerUpType.CRYSTAL_MULTIPLIER]: 0,
    [PowerUpType.HIGH_JUMP]: 0,
    [PowerUpType.TIME_SLOW]: 0,
    [PowerUpType.REVIVE]: 0,
  };
}

const DEFAULT_STATS: PersistedLifetimeStats = {
  bestDistance: 0,
  bestCrystalsInRun: 0,
  bestNoCollisionStreak: 0,
  totalObstaclesCleared: 0,
  totalMissionsCompleted: 0,
  totalRuns: 0,
  totalPlayTimeSeconds: 0,
  totalChasesEscaped: 0,
  totalEagleEscaped: 0,
  totalFrontalDodged: 0,
};

function createDefaultWordLetters(): Record<string, boolean[]> {
  const out: Record<string, boolean[]> = {};
  for (const c of SECRET_CHARACTER_CATALOG) {
    out[c.id] = new Array<boolean>(c.word.length).fill(false);
  }
  return out;
}

const DEFAULT_RANKING_STATE: PersistedRankingState = {
  seasonKey: '',
  seasonalBestDistance: 0,
  seasonalBestScore: 0,
  allTimeBestDistance: 0,
  allTimeBestScore: 0,
  recentValidRuns: [],
};

const DEFAULT_DATA: PersistedPlayerData = {
  highScore: 0,
  totalCrystals: 0,
  walletCrystals: 0,
  xp: 0,
  level: 1,
  selectedSkinId: 'emerald',
  unlockedSkins: ['emerald'],
  selectedHatId: 'none',
  unlockedHats: ['none'],
  selectedEffectId: 'none',
  unlockedEffects: ['none'],
  selectedCharacterId: null,
  unlockedCharacters: [],
  collectedLettersByWord: createDefaultWordLetters(),
  abilities: createDefaultAbilitiesRecord(),
  equippedAbilityId: AbilityId.SHIELD,
  inventory: createEmptyInventory(),
  purchaseHistory: [],
  missions: {},
  activeRunMissionIds: [],
  recentMissionIds: [],
  dailyCycleKey: '',
  weeklyCycleKey: '',
  stats: DEFAULT_STATS,
  doubleTapWindowMs: 280,
  audioMuted: false,
  musicEnabled: true,
  masterVolume: 0.7,
  musicVolume: 0.7,
  sfxVolume: 0.8,
  shieldEquipped: false,
  shieldConsumedNotice: false,
  quality: GRAPHICS_CONFIG.defaultQuality,
  runsSinceLastLetter: 2,
  lastSpawnedWordId: null,
  lastSpawnedLetter: null,
  lastLetterTimestampMs: 0,
  activeObjectiveSnakeId: null,
  recentSpawnedWordIds: [],
  recentSpawnedLetters: [],
  letterSpawnCounts: {},
  wordSpawnCounts: {},
  lastRewardedAdTimestampMs: 0,
  processedRewardTxIds: [],
  rankingState: DEFAULT_RANKING_STATE,
  schemaVersion: SAVE_SCHEMA_VERSION,
  language: DEFAULT_LOCALE,
  languageExplicitlySet: false,
  updatedAtMs: 0,
};

function isValidQuality(value: unknown): value is QualityLevel {
  return (
    value === QualityLevel.LOW ||
    value === QualityLevel.MEDIUM ||
    value === QualityLevel.HIGH
  );
}

function sanitizeInventory(raw: unknown, fallback: Record<PowerUpType, number>): Record<PowerUpType, number> {
  const out = { ...fallback };
  if (typeof raw !== 'object' || raw === null) return out;
  const obj = raw as Record<string, unknown>;
  for (const type of ALL_POWERUP_TYPES) {
    if (isNonNegativeInteger(obj[type])) {
      out[type] = obj[type] as number;
    }
  }
  return out;
}

function sanitizeStringArray(
  raw: unknown,
  allowedIds: readonly string[],
  requiredDefaults: readonly string[],
  fallback: readonly string[],
): string[] {
  if (!Array.isArray(raw)) return [...fallback];
  const allowed = new Set(allowedIds);
  const set = new Set<string>(requiredDefaults);
  for (const item of raw) {
    if (typeof item === 'string' && allowed.has(item)) {
      set.add(item);
    }
  }
  return Array.from(set);
}

function sanitizeAbilities(
  raw: unknown,
  fallback: PersistedAbilitiesRecord,
): PersistedAbilitiesRecord {
  const out: PersistedAbilitiesRecord = { ...fallback };
  if (typeof raw !== 'object' || raw === null) return out;
  const obj = raw as Record<string, unknown>;
  for (const id of ALL_ABILITY_IDS) {
    const entry = obj[id];
    if (typeof entry === 'object' && entry !== null) {
      const rec = entry as Record<string, unknown>;
      out[id] = {
        unlocked: true,
        level:
          typeof rec.level === 'number' && Number.isFinite(rec.level)
            ? clampAbilityLevel(rec.level)
            : fallback[id].level,
      };
    }
  }
  return out;
}

function sanitizeWordLetters(
  raw: unknown,
  fallback: Record<string, readonly boolean[]>,
): Record<string, boolean[]> {
  return migrateLegacyWordProgress(raw, fallback);
}

function sanitizeSpawnCountMap(
  raw: unknown,
  allowedKeys: ReadonlySet<string> | null,
  fallback: Readonly<Record<string, number>>,
): Record<string, number> {
  if (typeof raw !== 'object' || raw === null) {
    return { ...fallback };
  }
  const out: Record<string, number> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    const normalizedKey = allowedKeys ? key : key.trim().toUpperCase();
    const isKeyValid = allowedKeys
      ? allowedKeys.has(normalizedKey)
      : /^[A-Z]$/.test(normalizedKey);
    if (isKeyValid && isNonNegativeInteger(val) && val > 0) {
      out[normalizedKey] = val;
    }
  }
  return out;
}

const VALID_SECRET_WORD_ID_SET = new Set(SECRET_CHARACTER_CATALOG.map((c) => c.id));

function sanitizePurchaseHistory(raw: unknown, fallback: readonly PurchaseRecord[]): PurchaseRecord[] {
  if (!Array.isArray(raw)) return [...fallback];
  const valid: PurchaseRecord[] = [];
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.id === 'string' &&
      typeof rec.itemId === 'string' &&
      (rec.kind === 'POWERUP' || rec.kind === 'SKIN') &&
      isNonNegativeInteger(rec.cost) &&
      isNonNegativeInteger(rec.timestamp)
    ) {
      valid.push({
        id: rec.id,
        itemId: rec.itemId,
        kind: rec.kind,
        cost: rec.cost,
        timestamp: rec.timestamp,
      });
    }
    if (valid.length >= 120) break;
  }
  return valid;
}

function sanitizeMissions(
  raw: unknown,
  fallback: Record<string, PersistedMissionEntry>,
): Record<string, PersistedMissionEntry> {
  if (typeof raw !== 'object' || raw === null) return { ...fallback };
  const obj = raw as Record<string, unknown>;
  const out: Record<string, PersistedMissionEntry> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (typeof val !== 'object' || val === null) continue;
    const entry = val as Record<string, unknown>;
    const progress =
      typeof entry.progress === 'number' && Number.isFinite(entry.progress) && entry.progress >= 0
        ? entry.progress
        : 0;
    out[key] = {
      progress,
      completed: entry.completed === true,
      claimed: entry.claimed === true,
    };
  }
  return out;
}

function sanitizeStats(
  raw: unknown,
  fallback: PersistedLifetimeStats,
): PersistedLifetimeStats {
  if (typeof raw !== 'object' || raw === null) return { ...fallback };
  const s = raw as Record<string, unknown>;
  return {
    bestDistance: isNonNegativeInteger(s.bestDistance) ? s.bestDistance : fallback.bestDistance,
    bestCrystalsInRun: isNonNegativeInteger(s.bestCrystalsInRun)
      ? s.bestCrystalsInRun
      : fallback.bestCrystalsInRun,
    bestNoCollisionStreak: isNonNegativeInteger(s.bestNoCollisionStreak)
      ? s.bestNoCollisionStreak
      : fallback.bestNoCollisionStreak,
    totalObstaclesCleared: isNonNegativeInteger(s.totalObstaclesCleared)
      ? s.totalObstaclesCleared
      : fallback.totalObstaclesCleared,
    totalMissionsCompleted: isNonNegativeInteger(s.totalMissionsCompleted)
      ? s.totalMissionsCompleted
      : fallback.totalMissionsCompleted,
    totalRuns: isNonNegativeInteger(s.totalRuns) ? s.totalRuns : fallback.totalRuns,
    totalPlayTimeSeconds:
      typeof s.totalPlayTimeSeconds === 'number' &&
      Number.isFinite(s.totalPlayTimeSeconds) &&
      s.totalPlayTimeSeconds >= 0
        ? s.totalPlayTimeSeconds
        : fallback.totalPlayTimeSeconds,
    totalChasesEscaped: isNonNegativeInteger(s.totalChasesEscaped)
      ? s.totalChasesEscaped
      : fallback.totalChasesEscaped,
    totalEagleEscaped: isNonNegativeInteger(s.totalEagleEscaped)
      ? s.totalEagleEscaped
      : fallback.totalEagleEscaped ?? 0,
    totalFrontalDodged: isNonNegativeInteger(s.totalFrontalDodged)
      ? s.totalFrontalDodged
      : fallback.totalFrontalDodged ?? 0,
  };
}

function sanitizeRankingState(
  raw: unknown,
  fallback: PersistedRankingState,
): PersistedRankingState {
  if (typeof raw !== 'object' || raw === null) return { ...fallback, recentValidRuns: [...fallback.recentValidRuns] };
  const obj = raw as Record<string, unknown>;
  const recentValidRuns: PersistedRankingEntry[] = [];
  if (Array.isArray(obj.recentValidRuns)) {
    for (const item of obj.recentValidRuns) {
      if (typeof item !== 'object' || item === null) continue;
      const e = item as Record<string, unknown>;
      if (
        typeof e.runId === 'string' &&
        typeof e.seasonKey === 'string' &&
        typeof e.playerName === 'string' &&
        isNonNegativeInteger(e.distanceMeters) &&
        isNonNegativeInteger(e.score) &&
        isNonNegativeInteger(e.timestampMs) &&
        typeof e.skinId === 'string' &&
        (e.integrityStatus === 'VALID' || e.integrityStatus === 'SUSPECT') &&
        typeof e.gameVersion === 'string'
      ) {
        recentValidRuns.push({
          runId: e.runId,
          seasonKey: e.seasonKey,
          playerName: e.playerName.slice(0, 32),
          distanceMeters: e.distanceMeters,
          score: e.score,
          timestampMs: e.timestampMs,
          skinId: e.skinId,
          integrityStatus: e.integrityStatus,
          gameVersion: e.gameVersion,
        });
      }
      if (recentValidRuns.length >= 25) break;
    }
  }
  return {
    seasonKey: typeof obj.seasonKey === 'string' ? obj.seasonKey : fallback.seasonKey,
    seasonalBestDistance: isNonNegativeInteger(obj.seasonalBestDistance)
      ? obj.seasonalBestDistance
      : fallback.seasonalBestDistance,
    seasonalBestScore: isNonNegativeInteger(obj.seasonalBestScore)
      ? obj.seasonalBestScore
      : fallback.seasonalBestScore,
    allTimeBestDistance: isNonNegativeInteger(obj.allTimeBestDistance)
      ? obj.allTimeBestDistance
      : fallback.allTimeBestDistance,
    allTimeBestScore: isNonNegativeInteger(obj.allTimeBestScore)
      ? obj.allTimeBestScore
      : fallback.allTimeBestScore,
    recentValidRuns,
  };
}

export class LocalStorageAdapter {
  private readonly storageKey: string;
  private readonly storageBackend: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;

  constructor(
    storageKey: string = GAME_CONFIG.storageKey,
    storageBackend?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null,
  ) {
    this.storageKey = storageKey;
    if (storageBackend !== undefined) {
      this.storageBackend = storageBackend;
    } else {
      this.storageBackend = LocalStorageAdapter.resolveBrowserStorage();
    }
  }

  private static resolveBrowserStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
    if (typeof window === 'undefined') {
      return null;
    }
    try {
      const candidate = window.localStorage;
      if (!candidate) return LocalStorageAdapter.createMemoryFallbackStorage();
      const probeKey = '__srnw_storage_probe__';
      candidate.setItem(probeKey, '1');
      candidate.removeItem(probeKey);
      return candidate;
    } catch (err) {
      console.warn(
        '[LocalStorageAdapter] Browser localStorage is blocked or unavailable in this iframe context; using in-memory fallback.',
        err,
      );
      return LocalStorageAdapter.createMemoryFallbackStorage();
    }
  }

  private static createMemoryFallbackStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
    const store = new Map<string, string>();
    return {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    };
  }

  private cloneDefault(): PersistedPlayerData {
    return {
      ...DEFAULT_DATA,
      unlockedSkins: [...DEFAULT_DATA.unlockedSkins],
      unlockedHats: [...DEFAULT_DATA.unlockedHats],
      unlockedEffects: [...DEFAULT_DATA.unlockedEffects],
      unlockedCharacters: [],
      collectedLettersByWord: createDefaultWordLetters(),
      abilities: createDefaultAbilitiesRecord(),
      inventory: createEmptyInventory(),
      purchaseHistory: [],
      missions: {},
      activeRunMissionIds: [],
      stats: { ...DEFAULT_STATS },
      processedRewardTxIds: [],
      rankingState: { ...DEFAULT_RANKING_STATE, recentValidRuns: [] },
    };
  }

  load(): PersistedPlayerData {
    if (!this.storageBackend) {
      return this.cloneDefault();
    }

    try {
      const raw = this.storageBackend.getItem(this.storageKey);
      if (!raw) return this.cloneDefault();

      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (typeof parsed !== 'object' || parsed === null) return this.cloneDefault();

      const unlockedSkins = sanitizeStringArray(
        parsed.unlockedSkins,
        BODY_SKIN_CATALOG.map((s) => s.id),
        ['emerald'],
        DEFAULT_DATA.unlockedSkins,
      );
      const selectedSkinId =
        typeof parsed.selectedSkinId === 'string' && unlockedSkins.includes(parsed.selectedSkinId)
          ? parsed.selectedSkinId
          : 'emerald';

      const unlockedHats = sanitizeStringArray(
        parsed.unlockedHats,
        HAT_CATALOG.map((h) => h.id),
        ['none'],
        DEFAULT_DATA.unlockedHats,
      );
      const selectedHatId =
        typeof parsed.selectedHatId === 'string' && unlockedHats.includes(parsed.selectedHatId)
          ? parsed.selectedHatId
          : 'none';

      const unlockedEffects = sanitizeStringArray(
        parsed.unlockedEffects,
        BODY_EFFECT_CATALOG.map((e) => e.id),
        ['none'],
        DEFAULT_DATA.unlockedEffects,
      );
      const selectedEffectId =
        typeof parsed.selectedEffectId === 'string' && unlockedEffects.includes(parsed.selectedEffectId)
          ? parsed.selectedEffectId
          : 'none';

      const sanitizedWordLetters = sanitizeWordLetters(
        parsed.collectedLettersByWord,
        createDefaultWordLetters(),
      );
      const rawUnlockedCharacters = sanitizeStringArray(
        parsed.unlockedCharacters,
        SECRET_CHARACTER_CATALOG.map((c) => c.id),
        [],
        [],
      );
      const unlockedCharacters = reconcileSecretCharacterUnlocks(
        sanitizedWordLetters,
        rawUnlockedCharacters,
      ).reconciledUnlockedIds;
      const selectedCharacterId =
        typeof parsed.selectedCharacterId === 'string' &&
        unlockedCharacters.includes(parsed.selectedCharacterId)
          ? parsed.selectedCharacterId
          : null;

      const abilities = sanitizeAbilities(parsed.abilities, createDefaultAbilitiesRecord());
      const equippedAbilityId = AbilityId.SHIELD;

      const activeRunMissionIds = Array.isArray(parsed.activeRunMissionIds)
        ? parsed.activeRunMissionIds.filter((x): x is string => typeof x === 'string').slice(0, 3)
        : [];

      const loadedInventory = sanitizeInventory(parsed.inventory, createEmptyInventory());
      const loadedShieldCount = loadedInventory[PowerUpType.SHIELD] ?? 0;

      return {
        highScore: isNonNegativeInteger(parsed.highScore)
          ? parsed.highScore
          : DEFAULT_DATA.highScore,
        totalCrystals: isNonNegativeInteger(parsed.totalCrystals)
          ? parsed.totalCrystals
          : DEFAULT_DATA.totalCrystals,
        walletCrystals: isNonNegativeInteger(parsed.walletCrystals)
          ? parsed.walletCrystals
          : DEFAULT_DATA.walletCrystals,
        xp: isNonNegativeInteger(parsed.xp) ? parsed.xp : DEFAULT_DATA.xp,
        level:
          isNonNegativeInteger(parsed.level) && parsed.level >= 1
            ? parsed.level
            : DEFAULT_DATA.level,
        selectedSkinId,
        unlockedSkins,
        selectedHatId,
        unlockedHats,
        selectedEffectId,
        unlockedEffects,
        selectedCharacterId,
        unlockedCharacters,
        collectedLettersByWord: sanitizedWordLetters,
        abilities,
        equippedAbilityId,
        inventory: loadedInventory,
        purchaseHistory: sanitizePurchaseHistory(parsed.purchaseHistory, []),
        missions: sanitizeMissions(parsed.missions, {}),
        activeRunMissionIds,
        recentMissionIds: Array.isArray(parsed.recentMissionIds)
          ? parsed.recentMissionIds.filter((x): x is string => typeof x === 'string').slice(0, 12)
          : [],
        dailyCycleKey: typeof parsed.dailyCycleKey === 'string' ? parsed.dailyCycleKey : '',
        weeklyCycleKey: typeof parsed.weeklyCycleKey === 'string' ? parsed.weeklyCycleKey : '',
        stats: sanitizeStats(parsed.stats, DEFAULT_STATS),
        doubleTapWindowMs: isFiniteNumber(parsed.doubleTapWindowMs)
          ? clamp(Math.round(parsed.doubleTapWindowMs), 160, 500)
          : DEFAULT_DATA.doubleTapWindowMs,
        audioMuted:
          typeof parsed.audioMuted === 'boolean'
            ? parsed.audioMuted
            : DEFAULT_DATA.audioMuted,
        musicEnabled:
          typeof parsed.musicEnabled === 'boolean'
            ? parsed.musicEnabled
            : DEFAULT_DATA.musicEnabled,
        masterVolume: isFiniteNumber(parsed.masterVolume)
          ? clamp(parsed.masterVolume, 0, 1)
          : DEFAULT_DATA.masterVolume,
        musicVolume: isFiniteNumber(parsed.musicVolume)
          ? clamp(parsed.musicVolume, 0, 1)
          : DEFAULT_DATA.musicVolume,
        sfxVolume: isFiniteNumber(parsed.sfxVolume)
          ? clamp(parsed.sfxVolume, 0, 1)
          : DEFAULT_DATA.sfxVolume,
        shieldEquipped: loadedShieldCount > 0 && parsed.shieldEquipped === true,
        shieldConsumedNotice:
          loadedShieldCount === 0 && parsed.shieldConsumedNotice === true,
        quality: isValidQuality(parsed.quality)
          ? parsed.quality
          : DEFAULT_DATA.quality,
        runsSinceLastLetter: isNonNegativeInteger(parsed.runsSinceLastLetter)
          ? parsed.runsSinceLastLetter
          : DEFAULT_DATA.runsSinceLastLetter,
        lastSpawnedWordId:
          typeof parsed.lastSpawnedWordId === 'string' &&
          VALID_SECRET_WORD_ID_SET.has(parsed.lastSpawnedWordId)
            ? parsed.lastSpawnedWordId
            : null,
        lastSpawnedLetter:
          typeof parsed.lastSpawnedLetter === 'string' && parsed.lastSpawnedLetter.length === 1
            ? parsed.lastSpawnedLetter.toUpperCase()
            : null,
        lastLetterTimestampMs: isNonNegativeInteger(parsed.lastLetterTimestampMs)
          ? parsed.lastLetterTimestampMs
          : 0,
        activeObjectiveSnakeId:
          typeof parsed.activeObjectiveSnakeId === 'string' &&
          VALID_SECRET_WORD_ID_SET.has(parsed.activeObjectiveSnakeId)
            ? parsed.activeObjectiveSnakeId
            : null,
        recentSpawnedWordIds: Array.isArray(parsed.recentSpawnedWordIds)
          ? parsed.recentSpawnedWordIds
              .filter((x): x is string => typeof x === 'string' && VALID_SECRET_WORD_ID_SET.has(x))
              .slice(0, 6)
          : [],
        recentSpawnedLetters: Array.isArray(parsed.recentSpawnedLetters)
          ? parsed.recentSpawnedLetters
              .map((x) => (typeof x === 'string' ? x.trim().toUpperCase() : ''))
              .filter((x) => /^[A-Z]$/.test(x))
              .slice(0, 10)
          : [],
        letterSpawnCounts: sanitizeSpawnCountMap(parsed.letterSpawnCounts, null, {}),
        wordSpawnCounts: sanitizeSpawnCountMap(
          parsed.wordSpawnCounts,
          VALID_SECRET_WORD_ID_SET,
          {},
        ),
        lastRewardedAdTimestampMs: isNonNegativeInteger(parsed.lastRewardedAdTimestampMs)
          ? parsed.lastRewardedAdTimestampMs
          : 0,
        processedRewardTxIds: Array.isArray(parsed.processedRewardTxIds)
          ? parsed.processedRewardTxIds.filter((x): x is string => typeof x === 'string').slice(0, 40)
          : [],
        rankingState: sanitizeRankingState(parsed.rankingState, DEFAULT_RANKING_STATE),
        schemaVersion:
          isNonNegativeInteger(parsed.schemaVersion) && parsed.schemaVersion >= SAVE_SCHEMA_VERSION
            ? parsed.schemaVersion
            : SAVE_SCHEMA_VERSION,
        language: isValidLocaleId(parsed.language) ? parsed.language : DEFAULT_LOCALE,
        languageExplicitlySet:
          typeof parsed.languageExplicitlySet === 'boolean'
            ? parsed.languageExplicitlySet
            : isValidLocaleId(parsed.language),
        updatedAtMs: isNonNegativeInteger(parsed.updatedAtMs) ? parsed.updatedAtMs : 0,
      };
    } catch (err) {
      console.warn('[LocalStorageAdapter] Failed to read or parse saved data; using defaults.', err);
      return this.cloneDefault();
    }
  }

  save(partial: Partial<PersistedPlayerData>): PersistedPlayerData {
    const current = this.load();

    const unlockedSkins = partial.unlockedSkins
      ? sanitizeStringArray(
          partial.unlockedSkins,
          BODY_SKIN_CATALOG.map((s) => s.id),
          ['emerald'],
          current.unlockedSkins,
        )
      : [...current.unlockedSkins];
    const reqSkin = partial.selectedSkinId ?? current.selectedSkinId;
    const selectedSkinId = unlockedSkins.includes(reqSkin) ? reqSkin : 'emerald';

    const unlockedHats = partial.unlockedHats
      ? sanitizeStringArray(
          partial.unlockedHats,
          HAT_CATALOG.map((h) => h.id),
          ['none'],
          current.unlockedHats,
        )
      : [...current.unlockedHats];
    const reqHat = partial.selectedHatId ?? current.selectedHatId;
    const selectedHatId = unlockedHats.includes(reqHat) ? reqHat : 'none';

    const unlockedEffects = partial.unlockedEffects
      ? sanitizeStringArray(
          partial.unlockedEffects,
          BODY_EFFECT_CATALOG.map((e) => e.id),
          ['none'],
          current.unlockedEffects,
        )
      : [...current.unlockedEffects];
    const reqEffect = partial.selectedEffectId ?? current.selectedEffectId;
    const selectedEffectId = unlockedEffects.includes(reqEffect) ? reqEffect : 'none';

    const nextCollectedLetters = partial.collectedLettersByWord
      ? sanitizeWordLetters(partial.collectedLettersByWord, current.collectedLettersByWord)
      : sanitizeWordLetters(current.collectedLettersByWord, current.collectedLettersByWord);

    const rawUnlockedCharacters = partial.unlockedCharacters
      ? sanitizeStringArray(
          partial.unlockedCharacters,
          SECRET_CHARACTER_CATALOG.map((c) => c.id),
          [],
          current.unlockedCharacters,
        )
      : [...current.unlockedCharacters];
    const unlockedCharacters = reconcileSecretCharacterUnlocks(
      nextCollectedLetters,
      rawUnlockedCharacters,
    ).reconciledUnlockedIds;
    const reqChar =
      'selectedCharacterId' in partial ? partial.selectedCharacterId : current.selectedCharacterId;
    const selectedCharacterId =
      reqChar && unlockedCharacters.includes(reqChar) ? reqChar : null;

    const abilities = partial.abilities
      ? sanitizeAbilities(partial.abilities, current.abilities)
      : { ...current.abilities };
    const equippedAbilityId = AbilityId.SHIELD;

    const next: PersistedPlayerData = {
      highScore: isNonNegativeInteger(partial.highScore)
        ? partial.highScore
        : current.highScore,
      totalCrystals: isNonNegativeInteger(partial.totalCrystals)
        ? partial.totalCrystals
        : current.totalCrystals,
      walletCrystals: isNonNegativeInteger(partial.walletCrystals)
        ? partial.walletCrystals
        : current.walletCrystals,
      xp: isNonNegativeInteger(partial.xp) ? partial.xp : current.xp,
      level:
        isNonNegativeInteger(partial.level) && partial.level >= 1
          ? partial.level
          : current.level,
      selectedSkinId,
      unlockedSkins,
      selectedHatId,
      unlockedHats,
      selectedEffectId,
      unlockedEffects,
      selectedCharacterId,
      unlockedCharacters,
      collectedLettersByWord: nextCollectedLetters,
      abilities,
      equippedAbilityId,
      inventory: partial.inventory
        ? sanitizeInventory(partial.inventory, current.inventory)
        : { ...current.inventory },
      purchaseHistory: partial.purchaseHistory
        ? sanitizePurchaseHistory(partial.purchaseHistory, current.purchaseHistory)
        : [...current.purchaseHistory],
      missions: partial.missions
        ? sanitizeMissions(partial.missions, current.missions)
        : { ...current.missions },
      activeRunMissionIds: partial.activeRunMissionIds
        ? partial.activeRunMissionIds.slice(0, 3)
        : [...current.activeRunMissionIds],
      recentMissionIds: partial.recentMissionIds
        ? partial.recentMissionIds.slice(0, 12)
        : [...(current.recentMissionIds ?? [])],
      dailyCycleKey:
        typeof partial.dailyCycleKey === 'string'
          ? partial.dailyCycleKey
          : (current.dailyCycleKey ?? ''),
      weeklyCycleKey:
        typeof partial.weeklyCycleKey === 'string'
          ? partial.weeklyCycleKey
          : (current.weeklyCycleKey ?? ''),
      stats: partial.stats
        ? sanitizeStats(partial.stats, current.stats)
        : { ...current.stats },
      doubleTapWindowMs: isFiniteNumber(partial.doubleTapWindowMs)
        ? clamp(Math.round(partial.doubleTapWindowMs), 160, 500)
        : current.doubleTapWindowMs,
      audioMuted:
        typeof partial.audioMuted === 'boolean'
          ? partial.audioMuted
          : current.audioMuted,
      musicEnabled:
        typeof partial.musicEnabled === 'boolean'
          ? partial.musicEnabled
          : current.musicEnabled,
      masterVolume: isFiniteNumber(partial.masterVolume)
        ? clamp(partial.masterVolume, 0, 1)
        : current.masterVolume,
      musicVolume: isFiniteNumber(partial.musicVolume)
        ? clamp(partial.musicVolume, 0, 1)
        : current.musicVolume,
      sfxVolume: isFiniteNumber(partial.sfxVolume)
        ? clamp(partial.sfxVolume, 0, 1)
        : current.sfxVolume,
      shieldEquipped: (() => {
        const nextInv = partial.inventory
          ? sanitizeInventory(partial.inventory, current.inventory)
          : current.inventory;
        const count = nextInv[PowerUpType.SHIELD] ?? 0;
        if (count <= 0) return false;
        return typeof partial.shieldEquipped === 'boolean'
          ? partial.shieldEquipped
          : current.shieldEquipped;
      })(),
      shieldConsumedNotice: (() => {
        const nextInv = partial.inventory
          ? sanitizeInventory(partial.inventory, current.inventory)
          : current.inventory;
        const count = nextInv[PowerUpType.SHIELD] ?? 0;
        if (count > 0) return false;
        return typeof partial.shieldConsumedNotice === 'boolean'
          ? partial.shieldConsumedNotice
          : current.shieldConsumedNotice;
      })(),
      quality: isValidQuality(partial.quality) ? partial.quality : current.quality,
      runsSinceLastLetter: isNonNegativeInteger(partial.runsSinceLastLetter)
        ? partial.runsSinceLastLetter
        : (current.runsSinceLastLetter ?? 2),
      lastSpawnedWordId:
        'lastSpawnedWordId' in partial
          ? (partial.lastSpawnedWordId && VALID_SECRET_WORD_ID_SET.has(partial.lastSpawnedWordId)
              ? partial.lastSpawnedWordId
              : null)
          : (current.lastSpawnedWordId ?? null),
      lastSpawnedLetter:
        'lastSpawnedLetter' in partial
          ? (partial.lastSpawnedLetter ?? null)
          : (current.lastSpawnedLetter ?? null),
      lastLetterTimestampMs: isNonNegativeInteger(partial.lastLetterTimestampMs)
        ? partial.lastLetterTimestampMs
        : (current.lastLetterTimestampMs ?? 0),
      activeObjectiveSnakeId:
        'activeObjectiveSnakeId' in partial
          ? (partial.activeObjectiveSnakeId &&
            VALID_SECRET_WORD_ID_SET.has(partial.activeObjectiveSnakeId)
              ? partial.activeObjectiveSnakeId
              : null)
          : (current.activeObjectiveSnakeId ?? null),
      recentSpawnedWordIds: Array.isArray(partial.recentSpawnedWordIds)
        ? partial.recentSpawnedWordIds
            .filter((x): x is string => typeof x === 'string' && VALID_SECRET_WORD_ID_SET.has(x))
            .slice(0, 6)
        : [...(current.recentSpawnedWordIds ?? [])],
      recentSpawnedLetters: Array.isArray(partial.recentSpawnedLetters)
        ? partial.recentSpawnedLetters
            .map((x) => (typeof x === 'string' ? x.trim().toUpperCase() : ''))
            .filter((x) => /^[A-Z]$/.test(x))
            .slice(0, 10)
        : [...(current.recentSpawnedLetters ?? [])],
      letterSpawnCounts: partial.letterSpawnCounts
        ? sanitizeSpawnCountMap(partial.letterSpawnCounts, null, current.letterSpawnCounts ?? {})
        : { ...(current.letterSpawnCounts ?? {}) },
      wordSpawnCounts: partial.wordSpawnCounts
        ? sanitizeSpawnCountMap(
            partial.wordSpawnCounts,
            VALID_SECRET_WORD_ID_SET,
            current.wordSpawnCounts ?? {},
          )
        : { ...(current.wordSpawnCounts ?? {}) },
      lastRewardedAdTimestampMs: isNonNegativeInteger(partial.lastRewardedAdTimestampMs)
        ? partial.lastRewardedAdTimestampMs
        : (current.lastRewardedAdTimestampMs ?? 0),
      processedRewardTxIds: Array.isArray(partial.processedRewardTxIds)
        ? partial.processedRewardTxIds.filter((x): x is string => typeof x === 'string').slice(-40)
        : [...(current.processedRewardTxIds ?? [])],
      rankingState: partial.rankingState
        ? sanitizeRankingState(partial.rankingState, current.rankingState ?? DEFAULT_RANKING_STATE)
        : sanitizeRankingState(current.rankingState, DEFAULT_RANKING_STATE),
      schemaVersion: SAVE_SCHEMA_VERSION,
      language: isValidLocaleId(partial.language)
        ? partial.language
        : (current.language ?? DEFAULT_LOCALE),
      languageExplicitlySet:
        typeof partial.languageExplicitlySet === 'boolean'
          ? partial.languageExplicitlySet
          : Boolean(current.languageExplicitlySet),
      updatedAtMs: isNonNegativeInteger(partial.updatedAtMs) ? partial.updatedAtMs : Date.now(),
    };

    if (this.storageBackend) {
      try {
        this.storageBackend.setItem(this.storageKey, JSON.stringify(next));
      } catch (err) {
        console.warn('[LocalStorageAdapter] Failed to persist data to storage backend.', err);
      }
    }

    return next;
  }

  getStorageKey(): string {
    return this.storageKey;
  }

  readRawByKey(key: string): string | null {
    if (!this.storageBackend) return null;
    try {
      const raw = this.storageBackend.getItem(key);
      return typeof raw === 'string' && raw.length > 0 ? raw : null;
    } catch (err) {
      console.warn(`[LocalStorageAdapter] Failed to read raw key "${key}".`, err);
      return null;
    }
  }

  removeRawByKey(key: string): boolean {
    if (!this.storageBackend) return false;
    try {
      this.storageBackend.removeItem(key);
      return true;
    } catch (err) {
      console.warn(`[LocalStorageAdapter] Failed to remove raw key "${key}".`, err);
      return false;
    }
  }

  parseSerialized(raw: string | null | undefined): PersistedPlayerData | null {
    if (!raw || typeof raw !== 'string') return null;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return null;
      }
      const mem: Record<string, string> = { [this.storageKey]: raw };
      const tempAdapter = new LocalStorageAdapter(this.storageKey, {
        getItem: (k) => mem[k] ?? null,
        setItem: (k, v) => {
          mem[k] = v;
        },
        removeItem: (k) => {
          delete mem[k];
        },
      });
      return tempAdapter.load();
    } catch (err) {
      console.warn('[LocalStorageAdapter] Failed to parse serialized snapshot.', err);
      return null;
    }
  }

  createDefaultData(): PersistedPlayerData {
    return this.cloneDefault();
  }

  hasRawData(): boolean {
    if (!this.storageBackend) return false;
    try {
      const raw = this.storageBackend.getItem(this.storageKey);
      return typeof raw === 'string' && raw.length > 0;
    } catch (err) {
      console.warn('[LocalStorageAdapter] Failed to check storage key presence.', err);
      return false;
    }
  }

  /**
   * Aplica atualização parcial sobre um snapshot base já validado sem tocar no backend local.
   */
  applyPartial(
    base: PersistedPlayerData,
    partial: Partial<PersistedPlayerData>,
  ): PersistedPlayerData {
    const mem: Record<string, string> = { [this.storageKey]: JSON.stringify(base) };
    const temp = new LocalStorageAdapter(this.storageKey, {
      getItem: (k) => mem[k] ?? null,
      setItem: (k, v) => {
        mem[k] = v;
      },
      removeItem: (k) => {
        delete mem[k];
      },
    });
    return temp.save(partial);
  }

  /**
   * Mescla pura de dois snapshots validados (local + nuvem CrazyGames):
   * - Preserva maior pontuação, distância, cristais, XP, nível, habilidades, inventário e estatísticas
   * - Deduplica histórico de compras (`id`) e transações de recompensa (`processedRewardTxIds`)
   * - Mescla missões preservando progresso máximo e conclusões sem duplicar recompensas
   * - Respeita preferência explícita de idioma (mais recente em caso de conflito; padrão EN)
   */
  mergeSnapshots(
    local: PersistedPlayerData,
    remote: PersistedPlayerData,
  ): PersistedPlayerData {
    const mergedLetters: Record<string, boolean[]> = {};
    for (const char of SECRET_CHARACTER_CATALOG) {
      const locArr = local.collectedLettersByWord[char.id] ?? [];
      const remArr = remote.collectedLettersByWord[char.id] ?? [];
      mergedLetters[char.id] = new Array<boolean>(char.word.length)
        .fill(false)
        .map((_, idx) => Boolean(locArr[idx] || remArr[idx]));
    }

    const mergedAbilities: PersistedAbilitiesRecord = { ...local.abilities };
    for (const id of ALL_ABILITY_IDS) {
      mergedAbilities[id] = {
        unlocked: true,
        level: Math.max(local.abilities[id].level, remote.abilities[id].level),
      };
    }

    const mergedInventory = { ...local.inventory };
    for (const type of ALL_POWERUP_TYPES) {
      mergedInventory[type] = Math.max(local.inventory[type] ?? 0, remote.inventory[type] ?? 0);
    }

    const seenPurchaseIds = new Set<string>();
    const mergedPurchases: PurchaseRecord[] = [];
    for (const p of [...local.purchaseHistory, ...remote.purchaseHistory]) {
      if (!seenPurchaseIds.has(p.id)) {
        seenPurchaseIds.add(p.id);
        mergedPurchases.push(p);
      }
    }
    mergedPurchases.sort((a, b) => b.timestamp - a.timestamp);

    const mergedMissions: Record<string, PersistedMissionEntry> = { ...local.missions };
    for (const [mId, remEntry] of Object.entries(remote.missions)) {
      const locEntry = mergedMissions[mId];
      if (!locEntry) {
        mergedMissions[mId] = { ...remEntry };
      } else {
        mergedMissions[mId] = {
          progress: Math.max(locEntry.progress, remEntry.progress),
          completed: Boolean(locEntry.completed || remEntry.completed),
          claimed: Boolean(locEntry.claimed || remEntry.claimed),
        };
      }
    }

    const mergedTxIds = Array.from(
      new Set([
        ...(local.processedRewardTxIds ?? []),
        ...(remote.processedRewardTxIds ?? []),
      ]),
    ).slice(-40);

    const localRank = local.rankingState ?? DEFAULT_RANKING_STATE;
    const remoteRank = remote.rankingState ?? DEFAULT_RANKING_STATE;
    const seenRunIds = new Set<string>();
    const mergedRecentRuns: PersistedRankingEntry[] = [];
    for (const entry of [...localRank.recentValidRuns, ...remoteRank.recentValidRuns]) {
      if (!seenRunIds.has(entry.runId)) {
        seenRunIds.add(entry.runId);
        mergedRecentRuns.push(entry);
      }
    }
    mergedRecentRuns.sort((a, b) => b.timestampMs - a.timestampMs);

    const localExplicit = Boolean(local.languageExplicitlySet);
    const remoteExplicit = Boolean(remote.languageExplicitlySet);
    let resolvedLanguage: LocaleId = DEFAULT_LOCALE;
    let resolvedExplicit = false;
    if (localExplicit && !remoteExplicit) {
      resolvedLanguage = isValidLocaleId(local.language) ? local.language : DEFAULT_LOCALE;
      resolvedExplicit = true;
    } else if (!localExplicit && remoteExplicit) {
      resolvedLanguage = isValidLocaleId(remote.language) ? remote.language : DEFAULT_LOCALE;
      resolvedExplicit = true;
    } else if (localExplicit && remoteExplicit) {
      const useRemote = (remote.updatedAtMs ?? 0) >= (local.updatedAtMs ?? 0);
      const chosen = useRemote ? remote.language : local.language;
      resolvedLanguage = isValidLocaleId(chosen) ? chosen : DEFAULT_LOCALE;
      resolvedExplicit = true;
    }

    return this.applyPartial(local, {
      highScore: Math.max(local.highScore, remote.highScore),
      totalCrystals: Math.max(local.totalCrystals, remote.totalCrystals),
      walletCrystals: Math.max(local.walletCrystals, remote.walletCrystals),
      xp: Math.max(local.xp, remote.xp),
      level: Math.max(local.level, remote.level),
      unlockedSkins: Array.from(new Set([...local.unlockedSkins, ...remote.unlockedSkins])),
      unlockedHats: Array.from(new Set([...local.unlockedHats, ...remote.unlockedHats])),
      unlockedEffects: Array.from(new Set([...local.unlockedEffects, ...remote.unlockedEffects])),
      unlockedCharacters: reconcileSecretCharacterUnlocks(
        mergedLetters,
        Array.from(new Set([...local.unlockedCharacters, ...remote.unlockedCharacters])),
      ).reconciledUnlockedIds,
      collectedLettersByWord: mergedLetters,
      abilities: mergedAbilities,
      inventory: mergedInventory,
      purchaseHistory: mergedPurchases.slice(0, 120),
      missions: mergedMissions,
      stats: {
        bestDistance: Math.max(local.stats.bestDistance, remote.stats.bestDistance),
        bestCrystalsInRun: Math.max(local.stats.bestCrystalsInRun, remote.stats.bestCrystalsInRun),
        bestNoCollisionStreak: Math.max(
          local.stats.bestNoCollisionStreak,
          remote.stats.bestNoCollisionStreak,
        ),
        totalObstaclesCleared: Math.max(
          local.stats.totalObstaclesCleared,
          remote.stats.totalObstaclesCleared,
        ),
        totalMissionsCompleted: Math.max(
          local.stats.totalMissionsCompleted,
          remote.stats.totalMissionsCompleted,
        ),
        totalRuns: Math.max(local.stats.totalRuns, remote.stats.totalRuns),
        totalPlayTimeSeconds: Math.max(
          local.stats.totalPlayTimeSeconds,
          remote.stats.totalPlayTimeSeconds,
        ),
        totalChasesEscaped: Math.max(local.stats.totalChasesEscaped, remote.stats.totalChasesEscaped),
        totalEagleEscaped: Math.max(
          local.stats.totalEagleEscaped ?? 0,
          remote.stats.totalEagleEscaped ?? 0,
        ),
        totalFrontalDodged: Math.max(
          local.stats.totalFrontalDodged ?? 0,
          remote.stats.totalFrontalDodged ?? 0,
        ),
      },
      processedRewardTxIds: mergedTxIds,
      lastRewardedAdTimestampMs: Math.max(
        local.lastRewardedAdTimestampMs ?? 0,
        remote.lastRewardedAdTimestampMs ?? 0,
      ),
      rankingState: {
        seasonKey: localRank.seasonKey || remoteRank.seasonKey,
        seasonalBestDistance: Math.max(
          localRank.seasonalBestDistance,
          remoteRank.seasonalBestDistance,
        ),
        seasonalBestScore: Math.max(localRank.seasonalBestScore, remoteRank.seasonalBestScore),
        allTimeBestDistance: Math.max(localRank.allTimeBestDistance, remoteRank.allTimeBestDistance),
        allTimeBestScore: Math.max(localRank.allTimeBestScore, remoteRank.allTimeBestScore),
        recentValidRuns: mergedRecentRuns.slice(0, 25),
      },
      activeObjectiveSnakeId:
        (remote.updatedAtMs ?? 0) > (local.updatedAtMs ?? 0)
          ? (remote.activeObjectiveSnakeId ?? local.activeObjectiveSnakeId ?? null)
          : (local.activeObjectiveSnakeId ?? remote.activeObjectiveSnakeId ?? null),
      recentSpawnedWordIds:
        (remote.lastLetterTimestampMs ?? 0) > (local.lastLetterTimestampMs ?? 0)
          ? [...(remote.recentSpawnedWordIds ?? [])]
          : [...(local.recentSpawnedWordIds ?? [])],
      recentSpawnedLetters:
        (remote.lastLetterTimestampMs ?? 0) > (local.lastLetterTimestampMs ?? 0)
          ? [...(remote.recentSpawnedLetters ?? [])]
          : [...(local.recentSpawnedLetters ?? [])],
      letterSpawnCounts: (() => {
        const merged: Record<string, number> = { ...(local.letterSpawnCounts ?? {}) };
        for (const [k, v] of Object.entries(remote.letterSpawnCounts ?? {})) {
          merged[k] = Math.max(merged[k] ?? 0, v);
        }
        return merged;
      })(),
      wordSpawnCounts: (() => {
        const merged: Record<string, number> = { ...(local.wordSpawnCounts ?? {}) };
        for (const [k, v] of Object.entries(remote.wordSpawnCounts ?? {})) {
          merged[k] = Math.max(merged[k] ?? 0, v);
        }
        return merged;
      })(),
      language: resolvedLanguage,
      languageExplicitlySet: resolvedExplicit,
      updatedAtMs: Math.max(local.updatedAtMs ?? 0, remote.updatedAtMs ?? 0, Date.now()),
    });
  }

  /**
   * Mescla progresso salvo em nuvem (ex.: CrazyGames SDK.data) com o progresso local
   * preservando o maior avanço, todas as skins/personagens/letras desbloqueadas e sem
   * nunca sobrescrever ou apagar dados locais válidos em caso de falha de rede.
   */
  mergeWithRemoteRaw(remoteRaw: string | null | undefined): PersistedPlayerData {
    const local = this.load();
    const remote = this.parseSerialized(remoteRaw);
    if (!remote) return local;
    const merged = this.mergeSnapshots(local, remote);
    return this.save(merged);
  }

  reset(): PersistedPlayerData {
    if (this.storageBackend) {
      try {
        this.storageBackend.removeItem(this.storageKey);
      } catch (err) {
        console.warn('[LocalStorageAdapter] Failed to remove storage key during reset.', err);
      }
    }
    return this.load();
  }
}
