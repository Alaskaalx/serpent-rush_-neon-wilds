import { ECONOMY_BALANCE, PROGRESSION_BALANCE } from './balanceConfig';

export enum PowerUpType {
  MAGNET = 'MAGNET',
  SHIELD = 'SHIELD',
  SPEED_BOOST = 'SPEED_BOOST',
  CRYSTAL_MULTIPLIER = 'CRYSTAL_MULTIPLIER',
  HIGH_JUMP = 'HIGH_JUMP',
  TIME_SLOW = 'TIME_SLOW',
  REVIVE = 'REVIVE',
}

export interface PowerUpSpec {
  readonly type: PowerUpType;
  readonly name: string;
  readonly shortName: string;
  readonly description: string;
  readonly price: number;
  readonly durationSeconds: number;
  readonly accentHex: string;
  readonly colorNum: number;
  readonly hotkey: string;
  readonly maxStack: number;
}

export const POWERUP_CATALOG: Record<PowerUpType, PowerUpSpec> = {
  [PowerUpType.MAGNET]: {
    type: PowerUpType.MAGNET,
    name: 'Ímã de Cristais',
    shortName: 'Ímã',
    description: 'Atrai cristais próximos sem atravessar obstáculos sólidos.',
    price: ECONOMY_BALANCE.powerUpPrices.MAGNET,
    durationSeconds: 10,
    accentHex: '#06B6D4',
    colorNum: 0x06b6d4,
    hotkey: '1',
    maxStack: 99,
  },
  [PowerUpType.SHIELD]: {
    type: PowerUpType.SHIELD,
    name: 'Escudo Bioluminescente',
    shortName: 'Escudo',
    description: 'Absorve uma colisão fatal e concede breve invulnerabilidade.',
    price: ECONOMY_BALANCE.powerUpPrices.SHIELD,
    durationSeconds: 18,
    accentHex: '#10B981',
    colorNum: 0x10b981,
    hotkey: '2',
    maxStack: 99,
  },
  [PowerUpType.SPEED_BOOST]: {
    type: PowerUpType.SPEED_BOOST,
    name: 'Impulso de Velocidade',
    shortName: 'Impulso',
    description: 'Acelera a serpente com proteção temporária de impacto.',
    price: ECONOMY_BALANCE.powerUpPrices.SPEED_BOOST,
    durationSeconds: 6,
    accentHex: '#F59E0B',
    colorNum: 0xf59e0b,
    hotkey: '3',
    maxStack: 99,
  },
  [PowerUpType.CRYSTAL_MULTIPLIER]: {
    type: PowerUpType.CRYSTAL_MULTIPLIER,
    name: 'Multiplicador de Pontos',
    shortName: '2x Pontos',
    description: 'Multiplica os pontos ganhos ao coletar cristais (não altera cristais recebidos).',
    price: ECONOMY_BALANCE.powerUpPrices.CRYSTAL_MULTIPLIER,
    durationSeconds: 12,
    accentHex: '#A855F7',
    colorNum: 0xa855f7,
    hotkey: '4',
    maxStack: 99,
  },
  [PowerUpType.HIGH_JUMP]: {
    type: PowerUpType.HIGH_JUMP,
    name: 'Salto Aprimorado',
    shortName: 'Salto+',
    description: 'Amplia a altura dos saltos mantendo o controle da pista.',
    price: ECONOMY_BALANCE.powerUpPrices.HIGH_JUMP,
    durationSeconds: 12,
    accentHex: '#34D399',
    colorNum: 0x34d399,
    hotkey: '5',
    maxStack: 99,
  },
  [PowerUpType.TIME_SLOW]: {
    type: PowerUpType.TIME_SLOW,
    name: 'Desaceleração Temporal',
    shortName: 'Tempo-',
    description: 'Reduz a velocidade do avanço mantendo comandos responsivos.',
    price: ECONOMY_BALANCE.powerUpPrices.TIME_SLOW,
    durationSeconds: 8,
    accentHex: '#38BDF8',
    colorNum: 0x38bdf8,
    hotkey: '6',
    maxStack: 99,
  },
  [PowerUpType.REVIVE]: {
    type: PowerUpType.REVIVE,
    name: 'Ressurreição',
    shortName: 'Reviver',
    description: 'Permite continuar após uma colisão fatal com proteção inicial.',
    price: ECONOMY_BALANCE.powerUpPrices.REVIVE,
    durationSeconds: 2.5,
    accentHex: '#FB7185',
    colorNum: 0xfb7185,
    hotkey: 'R',
    maxStack: 20,
  },
};

export const ACTIVATABLE_POWERUPS: readonly PowerUpType[] = [
  PowerUpType.MAGNET,
  PowerUpType.SHIELD,
  PowerUpType.SPEED_BOOST,
  PowerUpType.CRYSTAL_MULTIPLIER,
  PowerUpType.HIGH_JUMP,
  PowerUpType.TIME_SLOW,
];

export const ALL_POWERUP_TYPES: readonly PowerUpType[] = [
  ...ACTIVATABLE_POWERUPS,
  PowerUpType.REVIVE,
];

export type SkinRarity =
  | 'COMUM'
  | 'INCOMUM'
  | 'RARA'
  | 'EPICA'
  | 'LENDARIA'
  | 'MITICA'
  | 'ESPECIAL'
  | 'SECRETA';

export type SkinAccessoryStyle =
  | 'CREST_HORNS'
  | 'MAGMA_FISSURES'
  | 'ICE_SHARDS'
  | 'ROYAL_CROWN'
  | 'SHADOW_WISP'
  | 'COSMIC_HALO'
  | 'MECH_PLATES'
  | 'ANCIENT_RUNES'
  | 'NEON_CIRCUITS'
  | 'CRYSTAL_PRISMS';

export interface SnakeSkinVisualSpec {
  readonly dorsalColor: number;
  readonly dorsalEmissive: number;
  readonly dorsalEmissiveIntensity: number;
  readonly scalePlateColor: number;
  readonly bellyColor: number;
  readonly crestColor: number;
  readonly crestEmissiveIntensity: number;
  readonly eyeColor: number;
  readonly metalness: number;
  readonly roughness: number;
  readonly clearcoat: number;
  readonly opacity: number;
  readonly accessoryStyle: SkinAccessoryStyle;
  readonly auraParticleColor: number;
}

export interface SnakeSkinSpec {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly rarity: SkinRarity;
  readonly price: number;
  readonly unlockLevel: number;
  readonly visual: SnakeSkinVisualSpec;
}

export const SKIN_CATALOG: readonly SnakeSkinSpec[] = [
  {
    id: 'emerald',
    name: 'Serpente Esmeralda',
    description: 'Escamas verdes detalhadas com cristas ciano bioluminescentes.',
    rarity: 'COMUM',
    price: 0,
    unlockLevel: 1,
    visual: {
      dorsalColor: 0x059669,
      dorsalEmissive: 0x022c22,
      dorsalEmissiveIntensity: 0.25,
      scalePlateColor: 0x064e3b,
      bellyColor: 0xa7f3d0,
      crestColor: 0x06b6d4,
      crestEmissiveIntensity: 0.65,
      eyeColor: 0xfef08a,
      metalness: 0.12,
      roughness: 0.45,
      clearcoat: 0.35,
      opacity: 1,
      accessoryStyle: 'CREST_HORNS',
      auraParticleColor: 0x10b981,
    },
  },
  {
    id: 'volcanic',
    name: 'Serpente Vulcânica',
    description: 'Placas de basalto escuro cortadas por fissuras de magma incandescente.',
    rarity: 'RARA',
    price: ECONOMY_BALANCE.skinPriceByRarity.RARA,
    unlockLevel: 1,
    visual: {
      dorsalColor: 0x292524,
      dorsalEmissive: 0x7c2d12,
      dorsalEmissiveIntensity: 0.45,
      scalePlateColor: 0x1c1917,
      bellyColor: 0xfdba74,
      crestColor: 0xf97316,
      crestEmissiveIntensity: 0.95,
      eyeColor: 0xfef08a,
      metalness: 0.22,
      roughness: 0.72,
      clearcoat: 0.15,
      opacity: 1,
      accessoryStyle: 'MAGMA_FISSURES',
      auraParticleColor: 0xf97316,
    },
  },
  {
    id: 'glacial',
    name: 'Serpente Glacial',
    description: 'Escamas azul-gelo polidas com lâminas cristalinas geadas.',
    rarity: 'RARA',
    price: ECONOMY_BALANCE.skinPriceByRarity.RARA + 20,
    unlockLevel: 1,
    visual: {
      dorsalColor: 0x38bdf8,
      dorsalEmissive: 0x0c4a6e,
      dorsalEmissiveIntensity: 0.35,
      scalePlateColor: 0x0284c7,
      bellyColor: 0xe0f2fe,
      crestColor: 0xbae6fd,
      crestEmissiveIntensity: 0.75,
      eyeColor: 0xffffff,
      metalness: 0.18,
      roughness: 0.18,
      clearcoat: 0.95,
      opacity: 0.92,
      accessoryStyle: 'ICE_SHARDS',
      auraParticleColor: 0x7dd3fc,
    },
  },
  {
    id: 'golden',
    name: 'Serpente Dourada',
    description: 'Acabamento metálico dourado real com coroa solar esculpida.',
    rarity: 'EPICA',
    price: ECONOMY_BALANCE.skinPriceByRarity.EPICA,
    unlockLevel: 2,
    visual: {
      dorsalColor: 0xf59e0b,
      dorsalEmissive: 0x78350f,
      dorsalEmissiveIntensity: 0.22,
      scalePlateColor: 0xd97706,
      bellyColor: 0xfef3c7,
      crestColor: 0xfde047,
      crestEmissiveIntensity: 0.6,
      eyeColor: 0x22d3ee,
      metalness: 0.88,
      roughness: 0.2,
      clearcoat: 0.8,
      opacity: 1,
      accessoryStyle: 'ROYAL_CROWN',
      auraParticleColor: 0xfbbf24,
    },
  },
  {
    id: 'shadow',
    name: 'Serpente Sombria',
    description: 'Carapaça de obsidiana fosca percorrida por veios espectrais violeta.',
    rarity: 'EPICA',
    price: ECONOMY_BALANCE.skinPriceByRarity.EPICA + 30,
    unlockLevel: 2,
    visual: {
      dorsalColor: 0x18181b,
      dorsalEmissive: 0x4c1d95,
      dorsalEmissiveIntensity: 0.48,
      scalePlateColor: 0x09090b,
      bellyColor: 0x581c87,
      crestColor: 0xc084fc,
      crestEmissiveIntensity: 0.95,
      eyeColor: 0xf43f5e,
      metalness: 0.35,
      roughness: 0.52,
      clearcoat: 0.3,
      opacity: 1,
      accessoryStyle: 'SHADOW_WISP',
      auraParticleColor: 0xa855f7,
    },
  },
  {
    id: 'cosmic',
    name: 'Serpente Cósmica',
    description: 'Corpo estelar índigo com auréola orbital e partículas cósmicas.',
    rarity: 'LENDARIA',
    price: ECONOMY_BALANCE.skinPriceByRarity.LENDARIA,
    unlockLevel: 3,
    visual: {
      dorsalColor: 0x312e81,
      dorsalEmissive: 0x1e1b4b,
      dorsalEmissiveIntensity: 0.6,
      scalePlateColor: 0x1e1b4b,
      bellyColor: 0xa5b4fc,
      crestColor: 0x38bdf8,
      crestEmissiveIntensity: 1.0,
      eyeColor: 0xfef08a,
      metalness: 0.45,
      roughness: 0.22,
      clearcoat: 0.9,
      opacity: 1,
      accessoryStyle: 'COSMIC_HALO',
      auraParticleColor: 0x818cf8,
    },
  },
  {
    id: 'mechanical',
    name: 'Serpente Mecânica',
    description: 'Placas articuladas de titânio, juntas de cobre e visor cibernético.',
    rarity: 'EPICA',
    price: ECONOMY_BALANCE.skinPriceByRarity.EPICA + 45,
    unlockLevel: 2,
    visual: {
      dorsalColor: 0x64748b,
      dorsalEmissive: 0x0f172a,
      dorsalEmissiveIntensity: 0.2,
      scalePlateColor: 0x334155,
      bellyColor: 0xb45309,
      crestColor: 0x22d3ee,
      crestEmissiveIntensity: 0.9,
      eyeColor: 0xef4444,
      metalness: 0.9,
      roughness: 0.28,
      clearcoat: 0.4,
      opacity: 1,
      accessoryStyle: 'MECH_PLATES',
      auraParticleColor: 0x38bdf8,
    },
  },
  {
    id: 'ancient',
    name: 'Serpente Ancestral',
    description: 'Escamas de pedra talhada e bronze antigo gravadas com runas turquesa.',
    rarity: 'RARA',
    price: ECONOMY_BALANCE.skinPriceByRarity.RARA + 35,
    unlockLevel: 1,
    visual: {
      dorsalColor: 0x44403c,
      dorsalEmissive: 0x115e59,
      dorsalEmissiveIntensity: 0.28,
      scalePlateColor: 0x78350f,
      bellyColor: 0xd6d3d1,
      crestColor: 0x2dd4bf,
      crestEmissiveIntensity: 0.72,
      eyeColor: 0xf59e0b,
      metalness: 0.28,
      roughness: 0.78,
      clearcoat: 0.12,
      opacity: 1,
      accessoryStyle: 'ANCIENT_RUNES',
      auraParticleColor: 0x2dd4bf,
    },
  },
  {
    id: 'neon',
    name: 'Serpente Neon',
    description: 'Escamas escuras de carbono integradas a filetes luminosos de alta energia.',
    rarity: 'EPICA',
    price: ECONOMY_BALANCE.skinPriceByRarity.EPICA + 15,
    unlockLevel: 2,
    visual: {
      dorsalColor: 0x0f172a,
      dorsalEmissive: 0x047857,
      dorsalEmissiveIntensity: 0.55,
      scalePlateColor: 0x020617,
      bellyColor: 0x2dd4bf,
      crestColor: 0x06b6d4,
      crestEmissiveIntensity: 1.05,
      eyeColor: 0x34d399,
      metalness: 0.4,
      roughness: 0.25,
      clearcoat: 0.7,
      opacity: 1,
      accessoryStyle: 'NEON_CIRCUITS',
      auraParticleColor: 0x06b6d4,
    },
  },
  {
    id: 'crystalline',
    name: 'Serpente Cristalina',
    description: 'Corpo facetado translúcido forjado em quartzo prismático puro.',
    rarity: 'LENDARIA',
    price: ECONOMY_BALANCE.skinPriceByRarity.LENDARIA + 40,
    unlockLevel: 3,
    visual: {
      dorsalColor: 0x67e8f9,
      dorsalEmissive: 0x0e7490,
      dorsalEmissiveIntensity: 0.45,
      scalePlateColor: 0xa855f7,
      bellyColor: 0xecfeff,
      crestColor: 0xf0abfc,
      crestEmissiveIntensity: 0.88,
      eyeColor: 0xfef08a,
      metalness: 0.15,
      roughness: 0.1,
      clearcoat: 1.0,
      opacity: 0.82,
      accessoryStyle: 'CRYSTAL_PRISMS',
      auraParticleColor: 0xf0abfc,
    },
  },
] as const;

export function getSkinById(id: string): SnakeSkinSpec {
  return SKIN_CATALOG.find((s) => s.id === id) ?? SKIN_CATALOG[0];
}

export enum ChaserType {
  PREDATOR_EAGLE = 'PREDATOR_EAGLE',
  WILD_BEAST = 'WILD_BEAST',
  RIVAL_SERPENT = 'RIVAL_SERPENT',
  MECH_GUARDIAN = 'MECH_GUARDIAN',
  SHADOW_STALKER = 'SHADOW_STALKER',
}

export interface ChaserSpec {
  readonly type: ChaserType;
  readonly name: string;
  readonly primaryColor: number;
  readonly accentColor: number;
  readonly eyeColor: number;
  readonly baseDurationSeconds: number;
  readonly rewardCrystals: number;
}

export const CHASER_CATALOG: Record<ChaserType, ChaserSpec> = {
  [ChaserType.PREDATOR_EAGLE]: {
    type: ChaserType.PREDATOR_EAGLE,
    name: 'Águia Predadora',
    primaryColor: 0x451a03,
    accentColor: 0xf59e0b,
    eyeColor: 0xfef08a,
    baseDurationSeconds: 28,
    rewardCrystals: ECONOMY_BALANCE.chaserEscapeCrystalBonus,
  },
  [ChaserType.WILD_BEAST]: {
    type: ChaserType.WILD_BEAST,
    name: 'Criatura Selvagem',
    primaryColor: 0x7c2d12,
    accentColor: 0xf59e0b,
    eyeColor: 0xfef08a,
    baseDurationSeconds: 26,
    rewardCrystals: ECONOMY_BALANCE.chaserEscapeCrystalBonus,
  },
  [ChaserType.RIVAL_SERPENT]: {
    type: ChaserType.RIVAL_SERPENT,
    name: 'Serpente Rival',
    primaryColor: 0x991b1b,
    accentColor: 0xfb7185,
    eyeColor: 0xfef08a,
    baseDurationSeconds: 30,
    rewardCrystals: ECONOMY_BALANCE.chaserEscapeCrystalBonus,
  },
  [ChaserType.MECH_GUARDIAN]: {
    type: ChaserType.MECH_GUARDIAN,
    name: 'Guardião Mecânico',
    primaryColor: 0x334155,
    accentColor: 0x06b6d4,
    eyeColor: 0xef4444,
    baseDurationSeconds: 33,
    rewardCrystals: ECONOMY_BALANCE.chaserEscapeCrystalBonus,
  },
  [ChaserType.SHADOW_STALKER]: {
    type: ChaserType.SHADOW_STALKER,
    name: 'Criatura Sombria',
    primaryColor: 0x1e1b4b,
    accentColor: 0xa855f7,
    eyeColor: 0xf43f5e,
    baseDurationSeconds: 38,
    rewardCrystals: ECONOMY_BALANCE.chaserEscapeCrystalBonus,
  },
};

export const PROGRESSION_CONFIG = {
  xpPerMeter: PROGRESSION_BALANCE.xpPerMeter,
  xpPerCrystal: PROGRESSION_BALANCE.xpPerCrystal,
  xpPerObstacleCleared: PROGRESSION_BALANCE.xpPerObstacleCleared,
  baseXpForLevel2: PROGRESSION_BALANCE.baseXpForLevel2,
  xpPerLevelStep: PROGRESSION_BALANCE.xpPerLevelStep,
  // Separação total de economia: subir de nível NÃO injeta cristais ocultos na carteira
  levelUpCrystalRewardBase: ECONOMY_BALANCE.levelUpCrystalBonus,
} as const;
