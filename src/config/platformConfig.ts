/**
 * Publication policy configuration for CrazyGames integration.
 *
 * When `CRAZYGAMES_BASIC_LAUNCH` is `true`:
 * - Ads (midgame, rewarded, banner, responsive banner) are completely disabled;
 *   no `SDK.ad.*` or `SDK.banner.*` calls are issued and no ad UI is shown.
 * - External login, `showAuthPrompt`, `showAccountLinkPrompt`, and automatic
 *   `SDK.user.*` queries are disabled; players play seamlessly as guests while
 *   still benefiting from official `SDK.data` cloud/local persistence.
 * - `SDK.leaderboard.submitScore` is disabled until officially authorized and
 *   configured for Full Launch.
 * - Only official SDK v3 lifecycle, settings (`muteAudio`), and Data Module
 *   features actually implemented by the game are invoked.
 *
 * Flip to `false` when promoting the build to CrazyGames Full Launch after
 * Basic Launch approval and portal monetization/leaderboard configuration.
 */
export const CRAZYGAMES_BASIC_LAUNCH = true;

/** Official CrazyGames SDK v3 Data Module storage limit per player (1 MB). */
export const CRAZYGAMES_DATA_MAX_BYTES = 1_048_576;

/** Safe serialization ceiling before automatic history compaction kicks in. */
export const CRAZYGAMES_DATA_SAFE_BUDGET_BYTES = 950_000;

export interface PlatformPublicationPolicy {
  readonly basicLaunch: boolean;
  readonly adsEnabled: boolean;
  readonly bannersEnabled: boolean;
  readonly userAuthEnabled: boolean;
  readonly leaderboardEnabled: boolean;
}

export function getDefaultPlatformPublicationPolicy(): PlatformPublicationPolicy {
  return {
    basicLaunch: CRAZYGAMES_BASIC_LAUNCH,
    adsEnabled: !CRAZYGAMES_BASIC_LAUNCH,
    bannersEnabled: false,
    userAuthEnabled: !CRAZYGAMES_BASIC_LAUNCH,
    leaderboardEnabled: !CRAZYGAMES_BASIC_LAUNCH,
  };
}
