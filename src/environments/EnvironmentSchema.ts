import { ObjectCategory } from '../config/worldConfig';
import type { Vec3Tuple } from '../utils/validation';

export interface SpatialTransform {
  readonly position: Vec3Tuple;
  readonly rotation: Vec3Tuple;
  readonly scale: Vec3Tuple;
}

export interface CollisionVolumeSpec {
  readonly enabled: boolean;
  readonly shape: 'box' | 'none';
  readonly halfExtents: Vec3Tuple;
}

export interface VisualModelRef {
  readonly modelId: string;
  readonly materialVariant?: string;
}

export interface WorldObjectSpec {
  readonly id: string;
  readonly category: ObjectCategory;
  readonly active: boolean;
  readonly transform: SpatialTransform;
  readonly visual: VisualModelRef;
  readonly collision: CollisionVolumeSpec;
  readonly laneIndex?: 0 | 1 | 2;
  readonly passableHeight?: number;
}

export interface SegmentLightingSpec {
  readonly keyIntensity: number;
  readonly ambientTint: number;
  readonly crystalAccentColor: number;
}

export interface TrackSegmentSpec {
  readonly id: string;
  readonly themeId: string;
  readonly width: number;
  readonly length: number;
  readonly floorHeight: number;
  readonly lanes: readonly [number, number, number];
  readonly entryZ: number;
  readonly exitZ: number;
  readonly objects: readonly WorldObjectSpec[];
  readonly obstacles: readonly WorldObjectSpec[];
  readonly collectibles: readonly WorldObjectSpec[];
  readonly collisionZones: readonly WorldObjectSpec[];
  readonly decorations: readonly WorldObjectSpec[];
  readonly lighting?: SegmentLightingSpec;
}

export interface EnvironmentDefinition {
  readonly id: string;
  readonly name: string;
  readonly paletteId: string;
  readonly segmentSpecs: readonly TrackSegmentSpec[];
}
