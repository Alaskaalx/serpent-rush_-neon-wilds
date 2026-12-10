import {
  BODY_SKIN_CATALOG,
  SECRET_CHARACTER_CATALOG,
  type BodySkinSpec,
  type SecretWordCharacterSpec,
} from '../config/customizationConfig';
import type { SkinRarity } from '../config/economyConfig';
import type { CrazyGamesSDKManager } from './CrazyGamesSDKManager';

const DEFAULT_FREE_STARTER_SKIN_ID = 'emerald';

const RARE_AND_ABOVE_RARITIES: ReadonlySet<SkinRarity> = new Set<SkinRarity>([
  'RARA',
  'EPICA',
  'LENDARIA',
  'MITICA',
  'ESPECIAL',
  'SECRETA',
]);

export interface CollectionCompletionSnapshot {
  readonly totalAcquirableSnakes: number;
  readonly unlockedAcquirableSnakes: number;
  readonly totalRareSnakes: number;
  readonly unlockedRareSnakes: number;
  /** 0..100 */
  readonly snakeCollectionProgress: number;
  /** 0..100 */
  readonly rareCollectionProgress: number;
  /** Weighted formula: (snakeCollectionProgress * 0.70) + (rareCollectionProgress * 0.30), clamped 0..100 */
  readonly completionPercentage: number;
}

export interface CollectionCompletionReportResult {
  readonly snapshot: CollectionCompletionSnapshot;
  readonly changed: boolean;
  readonly reportedToSdk: boolean;
  readonly reason: string;
}

/**
 * Pure deterministic calculation of permanent snake collection completion using the real game catalogs.
 *
 * Rules:
 * - Uses only real acquirable/unlockable snakes from `BODY_SKIN_CATALOG` (excluding free starter `'emerald'`)
 *   and `SECRET_CHARACTER_CATALOG`.
 * - Never counts locked snakes, unknown IDs, duplicate IDs, equipping/switching, crystals, XP, or repeated runs.
 * - Formula: `completion = clamp((snakeCollectionProgress * 0.70) + (rareCollectionProgress * 0.30), 0, 100)`.
 */
export function computeSnakeCollectionCompletion(
  unlockedSkinIds: readonly string[],
  unlockedSecretCharacterIds: readonly string[],
  bodySkins: readonly BodySkinSpec[] = BODY_SKIN_CATALOG,
  secretCharacters: readonly SecretWordCharacterSpec[] = SECRET_CHARACTER_CATALOG,
): CollectionCompletionSnapshot {
  const acquirableSkins = bodySkins.filter((skin) => skin.id !== DEFAULT_FREE_STARTER_SKIN_ID);
  const validSkinMap = new Map<string, BodySkinSpec>(acquirableSkins.map((s) => [s.id, s]));
  const validSecretMap = new Map<string, SecretWordCharacterSpec>(
    secretCharacters.map((c) => [c.id, c]),
  );

  const uniqueUnlockedSkinIds = new Set<string>();
  for (const id of unlockedSkinIds) {
    if (validSkinMap.has(id)) {
      uniqueUnlockedSkinIds.add(id);
    }
  }

  const uniqueUnlockedSecretIds = new Set<string>();
  for (const id of unlockedSecretCharacterIds) {
    if (validSecretMap.has(id)) {
      uniqueUnlockedSecretIds.add(id);
    }
  }

  const totalAcquirableSnakes = acquirableSkins.length + secretCharacters.length;
  const unlockedAcquirableSnakes = uniqueUnlockedSkinIds.size + uniqueUnlockedSecretIds.size;

  const totalRareSnakes =
    acquirableSkins.filter((s) => RARE_AND_ABOVE_RARITIES.has(s.rarity)).length +
    secretCharacters.filter((c) => RARE_AND_ABOVE_RARITIES.has(c.rarity)).length;

  let unlockedRareSnakes = 0;
  for (const id of uniqueUnlockedSkinIds) {
    const spec = validSkinMap.get(id);
    if (spec && RARE_AND_ABOVE_RARITIES.has(spec.rarity)) {
      unlockedRareSnakes += 1;
    }
  }
  for (const id of uniqueUnlockedSecretIds) {
    const spec = validSecretMap.get(id);
    if (spec && RARE_AND_ABOVE_RARITIES.has(spec.rarity)) {
      unlockedRareSnakes += 1;
    }
  }

  const snakeCollectionProgress =
    totalAcquirableSnakes > 0
      ? Math.min(100, Math.max(0, (unlockedAcquirableSnakes / totalAcquirableSnakes) * 100))
      : 0;
  const rareCollectionProgress =
    totalRareSnakes > 0
      ? Math.min(100, Math.max(0, (unlockedRareSnakes / totalRareSnakes) * 100))
      : 0;

  const rawCompletion = snakeCollectionProgress * 0.7 + rareCollectionProgress * 0.3;
  const clampedCompletion = Math.min(100, Math.max(0, Math.round(rawCompletion * 100) / 100));

  return {
    totalAcquirableSnakes,
    unlockedAcquirableSnakes,
    totalRareSnakes,
    unlockedRareSnakes,
    snakeCollectionProgress: Math.round(snakeCollectionProgress * 100) / 100,
    rareCollectionProgress: Math.round(rareCollectionProgress * 100) / 100,
    completionPercentage: clampedCompletion,
  };
}

/**
 * Modular manager for reporting permanent snake collection completion to CrazyGames SDK v3
 * (`window.CrazyGames.SDK.game.reportGameCompletedPercentage(percentage)`).
 *
 * - Reports ONLY when the computed collection percentage genuinely changes.
 * - Never fires during ordinary gameplay ticks, crystal collection, XP gain, or character switching.
 * - Gracefully no-ops if the SDK or `reportGameCompletedPercentage` method is unavailable.
 */
export class CrazyGamesProgressManager {
  private readonly sdkManager: CrazyGamesSDKManager;
  private lastReportedPercentage: number | null = null;
  private reportCallCount = 0;

  constructor(sdkManager: CrazyGamesSDKManager) {
    this.sdkManager = sdkManager;
  }

  getLastReportedPercentage(): number | null {
    return this.lastReportedPercentage;
  }

  getReportCallCount(): number {
    return this.reportCallCount;
  }

  syncCollectionCompletion(
    unlockedSkinIds: readonly string[],
    unlockedSecretCharacterIds: readonly string[],
  ): CollectionCompletionReportResult {
    const snapshot = computeSnakeCollectionCompletion(unlockedSkinIds, unlockedSecretCharacterIds);
    const nextPct = snapshot.completionPercentage;

    if (this.lastReportedPercentage === null && nextPct === 0) {
      this.lastReportedPercentage = 0;
      return {
        snapshot,
        changed: false,
        reportedToSdk: false,
        reason: 'INITIAL_ZERO_BASELINE',
      };
    }

    if (this.lastReportedPercentage !== null && this.lastReportedPercentage === nextPct) {
      return {
        snapshot,
        changed: false,
        reportedToSdk: false,
        reason: 'UNCHANGED',
      };
    }

    const sdk = this.sdkManager.getRawSdk();
    if (!sdk) {
      return {
        snapshot,
        changed: true,
        reportedToSdk: false,
        reason: 'SDK_UNAVAILABLE',
      };
    }

    const reportFn = sdk.game?.reportGameCompletedPercentage;
    if (typeof reportFn !== 'function') {
      return {
        snapshot,
        changed: true,
        reportedToSdk: false,
        reason: 'API_UNAVAILABLE',
      };
    }

    try {
      reportFn.call(sdk.game, nextPct);
      this.lastReportedPercentage = nextPct;
      this.reportCallCount += 1;
      return {
        snapshot,
        changed: true,
        reportedToSdk: true,
        reason: 'REPORTED',
      };
    } catch (err) {
      console.warn('[CrazyGamesProgressManager] reportGameCompletedPercentage failed.', err);
      return {
        snapshot,
        changed: true,
        reportedToSdk: false,
        reason: 'SDK_ERROR',
      };
    }
  }
}
