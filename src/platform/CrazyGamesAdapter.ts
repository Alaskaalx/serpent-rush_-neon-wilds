import { CRAZYGAMES_BASIC_LAUNCH } from '../config/platformConfig';
import { CrazyGamesAudioManager } from './CrazyGamesAudioManager';
import { CrazyGamesDataManager } from './CrazyGamesDataManager';
import { CrazyGamesGameplayManager } from './CrazyGamesGameplayManager';
import { CrazyGamesLeaderboardManager } from './CrazyGamesLeaderboardManager';
import { CrazyGamesProgressManager } from './CrazyGamesProgressManager';
import {
  CrazyGamesSDKManager,
  withSdkTimeout,
  type CrazyGamesSDKManagerOptions,
  type CrazyGamesUserData,
} from './CrazyGamesSDKManager';
import type {
  AdRequestResult,
  AdType,
  LeaderboardSubmitResult,
  PlatformAdapter,
  PlatformAuthListener,
  PlatformDeviceType,
  PlatformExecutionMode,
  PlatformGameSettings,
  PlatformInitResult,
  PlatformSettingsListener,
  PlatformUserProfile,
} from './PlatformAdapter';

export { CRAZYGAMES_BASIC_LAUNCH };
export type CrazyGamesAdapterOptions = CrazyGamesSDKManagerOptions;

function sanitizeCrazyGamesUser(
  user: CrazyGamesUserData | null | undefined,
): PlatformUserProfile | null {
  if (!user || typeof user.username !== 'string' || !user.username.trim()) {
    return null;
  }
  return {
    username: user.username.trim().slice(0, 32),
    profilePictureUrl:
      typeof user.profilePictureUrl === 'string' && user.profilePictureUrl.startsWith('https://')
        ? user.profilePictureUrl
        : undefined,
    isGuest: false,
  };
}

/**
 * Facade oficial do CrazyGames HTML5 SDK v3 (Basic Launch safe).
 *
 * Delegação modular limpa:
 * - `sdkManager`         (CrazyGamesSDKManager): init único, timeouts, environment, systemInfo, política Basic Launch
 * - `gameplayManager`    (CrazyGamesGameplayManager): loadingStart/Stop, gameplayStart/Stop, happytime
 * - `audioManager`       (CrazyGamesAudioManager): muteAudio da plataforma + listener deduplicado
 * - `dataManager`        (CrazyGamesDataManager): SDK.data (getItem/setItem/removeItem/clear) + limite 1 MB
 * - `progressManager`    (CrazyGamesProgressManager): cálculo e reporte real de conclusão de coleção
 * - `leaderboardManager` (CrazyGamesLeaderboardManager): envio modular desativado no Basic Launch
 */
export class CrazyGamesAdapter implements PlatformAdapter {
  readonly name = 'crazygames';
  readonly sdkManager: CrazyGamesSDKManager;
  readonly gameplayManager: CrazyGamesGameplayManager;
  readonly audioManager: CrazyGamesAudioManager;
  readonly dataManager: CrazyGamesDataManager;
  readonly progressManager: CrazyGamesProgressManager;
  readonly leaderboardManager: CrazyGamesLeaderboardManager;

  private adInFlight = false;
  private adblockDetected = false;

  constructor(options: CrazyGamesAdapterOptions = {}) {
    this.sdkManager = new CrazyGamesSDKManager(options);
    this.gameplayManager = new CrazyGamesGameplayManager(this.sdkManager);
    this.audioManager = new CrazyGamesAudioManager(this.sdkManager);
    this.dataManager = new CrazyGamesDataManager(this.sdkManager);
    this.progressManager = new CrazyGamesProgressManager(this.sdkManager);
    this.leaderboardManager = new CrazyGamesLeaderboardManager(this.sdkManager);
  }

  async init(): Promise<PlatformInitResult> {
    const result = await this.sdkManager.init();
    if (result.available && this.sdkManager.policy.adsEnabled) {
      this.adblockDetected = await this.hasAdblock();
    } else {
      this.adblockDetected = false;
    }
    return result;
  }

  getEnvironment(): string {
    return this.sdkManager.getEnvironment();
  }

  getMode(): PlatformExecutionMode {
    return this.sdkManager.getMode();
  }

  getDeviceType(): PlatformDeviceType {
    return this.sdkManager.getDeviceType();
  }

  isBasicLaunchMode(): boolean {
    return this.sdkManager.isBasicLaunchMode();
  }

  isSdkAvailable(): boolean {
    return this.sdkManager.isSdkAvailable();
  }

  areAdsEnabled(): boolean {
    return this.sdkManager.policy.adsEnabled;
  }

  async hasAdblock(): Promise<boolean> {
    if (!this.sdkManager.policy.adsEnabled || !this.isSdkAvailable()) return false;
    const fn = this.sdkManager.getRawSdk()?.ad?.hasAdblock;
    if (typeof fn !== 'function') return false;
    try {
      const result = await withSdkTimeout(
        Promise.resolve(fn()),
        this.sdkManager.userTimeoutMs,
        'CrazyGames.SDK.ad.hasAdblock',
      );
      this.adblockDetected = result === true;
      return this.adblockDetected;
    } catch (err) {
      console.warn('[CrazyGamesAdapter] hasAdblock check failed.', err);
      return false;
    }
  }

  isMidgameAdAvailable(): boolean {
    return (
      this.sdkManager.policy.adsEnabled &&
      this.isSdkAvailable() &&
      typeof this.sdkManager.getRawSdk()?.ad?.requestAd === 'function'
    );
  }

  isRewardedAdAvailable(): boolean {
    return (
      this.sdkManager.policy.adsEnabled &&
      this.isSdkAvailable() &&
      !this.adblockDetected &&
      typeof this.sdkManager.getRawSdk()?.ad?.requestAd === 'function'
    );
  }

  isAdInFlight(): boolean {
    return this.adInFlight;
  }

  loadingStart(): void {
    this.gameplayManager.loadingStart();
  }

  loadingStop(): void {
    this.gameplayManager.loadingStop();
  }

  gameplayStart(): void {
    this.gameplayManager.gameplayStart();
  }

  gameplayStop(): void {
    this.gameplayManager.gameplayStop();
  }

  happyTime(): void {
    this.gameplayManager.happyTime();
  }

  syncCollectionCompletion(
    unlockedSkinIds: readonly string[],
    unlockedSecretCharacterIds: readonly string[],
  ): {
    readonly completionPercentage: number;
    readonly changed: boolean;
    readonly reportedToSdk: boolean;
  } {
    const res = this.progressManager.syncCollectionCompletion(
      unlockedSkinIds,
      unlockedSecretCharacterIds,
    );
    return {
      completionPercentage: res.snapshot.completionPercentage,
      changed: res.changed,
      reportedToSdk: res.reportedToSdk,
    };
  }

  async requestAd(
    type: AdType,
    lifecycle?: { readonly onAdStarted?: () => void },
  ): Promise<AdRequestResult> {
    if (!this.sdkManager.policy.adsEnabled) {
      return { ok: false, reason: 'ADS_DISABLED' };
    }
    const sdk = this.sdkManager.getRawSdk();
    if (!sdk) {
      return { ok: false, reason: 'SDK_UNAVAILABLE' };
    }
    if (type === 'rewarded' && this.adblockDetected) {
      return { ok: false, reason: 'ADBLOCK_DETECTED' };
    }
    const requestFn = sdk.ad?.requestAd;
    if (typeof requestFn !== 'function') {
      return { ok: false, reason: 'SDK_UNAVAILABLE' };
    }
    if (this.adInFlight) {
      return { ok: false, reason: 'IN_FLIGHT' };
    }

    this.adInFlight = true;
    return await new Promise<AdRequestResult>((resolve) => {
      let settled = false;
      const finish = (res: AdRequestResult) => {
        if (settled) return;
        settled = true;
        this.adInFlight = false;
        resolve(res);
      };

      try {
        requestFn(type, {
          adStarted: () => {
            try {
              lifecycle?.onAdStarted?.();
            } catch (err) {
              console.warn('[CrazyGamesAdapter] onAdStarted callback error.', err);
            }
          },
          adFinished: () => {
            finish({ ok: true, reason: 'FINISHED' });
          },
          adError: (error) => {
            if (error) {
              console.warn('[CrazyGamesAdapter] Ad request reported error:', error);
            }
            finish({ ok: false, reason: 'AD_ERROR' });
          },
        });
      } catch (err) {
        console.warn('[CrazyGamesAdapter] requestAd threw synchronously.', err);
        finish({ ok: false, reason: 'AD_ERROR' });
      }
    });
  }

  async isUserAccountAvailable(): Promise<boolean> {
    if (!this.sdkManager.policy.userAuthEnabled) return false;
    const userMod = this.sdkManager.getRawSdk()?.user;
    if (!userMod) return false;
    if (typeof userMod.isUserAccountAvailable === 'boolean') {
      return userMod.isUserAccountAvailable;
    }
    if (typeof userMod.isUserAccountAvailable === 'function') {
      try {
        const available = await withSdkTimeout(
          Promise.resolve(userMod.isUserAccountAvailable()),
          this.sdkManager.userTimeoutMs,
          'CrazyGames.SDK.user.isUserAccountAvailable',
        );
        return available === true;
      } catch (err) {
        console.warn('[CrazyGamesAdapter] isUserAccountAvailable check failed.', err);
        return false;
      }
    }
    return typeof userMod.getUser === 'function';
  }

  async getUser(): Promise<PlatformUserProfile | null> {
    if (!this.sdkManager.policy.userAuthEnabled) return null;
    const userMod = this.sdkManager.getRawSdk()?.user;
    if (!userMod || typeof userMod.getUser !== 'function') return null;

    const accountAvailable = await this.isUserAccountAvailable();
    if (!accountAvailable) return null;

    try {
      const user = await withSdkTimeout(
        Promise.resolve(userMod.getUser()),
        this.sdkManager.userTimeoutMs,
        'CrazyGames.SDK.user.getUser',
      );
      return sanitizeCrazyGamesUser(user);
    } catch (err) {
      console.warn('[CrazyGamesAdapter] getUser failed or timed out.', err);
      return null;
    }
  }

  subscribeAuthChanges(listener: PlatformAuthListener): () => void {
    if (!this.sdkManager.policy.userAuthEnabled) {
      return () => {};
    }
    const userMod = this.sdkManager.getRawSdk()?.user;
    if (!userMod || typeof userMod.addAuthListener !== 'function') {
      return () => {};
    }
    const wrapped = (rawUser: CrazyGamesUserData | null) => {
      try {
        listener(sanitizeCrazyGamesUser(rawUser));
      } catch (err) {
        console.warn('[CrazyGamesAdapter] Auth listener callback failed.', err);
      }
    };
    try {
      userMod.addAuthListener(wrapped);
    } catch (err) {
      console.warn('[CrazyGamesAdapter] addAuthListener failed.', err);
      return () => {};
    }
    return () => {
      try {
        userMod.removeAuthListener?.(wrapped);
      } catch (err) {
        console.warn('[CrazyGamesAdapter] removeAuthListener failed.', err);
      }
    };
  }

  getGameSettings(): PlatformGameSettings {
    return this.audioManager.getGameSettings();
  }

  subscribeSettingsChanges(listener: PlatformSettingsListener): () => void {
    return this.audioManager.subscribeSettingsChanges(listener);
  }

  isDataStorageAvailable(): boolean {
    return this.dataManager.isAvailable();
  }

  getDataItem(key: string): string | null {
    return this.dataManager.getItem(key);
  }

  setDataItem(key: string, value: string): boolean {
    return this.dataManager.setItem(key, value);
  }

  removeDataItem(key: string): boolean {
    return this.dataManager.removeItem(key);
  }

  clearData(): boolean {
    return this.dataManager.clear();
  }

  isLeaderboardConfigured(): boolean {
    return this.leaderboardManager.isConfigured();
  }

  async submitDistanceLeaderboard(
    distanceMeters: number,
    runId?: string,
  ): Promise<LeaderboardSubmitResult> {
    return this.leaderboardManager.submitScore(distanceMeters, runId);
  }
}
