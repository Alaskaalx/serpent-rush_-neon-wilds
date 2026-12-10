import type {
  PlatformStyleId,
  TunnelLengthCategory,
  TunnelStyleId,
} from '../config/balanceConfig';
import { COORDINATE_SYSTEM, type LaneIndex } from '../config/gameConfig';
import type { TrackSegmentSpec } from '../environments/EnvironmentSchema';
import type {
  BiomeInternalStage,
  EnvironmentThemeId,
} from '../environments/themes/environmentCatalog';
import type { CollectibleInstance } from './Collectible';
import type { ObstacleInstance } from './Obstacle';
import type { TrackSegmentPathMeta } from './TrackPath';

export interface PlatformSegmentSpec {
  readonly styleId: PlatformStyleId;
  readonly startLocalS: number;
  readonly endLocalS: number;
  readonly rampLength: number;
  readonly deckHeight: number;
  readonly supportedLanes: readonly LaneIndex[];
  readonly hasEntryRamp?: boolean;
  readonly hasExitRamp?: boolean;
  readonly isMultiSegment?: boolean;
}

export interface TunnelLowBeamSpan {
  readonly startLocalS: number;
  readonly endLocalS: number;
}

export interface TunnelSegmentSpec {
  readonly styleId: TunnelStyleId;
  readonly lengthCategory: TunnelLengthCategory;
  readonly segmentIndexInTunnel: number;
  readonly totalTunnelSegments: number;
  readonly isEntrance: boolean;
  readonly isExit: boolean;
  readonly ceilingHeight: number;
  readonly allowedLanes: readonly LaneIndex[];
  readonly minLightingBoost: number;
  readonly hasLowBeams: boolean;
  readonly lowBeamSpans: readonly TunnelLowBeamSpan[];
}

export interface ActiveTrackSegment {
  readonly uid: string;
  readonly index: number;
  readonly themeId: EnvironmentThemeId;
  readonly biomeStage: BiomeInternalStage;
  readonly spec: TrackSegmentSpec;
  readonly path: TrackSegmentPathMeta;
  readonly isTransitionGateway: boolean;
  readonly obstacles: ObstacleInstance[];
  readonly collectibles: CollectibleInstance[];
  readonly platform?: PlatformSegmentSpec;
  readonly tunnel?: TunnelSegmentSpec;
}

export function buildRuntimeSegmentSpec(
  base: TrackSegmentSpec,
  index: number,
  entryZ: number,
): TrackSegmentSpec {
  const length = COORDINATE_SYSTEM.defaultSegmentLength;
  return {
    ...base,
    id: `${base.themeId}_seg_${index}`,
    entryZ,
    exitZ: entryZ - length,
  };
}
