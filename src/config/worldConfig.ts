export enum ObjectCategory {
  FLOOR = 'FLOOR',
  BOUNDARY = 'BOUNDARY',
  OBSTACLE = 'OBSTACLE',
  COLLECTIBLE = 'COLLECTIBLE',
  DECORATION = 'DECORATION',
  STRUCTURE = 'STRUCTURE',
}

export const WORLD_CONFIG = {
  activeSegmentsAhead: 4,
  segmentRecycleMarginZ: 24,
  continuityTolerance: 0.001,
  safeTrackHalfWidth: 6,
  safeLaneClearanceHalfWidth: 1.05,
  defaultSeed: 42026,
  initialSafeSegmentCount: 1,
} as const;
