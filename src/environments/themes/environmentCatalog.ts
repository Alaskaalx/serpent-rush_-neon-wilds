import { COORDINATE_SYSTEM } from '../../config/gameConfig';
import { ObjectCategory } from '../../config/worldConfig';
import { ObstacleType } from '../../game/Obstacle';
import type { EnvironmentDefinition, TrackSegmentSpec } from '../EnvironmentSchema';

export type EnvironmentThemeId =
  | 'ancient_forest'
  | 'submerged_ruins'
  | 'crystal_city'
  | 'frozen_mountains'
  | 'active_volcano'
  | 'storm_desert'
  | 'shadow_realm'
  | 'celestial_garden'
  | 'mechanical_city'
  | 'dragon_valley'
  | 'bioluminescent_forest'
  | 'lost_temple'
  | 'crystalline_abyss'
  | 'ancient_fortress'
  | 'suspended_archipelago'
  | 'spectral_swamp'
  | 'golden_plains'
  | 'magma_caverns'
  | 'glacial_kingdom'
  | 'firmament_ruins';

export type TrackSurfaceStyle =
  | 'CARVED_STONE'
  | 'MOSS_TRAIL'
  | 'WOOD_PLANK'
  | 'CRYSTAL_TILE'
  | 'CANYON_SANDSTONE'
  | 'METAL_GRID'
  | 'CRACKED_ASPHALT'
  | 'BASALT_MAGMA'
  | 'GLACIAL_ICE'
  | 'SHADOW_ROOTS'
  | 'SUBMERGED_MARBLE'
  | 'CELESTIAL_GOLD'
  | 'FORTRESS_SLATE'
  | 'SWAMP_BOG'
  | 'GOLDEN_PAVING';

export type BiomeInternalStage =
  | 'ENTRADA'
  | 'INICIAL'
  | 'INTERMEDIARIA'
  | 'AVANCADA'
  | 'ESPECIAL'
  | 'TRANSICAO';

export const BIOME_STAGE_LABELS: Record<BiomeInternalStage, string> = {
  ENTRADA: 'Entrada',
  INICIAL: 'Região Inicial',
  INTERMEDIARIA: 'Região Intermediária',
  AVANCADA: 'Região Avançada',
  ESPECIAL: 'Região Especial',
  TRANSICAO: 'Transição',
};

export function getBiomeStage(segmentOffsetInBiome: number): BiomeInternalStage {
  if (segmentOffsetInBiome < 3) return 'ENTRADA';
  if (segmentOffsetInBiome < 7) return 'INICIAL';
  if (segmentOffsetInBiome < 12) return 'INTERMEDIARIA';
  if (segmentOffsetInBiome < 17) return 'AVANCADA';
  if (segmentOffsetInBiome < 21) return 'ESPECIAL';
  return 'TRANSICAO';
}

export interface EnvironmentVisualTheme {
  readonly id: EnvironmentThemeId;
  readonly name: string;
  readonly surfaceStyle: TrackSurfaceStyle;
  readonly fogColor: number;
  readonly fogDensity: number;
  readonly skyColor: number;
  readonly floorColor: number;
  readonly trimColor: number;
  readonly laneGlowColor: number;
  readonly accentCrystalColor: number;
  readonly ambientColor: number;
  readonly groundLightColor: number;
  readonly hemiIntensity: number;
  readonly keyLightColor: number;
  readonly keyIntensity: number;
  readonly rimLightColor: number;
  readonly rimIntensity: number;
  readonly valleyColor: number;
  readonly particleColor: number;
  readonly exclusiveObstacles: readonly ObstacleType[];
  readonly musicRootHz: number;
  readonly decoModelId: string;
}

/** 24 segmentos (960m) por bioma atravessando 6 estágios internos */
export const SEGMENTS_PER_BIOME = 24;

export const ENVIRONMENT_THEMES: Record<EnvironmentThemeId, EnvironmentVisualTheme> = {
  ancient_forest: {
    id: 'ancient_forest',
    name: 'Floresta dos Antigos',
    surfaceStyle: 'MOSS_TRAIL',
    fogColor: 0x071713,
    fogDensity: 0.0086,
    skyColor: 0x071713,
    floorColor: 0x1a2b22,
    trimColor: 0x4d7c4a,
    laneGlowColor: 0x10b981,
    accentCrystalColor: 0x2dd4bf,
    ambientColor: 0x6ee7b7,
    groundLightColor: 0x0a1c15,
    hemiIntensity: 0.92,
    keyLightColor: 0xd9f99d,
    keyIntensity: 1.85,
    rimLightColor: 0x34d399,
    rimIntensity: 0.95,
    valleyColor: 0x05110d,
    particleColor: 0x34d399,
    exclusiveObstacles: [ObstacleType.LOG, ObstacleType.ROCK, ObstacleType.HIGH_GATE],
    musicRootHz: 110,
    decoModelId: 'luminous_tree',
  },
  submerged_ruins: {
    id: 'submerged_ruins',
    name: 'Ruínas Submersas',
    surfaceStyle: 'SUBMERGED_MARBLE',
    fogColor: 0x051822,
    fogDensity: 0.0094,
    skyColor: 0x051822,
    floorColor: 0x10303f,
    trimColor: 0x0ea5e9,
    laneGlowColor: 0x22d3ee,
    accentCrystalColor: 0x38bdf8,
    ambientColor: 0x7dd3fc,
    groundLightColor: 0x071a26,
    hemiIntensity: 0.95,
    keyLightColor: 0xbae6fd,
    keyIntensity: 1.75,
    rimLightColor: 0x22d3ee,
    rimIntensity: 1.05,
    valleyColor: 0x04121b,
    particleColor: 0x67e8f9,
    exclusiveObstacles: [ObstacleType.ROCK, ObstacleType.GAP, ObstacleType.HIGH_GATE],
    musicRootHz: 116.54,
    decoModelId: 'submerged_arch',
  },
  crystal_city: {
    id: 'crystal_city',
    name: 'Cidade de Cristal',
    surfaceStyle: 'CRYSTAL_TILE',
    fogColor: 0x110e22,
    fogDensity: 0.0082,
    skyColor: 0x110e22,
    floorColor: 0x1d1934,
    trimColor: 0x7c3aed,
    laneGlowColor: 0x22d3ee,
    accentCrystalColor: 0xa855f7,
    ambientColor: 0xc4b5fd,
    groundLightColor: 0x120f26,
    hemiIntensity: 0.96,
    keyLightColor: 0xe0e7ff,
    keyIntensity: 1.9,
    rimLightColor: 0xc084fc,
    rimIntensity: 1.1,
    valleyColor: 0x0c091a,
    particleColor: 0xa855f7,
    exclusiveObstacles: [ObstacleType.HAZARD_CRYSTAL, ObstacleType.HIGH_GATE, ObstacleType.SIDE_BARRIER],
    musicRootHz: 146.83,
    decoModelId: 'crystal_obelisk',
  },
  frozen_mountains: {
    id: 'frozen_mountains',
    name: 'Montanhas Congeladas',
    surfaceStyle: 'GLACIAL_ICE',
    fogColor: 0x081926,
    fogDensity: 0.0088,
    skyColor: 0x081926,
    floorColor: 0x16384d,
    trimColor: 0x38bdf8,
    laneGlowColor: 0x7dd3fc,
    accentCrystalColor: 0xbae6fd,
    ambientColor: 0xe0f2fe,
    groundLightColor: 0x0b2232,
    hemiIntensity: 1.05,
    keyLightColor: 0xf0f9ff,
    keyIntensity: 2.0,
    rimLightColor: 0x7dd3fc,
    rimIntensity: 1.0,
    valleyColor: 0x061420,
    particleColor: 0xe0f2fe,
    exclusiveObstacles: [ObstacleType.ICE_SPIKE, ObstacleType.HAZARD_CRYSTAL, ObstacleType.HIGH_GATE],
    musicRootHz: 138.59,
    decoModelId: 'ice_stalagmite',
  },
  active_volcano: {
    id: 'active_volcano',
    name: 'Vulcão Ativo',
    surfaceStyle: 'BASALT_MAGMA',
    fogColor: 0x1c0907,
    fogDensity: 0.0096,
    skyColor: 0x1c0907,
    floorColor: 0x231210,
    trimColor: 0xdc2626,
    laneGlowColor: 0xf97316,
    accentCrystalColor: 0xef4444,
    ambientColor: 0xfdba74,
    groundLightColor: 0x280c07,
    hemiIntensity: 0.88,
    keyLightColor: 0xfed7aa,
    keyIntensity: 1.95,
    rimLightColor: 0xf97316,
    rimIntensity: 1.15,
    valleyColor: 0x160705,
    particleColor: 0xfb923c,
    exclusiveObstacles: [ObstacleType.MAGMA_PILLAR, ObstacleType.GAP, ObstacleType.ROCK],
    musicRootHz: 92.5,
    decoModelId: 'volcanic_arch',
  },
  storm_desert: {
    id: 'storm_desert',
    name: 'Deserto das Tempestades',
    surfaceStyle: 'CANYON_SANDSTONE',
    fogColor: 0x1d140c,
    fogDensity: 0.0092,
    skyColor: 0x1d140c,
    floorColor: 0x422d1d,
    trimColor: 0xd97706,
    laneGlowColor: 0xf59e0b,
    accentCrystalColor: 0x38bdf8,
    ambientColor: 0xfde68a,
    groundLightColor: 0x291a0d,
    hemiIntensity: 0.94,
    keyLightColor: 0xffedd5,
    keyIntensity: 1.95,
    rimLightColor: 0xfbbf24,
    rimIntensity: 0.95,
    valleyColor: 0x170f08,
    particleColor: 0xfbbf24,
    exclusiveObstacles: [ObstacleType.ROCK, ObstacleType.GAP, ObstacleType.SIDE_BARRIER],
    musicRootHz: 98,
    decoModelId: 'canyon_spire',
  },
  shadow_realm: {
    id: 'shadow_realm',
    name: 'Reino das Sombras',
    surfaceStyle: 'SHADOW_ROOTS',
    fogColor: 0x0c0716,
    fogDensity: 0.0098,
    skyColor: 0x0c0716,
    floorColor: 0x171026,
    trimColor: 0x7e22ce,
    laneGlowColor: 0xc084fc,
    accentCrystalColor: 0xe879f9,
    ambientColor: 0xd8b4fe,
    groundLightColor: 0x11081f,
    hemiIntensity: 0.85,
    keyLightColor: 0xe9d5ff,
    keyIntensity: 1.72,
    rimLightColor: 0xe879f9,
    rimIntensity: 1.15,
    valleyColor: 0x070410,
    particleColor: 0xc084fc,
    exclusiveObstacles: [ObstacleType.SIDE_BARRIER, ObstacleType.HIGH_GATE, ObstacleType.HAZARD_CRYSTAL],
    musicRootHz: 103.83,
    decoModelId: 'shadow_bough',
  },
  celestial_garden: {
    id: 'celestial_garden',
    name: 'Jardim Celestial',
    surfaceStyle: 'CELESTIAL_GOLD',
    fogColor: 0x111829,
    fogDensity: 0.0076,
    skyColor: 0x111829,
    floorColor: 0x26324d,
    trimColor: 0xf59e0b,
    laneGlowColor: 0x67e8f9,
    accentCrystalColor: 0xfde047,
    ambientColor: 0xfef08a,
    groundLightColor: 0x182138,
    hemiIntensity: 1.04,
    keyLightColor: 0xfef9c3,
    keyIntensity: 2.0,
    rimLightColor: 0x67e8f9,
    rimIntensity: 1.05,
    valleyColor: 0x0b1120,
    particleColor: 0xfde047,
    exclusiveObstacles: [ObstacleType.HIGH_GATE, ObstacleType.LOG, ObstacleType.HAZARD_CRYSTAL],
    musicRootHz: 155.56,
    decoModelId: 'celestial_gazebo',
  },
  mechanical_city: {
    id: 'mechanical_city',
    name: 'Cidade Mecânica',
    surfaceStyle: 'METAL_GRID',
    fogColor: 0x06101b,
    fogDensity: 0.0085,
    skyColor: 0x06101b,
    floorColor: 0x121d2b,
    trimColor: 0x0284c7,
    laneGlowColor: 0x06b6d4,
    accentCrystalColor: 0x10b981,
    ambientColor: 0x7dd3fc,
    groundLightColor: 0x0a1421,
    hemiIntensity: 0.9,
    keyLightColor: 0xe0f2fe,
    keyIntensity: 1.9,
    rimLightColor: 0x06b6d4,
    rimIntensity: 1.12,
    valleyColor: 0x040b14,
    particleColor: 0x22d3ee,
    exclusiveObstacles: [ObstacleType.TECH_LASER, ObstacleType.SIDE_BARRIER, ObstacleType.HIGH_GATE],
    musicRootHz: 164.81,
    decoModelId: 'tech_conduit',
  },
  dragon_valley: {
    id: 'dragon_valley',
    name: 'Vale dos Dragões',
    surfaceStyle: 'BASALT_MAGMA',
    fogColor: 0x180b0b,
    fogDensity: 0.0092,
    skyColor: 0x180b0b,
    floorColor: 0x2a1816,
    trimColor: 0xb91c1c,
    laneGlowColor: 0xf59e0b,
    accentCrystalColor: 0xf97316,
    ambientColor: 0xfca5a5,
    groundLightColor: 0x240f0d,
    hemiIntensity: 0.88,
    keyLightColor: 0xfde68a,
    keyIntensity: 1.92,
    rimLightColor: 0xf59e0b,
    rimIntensity: 1.08,
    valleyColor: 0x120707,
    particleColor: 0xf59e0b,
    exclusiveObstacles: [ObstacleType.MAGMA_PILLAR, ObstacleType.ROCK, ObstacleType.SIDE_BARRIER],
    musicRootHz: 87.31,
    decoModelId: 'dragon_totem',
  },
  bioluminescent_forest: {
    id: 'bioluminescent_forest',
    name: 'Floresta Bioluminescente',
    surfaceStyle: 'MOSS_TRAIL',
    fogColor: 0x041818,
    fogDensity: 0.0088,
    skyColor: 0x041818,
    floorColor: 0x0f2d2b,
    trimColor: 0x14b8a6,
    laneGlowColor: 0x34d399,
    accentCrystalColor: 0x5eead4,
    ambientColor: 0x5eead4,
    groundLightColor: 0x06201f,
    hemiIntensity: 0.96,
    keyLightColor: 0xccfbf1,
    keyIntensity: 1.82,
    rimLightColor: 0x2dd4bf,
    rimIntensity: 1.1,
    valleyColor: 0x031111,
    particleColor: 0x5eead4,
    exclusiveObstacles: [ObstacleType.LOG, ObstacleType.HAZARD_CRYSTAL, ObstacleType.HIGH_GATE],
    musicRootHz: 123.47,
    decoModelId: 'bio_mushroom_tree',
  },
  lost_temple: {
    id: 'lost_temple',
    name: 'Templo Perdido',
    surfaceStyle: 'CARVED_STONE',
    fogColor: 0x0d1516,
    fogDensity: 0.0086,
    skyColor: 0x0d1516,
    floorColor: 0x1f2b2d,
    trimColor: 0x92622a,
    laneGlowColor: 0x10b981,
    accentCrystalColor: 0xf59e0b,
    ambientColor: 0xa7f3d0,
    groundLightColor: 0x121c1d,
    hemiIntensity: 0.9,
    keyLightColor: 0xffe4b5,
    keyIntensity: 1.88,
    rimLightColor: 0x10b981,
    rimIntensity: 0.96,
    valleyColor: 0x080f10,
    particleColor: 0xfbbf24,
    exclusiveObstacles: [ObstacleType.WOOD_BARRIER, ObstacleType.HIGH_GATE, ObstacleType.ROCK],
    musicRootHz: 110,
    decoModelId: 'ancient_pillar_crystal',
  },
  crystalline_abyss: {
    id: 'crystalline_abyss',
    name: 'Abismo Cristalino',
    surfaceStyle: 'CRYSTAL_TILE',
    fogColor: 0x070a1b,
    fogDensity: 0.0091,
    skyColor: 0x070a1b,
    floorColor: 0x111733,
    trimColor: 0x06b6d4,
    laneGlowColor: 0xe879f9,
    accentCrystalColor: 0x22d3ee,
    ambientColor: 0x67e8f9,
    groundLightColor: 0x0a0f26,
    hemiIntensity: 0.92,
    keyLightColor: 0xcffafe,
    keyIntensity: 1.84,
    rimLightColor: 0xe879f9,
    rimIntensity: 1.18,
    valleyColor: 0x050714,
    particleColor: 0x22d3ee,
    exclusiveObstacles: [ObstacleType.HAZARD_CRYSTAL, ObstacleType.GAP, ObstacleType.ICE_SPIKE],
    musicRootHz: 130.81,
    decoModelId: 'abyss_crystal_cluster',
  },
  ancient_fortress: {
    id: 'ancient_fortress',
    name: 'Fortaleza Ancestral',
    surfaceStyle: 'FORTRESS_SLATE',
    fogColor: 0x111318,
    fogDensity: 0.0084,
    skyColor: 0x111318,
    floorColor: 0x242934,
    trimColor: 0xb45309,
    laneGlowColor: 0xfbbf24,
    accentCrystalColor: 0xef4444,
    ambientColor: 0xcbd5e1,
    groundLightColor: 0x151921,
    hemiIntensity: 0.9,
    keyLightColor: 0xe2e8f0,
    keyIntensity: 1.9,
    rimLightColor: 0xfbbf24,
    rimIntensity: 1.0,
    valleyColor: 0x0b0d12,
    particleColor: 0xfbbf24,
    exclusiveObstacles: [ObstacleType.SIDE_BARRIER, ObstacleType.WOOD_BARRIER, ObstacleType.TECH_LASER],
    musicRootHz: 98,
    decoModelId: 'fortress_bastion',
  },
  suspended_archipelago: {
    id: 'suspended_archipelago',
    name: 'Arquipélago Suspenso',
    surfaceStyle: 'WOOD_PLANK',
    fogColor: 0x0b1726,
    fogDensity: 0.0078,
    skyColor: 0x0b1726,
    floorColor: 0x3b2a1d,
    trimColor: 0x0ea5e9,
    laneGlowColor: 0x38bdf8,
    accentCrystalColor: 0xf59e0b,
    ambientColor: 0xbae6fd,
    groundLightColor: 0x0f2035,
    hemiIntensity: 1.0,
    keyLightColor: 0xfef3c7,
    keyIntensity: 1.96,
    rimLightColor: 0x38bdf8,
    rimIntensity: 1.02,
    valleyColor: 0x07101b,
    particleColor: 0x38bdf8,
    exclusiveObstacles: [ObstacleType.GAP, ObstacleType.WOOD_BARRIER, ObstacleType.SIDE_BARRIER],
    musicRootHz: 146.83,
    decoModelId: 'suspension_pylon',
  },
  spectral_swamp: {
    id: 'spectral_swamp',
    name: 'Pântano Espectral',
    surfaceStyle: 'SWAMP_BOG',
    fogColor: 0x081716,
    fogDensity: 0.0102,
    skyColor: 0x081716,
    floorColor: 0x172b28,
    trimColor: 0x10b981,
    laneGlowColor: 0x4ade80,
    accentCrystalColor: 0xa3e635,
    ambientColor: 0x86efac,
    groundLightColor: 0x0a1c19,
    hemiIntensity: 0.86,
    keyLightColor: 0xd9f99d,
    keyIntensity: 1.72,
    rimLightColor: 0x4ade80,
    rimIntensity: 1.12,
    valleyColor: 0x040e0d,
    particleColor: 0xa3e635,
    exclusiveObstacles: [ObstacleType.LOG, ObstacleType.GAP, ObstacleType.HAZARD_CRYSTAL],
    musicRootHz: 103.83,
    decoModelId: 'swamp_lantern',
  },
  golden_plains: {
    id: 'golden_plains',
    name: 'Planícies Douradas',
    surfaceStyle: 'GOLDEN_PAVING',
    fogColor: 0x1f1709,
    fogDensity: 0.0078,
    skyColor: 0x1f1709,
    floorColor: 0x3b2c15,
    trimColor: 0xf59e0b,
    laneGlowColor: 0xfacc15,
    accentCrystalColor: 0xfde047,
    ambientColor: 0xfef08a,
    groundLightColor: 0x261a0a,
    hemiIntensity: 1.04,
    keyLightColor: 0xfef9c3,
    keyIntensity: 2.05,
    rimLightColor: 0xfacc15,
    rimIntensity: 1.05,
    valleyColor: 0x160f06,
    particleColor: 0xfde047,
    exclusiveObstacles: [ObstacleType.WOOD_BARRIER, ObstacleType.HIGH_GATE, ObstacleType.ROCK],
    musicRootHz: 130.81,
    decoModelId: 'solar_obelisk',
  },
  magma_caverns: {
    id: 'magma_caverns',
    name: 'Cavernas de Magma',
    surfaceStyle: 'BASALT_MAGMA',
    fogColor: 0x210707,
    fogDensity: 0.0098,
    skyColor: 0x210707,
    floorColor: 0x28110e,
    trimColor: 0xea580c,
    laneGlowColor: 0xfb923c,
    accentCrystalColor: 0xf43f5e,
    ambientColor: 0xfca5a5,
    groundLightColor: 0x2d0907,
    hemiIntensity: 0.86,
    keyLightColor: 0xfdba74,
    keyIntensity: 1.94,
    rimLightColor: 0xf43f5e,
    rimIntensity: 1.18,
    valleyColor: 0x140404,
    particleColor: 0xf97316,
    exclusiveObstacles: [ObstacleType.MAGMA_PILLAR, ObstacleType.HAZARD_CRYSTAL, ObstacleType.GAP],
    musicRootHz: 82.41,
    decoModelId: 'magma_cavern_arch',
  },
  glacial_kingdom: {
    id: 'glacial_kingdom',
    name: 'Reino Glacial',
    surfaceStyle: 'GLACIAL_ICE',
    fogColor: 0x071a2d,
    fogDensity: 0.0082,
    skyColor: 0x071a2d,
    floorColor: 0x173752,
    trimColor: 0x60a5fa,
    laneGlowColor: 0x93c5fd,
    accentCrystalColor: 0xe0f2fe,
    ambientColor: 0xbfdbfe,
    groundLightColor: 0x0a2238,
    hemiIntensity: 1.06,
    keyLightColor: 0xf0f9ff,
    keyIntensity: 2.02,
    rimLightColor: 0x60a5fa,
    rimIntensity: 1.1,
    valleyColor: 0x051220,
    particleColor: 0x93c5fd,
    exclusiveObstacles: [ObstacleType.ICE_SPIKE, ObstacleType.SIDE_BARRIER, ObstacleType.HIGH_GATE],
    musicRootHz: 146.83,
    decoModelId: 'glacial_citadel_spire',
  },
  firmament_ruins: {
    id: 'firmament_ruins',
    name: 'Ruínas do Firmamento',
    surfaceStyle: 'CELESTIAL_GOLD',
    fogColor: 0x0d122b,
    fogDensity: 0.0079,
    skyColor: 0x0d122b,
    floorColor: 0x1d2547,
    trimColor: 0x818cf8,
    laneGlowColor: 0x38bdf8,
    accentCrystalColor: 0xfde047,
    ambientColor: 0xc7d2fe,
    groundLightColor: 0x121836,
    hemiIntensity: 1.02,
    keyLightColor: 0xe0e7ff,
    keyIntensity: 1.98,
    rimLightColor: 0xfde047,
    rimIntensity: 1.14,
    valleyColor: 0x080b1d,
    particleColor: 0xa5b4fc,
    exclusiveObstacles: [ObstacleType.TECH_LASER, ObstacleType.GAP, ObstacleType.HIGH_GATE],
    musicRootHz: 174.61,
    decoModelId: 'firmament_astrolabe',
  },
};

export const ENVIRONMENT_PROGRESSION_ORDER: readonly EnvironmentThemeId[] = [
  'ancient_forest',
  'submerged_ruins',
  'crystal_city',
  'frozen_mountains',
  'active_volcano',
  'storm_desert',
  'shadow_realm',
  'celestial_garden',
  'mechanical_city',
  'dragon_valley',
  'bioluminescent_forest',
  'lost_temple',
  'crystalline_abyss',
  'ancient_fortress',
  'suspended_archipelago',
  'spectral_swamp',
  'golden_plains',
  'magma_caverns',
  'glacial_kingdom',
  'firmament_ruins',
];

function createBaseSegmentSpec(
  themeId: EnvironmentThemeId,
  variantIndex: number,
  decoModelId: string,
): TrackSegmentSpec {
  const len = COORDINATE_SYSTEM.defaultSegmentLength;
  return {
    id: `${themeId}_template_${variantIndex}`,
    themeId,
    width: COORDINATE_SYSTEM.trackWidth,
    length: len,
    floorHeight: COORDINATE_SYSTEM.floorHeight,
    lanes: [...COORDINATE_SYSTEM.lanes],
    entryZ: 0,
    exitZ: -len,
    objects: [
      {
        id: `${themeId}_deck_${variantIndex}`,
        category: ObjectCategory.FLOOR,
        active: true,
        transform: {
          position: { x: 0, y: -0.4, z: -len * 0.5 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        visual: { modelId: `${themeId}_deck` },
        collision: {
          enabled: true,
          shape: 'box',
          halfExtents: { x: 6, y: 0.4, z: len * 0.5 },
        },
      },
    ],
    obstacles: [],
    collectibles: [],
    collisionZones: [],
    decorations: [
      {
        id: `${themeId}_deco_l1_${variantIndex}`,
        category: ObjectCategory.DECORATION,
        active: true,
        transform: {
          position: { x: -7.6, y: 0, z: -10 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        visual: { modelId: decoModelId },
        collision: { enabled: false, shape: 'none', halfExtents: { x: 0, y: 0, z: 0 } },
      },
      {
        id: `${themeId}_deco_r1_${variantIndex}`,
        category: ObjectCategory.DECORATION,
        active: true,
        transform: {
          position: { x: 7.6, y: 0, z: -10 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        visual: { modelId: decoModelId },
        collision: { enabled: false, shape: 'none', halfExtents: { x: 0, y: 0, z: 0 } },
      },
      {
        id: `${themeId}_deco_l2_${variantIndex}`,
        category: ObjectCategory.DECORATION,
        active: true,
        transform: {
          position: { x: -7.6, y: 0, z: -28 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        visual: { modelId: decoModelId },
        collision: { enabled: false, shape: 'none', halfExtents: { x: 0, y: 0, z: 0 } },
      },
      {
        id: `${themeId}_deco_r2_${variantIndex}`,
        category: ObjectCategory.DECORATION,
        active: true,
        transform: {
          position: { x: 7.6, y: 0, z: -28 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
        },
        visual: { modelId: decoModelId },
        collision: { enabled: false, shape: 'none', halfExtents: { x: 0, y: 0, z: 0 } },
      },
    ],
  };
}

export const ALL_ENVIRONMENTS: readonly EnvironmentDefinition[] =
  ENVIRONMENT_PROGRESSION_ORDER.map((themeId) => {
    const theme = ENVIRONMENT_THEMES[themeId];
    return {
      id: theme.id,
      name: theme.name,
      paletteId: 'neon_wilds',
      segmentSpecs: [createBaseSegmentSpec(theme.id, 1, theme.decoModelId)],
    };
  });
