import { COORDINATE_SYSTEM, LaneIndex, MOVEMENT_CONFIG, getLaneX } from '../config/gameConfig';
import { clamp, damp } from '../utils/math';

export class LaneSystem {
  private targetLane: LaneIndex = LaneIndex.CENTER;
  private currentX = getLaneX(LaneIndex.CENTER);
  private lateralVelocity = 0;
  private leanAngle = 0;
  private switchCount = 0;

  reset(): void {
    this.targetLane = LaneIndex.CENTER;
    this.currentX = getLaneX(LaneIndex.CENTER);
    this.lateralVelocity = 0;
    this.leanAngle = 0;
    this.switchCount = 0;
  }

  getTargetLane(): LaneIndex {
    return this.targetLane;
  }

  getCurrentX(): number {
    return this.currentX;
  }

  getLateralVelocity(): number {
    return this.lateralVelocity;
  }

  getLeanAngle(): number {
    return this.leanAngle;
  }

  getSwitchCount(): number {
    return this.switchCount;
  }

  moveLeft(): boolean {
    if (this.targetLane <= LaneIndex.LEFT) return false;
    this.targetLane = (this.targetLane - 1) as LaneIndex;
    this.switchCount += 1;
    return true;
  }

  moveRight(): boolean {
    if (this.targetLane >= LaneIndex.RIGHT) return false;
    this.targetLane = (this.targetLane + 1) as LaneIndex;
    this.switchCount += 1;
    return true;
  }

  update(dt: number): void {
    const targetX = getLaneX(this.targetLane);
    const prevX = this.currentX;
    const error = targetX - this.currentX;

    // Second-order spring-damped curve: fast responsive initiation with organic deceleration
    const stiffness = MOVEMENT_CONFIG.laneSwitchDamping * 14.5;
    const dampingFactor = MOVEMENT_CONFIG.laneSwitchDamping * 1.48;
    const accel = error * stiffness - this.lateralVelocity * dampingFactor;
    this.lateralVelocity += accel * dt;
    this.currentX += this.lateralVelocity * dt;

    // Fallback snap only when settled cleanly at target lane
    if (Math.abs(targetX - this.currentX) < 0.0025 && Math.abs(this.lateralVelocity) < 0.05) {
      this.currentX = targetX;
      this.lateralVelocity = 0;
    }

    const halfTrack = COORDINATE_SYSTEM.trackWidth / 2;
    this.currentX = clamp(this.currentX, -halfTrack, halfTrack);

    const effectiveVel = dt > 0 ? (this.currentX - prevX) / dt : 0;
    const targetLean = clamp(-effectiveVel * 0.036, -0.5, 0.5);
    this.leanAngle = damp(this.leanAngle, targetLean, 16, dt);
  }

  clampToAllowedLanes(allowedLanes: readonly LaneIndex[]): void {
    if (allowedLanes.length === 0 || allowedLanes.includes(this.targetLane)) return;
    let closest = allowedLanes[0];
    let bestDist = Math.abs(getLaneX(closest) - this.currentX);
    for (let i = 1; i < allowedLanes.length; i++) {
      const candidate = allowedLanes[i];
      const d = Math.abs(getLaneX(candidate) - this.currentX);
      if (d < bestDist) {
        bestDist = d;
        closest = candidate;
      }
    }
    this.targetLane = closest;
    const targetX = getLaneX(closest);
    this.currentX = targetX;
    this.lateralVelocity = 0;
  }
}
