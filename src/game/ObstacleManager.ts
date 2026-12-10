import type { ObstacleInstance } from './Obstacle';
import type { ActiveTrackSegment } from './TrackSegment';

export class ObstacleManager {
  private readonly activeObstacles: ObstacleInstance[] = [];

  syncFromSegments(segments: readonly ActiveTrackSegment[]): void {
    this.activeObstacles.length = 0;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      for (let j = 0; j < seg.obstacles.length; j++) {
        const obs = seg.obstacles[j];
        if (obs.active) {
          this.activeObstacles.push(obs);
        }
      }
    }
  }

  getActiveObstacles(): readonly ObstacleInstance[] {
    return this.activeObstacles;
  }

  clear(): void {
    this.activeObstacles.length = 0;
  }
}
