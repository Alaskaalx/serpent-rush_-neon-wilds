import { PERFORMANCE_BALANCE } from '../config/balanceConfig';
import { MOVEMENT_CONFIG } from '../config/gameConfig';
import { clamp } from '../utils/math';

export interface LoopDiagnostics {
  readonly fps: number;
  readonly rollingFps: number;
  readonly avgFrameTimeMs: number;
  readonly worstFrameTimeMs: number;
  readonly deltaMs: number;
  readonly updateTimeMs: number;
}

export type LoopTickCallback = (dt: number, elapsedSeconds: number) => void;
export type LoopAfterDrawScheduler = (next: () => void) => number;

export class GameLoop {
  private running = false;
  private suspendedByVisibility = false;
  private rafId: number | null = null;
  private timeoutId: number | null = null;
  private lastTimestampMs = 0;
  private elapsedSeconds = 0;
  private fpsAccumulator = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private lastDeltaMs = 16.6;
  private lastUpdateTimeMs = 0;

  private readonly frameWindowSize = PERFORMANCE_BALANCE.fpsSampleWindow;
  private readonly frameTimeBuffer = new Float32Array(PERFORMANCE_BALANCE.fpsSampleWindow);
  private frameBufferIdx = 0;
  private frameSampleCount = 0;
  private frameTimeSumMs = 0;
  private rollingFps = 60;
  private avgFrameTimeMs = 16.6;
  private worstFrameTimeMs = 16.6;

  private readonly onTick: LoopTickCallback;
  private readonly scheduleAfterDraw?: LoopAfterDrawScheduler;

  constructor(
    onTick: LoopTickCallback,
    scheduleAfterDraw?: LoopAfterDrawScheduler,
  ) {
    this.onTick = onTick;
    this.scheduleAfterDraw = scheduleAfterDraw;
  }

  private readonly handleVisibilityChange = (): void => {
    if (!this.running || typeof document === 'undefined') return;
    if (document.hidden) {
      this.suspendedByVisibility = true;
      this.cancelPendingFrame();
    } else if (this.suspendedByVisibility) {
      this.suspendedByVisibility = false;
      this.lastTimestampMs = performance.now();
      this.scheduleNext();
    }
  };

  start(): void {
    if (this.running) return;
    this.running = true;
    this.suspendedByVisibility = typeof document !== 'undefined' && Boolean(document.hidden);
    this.lastTimestampMs = performance.now();
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (!this.suspendedByVisibility) {
      this.scheduleNext();
    }
  }

  stop(): void {
    this.running = false;
    this.suspendedByVisibility = false;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    this.cancelPendingFrame();
  }

  private cancelPendingFrame(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.timeoutId !== null) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
  }

  isRunning(): boolean {
    return this.running;
  }

  recordFrameSample(rawDeltaMs: number): void {
    const clampedMs = clamp(Number.isFinite(rawDeltaMs) && rawDeltaMs > 0 ? rawDeltaMs : 16.6, 1, 250);
    if (this.frameSampleCount < this.frameWindowSize) {
      this.frameTimeBuffer[this.frameBufferIdx] = clampedMs;
      this.frameTimeSumMs += clampedMs;
      this.frameSampleCount += 1;
    } else {
      const oldest = this.frameTimeBuffer[this.frameBufferIdx];
      this.frameTimeSumMs = Math.max(1, this.frameTimeSumMs - oldest + clampedMs);
      this.frameTimeBuffer[this.frameBufferIdx] = clampedMs;
    }
    this.frameBufferIdx = (this.frameBufferIdx + 1) % this.frameWindowSize;
    this.avgFrameTimeMs = this.frameTimeSumMs / Math.max(1, this.frameSampleCount);
    this.rollingFps = Math.round(clamp(1000 / Math.max(1, this.avgFrameTimeMs), 1, 240));

    let worst = 0;
    for (let i = 0; i < this.frameSampleCount; i++) {
      const sample = this.frameTimeBuffer[i];
      if (sample > worst) worst = sample;
    }
    this.worstFrameTimeMs = worst > 0 ? worst : clampedMs;
  }

  getDiagnostics(): LoopDiagnostics {
    return {
      fps: this.currentFps,
      rollingFps: this.rollingFps,
      avgFrameTimeMs: Math.round(this.avgFrameTimeMs * 10) / 10,
      worstFrameTimeMs: Math.round(this.worstFrameTimeMs * 10) / 10,
      deltaMs: this.lastDeltaMs,
      updateTimeMs: this.lastUpdateTimeMs,
    };
  }

  private scheduleNext(): void {
    if (!this.running || this.suspendedByVisibility) return;
    if (this.scheduleAfterDraw) {
      this.timeoutId = this.scheduleAfterDraw(() => this.step(performance.now()));
    } else {
      this.rafId = requestAnimationFrame((now) => this.step(now));
    }
  }

  private step(nowMs: number): void {
    if (!this.running || this.suspendedByVisibility) return;
    this.rafId = null;
    this.timeoutId = null;

    const rawDt = (nowMs - this.lastTimestampMs) / 1000;
    this.lastTimestampMs = nowMs;

    const dt = clamp(
      Number.isFinite(rawDt) && rawDt >= 0 ? rawDt : 0.016,
      0,
      MOVEMENT_CONFIG.maxDeltaTimeSeconds,
    );
    this.elapsedSeconds += dt;
    this.lastDeltaMs = rawDt > 0 ? rawDt * 1000 : 16.6;
    this.recordFrameSample(this.lastDeltaMs);

    this.fpsAccumulator += rawDt > 0 ? rawDt : 0.016;
    this.fpsFrames += 1;
    if (this.fpsAccumulator >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccumulator);
      this.fpsAccumulator = 0;
      this.fpsFrames = 0;
    }

    const updateStart = performance.now();
    this.onTick(dt, this.elapsedSeconds);
    this.lastUpdateTimeMs = performance.now() - updateStart;

    this.scheduleNext();
  }
}
