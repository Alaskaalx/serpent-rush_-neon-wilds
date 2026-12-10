export type InputAction =
  | 'LEFT'
  | 'RIGHT'
  | 'JUMP'
  | 'SLIDE'
  | 'PAUSE'
  | 'MUTE'
  | 'START'
  | 'DIAGNOSTICS'
  | 'ACTIVATE_ABILITY';

const KEY_MAP: Record<string, InputAction> = {
  KeyA: 'LEFT',
  ArrowLeft: 'LEFT',
  KeyD: 'RIGHT',
  ArrowRight: 'RIGHT',
  Space: 'JUMP',
  KeyW: 'JUMP',
  ArrowUp: 'JUMP',
  KeyS: 'SLIDE',
  ArrowDown: 'SLIDE',
  Escape: 'PAUSE',
  KeyP: 'PAUSE',
  KeyM: 'MUTE',
  Enter: 'START',
  F9: 'DIAGNOSTICS',
  Digit1: 'ACTIVATE_ABILITY',
  Numpad1: 'ACTIVATE_ABILITY',
};

export class KeyboardInput {
  private readonly heldKeys = new Set<string>();
  private readonly onAction: (action: InputAction, event: KeyboardEvent) => void;
  private attached = false;

  constructor(onAction: (action: InputAction, event: KeyboardEvent) => void) {
    this.onAction = onAction;
  }

  attach(): void {
    if (this.attached || typeof window === 'undefined') return;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.attached = true;
  }

  detach(): void {
    if (!this.attached || typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.heldKeys.clear();
    this.attached = false;
  }

  clearHeld(): void {
    this.heldKeys.clear();
  }

  isHeld(code: string): boolean {
    return this.heldKeys.has(code);
  }

  private handleKeyDown = (event: KeyboardEvent): void => {
    const action = KEY_MAP[event.code];
    if (!action) return;

    if (
      event.repeat &&
      (action === 'LEFT' ||
        action === 'RIGHT' ||
        action === 'JUMP' ||
        action === 'SLIDE' ||
        action === 'PAUSE' ||
        action === 'START' ||
        action === 'ACTIVATE_ABILITY')
    ) {
      return;
    }

    this.heldKeys.add(event.code);
    this.onAction(action, event);
  };

  private handleKeyUp = (event: KeyboardEvent): void => {
    this.heldKeys.delete(event.code);
  };
}
