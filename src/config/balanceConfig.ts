import type { EnvironmentThemeId } from '../environments/themes/environmentCatalog';

export type TunnelStyleId =
  | 'ROCK_CAVERN'
  | 'ANCIENT_RUINS'
  | 'TIMBER_MINE'
  | 'MECH_CONDUIT'
  | 'CRYSTAL_GROTTO'
  | 'SUBTERRANEAN_SEWER'
  | 'GLACIAL_ICE_TUBE'
  | 'MAGMA_TUBE'
  | 'LIVING_ROOTS'
  | 'FUTURISTIC_HYPERLOOP';

export type PlatformStyleId =
  | 'WOOD_DECK'
  | 'STONE_BRIDGE'
  | 'METAL_WALKWAY'
  | 'CRYSTAL_CATWALK'
  | 'ANCIENT_VIADUCT'
  | 'SUSPENDED_SPAN'
  | 'FUTURISTIC_DECK';

export const ECONOMY_BALANCE = {
  /** Valor alto e escasso para cada cristal coletado na pista */
  commonCrystalValue: 1,
  rareCrystalValue: 3,
  /** Missões e desafios NUNCA concedem cristais — concedem apenas XP */
  missionCrystalReward: 0,
  /** Eventos especiais, letras secretas e adversários não injetam cristais ocultos */
  chaserEscapeCrystalBonus: 0,
  frontalDodgeCrystalBonus: 0,
  secretLetterCrystalBonus: 0,
  secretWordCompleteCrystalBonus: 0,
  levelUpCrystalBonus: 0,
  /** Regra absoluta: multiplicadores afetam exclusivamente pontuação de corrida */
  multipliersAffectCrystals: false,
  /** Limite rígido: cristais recebidos na corrida = cristais fisicamente coletados */
  strictCollectedOnlyWalletCredit: true,
  powerUpPrices: {
    MAGNET: 85,
    SHIELD: 105,
    SPEED_BOOST: 115,
    CRYSTAL_MULTIPLIER: 130,
    HIGH_JUMP: 95,
    TIME_SLOW: 135,
    REVIVE: 160,
  },
  abilityUpgradeScale: {
    baseMultiplier: 1.0,
    stepMultiplier: 1.15,
  },
  skinPriceByRarity: {
    COMUM: 120,
    INCOMUM: 185,
    RARA: 270,
    EPICA: 420,
    LENDARIA: 640,
    MITICA: 880,
    ESPECIAL: 540,
    SECRETA: 0,
  },
  hatPriceByRarity: {
    COMUM: 75,
    INCOMUM: 115,
    RARA: 165,
    EPICA: 260,
    LENDARIA: 390,
    MITICA: 520,
    ESPECIAL: 320,
    SECRETA: 0,
  },
  effectPriceByRarity: {
    COMUM: 95,
    INCOMUM: 135,
    RARA: 190,
    EPICA: 290,
    LENDARIA: 440,
    MITICA: 580,
    ESPECIAL: 360,
    SECRETA: 0,
  },
} as const;

export const PROGRESSION_BALANCE = {
  xpPerMeter: 0.42,
  xpPerCrystal: 5,
  xpPerObstacleCleared: 3,
  xpPerChaseEscaped: 110,
  xpPerFrontalDodged: 40,
  xpPerEagleDropDodged: 35,
  xpPerSecretLetter: 85,
  baseXpForLevel2: 240,
  xpPerLevelStep: 170,
  missionBaseXp: 150,
  missionTierXpStep: 115,
} as const;

export const SECRET_LETTER_BALANCE = {
  /** Distância mínima absoluta na corrida para qualquer letra aparecer */
  firstLetterMinDistanceMeters: 300,
  /** Espaçamento rigoroso para raridade extrema */
  minSegmentsBetweenLetters: 10,
  minMetersBetweenLetters: 440,
  maxLettersPerRun: 2,
  /** Probabilidade base reduzida por segmento elegível (muitas corridas terão 0 letras) */
  baseSpawnProbability: 0.085,
  maxSpawnProbability: 0.16,
  /** Multiplicadores adaptativos */
  consecutiveRunCooldownFactor: 0.24,
  dryRunRecoveryStep: 0.16,
  maxDryRunRecoveryBoost: 1.45,
  highSpeedBonusFactor: 1.25,
  lowWordBacklogFactor: 1.15,
  /** Penalidades fortes de repetição */
  sameWordConsecutiveRunWeightFactor: 0.12,
  sameLetterRecentWeightFactor: 0.08,
  /** Altura de coleta (normal ou elevada) */
  normalHeightY: 1.05,
  elevatedJumpHeightY: 1.95,
  platformDeckOffsetY: 1.05,
} as const;

export type EagleDropDebrisType =
  | 'ROCK'
  | 'BRANCH'
  | 'LOG'
  | 'FRUIT'
  | 'CRYSTAL'
  | 'RUIN_FRAGMENT';

export type EagleDropSizeTier = 'SMALL' | 'MEDIUM' | 'LARGE';

export type EagleAttackPattern =
  | 'SINGLE_DROP'
  | 'DOUBLE_STAGGERED'
  | 'LATERAL_SWEEP_DROP'
  | 'POST_CURVE_DROP'
  | 'DIVE_SWOOP';

export const EAGLE_EVENT_BALANCE = {
  minDistanceMeters: 210,
  cooldownDistanceMeters: 280,
  /** Duração aleatória e temporária de cada aparição da águia (independente de % ou HP) */
  minDurationSeconds: 18,
  maxDurationSeconds: 26,
  retreatExitDurationSeconds: 2.0,
  attackIntervalMinSeconds: 3.0,
  attackIntervalMaxSeconds: 4.8,
  recoverDurationSeconds: 0.9,
  ambientCheckIntervalSeconds: 7.5,
  ambientBaseProbability: 0.24,
  lateDodgeAdditionalProbability: 0.28,
  /** Antecipação configurável: garante impacto sempre à frente da cabeça da cobra */
  dropFallTimeSeconds: 1.05,
  dropLeadTimeSeconds: 1.05,
  dropBaseReactionTimeSeconds: 0.80,
  dropMinReactionTimeSeconds: 0.58,
  dropMinClearAheadAtImpactMeters: 13.0,
  dropAheadMinMeters: 34,
  dropAheadMaxMeters: 76,
  dropStartHeightMeters: 12.5,
  dropHazardDespawnBehindMeters: 26,
  dropProbabilityWhileChasing: 0.55,
  dropIntervalMinSeconds: 2.9,
  dropIntervalMaxSeconds: 4.5,
  /** Mini-chefe: frustração após esquivas repetidas e penalidade não-letal justa */
  frustrationRetreatThreshold: 4,
  dropHitScorePenalty: 140,
  dropHitStaggerSeconds: 0.95,
  dropHitStaggerSpeedMultiplier: 0.66,
  dropHitPushCloserMeters: 5.5,
  /** Crossfade musical configurável entre trilha normal e batalha */
  musicCrossfadeDurationSeconds: 1.25,
  biomeSuitabilityWeights: {
    ancient_forest: 0.95,
    submerged_ruins: 0.35,
    crystal_city: 0.85,
    frozen_mountains: 1.35,
    active_volcano: 1.15,
    storm_desert: 1.4,
    shadow_realm: 0.65,
    celestial_garden: 1.2,
    mechanical_city: 0.9,
    dragon_valley: 1.3,
    bioluminescent_forest: 0.75,
    lost_temple: 1.0,
    crystalline_abyss: 0.4,
    ancient_fortress: 1.15,
    suspended_archipelago: 1.55,
    spectral_swamp: 0.8,
    golden_plains: 1.35,
    magma_caverns: 0.35,
    glacial_kingdom: 1.25,
    firmament_ruins: 1.45,
  } as Record<EnvironmentThemeId, number>,
  biomeDebrisPools: {
    ancient_forest: ['BRANCH', 'LOG', 'FRUIT', 'ROCK'],
    bioluminescent_forest: ['BRANCH', 'FRUIT', 'CRYSTAL', 'LOG'],
    spectral_swamp: ['BRANCH', 'LOG', 'FRUIT', 'ROCK'],
    celestial_garden: ['FRUIT', 'CRYSTAL', 'RUIN_FRAGMENT', 'BRANCH'],
    crystal_city: ['CRYSTAL', 'RUIN_FRAGMENT', 'ROCK'],
    crystalline_abyss: ['CRYSTAL', 'ROCK', 'RUIN_FRAGMENT'],
    frozen_mountains: ['CRYSTAL', 'ROCK', 'LOG'],
    glacial_kingdom: ['CRYSTAL', 'RUIN_FRAGMENT', 'ROCK'],
    active_volcano: ['ROCK', 'CRYSTAL', 'RUIN_FRAGMENT'],
    dragon_valley: ['ROCK', 'CRYSTAL', 'BRANCH'],
    magma_caverns: ['ROCK', 'CRYSTAL', 'RUIN_FRAGMENT'],
    storm_desert: ['ROCK', 'RUIN_FRAGMENT', 'BRANCH'],
    golden_plains: ['ROCK', 'RUIN_FRAGMENT', 'FRUIT'],
    suspended_archipelago: ['ROCK', 'BRANCH', 'RUIN_FRAGMENT', 'LOG'],
    mechanical_city: ['RUIN_FRAGMENT', 'CRYSTAL', 'ROCK'],
    lost_temple: ['RUIN_FRAGMENT', 'ROCK', 'BRANCH'],
    ancient_fortress: ['RUIN_FRAGMENT', 'ROCK', 'LOG'],
    submerged_ruins: ['RUIN_FRAGMENT', 'CRYSTAL', 'ROCK'],
    firmament_ruins: ['RUIN_FRAGMENT', 'CRYSTAL', 'ROCK'],
    shadow_realm: ['CRYSTAL', 'BRANCH', 'RUIN_FRAGMENT', 'ROCK'],
  } as Record<EnvironmentThemeId, readonly EagleDropDebrisType[]>,
} as const;

export const AD_REWARD_BALANCE = {
  /** Quantidade reduzida e controlada para nunca quebrar a escassez de cristais */
  rewardedCrystalsAmount: 15,
  /** Apenas exibido quando o saldo estiver realmente baixo ou zerado */
  lowCrystalThreshold: 35,
  /** Cooldown mínimo entre recompensas por anúncio (3 minutos) */
  cooldownMs: 180_000,
  /** Máximo de ressuscitar via anúncio recompensado por corrida */
  maxRewardedRevivesPerRun: 1,
} as const;

export const RANKING_CONFIG = {
  gameVersion: '1.3.0',
  seasonDurationDays: 7,
  minRunDurationForRecordSeconds: 2.0,
  maxPlausibleSpeedUnitsPerSec: 68,
  maxScorePerMeter: 220,
  maxCrystalsPerMeter: 4.5,
  maxLocalHistoryEntries: 25,
} as const;

export function getEagleDebrisPoolForBiome(
  themeId: EnvironmentThemeId,
): readonly EagleDropDebrisType[] {
  return EAGLE_EVENT_BALANCE.biomeDebrisPools[themeId] ?? ['ROCK', 'CRYSTAL'];
}

export const PLATFORM_BALANCE = {
  minDistanceMeters: 150,
  deckHeightMeters: 2.35,
  rampLengthMeters: 7.5,
  deckStartLocalS: 8.5,
  deckEndLocalS: 32.5,
  spawnChanceInEligibleSegment: 0.36,
  minSegmentsBetweenPlatforms: 2,
  multiSegmentPlatformChance: 0.42,
  maxElevatedLanes: 2,
  edgeStepTolerance: 1.15,
  fallGravityMultiplier: 1.05,
} as const;

export type TunnelLengthCategory = 'SHORT' | 'MEDIUM' | 'LONG' | 'SPECIAL';

export interface TunnelStyleVisualSpec {
  readonly id: TunnelStyleId;
  readonly label: string;
  readonly wallColor: number;
  readonly ribColor: number;
  readonly emissiveColor: number;
  readonly ceilingHeight: number;
  readonly minLightingBoost: number;
}

export const TUNNEL_STYLE_CATALOG: Record<TunnelStyleId, TunnelStyleVisualSpec> = {
  ROCK_CAVERN: {
    id: 'ROCK_CAVERN',
    label: 'Caverna Rochosa',
    wallColor: 0x334155,
    ribColor: 0x475569,
    emissiveColor: 0x38bdf8,
    ceilingHeight: 4.85,
    minLightingBoost: 0.65,
  },
  ANCIENT_RUINS: {
    id: 'ANCIENT_RUINS',
    label: 'Ruínas Antigas',
    wallColor: 0x44403c,
    ribColor: 0x78350f,
    emissiveColor: 0x2dd4bf,
    ceilingHeight: 4.95,
    minLightingBoost: 0.68,
  },
  TIMBER_MINE: {
    id: 'TIMBER_MINE',
    label: 'Mina de Madeira',
    wallColor: 0x5c3a21,
    ribColor: 0x92400e,
    emissiveColor: 0xfbbf24,
    ceilingHeight: 4.75,
    minLightingBoost: 0.7,
  },
  MECH_CONDUIT: {
    id: 'MECH_CONDUIT',
    label: 'Duto Mecânico',
    wallColor: 0x1e293b,
    ribColor: 0x0284c7,
    emissiveColor: 0x22d3ee,
    ceilingHeight: 4.9,
    minLightingBoost: 0.72,
  },
  CRYSTAL_GROTTO: {
    id: 'CRYSTAL_GROTTO',
    label: 'Gruta de Cristal',
    wallColor: 0x1e1b4b,
    ribColor: 0x7c3aed,
    emissiveColor: 0xe879f9,
    ceilingHeight: 5.15,
    minLightingBoost: 0.75,
  },
  SUBTERRANEAN_SEWER: {
    id: 'SUBTERRANEAN_SEWER',
    label: 'Conduto Subterrâneo',
    wallColor: 0x163330,
    ribColor: 0x0f766e,
    emissiveColor: 0x4ade80,
    ceilingHeight: 4.75,
    minLightingBoost: 0.68,
  },
  GLACIAL_ICE_TUBE: {
    id: 'GLACIAL_ICE_TUBE',
    label: 'Túnel de Gelo',
    wallColor: 0x154c79,
    ribColor: 0x7dd3fc,
    emissiveColor: 0xbae6fd,
    ceilingHeight: 5.05,
    minLightingBoost: 0.76,
  },
  MAGMA_TUBE: {
    id: 'MAGMA_TUBE',
    label: 'Tubo de Magma',
    wallColor: 0x291311,
    ribColor: 0x9a3412,
    emissiveColor: 0xf97316,
    ceilingHeight: 4.9,
    minLightingBoost: 0.72,
  },
  LIVING_ROOTS: {
    id: 'LIVING_ROOTS',
    label: 'Corredor de Raízes',
    wallColor: 0x143326,
    ribColor: 0x3f6212,
    emissiveColor: 0x34d399,
    ceilingHeight: 4.85,
    minLightingBoost: 0.68,
  },
  FUTURISTIC_HYPERLOOP: {
    id: 'FUTURISTIC_HYPERLOOP',
    label: 'Passagem Futurista',
    wallColor: 0x0f172a,
    ribColor: 0x06b6d4,
    emissiveColor: 0x38bdf8,
    ceilingHeight: 5.1,
    minLightingBoost: 0.78,
  },
};

export const TUNNEL_LENGTH_SEGMENTS: Record<TunnelLengthCategory, number> = {
  SHORT: 1,
  MEDIUM: 2,
  LONG: 3,
  SPECIAL: 4,
};

export const TUNNEL_BALANCE = {
  minDistanceMeters: 220,
  warningLeadMeters: 24,
  minSegmentsBetweenTunnels: 4,
  spawnChanceInEligibleSegment: 0.26,
  structuralRoofHeight: 4.9,
  lowCeilingCollisionHeight: 1.45,
  cameraCeilingClearance: 1.05,
  ceilingTopOffsetFromHead: 0.62,
  jumpPeakClearanceThreshold: 0.85,
  slideSafeMaxY: 0.55,
  interiorLightBoost: 0.72,
  biomeToTunnelStyle: {
    ancient_forest: 'LIVING_ROOTS',
    bioluminescent_forest: 'LIVING_ROOTS',
    submerged_ruins: 'SUBTERRANEAN_SEWER',
    spectral_swamp: 'SUBTERRANEAN_SEWER',
    crystal_city: 'CRYSTAL_GROTTO',
    crystalline_abyss: 'CRYSTAL_GROTTO',
    frozen_mountains: 'GLACIAL_ICE_TUBE',
    glacial_kingdom: 'GLACIAL_ICE_TUBE',
    active_volcano: 'MAGMA_TUBE',
    magma_caverns: 'MAGMA_TUBE',
    dragon_valley: 'MAGMA_TUBE',
    storm_desert: 'TIMBER_MINE',
    suspended_archipelago: 'TIMBER_MINE',
    mechanical_city: 'MECH_CONDUIT',
    firmament_ruins: 'FUTURISTIC_HYPERLOOP',
    celestial_garden: 'FUTURISTIC_HYPERLOOP',
    lost_temple: 'ANCIENT_RUINS',
    ancient_fortress: 'ANCIENT_RUINS',
    golden_plains: 'ROCK_CAVERN',
    shadow_realm: 'ROCK_CAVERN',
  } as Record<EnvironmentThemeId, TunnelStyleId>,
} as const;

export const PERFORMANCE_BALANCE = {
  fpsSampleWindow: 60,
  downgradeFpsThreshold: 38,
  upgradeFpsThreshold: 53,
  hysteresisHoldSeconds: 2.5,
  hudSnapshotIntervalSeconds: 0.066,
  maxSegmentVisualCullRadiusMeters: 155,
  skipFarAnimationDistanceMeters: 95,
  maxParticlesByQuality: {
    LOW: 80,
    MEDIUM: 170,
    HIGH: 280,
  },
} as const;

export function getPlatformStyleForBiome(themeId: EnvironmentThemeId): PlatformStyleId {
  switch (themeId) {
    case 'ancient_forest':
    case 'bioluminescent_forest':
    case 'spectral_swamp':
      return 'WOOD_DECK';
    case 'suspended_archipelago':
      return 'SUSPENDED_SPAN';
    case 'mechanical_city':
      return 'METAL_WALKWAY';
    case 'crystal_city':
    case 'crystalline_abyss':
    case 'frozen_mountains':
    case 'glacial_kingdom':
      return 'CRYSTAL_CATWALK';
    case 'firmament_ruins':
    case 'celestial_garden':
      return 'FUTURISTIC_DECK';
    case 'lost_temple':
    case 'ancient_fortress':
    case 'submerged_ruins':
      return 'ANCIENT_VIADUCT';
    default:
      return 'STONE_BRIDGE';
  }
}
