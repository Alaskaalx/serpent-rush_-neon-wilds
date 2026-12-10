import type { CollectibleInstance } from './Collectible';
import type { ActiveTrackSegment } from './TrackSegment';

export class CollectibleManager {
  private readonly activeCollectibles: CollectibleInstance[] = [];

  syncFromSegments(segments: readonly ActiveTrackSegment[]): void {
    this.activeCollectibles.length = 0;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      for (let j = 0; j < seg.collectibles.length; j++) {
        const item = seg.collectibles[j];
        if (item.active && !item.collected) {
          this.activeCollectibles.push(item);
        }
      }
    }
  }

  getActiveCollectibles(): readonly CollectibleInstance[] {
    return this.activeCollectibles;
  }

  clear(): void {
    this.activeCollectibles.length = 0;
  }
}
