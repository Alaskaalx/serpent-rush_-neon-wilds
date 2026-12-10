import type { CrazyGamesSDKManager } from './CrazyGamesSDKManager';
import type { LeaderboardSubmitResult } from './PlatformAdapter';

/**
 * Modular manager for CrazyGames SDK v3 Leaderboard score submissions.
 *
 * Basic Launch compliance:
 * - Disabled by default (`policy.leaderboardEnabled === false`) unless explicitly enabled
 *   and configured in the CrazyGames Developer Portal.
 * - Never sends fake scores, test data, or requests to unconfigured endpoints.
 * - Validates finite positive numeric values and deduplicates submissions by `runId`.
 */
export class CrazyGamesLeaderboardManager {
  private readonly sdkManager: CrazyGamesSDKManager;
  private readonly submittedRunIds = new Set<string>();
  private submitCount = 0;

  constructor(sdkManager: CrazyGamesSDKManager) {
    this.sdkManager = sdkManager;
  }

  isConfigured(): boolean {
    if (!this.sdkManager.policy.leaderboardEnabled) return false;
    const sdk = this.sdkManager.getRawSdk();
    const mod = sdk?.leaderboard;
    return Boolean(mod && typeof mod.submitScore === 'function');
  }

  getSubmitCount(): number {
    return this.submitCount;
  }

  async submitScore(scoreValue: number, runId?: string): Promise<LeaderboardSubmitResult> {
    if (!this.sdkManager.policy.leaderboardEnabled) {
      return { ok: false, reason: 'LEADERBOARD_DISABLED' };
    }
    const sdk = this.sdkManager.getRawSdk();
    if (!sdk) {
      return { ok: false, reason: 'SDK_UNAVAILABLE' };
    }
    const mod = sdk.leaderboard;
    if (!mod || typeof mod.submitScore !== 'function') {
      return { ok: false, reason: 'LEADERBOARD_UNAVAILABLE' };
    }
    if (!Number.isFinite(scoreValue)) {
      return { ok: false, reason: 'INVALID_SCORE' };
    }
    const safeScore = Math.max(0, Math.round(scoreValue));
    if (safeScore <= 0) {
      return { ok: false, reason: 'ZERO_DISTANCE' };
    }
    if (runId && this.submittedRunIds.has(runId)) {
      return { ok: false, reason: 'DUPLICATE_RUN_SUBMISSION' };
    }

    try {
      await mod.submitScore({ score: safeScore });
      if (runId) {
        this.submittedRunIds.add(runId);
        if (this.submittedRunIds.size > 64) {
          const oldest = this.submittedRunIds.values().next().value;
          if (oldest) this.submittedRunIds.delete(oldest);
        }
      }
      this.submitCount += 1;
      return { ok: true, reason: 'SUBMITTED' };
    } catch (err) {
      console.warn('[CrazyGamesLeaderboardManager] submitScore failed.', err);
      return { ok: false, reason: 'SUBMIT_ERROR' };
    }
  }
}
