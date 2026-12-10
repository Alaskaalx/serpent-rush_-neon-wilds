export enum QualityLevel {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

export interface QualityPreset {
  readonly level: QualityLevel;
  readonly label: string;
  readonly shadowsEnabled: boolean;
  readonly shadowMapSize: number;
  readonly shadowFrustumHalfSize: number;
  readonly shadowFrustumDepth: number;
  readonly shadowFrustumFar: number;
  readonly maxPixelRatio: number;
  readonly minPixelRatioScale: number;
  readonly cameraFar: number;
  readonly segmentCullRadiusMeters: number;
  readonly skipFarAnimationDistanceMeters: number;
  readonly decorationLodDistanceMeters: number;
  readonly shadowCasterDistanceMeters: number;
  readonly backdropChunkRange: number;
  readonly particleBudget: number;
  readonly biomeMoteIntervalSeconds: number;
  readonly decorationDensity: number;
  readonly antialias: boolean;
}

export const QUALITY_PRESETS: Record<QualityLevel, QualityPreset> = {
  [QualityLevel.LOW]: {
    level: QualityLevel.LOW,
    label: 'Desempenho',
    shadowsEnabled: false,
    shadowMapSize: 512,
    shadowFrustumHalfSize: 12,
    shadowFrustumDepth: 16,
    shadowFrustumFar: 48,
    maxPixelRatio: 1.0,
    minPixelRatioScale: 0.85,
    cameraFar: 185,
    segmentCullRadiusMeters: 125,
    skipFarAnimationDistanceMeters: 55,
    decorationLodDistanceMeters: 85,
    shadowCasterDistanceMeters: 0,
    backdropChunkRange: 1,
    particleBudget: 80,
    biomeMoteIntervalSeconds: 0.55,
    decorationDensity: 0.45,
    antialias: false,
  },
  [QualityLevel.MEDIUM]: {
    level: QualityLevel.MEDIUM,
    label: 'Médio',
    shadowsEnabled: true,
    shadowMapSize: 1024,
    shadowFrustumHalfSize: 15,
    shadowFrustumDepth: 22,
    shadowFrustumFar: 58,
    maxPixelRatio: 1.5,
    minPixelRatioScale: 1.0,
    cameraFar: 245,
    segmentCullRadiusMeters: 155,
    skipFarAnimationDistanceMeters: 85,
    decorationLodDistanceMeters: 120,
    shadowCasterDistanceMeters: 36,
    backdropChunkRange: 2,
    particleBudget: 160,
    biomeMoteIntervalSeconds: 0.28,
    decorationDensity: 0.75,
    antialias: true,
  },
  [QualityLevel.HIGH]: {
    level: QualityLevel.HIGH,
    label: 'Alto',
    shadowsEnabled: true,
    shadowMapSize: 2048,
    shadowFrustumHalfSize: 18,
    shadowFrustumDepth: 26,
    shadowFrustumFar: 68,
    maxPixelRatio: 2.0,
    minPixelRatioScale: 1.0,
    cameraFar: 320,
    segmentCullRadiusMeters: 185,
    skipFarAnimationDistanceMeters: 120,
    decorationLodDistanceMeters: 165,
    shadowCasterDistanceMeters: 48,
    backdropChunkRange: 3,
    particleBudget: 280,
    biomeMoteIntervalSeconds: 0.18,
    decorationDensity: 1.0,
    antialias: true,
  },
};

export const NEON_WILDS_PALETTE = {
  skyHorizon: 0x0b1215,
  trackBase: 0x132026,
  trackGroove: 0x1e343d,
  stoneDark: 0x1a262b,
  stoneTrim: 0x2b3d44,
  bronzeAccent: 0x92622a,
  emeraldNeon: 0x10b981,
  cyanCrystal: 0x06b6d4,
  amberKey: 0xf59e0b,
  dangerRuby: 0xef4444,
  warmKeyLight: 0xffe4b5,
  coolSkyLight: 0x38bdf8,
  coolGroundLight: 0x0f1e22,
  rimCyan: 0x2dd4bf,
} as const;

export const GRAPHICS_CONFIG = {
  defaultQuality: QualityLevel.MEDIUM,
  toneMappingExposure: 1.12,
  fogDensity: 0.014,
  cameraFov: 60,
  cameraNear: 0.2,
  cameraFar: 320,
  cameraOffset: { x: 0, y: 5.8, z: 12.2 },
  cameraLookAtOffset: { x: 0, y: 1.2, z: -11 },
  palette: NEON_WILDS_PALETTE,
} as const;
