export type AdType = 'midgame' | 'rewarded';

export type AdFailureReason =
  | 'FINISHED'
  | 'SDK_UNAVAILABLE'
  | 'ADS_DISABLED'
  | 'AD_ERROR'
  | 'IN_FLIGHT'
  | 'ADBLOCK_DETECTED';

export interface AdRequestResult {
  readonly ok: boolean;
  readonly reason: AdFailureReason;
}

export interface PlatformUserProfile {
  readonly username: string;
  readonly profilePictureUrl?: string;
  readonly isGuest: boolean;
}

export interface LeaderboardSubmitResult {
  readonly ok: boolean;
  readonly reason: string;
}

export interface PlatformInitResult {
  readonly available: boolean;
  readonly platformName: string;
  readonly environment?: string;
}

export type PlatformAuthListener = (user: PlatformUserProfile | null) => void;

export interface PlatformGameSettings {
  readonly muteAudio: boolean;
  readonly disableChat?: boolean;
}

export type PlatformSettingsListener = (settings: PlatformGameSettings) => void;

export function readMuteAudioQueryFlag(): boolean {
  if (typeof window === 'undefined' || !window.location?.search) return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const val = params.get('muteAudio');
    return val === 'true' || val === '1';
  } catch (err) {
    console.warn('[PlatformAdapter] Failed to read muteAudio query flag.', err);
    return false;
  }
}

export type PlatformExecutionMode = 'crazygames' | 'local' | 'unavailable';
export type PlatformDeviceType = 'desktop' | 'tablet' | 'mobile' | null;

export interface PlatformAdapter {
  readonly name: string;
  init(): Promise<PlatformInitResult>;
  getEnvironment?(): string;
  getMode?(): PlatformExecutionMode;
  getDeviceType?(): PlatformDeviceType;
  isBasicLaunchMode?(): boolean;
  loadingStart?(): void;
  loadingStop?(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  happyTime(): void;
  isSdkAvailable(): boolean;
  hasAdblock?(): Promise<boolean>;
  isMidgameAdAvailable?(): boolean;
  isRewardedAdAvailable?(): boolean;
  isAdInFlight?(): boolean;
  requestAd?(
    type: AdType,
    lifecycle?: { readonly onAdStarted?: () => void },
  ): Promise<AdRequestResult>;
  isUserAccountAvailable?(): Promise<boolean>;
  getUser?(): Promise<PlatformUserProfile | null>;
  subscribeAuthChanges?(listener: PlatformAuthListener): () => void;
  getGameSettings?(): PlatformGameSettings;
  subscribeSettingsChanges?(listener: PlatformSettingsListener): () => void;
  isDataStorageAvailable?(): boolean;
  getDataItem?(key: string): string | null;
  setDataItem?(key: string, value: string): boolean;
  removeDataItem?(key: string): boolean;
  clearData?(): boolean;
  isLeaderboardConfigured?(): boolean;
  submitDistanceLeaderboard?(
    distanceMeters: number,
    runId?: string,
  ): Promise<LeaderboardSubmitResult>;
  syncCollectionCompletion?(
    unlockedSkinIds: readonly string[],
    unlockedSecretCharacterIds: readonly string[],
  ): {
    readonly completionPercentage: number;
    readonly changed: boolean;
    readonly reportedToSdk: boolean;
  };
}

export class LocalWebPlatformAdapter implements PlatformAdapter {
  readonly name = 'local-web';

  async init(): Promise<PlatformInitResult> {
    return { available: true, platformName: this.name, environment: 'local' };
  }

  getEnvironment(): string {
    return 'local';
  }

  getMode(): PlatformExecutionMode {
    return 'local';
  }

  getDeviceType(): PlatformDeviceType {
    return null;
  }

  isBasicLaunchMode(): boolean {
    return true;
  }

  loadingStart(): void {
    // No-op in standalone web mode
  }

  loadingStop(): void {
    // No-op in standalone web mode
  }

  gameplayStart(): void {
    // No-op in standalone web mode
  }

  gameplayStop(): void {
    // No-op in standalone web mode
  }

  happyTime(): void {
    // No-op in standalone web mode
  }

  isSdkAvailable(): boolean {
    return false;
  }

  async hasAdblock(): Promise<boolean> {
    return false;
  }

  isMidgameAdAvailable(): boolean {
    return false;
  }

  isRewardedAdAvailable(): boolean {
    return false;
  }

  isAdInFlight(): boolean {
    return false;
  }

  async requestAd(): Promise<AdRequestResult> {
    return { ok: false, reason: 'SDK_UNAVAILABLE' };
  }

  async isUserAccountAvailable(): Promise<boolean> {
    return false;
  }

  async getUser(): Promise<PlatformUserProfile | null> {
    return null;
  }

  subscribeAuthChanges(): () => void {
    return () => {};
  }

  getGameSettings(): PlatformGameSettings {
    return {
      muteAudio: readMuteAudioQueryFlag(),
      disableChat: false,
    };
  }

  subscribeSettingsChanges(): () => void {
    return () => {};
  }

  isDataStorageAvailable(): boolean {
    return false;
  }

  getDataItem(): string | null {
    return null;
  }

  setDataItem(): boolean {
    return false;
  }

  removeDataItem(): boolean {
    return false;
  }

  clearData(): boolean {
    return false;
  }

  isLeaderboardConfigured(): boolean {
    return false;
  }

  async submitDistanceLeaderboard(): Promise<LeaderboardSubmitResult> {
    return { ok: false, reason: 'SDK_UNAVAILABLE' };
  }
}
