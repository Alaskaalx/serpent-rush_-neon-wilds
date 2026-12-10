import type { CrazyGamesSDKManager } from './CrazyGamesSDKManager';

export interface GameplayEventDiagnostics {
  readonly loadingActive: boolean;
  readonly gameplayActive: boolean;
  readonly loadingStartCount: number;
  readonly loadingStopCount: number;
  readonly gameplayStartCount: number;
  readonly gameplayStopCount: number;
  readonly happytimeCount: number;
}

/**
 * Modular manager for CrazyGames SDK v3 Game Lifecycle events:
 * - `loadingStart()` / `loadingStop()`: paired, idempotent, never invoked before `SDK.init()`.
 * - `gameplayStart()` / `gameplayStop()`: paired, idempotent, triggered only by real playable state transitions
 *   (start, real pause, resume, return to menu, game over — NEVER by mere tab visibility changes).
 * - `happytime()`: strictly reserved for major rare milestones with anti-spam cooldown.
 */
export class CrazyGamesGameplayManager {
  private readonly sdkManager: CrazyGamesSDKManager;
  private readonly happytimeMinIntervalMs: number;

  private loadingActive = false;
  private gameplayActive = false;
  private loadingStartCount = 0;
  private loadingStopCount = 0;
  private gameplayStartCount = 0;
  private gameplayStopCount = 0;
  private happytimeCount = 0;
  private lastHappytimeMs = 0;

  constructor(sdkManager: CrazyGamesSDKManager, happytimeMinIntervalMs = 10_000) {
    this.sdkManager = sdkManager;
    this.happytimeMinIntervalMs = Math.max(0, happytimeMinIntervalMs);
  }

  loadingStart(): void {
    const sdk = this.sdkManager.getRawSdk();
    if (!sdk || this.loadingActive) return;
    try {
      sdk.game?.loadingStart?.();
      this.loadingActive = true;
      this.loadingStartCount += 1;
    } catch (err) {
      console.warn('[CrazyGamesGameplayManager] loadingStart failed.', err);
    }
  }

  loadingStop(): void {
    const sdk = this.sdkManager.getRawSdk();
    if (!sdk || !this.loadingActive) return;
    try {
      sdk.game?.loadingStop?.();
      this.loadingActive = false;
      this.loadingStopCount += 1;
    } catch (err) {
      console.warn('[CrazyGamesGameplayManager] loadingStop failed.', err);
    }
  }

  gameplayStart(): void {
    const sdk = this.sdkManager.getRawSdk();
    if (!sdk || this.gameplayActive) return;
    try {
      sdk.game?.gameplayStart?.();
      this.gameplayActive = true;
      this.gameplayStartCount += 1;
    } catch (err) {
      console.warn('[CrazyGamesGameplayManager] gameplayStart failed.', err);
    }
  }

  gameplayStop(): void {
    const sdk = this.sdkManager.getRawSdk();
    if (!sdk || !this.gameplayActive) return;
    try {
      sdk.game?.gameplayStop?.();
      this.gameplayActive = false;
      this.gameplayStopCount += 1;
    } catch (err) {
      console.warn('[CrazyGamesGameplayManager] gameplayStop failed.', err);
    }
  }

  happyTime(nowMs = Date.now()): void {
    const sdk = this.sdkManager.getRawSdk();
    if (!sdk) return;
    if (
      this.happytimeMinIntervalMs > 0 &&
      this.lastHappytimeMs > 0 &&
      nowMs - this.lastHappytimeMs < this.happytimeMinIntervalMs
    ) {
      return;
    }
    try {
      sdk.game?.happytime?.();
      this.lastHappytimeMs = nowMs;
      this.happytimeCount += 1;
    } catch (err) {
      console.warn('[CrazyGamesGameplayManager] happytime failed.', err);
    }
  }

  getDiagnostics(): GameplayEventDiagnostics {
    return {
      loadingActive: this.loadingActive,
      gameplayActive: this.gameplayActive,
      loadingStartCount: this.loadingStartCount,
      loadingStopCount: this.loadingStopCount,
      gameplayStartCount: this.gameplayStartCount,
      gameplayStopCount: this.gameplayStopCount,
      happytimeCount: this.happytimeCount,
    };
  }
}
