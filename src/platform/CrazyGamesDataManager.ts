import { CRAZYGAMES_DATA_MAX_BYTES } from '../config/platformConfig';
import type { CrazyGamesSDKManager } from './CrazyGamesSDKManager';

export interface DataWriteDiagnostics {
  readonly getItemCount: number;
  readonly setItemCount: number;
  readonly removeItemCount: number;
  readonly clearCount: number;
  readonly lastByteLength: number;
  readonly lastError: string | null;
}

function measureUtf8Bytes(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).byteLength;
  }
  return text.length * 2;
}

/**
 * Modular manager for CrazyGames SDK v3 Data Module (`window.CrazyGames.SDK.data`).
 *
 * Official compliance guarantees:
 * - Only accesses `SDK.data` after `SDK.init()` succeeds.
 * - Uses official `getItem`, `setItem`, `removeItem`, and (strictly explicit) `clear`.
 * - Enforces the official 1 MB per-player data limit before calling `setItem`.
 * - NEVER invokes `clear()` automatically during initialization, runs, switches, or error recovery.
 * - `removeItem()` is only invoked for controlled cleanup (post-migration legacy key removal or explicit user reset).
 */
export class CrazyGamesDataManager {
  private readonly sdkManager: CrazyGamesSDKManager;
  private getItemCount = 0;
  private setItemCount = 0;
  private removeItemCount = 0;
  private clearCount = 0;
  private lastByteLength = 0;
  private lastError: string | null = null;

  constructor(sdkManager: CrazyGamesSDKManager) {
    this.sdkManager = sdkManager;
  }

  isAvailable(): boolean {
    const sdk = this.sdkManager.getRawSdk();
    const dataMod = sdk?.data;
    return Boolean(
      dataMod && typeof dataMod.getItem === 'function' && typeof dataMod.setItem === 'function',
    );
  }

  getItem(key: string): string | null {
    if (!this.isAvailable()) return null;
    try {
      this.getItemCount += 1;
      const value = this.sdkManager.getRawSdk()?.data?.getItem?.(key);
      this.lastError = null;
      return typeof value === 'string' ? value : null;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      console.warn(`[CrazyGamesDataManager] data.getItem("${key}") failed.`, err);
      return null;
    }
  }

  setItem(key: string, value: string): boolean {
    if (!this.isAvailable()) return false;
    const byteLength = measureUtf8Bytes(value);
    if (byteLength > CRAZYGAMES_DATA_MAX_BYTES) {
      this.lastError = `Payload byte length (${byteLength}) exceeded CrazyGames 1 MB limit (${CRAZYGAMES_DATA_MAX_BYTES}).`;
      console.warn(`[CrazyGamesDataManager] ${this.lastError}`);
      return false;
    }
    try {
      this.sdkManager.getRawSdk()?.data?.setItem?.(key, value);
      this.setItemCount += 1;
      this.lastByteLength = byteLength;
      this.lastError = null;
      return true;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      console.warn(`[CrazyGamesDataManager] data.setItem("${key}") failed.`, err);
      return false;
    }
  }

  removeItem(key: string): boolean {
    if (!this.isAvailable()) return false;
    try {
      const fn = this.sdkManager.getRawSdk()?.data?.removeItem;
      if (typeof fn !== 'function') return false;
      fn.call(this.sdkManager.getRawSdk()?.data, key);
      this.removeItemCount += 1;
      this.lastError = null;
      return true;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      console.warn(`[CrazyGamesDataManager] data.removeItem("${key}") failed.`, err);
      return false;
    }
  }

  /**
   * Explicitly wipes all player data in `SDK.data`.
   * NEVER called automatically during startup, gameplay, migration, settings changes, or error handling.
   */
  clear(): boolean {
    if (!this.isAvailable()) return false;
    try {
      const dataMod = this.sdkManager.getRawSdk()?.data;
      if (typeof dataMod?.clear === 'function') {
        dataMod.clear();
        this.clearCount += 1;
        this.lastError = null;
        return true;
      }
      return false;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
      console.warn('[CrazyGamesDataManager] data.clear() failed.', err);
      return false;
    }
  }

  getDiagnostics(): DataWriteDiagnostics {
    return {
      getItemCount: this.getItemCount,
      setItemCount: this.setItemCount,
      removeItemCount: this.removeItemCount,
      clearCount: this.clearCount,
      lastByteLength: this.lastByteLength,
      lastError: this.lastError,
    };
  }
}
