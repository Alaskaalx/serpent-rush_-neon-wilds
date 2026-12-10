import { KeyboardInput, type InputAction } from './KeyboardInput';
import { TouchInput } from './TouchInput';

export type BufferedGameplayAction = 'LEFT' | 'RIGHT' | 'JUMP' | 'SLIDE';

interface BufferedCommand {
  readonly action: BufferedGameplayAction;
  expiresAtMs: number;
}

export class InputManager {
  private readonly keyboard: KeyboardInput;
  private readonly touch: TouchInput;
  private readonly actionQueue: BufferedCommand[] = [];
  private readonly systemListeners = new Set<(action: InputAction) => void>();
  private readonly bufferWindowMs: number;
  private attached = false;
  private controlsLocked = false;

  constructor(bufferWindowMs = 130, doubleTapWindowMs = 280) {
    this.bufferWindowMs = bufferWindowMs;
    this.keyboard = new KeyboardInput((action, event) => {
      if (
        action === 'LEFT' ||
        action === 'RIGHT' ||
        action === 'JUMP' ||
        action === 'SLIDE' ||
        action === 'PAUSE' ||
        action === 'START'
      ) {
        event.preventDefault();
      }
      this.dispatch(action);
    });
    this.touch = new TouchInput((action) => this.dispatch(action), {
      doubleTapWindowMs,
    });
  }

  getDoubleTapWindowMs(): number {
    return this.touch.getDoubleTapWindowMs();
  }

  setDoubleTapWindowMs(ms: number): void {
    this.touch.setDoubleTapWindowMs(ms);
  }

  attach(touchElement?: HTMLElement): void {
    if (this.attached) return;
    this.keyboard.attach();
    if (touchElement) {
      this.touch.attach(touchElement);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('blur', this.handleWindowBlur);
    }
    this.attached = true;
  }

  detach(): void {
    if (!this.attached) return;
    this.keyboard.detach();
    this.touch.detach();
    if (typeof window !== 'undefined') {
      window.removeEventListener('blur', this.handleWindowBlur);
    }
    this.clearBuffer();
    this.attached = false;
  }

  onSystemAction(listener: (action: InputAction) => void): () => void {
    this.systemListeners.add(listener);
    return () => {
      this.systemListeners.delete(listener);
    };
  }

  setControlsLocked(locked: boolean): void {
    this.controlsLocked = locked;
    if (locked) {
      this.clearBuffer();
    }
  }

  areControlsLocked(): boolean {
    return this.controlsLocked;
  }

  dispatch(action: InputAction, nowMs: number = performance.now()): void {
    if (this.controlsLocked) return;
    if (
      action === 'LEFT' ||
      action === 'RIGHT' ||
      action === 'JUMP' ||
      action === 'SLIDE'
    ) {
      if (this.actionQueue.length < 4) {
        this.actionQueue.push({
          action,
          expiresAtMs: nowMs + this.bufferWindowMs,
        });
      }
    }

    for (const listener of this.systemListeners) {
      listener(action);
    }
  }

  consumeGameplayActions(nowMs: number = performance.now()): BufferedGameplayAction[] {
    const valid: BufferedGameplayAction[] = [];
    while (this.actionQueue.length > 0) {
      const cmd = this.actionQueue.shift()!;
      if (cmd.expiresAtMs >= nowMs) {
        valid.push(cmd.action);
      }
    }
    return valid;
  }

  clearBuffer(): void {
    this.actionQueue.length = 0;
    this.keyboard.clearHeld();
    this.touch.resetTapState();
  }

  evaluateTouchSwipe(dx: number, dy: number): InputAction | null {
    return this.touch.evaluateSwipe(dx, dy);
  }

  evaluateTouchTapLift(
    nowMs: number,
    endX: number,
    endY: number,
    travelPx: number,
  ): InputAction | null {
    return this.touch.evaluateTapLift(nowMs, endX, endY, travelPx);
  }

  private handleWindowBlur = (): void => {
    this.clearBuffer();
  };
}
