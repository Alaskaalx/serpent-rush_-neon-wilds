import type { AABB } from '../utils/math';
import { COLLECTIBLE_HITBOX_HALF, type CollectibleInstance } from './Collectible';
import { OBSTACLE_SPECS, type ObstacleInstance } from './Obstacle';

export interface CollisionResolution {
  readonly hitObstacle: ObstacleInstance | null;
  readonly collectedItems: CollectibleInstance[];
  readonly dodgedObstacles: ObstacleInstance[];
}

export interface MutableCollisionResolution {
  hitObstacle: ObstacleInstance | null;
  readonly collectedItems: CollectibleInstance[];
  readonly dodgedObstacles: ObstacleInstance[];
}

export class CollisionSystem {
  private lastCheckCount = 0;

  getLastCheckCount(): number {
    return this.lastCheckCount;
  }

  resolveInto(
    playerHitbox: AABB,
    playerZ: number,
    obstacles: readonly ObstacleInstance[],
    collectibles: readonly CollectibleInstance[],
    out: MutableCollisionResolution,
    collectRadiusBonus = 0,
    prevPlayerZ?: number,
  ): MutableCollisionResolution {
    out.hitObstacle = null;
    out.collectedItems.length = 0;
    out.dodgedObstacles.length = 0;
    let checks = 0;

    // Continuous Collision Detection (CCD) swept Z interval prevents tunneling at high speeds or frame spikes
    const sweptDeltaZ =
      prevPlayerZ !== undefined && prevPlayerZ > playerZ ? prevPlayerZ - playerZ : 0;
    const sweepMinZ = playerHitbox.minZ;
    const sweepMaxZ = playerHitbox.maxZ + sweptDeltaZ;
    const broadMinZ = sweepMinZ - 4.0;
    const broadMaxZ = sweepMaxZ + 4.0;

    const pMinX = playerHitbox.minX;
    const pMaxX = playerHitbox.maxX;
    const pMinY = playerHitbox.minY;
    const pMaxY = playerHitbox.maxY;

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (!obs.active) continue;
      checks += 1;

      // Broad-phase Z rejection before computing narrow-phase AABB
      const obsZ = obs.z;
      if (obsZ < broadMinZ) continue;

      const spec = OBSTACLE_SPECS[obs.type];
      const halfD = spec.depth * 0.5;
      const obsMinZ = obsZ - halfD;
      const obsMaxZ = obsZ + halfD;

      if (obsZ <= broadMaxZ) {
        if (sweepMinZ <= obsMaxZ && sweepMaxZ >= obsMinZ) {
          const halfW = spec.width * 0.5;
          const obsMinX = obs.x - halfW;
          const obsMaxX = obs.x + halfW;
          if (pMinX <= obsMaxX && pMaxX >= obsMinX) {
            const obsMinY = obs.y;
            const obsMaxY = obs.y + spec.height;
            if (pMinY <= obsMaxY && pMaxY >= obsMinY) {
              out.hitObstacle = obs;
              break;
            }
          }
        }
      }

      if (!obs.dodgeAwarded && playerZ < obsMinZ - 0.6) {
        obs.dodgeAwarded = true;
        out.dodgedObstacles.push(obs);
      }
    }

    if (!out.hitObstacle) {
      const hx = COLLECTIBLE_HITBOX_HALF.x + collectRadiusBonus;
      const hy = COLLECTIBLE_HITBOX_HALF.y + collectRadiusBonus * 0.5;
      const hz = COLLECTIBLE_HITBOX_HALF.z + collectRadiusBonus;
      const colBroadMinZ = sweepMinZ - (hz + 1.5);
      const colBroadMaxZ = sweepMaxZ + (hz + 1.5);

      for (let i = 0; i < collectibles.length; i++) {
        const item = collectibles[i];
        if (!item.active || item.collected) continue;
        checks += 1;

        const iz = item.z;
        if (iz < colBroadMinZ || iz > colBroadMaxZ) continue;

        if (
          pMinX <= item.x + hx &&
          pMaxX >= item.x - hx &&
          pMinY <= item.y + hy &&
          pMaxY >= item.y - hy &&
          sweepMinZ <= iz + hz &&
          sweepMaxZ >= iz - hz
        ) {
          item.collected = true;
          item.active = false;
          out.collectedItems.push(item);
        }
      }
    }

    this.lastCheckCount = checks;
    return out;
  }

  resolve(
    playerHitbox: AABB,
    playerZ: number,
    obstacles: readonly ObstacleInstance[],
    collectibles: readonly CollectibleInstance[],
    collectRadiusBonus = 0,
    prevPlayerZ?: number,
  ): CollisionResolution {
    return this.resolveInto(
      playerHitbox,
      playerZ,
      obstacles,
      collectibles,
      {
        hitObstacle: null,
        collectedItems: [],
        dodgedObstacles: [],
      },
      collectRadiusBonus,
      prevPlayerZ,
    );
  }
}
