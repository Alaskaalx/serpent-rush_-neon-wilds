import { clamp } from '../utils/math';
import type { InputAction } from './KeyboardInput';

export interface TouchGestureConfig {
  readonly minSwipeDistancePx: number;
  readonly maxTapTravelPx: number;
  readonly doubleTapWindowMs: number;
  readonly maxDoubleTapSpreadPx: number;
}

export class TouchInput {
  private readonly onAction: (action: InputAction) => void;
  private readonly minDistancePx: number;
  private readonly maxTapTravelPx: number;
  private readonly maxDoubleTapSpreadPx: number;
  private doubleTapWindowMs: number;

  private targetEl: HTMLElement | null = null;
  private startX = 0;
  private startY = 0;
  private maxMovedSq = 0;
  private tracking = false;
  private swipedInTouch = false;

  private lastTapTimeMs = -10000;
  private lastTapX = 0;
  private lastTapY = 0;

  constructor(
    onAction: (action: InputAction) => void,
    config: Partial<TouchGestureConfig> = {},
  ) {
    this.onAction = onAction;
    this.minDistancePx = config.minSwipeDistancePx ?? 28;
    this.maxTapTravelPx = config.maxTapTravelPx ?? 18;
    this.doubleTapWindowMs = clamp(config.doubleTapWindowMs ?? 280, 160, 500);
    this.maxDoubleTapSpreadPx = config.maxDoubleTapSpreadPx ?? 48;
  }

  getDoubleTapWindowMs(): number {
    return this.doubleTapWindowMs;
  }

  setDoubleTapWindowMs(ms: number): void {
    if (Number.isFinite(ms)) {
      this.doubleTapWindowMs = clamp(Math.round(ms), 160, 500);
    }
  }

  resetTapState(): void {
    this.lastTapTimeMs = -10000;
    this.tracking = false;
    this.swipedInTouch = false;
  }

  attach(element: HTMLElement): void {
    if (this.targetEl === element) return;
    this.detach();
    this.targetEl = element;
    element.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    element.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    element.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    element.addEventListener('touchcancel', this.handleTouchCancel, { passive: true });
  }

  detach(): void {
    if (!this.targetEl) return;
    this.targetEl.removeEventListener('touchstart', this.handleTouchStart);
    this.targetEl.removeEventListener('touchmove', this.handleTouchMove);
    this.targetEl.removeEventListener('touchend', this.handleTouchEnd);
    this.targetEl.removeEventListener('touchcancel', this.handleTouchCancel);
    this.targetEl = null;
    this.resetTapState();
  }

  evaluateSwipe(dx: number, dy: number): InputAction | null {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    if (Math.max(absX, absY) < this.minDistancePx) {
      return null;
    }
    this.lastTapTimeMs = -10000;
    if (absX > absY) {
      return dx < 0 ? 'LEFT' : 'RIGHT';
    }
    return dy < 0 ? 'JUMP' : 'SLIDE';
  }

  /**
   * Avalia se um toque finalizado (sem swipe de movimento) completa um duplo toque válido
   * dentro da janela configurada, nunca gerando comandos de movimento.
   */
  evaluateTapLift(
    nowMs: number,
    endX: number,
    endY: number,
    travelPx: number,
  ): InputAction | null {
    if (travelPx > this.maxTapTravelPx) {
      this.lastTapTimeMs = -10000;
      return null;
    }

    const elapsed = nowMs - this.lastTapTimeMs;
    const dxTap = endX - this.lastTapX;
    const dyTap = endY - this.lastTapY;
    const distFromFirst = Math.hypot(dxTap, dyTap);

    if (elapsed > 0 && elapsed <= this.doubleTapWindowMs && distFromFirst <= this.maxDoubleTapSpreadPx) {
      this.lastTapTimeMs = -10000;
      return 'ACTIVATE_ABILITY';
    }

    this.lastTapTimeMs = nowMs;
    this.lastTapX = endX;
    this.lastTapY = endY;
    return null;
  }

  private handleTouchStart = (event: TouchEvent): void => {
    if (event.touches.length !== 1) {
      this.tracking = false;
      this.swipedInTouch = false;
      return;
    }
    const touch = event.touches[0];
    this.startX = touch.clientX;
    this.startY = touch.clientY;
    this.maxMovedSq = 0;
    this.tracking = true;
    this.swipedInTouch = false;
  };

  private handleTouchMove = (event: TouchEvent): void => {
    if (!this.tracking || event.touches.length === 0) return;
    event.preventDefault();
    const touch = event.touches[0];
    const dx = touch.clientX - this.startX;
    const dy = touch.clientY - this.startY;
    this.maxMovedSq = Math.max(this.maxMovedSq, dx * dx + dy * dy);

    const action = this.evaluateSwipe(dx, dy);
    if (action) {
      this.tracking = false;
      this.swipedInTouch = true;
      this.lastTapTimeMs = -10000;
      this.onAction(action);
    }
  };

  private handleTouchEnd = (event: TouchEvent): void => {
    if (!this.tracking || this.swipedInTouch) {
      this.tracking = false;
      this.swipedInTouch = false;
      return;
    }
    this.tracking = false;
    const changed = event.changedTouches[0];
    if (!changed) return;

    const travel = Math.max(
      Math.sqrt(this.maxMovedSq),
      Math.hypot(changed.clientX - this.startX, changed.clientY - this.startY),
    );
    const tapAction = this.evaluateTapLift(
      performance.now(),
      changed.clientX,
      changed.clientY,
      travel,
    );
    if (tapAction) {
      this.onAction(tapAction);
    }
  };

  private handleTouchCancel = (): void => {
    this.tracking = false;
    this.swipedInTouch = false;
  };
}
