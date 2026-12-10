import { PLATFORM_BALANCE } from '../config/balanceConfig';
import {
  COORDINATE_SYSTEM,
  LaneIndex,
  MOVEMENT_CONFIG,
  PLAYER_HITBOX,
  SNAKE_VISUAL_CONFIG,
  getLaneX,
} from '../config/gameConfig';
import { clamp, damp, type AABB } from '../utils/math';
import { LaneSystem } from './LaneSystem';

export type SnakeMotionState = 'RUNNING' | 'JUMPING' | 'SLIDING' | 'CRASHED';

export interface SnakeSurfaceContext {
  readonly floorY?: number;
  readonly ceilingY?: number;
  readonly allowedLanes?: readonly LaneIndex[];
  readonly onPlatform?: boolean;
  readonly surfaceSlopeRad?: number;
}

export interface SnakeStepResult {
  readonly landedOnPlatform: boolean;
  readonly fellOffPlatform: boolean;
  readonly hitTunnelCeiling: boolean;
  readonly hitTunnelWall: boolean;
}

export class PlayerSnake {
  readonly laneSystem = new LaneSystem();

  private y = COORDINATE_SYSTEM.floorHeight;
  private currentFloorY = COORDINATE_SYSTEM.floorHeight;
  private z = 0;
  private vy = 0;
  private grounded = true;
  private sliding = false;
  private slideTimer = 0;
  private slideBlend = 0;
  private crashed = false;
  private crashTimer = 0;
  private distanceTraveled = 0;
  private speed = MOVEMENT_CONFIG.baseSpeed;
  private visibleSegmentCount = SNAKE_VISUAL_CONFIG.initialSegments;

  // Modifiers from active power-ups
  private jumpPowerMultiplier = 1;
  private jumpChainBufferTimer = 0;
  private wasOnPlatform = false;

  // Real physical state telemetry for missions
  private airTimeSeconds = 0;

  // Juice / squash-and-stretch factors (visual only, never alter hitbox)
  private squashX = 1;
  private squashY = 1;
  private jumpCount = 0;
  private slideCount = 0;

  reset(): void {
    this.laneSystem.reset();
    this.y = COORDINATE_SYSTEM.floorHeight;
    this.currentFloorY = COORDINATE_SYSTEM.floorHeight;
    this.z = 0;
    this.vy = 0;
    this.grounded = true;
    this.sliding = false;
    this.slideTimer = 0;
    this.slideBlend = 0;
    this.crashed = false;
    this.crashTimer = 0;
    this.distanceTraveled = 0;
    this.speed = MOVEMENT_CONFIG.baseSpeed;
    this.visibleSegmentCount = SNAKE_VISUAL_CONFIG.initialSegments;
    this.jumpPowerMultiplier = 1;
    this.jumpChainBufferTimer = 0;
    this.wasOnPlatform = false;
    this.airTimeSeconds = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.jumpCount = 0;
    this.slideCount = 0;
  }

  getPosition(): { x: number; y: number; z: number } {
    return {
      x: this.laneSystem.getCurrentX(),
      y: this.y,
      z: this.z,
    };
  }

  getCurrentFloorY(): number {
    return this.currentFloorY;
  }

  getLane(): LaneIndex {
    return this.laneSystem.getTargetLane();
  }

  getSpeed(): number {
    return this.speed;
  }

  setSpeed(nextSpeed: number): void {
    // Allow temporary PowerUp speed boosts/slows cleanly within safe physical bounds
    this.speed = clamp(nextSpeed, 8, MOVEMENT_CONFIG.maxSpeed * 1.4);
  }

  setJumpPowerMultiplier(mult: number): void {
    this.jumpPowerMultiplier = clamp(mult, 1, 1.35);
  }

  getDistanceTraveled(): number {
    return this.distanceTraveled;
  }

  getAirTimeSeconds(): number {
    return this.airTimeSeconds;
  }

  getMotionState(): SnakeMotionState {
    if (this.crashed) return 'CRASHED';
    if (!this.grounded) return 'JUMPING';
    if (this.sliding) return 'SLIDING';
    return 'RUNNING';
  }

  isGrounded(): boolean {
    return this.grounded;
  }

  isSliding(): boolean {
    return this.sliding;
  }

  getSlideBlend(): number {
    return this.slideBlend;
  }

  getVerticalVelocity(): number {
    return this.vy;
  }

  isCrashed(): boolean {
    return this.crashed;
  }

  getCrashElapsed(): number {
    return this.crashTimer;
  }

  getSquashScale(): { x: number; y: number } {
    return { x: this.squashX, y: this.squashY };
  }

  getVisibleSegmentCount(): number {
    return this.visibleSegmentCount;
  }

  getJumpCount(): number {
    return this.jumpCount;
  }

  getSlideCount(): number {
    return this.slideCount;
  }

  applyCrystalGrowth(totalCrystalsCollected: number): void {
    const bonusSegments = Math.floor(
      Math.max(0, totalCrystalsCollected) / SNAKE_VISUAL_CONFIG.crystalsPerGrowthSegment,
    );
    this.visibleSegmentCount = clamp(
      SNAKE_VISUAL_CONFIG.initialSegments + bonusSegments,
      SNAKE_VISUAL_CONFIG.initialSegments,
      SNAKE_VISUAL_CONFIG.maxSegments,
    );
  }

  moveLeft(): boolean {
    if (this.crashed) return false;
    return this.laneSystem.moveLeft();
  }

  moveRight(): boolean {
    if (this.crashed) return false;
    return this.laneSystem.moveRight();
  }

  jump(): boolean {
    if (this.crashed) return false;
    if (!this.grounded) {
      // Queue seamless chained jump if falling near current supporting floor
      if (this.vy < 0 && this.y - this.currentFloorY <= 1.35) {
        this.jumpChainBufferTimer = 0.16;
      }
      return false;
    }
    this.executeJump();
    return true;
  }

  private executeJump(): void {
    this.grounded = false;
    this.sliding = false;
    this.slideTimer = 0;
    this.jumpChainBufferTimer = 0;
    this.vy = MOVEMENT_CONFIG.jumpVelocity * this.jumpPowerMultiplier;
    this.squashX = 0.84;
    this.squashY = 1.2;
    this.jumpCount += 1;
  }

  slide(): boolean {
    if (this.crashed) return false;
    if (!this.grounded) {
      this.vy = Math.min(this.vy, -MOVEMENT_CONFIG.jumpVelocity * 0.85);
      this.sliding = true;
      this.slideTimer = MOVEMENT_CONFIG.slideDurationSeconds;
      this.jumpChainBufferTimer = 0;
      this.slideCount += 1;
      return true;
    }
    if (this.sliding) {
      this.slideTimer = MOVEMENT_CONFIG.slideDurationSeconds;
      return false;
    }
    this.sliding = true;
    this.slideTimer = MOVEMENT_CONFIG.slideDurationSeconds;
    this.squashX = 1.22;
    this.squashY = 0.72;
    this.slideCount += 1;
    return true;
  }

  crash(): void {
    if (this.crashed) return;
    this.crashed = true;
    this.crashTimer = 0;
    this.vy = 4.5;
    this.grounded = false;
    this.squashX = 1.28;
    this.squashY = 0.72;
  }

  reviveSafe(safeLane?: LaneIndex): void {
    this.crashed = false;
    this.crashTimer = 0;
    if (safeLane !== undefined) {
      this.laneSystem.clampToAllowedLanes([safeLane]);
    }
    this.y = this.currentFloorY;
    this.vy = 0;
    this.grounded = true;
    this.sliding = false;
    this.slideTimer = 0;
    this.wasOnPlatform = false;
    this.squashX = 1;
    this.squashY = 1;
  }

  update(dt: number, surfaceContext?: SnakeSurfaceContext): SnakeStepResult {
    const safeDt = clamp(dt, 0, MOVEMENT_CONFIG.maxDeltaTimeSeconds);
    const floorY = surfaceContext?.floorY ?? COORDINATE_SYSTEM.floorHeight;
    const ceilingY = surfaceContext?.ceilingY ?? Infinity;
    const allowedLanes = surfaceContext?.allowedLanes;
    const slopeRad = surfaceContext?.surfaceSlopeRad ?? 0;
    const onPlatformNow = Boolean(surfaceContext?.onPlatform);
    this.currentFloorY = floorY;

    let landedOnPlatform = false;
    let fellOffPlatform = false;
    let hitTunnelCeiling = false;
    let hitTunnelWall = false;

    if (this.crashed) {
      this.crashTimer += safeDt;
      this.vy -= MOVEMENT_CONFIG.gravity * safeDt;
      this.y = Math.max(floorY, this.y + this.vy * safeDt);
      this.squashX = damp(this.squashX, 1, 10, safeDt);
      this.squashY = damp(this.squashY, 1, 10, safeDt);
      return { landedOnPlatform, fellOffPlatform, hitTunnelCeiling, hitTunnelWall };
    }

    const forwardDelta = this.speed * safeDt;
    this.z -= forwardDelta;
    this.distanceTraveled += forwardDelta;

    this.laneSystem.update(safeDt);

    if (allowedLanes && allowedLanes.length > 0 && allowedLanes.length < 3) {
      const targetLane = this.laneSystem.getTargetLane();
      const x = this.laneSystem.getCurrentX();
      const laneBlocked = !allowedLanes.includes(targetLane);
      const laneMatchBlocked = allowedLanes.every((l) => Math.abs(x - getLaneX(l)) > 1.35);
      if (laneBlocked && laneMatchBlocked) {
        hitTunnelWall = true;
        this.laneSystem.clampToAllowedLanes(allowedLanes);
      } else if (laneBlocked) {
        // Player começou a entrar na pista lateral bloqueada dentro do túnel
        const nearestAllowed = allowedLanes.reduce((best, l) =>
          Math.abs(x - getLaneX(l)) < Math.abs(x - getLaneX(best)) ? l : best,
        );
        if (Math.abs(x - getLaneX(nearestAllowed)) > 1.25) {
          hitTunnelWall = true;
          this.laneSystem.clampToAllowedLanes(allowedLanes);
        }
      }
    }

    if (this.jumpChainBufferTimer > 0) {
      this.jumpChainBufferTimer = Math.max(0, this.jumpChainBufferTimer - safeDt);
    }

    if (this.grounded) {
      if (floorY > this.y) {
        // Subida contínua de rampa sem atravessar piso
        this.y = floorY;
      } else if (this.y > floorY + 0.01) {
        const isSmoothSlopeFollow =
          (Math.abs(slopeRad) > 0.01 || onPlatformNow) && this.y - floorY <= 0.88;
        if (isSmoothSlopeFollow || (!this.wasOnPlatform && this.y - floorY <= 0.42)) {
          // Descida suave acompanhando rampa sem micro-saltos
          this.y = floorY;
        } else {
          // Saiu da borda lateral ou fim abrupto de plataforma -> queda natural
          this.grounded = false;
          this.vy = -1.2;
          fellOffPlatform = true;
        }
      }
    }
    this.wasOnPlatform = onPlatformNow;

    if (!this.grounded) {
      // Accumulate real non-grounded airtime strictly from physical state
      this.airTimeSeconds += safeDt;

      const gravityScale = this.sliding
        ? MOVEMENT_CONFIG.fastFallMultiplier
        : this.vy < 0 && this.y > floorY
          ? PLATFORM_BALANCE.fallGravityMultiplier
          : 1;
      this.vy -= MOVEMENT_CONFIG.gravity * gravityScale * safeDt;
      this.y += this.vy * safeDt;

      if (this.vy <= 0 && this.y <= floorY) {
        this.y = floorY;
        this.vy = 0;
        this.grounded = true;
        landedOnPlatform = floorY > COORDINATE_SYSTEM.floorHeight + 0.2;
        this.squashX = 1.24;
        this.squashY = 0.76;

        if (this.jumpChainBufferTimer > 0) {
          this.executeJump();
        }
      }
    }

    // Colisão com teto baixo de túnel (pulo em pé colide; slide passa livremente)
    if (Number.isFinite(ceilingY)) {
      const activeHeight = this.sliding
        ? PLAYER_HITBOX.slidingHeight
        : PLAYER_HITBOX.standingHeight;
      if (this.y + activeHeight > ceilingY + 0.02) {
        hitTunnelCeiling = true;
        this.y = Math.max(floorY, ceilingY - activeHeight);
        if (this.vy > 0) {
          this.vy = -2.2;
        }
      }
    }

    if (this.sliding && this.grounded) {
      this.slideTimer -= safeDt;
      if (this.slideTimer <= 0) {
        this.sliding = false;
        this.slideTimer = 0;
      }
    }

    // Smooth slide visual transition blend (0..1)
    this.slideBlend = damp(this.slideBlend, this.sliding ? 1 : 0, 18, safeDt);

    this.squashX = damp(this.squashX, 1, 12, safeDt);
    this.squashY = damp(this.squashY, 1, 12, safeDt);

    return { landedOnPlatform, fellOffPlatform, hitTunnelCeiling, hitTunnelWall };
  }

  /**
   * Hitbox principal desacoplada do crescimento visual e das skins da serpente.
   */
  getWorldHitbox(): AABB {
    const x = this.laneSystem.getCurrentX();
    const halfW = PLAYER_HITBOX.width * 0.5;
    const halfD = PLAYER_HITBOX.depth * 0.5;
    const height = this.sliding
      ? PLAYER_HITBOX.slidingHeight
      : PLAYER_HITBOX.standingHeight;

    return {
      minX: x - halfW,
      maxX: x + halfW,
      minY: this.y,
      maxY: this.y + height,
      minZ: this.z - halfD,
      maxZ: this.z + halfD,
    };
  }
}
