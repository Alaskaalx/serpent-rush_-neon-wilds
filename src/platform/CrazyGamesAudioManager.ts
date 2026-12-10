import type {
  CrazyGamesSDKManager,
  CrazyGamesSettingsCallback,
} from './CrazyGamesSDKManager';
import {
  readMuteAudioQueryFlag,
  type PlatformGameSettings,
  type PlatformSettingsListener,
} from './PlatformAdapter';

/**
 * Modular manager for CrazyGames SDK v3 Audio / Platform Settings (`SDK.game.settings.muteAudio`).
 * - Platform mute has absolute priority over internal game audio settings.
 * - Supports both official SDK v3 `(key, value)` and legacy object settings listener callbacks.
 * - Prevents duplicate listener registration and guarantees clean unsubscription.
 */
export class CrazyGamesAudioManager {
  private readonly sdkManager: CrazyGamesSDKManager;
  private readonly activeListeners = new Map<PlatformSettingsListener, CrazyGamesSettingsCallback>();

  constructor(sdkManager: CrazyGamesSDKManager) {
    this.sdkManager = sdkManager;
  }

  getGameSettings(): PlatformGameSettings {
    const queryMute = readMuteAudioQueryFlag();
    const sdk = this.sdkManager.getRawSdk();
    if (!sdk) {
      return {
        muteAudio: queryMute,
        disableChat: false,
      };
    }
    try {
      const raw = sdk.game?.settings;
      return {
        muteAudio: Boolean(raw?.muteAudio) || queryMute,
        disableChat: Boolean(raw?.disableChat),
      };
    } catch (err) {
      console.warn('[CrazyGamesAudioManager] Failed to read game.settings.', err);
      return {
        muteAudio: queryMute,
        disableChat: false,
      };
    }
  }

  subscribeSettingsChanges(listener: PlatformSettingsListener): () => void {
    const sdk = this.sdkManager.getRawSdk();
    if (!sdk) {
      return () => {};
    }
    const gameMod = sdk.game;
    if (!gameMod || typeof gameMod.addSettingsChangeListener !== 'function') {
      return () => {};
    }

    // Deduplicate identical listener registrations
    if (this.activeListeners.has(listener)) {
      return () => this.unsubscribeListener(listener);
    }

    const wrapped: CrazyGamesSettingsCallback = (rawOrKey, maybeValue) => {
      try {
        if (typeof rawOrKey === 'string') {
          const current = this.sdkManager.getRawSdk()?.game?.settings;
          const nextMute =
            rawOrKey === 'muteAudio' ? Boolean(maybeValue) : Boolean(current?.muteAudio);
          const nextDisableChat =
            rawOrKey === 'disableChat' ? Boolean(maybeValue) : Boolean(current?.disableChat);
          listener({
            muteAudio: nextMute || readMuteAudioQueryFlag(),
            disableChat: nextDisableChat,
          });
          return;
        }
        listener({
          muteAudio: Boolean(rawOrKey?.muteAudio) || readMuteAudioQueryFlag(),
          disableChat: Boolean(rawOrKey?.disableChat),
        });
      } catch (err) {
        console.warn('[CrazyGamesAudioManager] Settings listener callback failed.', err);
      }
    };

    try {
      gameMod.addSettingsChangeListener(wrapped);
      this.activeListeners.set(listener, wrapped);
    } catch (err) {
      console.warn('[CrazyGamesAudioManager] addSettingsChangeListener failed.', err);
      return () => {};
    }

    return () => this.unsubscribeListener(listener);
  }

  private unsubscribeListener(listener: PlatformSettingsListener): void {
    const wrapped = this.activeListeners.get(listener);
    if (!wrapped) return;
    this.activeListeners.delete(listener);
    try {
      this.sdkManager.getRawSdk()?.game?.removeSettingsChangeListener?.(wrapped);
    } catch (err) {
      console.warn('[CrazyGamesAudioManager] removeSettingsChangeListener failed.', err);
    }
  }

  getActiveListenerCount(): number {
    return this.activeListeners.size;
  }
}
