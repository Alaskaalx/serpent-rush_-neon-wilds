export enum GamePhase {
  LOADING = 'LOADING',
  READY = 'READY',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  GAME_OVER = 'GAME_OVER',
}

export type GameStateListener = (next: GamePhase, previous: GamePhase) => void;

const VALID_TRANSITIONS: Record<GamePhase, readonly GamePhase[]> = {
  [GamePhase.LOADING]: [GamePhase.READY],
  [GamePhase.READY]: [GamePhase.PLAYING],
  [GamePhase.PLAYING]: [GamePhase.PAUSED, GamePhase.GAME_OVER, GamePhase.READY],
  [GamePhase.PAUSED]: [GamePhase.PLAYING, GamePhase.READY],
  [GamePhase.GAME_OVER]: [GamePhase.PLAYING, GamePhase.READY],
};

export class GameStateMachine {
  private current: GamePhase = GamePhase.LOADING;
  private readonly listeners = new Set<GameStateListener>();

  getPhase(): GamePhase {
    return this.current;
  }

  canTransition(target: GamePhase): boolean {
    if (target === this.current) return false;
    return VALID_TRANSITIONS[this.current].includes(target);
  }

  transition(target: GamePhase): boolean {
    if (!this.canTransition(target)) {
      return false;
    }
    const previous = this.current;
    this.current = target;
    this.syncDocumentAttribute(target);
    for (const listener of this.listeners) {
      listener(target, previous);
    }
    return true;
  }

  subscribe(listener: GameStateListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private syncDocumentAttribute(phase: GamePhase): void {
    if (typeof document !== 'undefined' && document.body) {
      document.body.dataset.state = phase.toLowerCase();
    }
  }
}
