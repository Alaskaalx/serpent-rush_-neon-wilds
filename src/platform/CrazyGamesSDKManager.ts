import {
  CRAZYGAMES_BASIC_LAUNCH,
  getDefaultPlatformPublicationPolicy,
  type PlatformPublicationPolicy,
} from '../config/platformConfig';
import type {
  AdType,
  PlatformDeviceType,
  PlatformExecutionMode,
  PlatformInitResult,
} from './PlatformAdapter';

export interface CrazyGamesRawSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

export type CrazyGamesSettingsCallback = (
  keyOrSettings: string | CrazyGamesRawSettings,
  value?: unknown,
) => void;

export interface CrazyGamesGameModule {
  loadingStart?: () => void;
  loadingStop?: () => void;
  gameplayStart?: () => void;
  gameplayStop?: () => void;
  happytime?: () => void;
  reportGameCompletedPercentage?: (percentage: number) => void;
  settings?: CrazyGamesRawSettings;
  addSettingsChangeListener?: (listener: CrazyGamesSettingsCallback) => void;
  removeSettingsChangeListener?: (listener: CrazyGamesSettingsCallback) => void;
}

export interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error?: unknown, errorData?: unknown) => void;
}

export interface CrazyGamesAdModule {
  requestAd?: (type: AdType, callbacks: CrazyGamesAdCallbacks) => void;
  hasAdblock?: () => Promise<boolean> | boolean;
}

export interface CrazyGamesUserData {
  username?: string;
  profilePictureUrl?: string;
}

export interface CrazyGamesUserModule {
  systemInfo?: CrazyGamesSystemInfo;
  isUserAccountAvailable?: boolean | (() => Promise<boolean> | boolean);
  getUser?: () => Promise<CrazyGamesUserData | null>;
  addAuthListener?: (listener: (user: CrazyGamesUserData | null) => void) => void;
  removeAuthListener?: (listener: (user: CrazyGamesUserData | null) => void) => void;
}

export interface CrazyGamesDataModule {
  getItem?: (key: string) => string | null;
  setItem?: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
  clear?: () => void;
}

export interface CrazyGamesLeaderboardModule {
  submitScore?: (payload: { score: number; encryptedScore?: string }) => Promise<void>;
}

export interface CrazyGamesSystemInfo {
  device?: {
    type?: string;
  };
}

export interface CrazyGamesSDKv3 {
  init?: () => Promise<void>;
  environment?: 'crazygames' | 'local' | 'disabled' | string;
  systemInfo?: CrazyGamesSystemInfo;
  game?: CrazyGamesGameModule & { systemInfo?: CrazyGamesSystemInfo };
  ad?: CrazyGamesAdModule;
  user?: CrazyGamesUserModule;
  data?: CrazyGamesDataModule;
  leaderboard?: CrazyGamesLeaderboardModule;
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDKv3;
    };
  }
}

export interface CrazyGamesSDKManagerOptions {
  readonly adsEnabled?: boolean;
  readonly userAuthEnabled?: boolean;
  readonly leaderboardEnabled?: boolean;
  readonly scriptWaitTimeoutMs?: number;
  readonly initTimeoutMs?: number;
  readonly userTimeoutMs?: number;
}

export function withSdkTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return promise;
  }
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`${label} timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    promise.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Central manager for CrazyGames HTML5 SDK v3 lifecycle, environment detection,
 * strict timeouts, and Basic Launch policy enforcement.
 *
 * Guarantees:
 * - Calls `window.CrazyGames.SDK.init()` at most once (concurrent calls share the same promise).
 * - Never blocks startup if the script is missing, offline, disabled, or hangs.
 * - Gates all sub-module access behind `isSdkAvailable()` so no SDK method is ever invoked before `init()`.
 * - Never triggers multiplayer, Track Order, banners, or unrequested auth prompts.
 */
export class CrazyGamesSDKManager {
  readonly platformName = 'crazygames';
  readonly policy: PlatformPublicationPolicy;
  readonly scriptWaitTimeoutMs: number;
  readonly initTimeoutMs: number;
  readonly userTimeoutMs: number;

  private initialized = false;
  private available = false;
  private initPromise: Promise<PlatformInitResult> | null = null;
  private lastInitResult: PlatformInitResult | null = null;
  private environment = 'unavailable';
  private initCallCount = 0;

  constructor(options: CrazyGamesSDKManagerOptions = {}) {
    const defaultPolicy = getDefaultPlatformPublicationPolicy();
    this.policy = {
      basicLaunch:
        options.adsEnabled === undefined &&
        options.userAuthEnabled === undefined &&
        options.leaderboardEnabled === undefined
          ? CRAZYGAMES_BASIC_LAUNCH
          : !options.adsEnabled && !options.userAuthEnabled && !options.leaderboardEnabled,
      adsEnabled: options.adsEnabled ?? defaultPolicy.adsEnabled,
      bannersEnabled: false,
      userAuthEnabled: options.userAuthEnabled ?? defaultPolicy.userAuthEnabled,
      leaderboardEnabled: options.leaderboardEnabled ?? defaultPolicy.leaderboardEnabled,
    };
    this.scriptWaitTimeoutMs = options.scriptWaitTimeoutMs ?? 1500;
    this.initTimeoutMs = options.initTimeoutMs ?? 2000;
    this.userTimeoutMs = options.userTimeoutMs ?? 1500;
  }

  private waitForAsyncSdkScript(maxWaitMs = this.scriptWaitTimeoutMs): Promise<void> {
    if (typeof window === 'undefined' || window.CrazyGames?.SDK) {
      return Promise.resolve();
    }
    if (typeof document === 'undefined') {
      return Promise.resolve();
    }
    const script =
      document.querySelector('script[data-crazygames-sdk="v3"]') ??
      document.querySelector('script[src*="crazygames-sdk-v3.js"]');
    if (!script) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      let done = false;
      const timer = setTimeout(() => finish('timeout'), maxWaitMs);
      const finish = (reason: string) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        script.removeEventListener('load', onLoad);
        script.removeEventListener('error', onError);
        if (reason === 'error') {
          console.warn(
            '[CrazyGamesSDKManager] SDK v3 script failed to load; running in local standalone mode.',
          );
        } else if (reason === 'timeout' && !window.CrazyGames?.SDK) {
          console.warn(
            `[CrazyGamesSDKManager] SDK v3 script did not load within ${maxWaitMs}ms; continuing without blocking.`,
          );
        }
        resolve();
      };
      const onLoad = () => finish('load');
      const onError = () => finish('error');
      script.addEventListener('load', onLoad, { once: true });
      script.addEventListener('error', onError, { once: true });
    });
  }

  async init(): Promise<PlatformInitResult> {
    if (this.lastInitResult) {
      return this.lastInitResult;
    }
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this.performSingleInit();
    try {
      const result = await this.initPromise;
      this.lastInitResult = result;
      return result;
    } finally {
      this.initPromise = null;
    }
  }

  private async performSingleInit(): Promise<PlatformInitResult> {
    if (typeof window === 'undefined') {
      this.available = false;
      this.initialized = false;
      this.environment = 'unavailable';
      return { available: false, platformName: this.platformName, environment: this.environment };
    }

    await this.waitForAsyncSdkScript();

    const sdk = window.CrazyGames?.SDK;
    if (!sdk || typeof sdk.init !== 'function') {
      this.available = false;
      this.initialized = false;
      this.environment = 'unavailable';
      return { available: false, platformName: this.platformName, environment: this.environment };
    }

    try {
      this.initCallCount += 1;
      await withSdkTimeout(Promise.resolve(sdk.init()), this.initTimeoutMs, 'CrazyGames.SDK.init');
      const env = typeof sdk.environment === 'string' ? sdk.environment : 'crazygames';
      this.environment = env;
      if (env === 'disabled') {
        this.available = false;
        this.initialized = false;
        return { available: false, platformName: this.platformName, environment: env };
      }

      this.available = true;
      this.initialized = true;
      return { available: true, platformName: this.platformName, environment: env };
    } catch (err) {
      if (typeof import.meta !== 'undefined' && import.meta.env?.DEV) {
        console.error('[CrazyGamesSDKManager] SDK.init failed or timed out in dev mode:', err);
      } else {
        console.warn(
          '[CrazyGamesSDKManager] SDK.init failed or timed out; falling back to local mode.',
          err,
        );
      }
      this.available = false;
      this.initialized = false;
      this.environment = 'error';
      return { available: false, platformName: this.platformName, environment: this.environment };
    }
  }

  isSdkAvailable(): boolean {
    return (
      this.available &&
      this.initialized &&
      typeof window !== 'undefined' &&
      Boolean(window.CrazyGames?.SDK) &&
      this.environment !== 'disabled'
    );
  }

  /**
   * Returns the official SDK v3 instance ONLY after successful initialization.
   * Prevents accidental SDK method calls before `await SDK.init()`.
   */
  getRawSdk(): CrazyGamesSDKv3 | null {
    if (!this.isSdkAvailable()) return null;
    return window.CrazyGames?.SDK ?? null;
  }

  getEnvironment(): string {
    return this.environment;
  }

  getMode(): PlatformExecutionMode {
    if (!this.isSdkAvailable()) return 'unavailable';
    if (this.environment === 'crazygames') return 'crazygames';
    return 'local';
  }

  getInitCallCount(): number {
    return this.initCallCount;
  }

  isBasicLaunchMode(): boolean {
    return !this.policy.adsEnabled && !this.policy.userAuthEnabled && !this.policy.leaderboardEnabled;
  }

  getDeviceType(): PlatformDeviceType {
    const sdk = this.getRawSdk();
    if (!sdk) return null;
    try {
      const rawType =
        sdk.systemInfo?.device?.type ??
        sdk.game?.systemInfo?.device?.type ??
        sdk.user?.systemInfo?.device?.type;
      if (rawType === 'desktop' || rawType === 'tablet' || rawType === 'mobile') {
        return rawType;
      }
      return null;
    } catch (err) {
      console.warn('[CrazyGamesSDKManager] Failed to read systemInfo device type.', err);
      return null;
    }
  }
}
