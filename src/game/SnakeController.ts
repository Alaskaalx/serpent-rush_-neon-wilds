import { AudioManager } from '../audio/AudioManager';
import type { BufferedGameplayAction } from '../input/InputManager';
import { PlayerSnake } from './PlayerSnake';

export class SnakeController {
  private readonly snake: PlayerSnake;
  private readonly audio?: AudioManager;

  constructor(snake: PlayerSnake, audio?: AudioManager) {
    this.snake = snake;
    this.audio = audio;
  }

  applyActions(actions: readonly BufferedGameplayAction[]): void {
    if (this.snake.isCrashed()) return;

    for (const action of actions) {
      switch (action) {
        case 'LEFT':
          if (this.snake.moveLeft()) {
            this.audio?.playLaneSwitch();
          }
          break;
        case 'RIGHT':
          if (this.snake.moveRight()) {
            this.audio?.playLaneSwitch();
          }
          break;
        case 'JUMP':
          if (this.snake.jump()) {
            this.audio?.playJump();
          }
          break;
        case 'SLIDE':
          if (this.snake.slide()) {
            this.audio?.playSlide();
          }
          break;
      }
    }
  }
}
