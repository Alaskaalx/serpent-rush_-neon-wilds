import { ECONOMY_BALANCE } from './balanceConfig';

export enum AbilityId {
  SHIELD = 'SHIELD',
  MAGNET = 'MAGNET',
  SPEED_BOOST = 'SPEED_BOOST',
  CRYSTAL_MULTIPLIER = 'CRYSTAL_MULTIPLIER',
  HIGH_JUMP = 'HIGH_JUMP',
  TIME_SLOW = 'TIME_SLOW',
  OBSTACLE_GUARD = 'OBSTACLE_GUARD',
  WIDE_COLLECT = 'WIDE_COLLECT',
  PHASE_DASH = 'PHASE_DASH',
}

export const TRACK_PICKUP_ABILITY_IDS: readonly AbilityId[] = [
  AbilityId.MAGNET,
  AbilityId.SPEED_BOOST,
  AbilityId.CRYSTAL_MULTIPLIER,
  AbilityId.HIGH_JUMP,
  AbilityId.TIME_SLOW,
  AbilityId.OBSTACLE_GUARD,
  AbilityId.WIDE_COLLECT,
  AbilityId.PHASE_DASH,
];

export const ALL_ABILITY_IDS: readonly AbilityId[] = [
  AbilityId.SHIELD,
  ...TRACK_PICKUP_ABILITY_IDS,
];

export const ABILITY_MAX_LEVEL = 10;

export interface AbilityLevelStats {
  readonly level: number;
  readonly durationSeconds: number | null; // null = Escudo permanece ativo até absorver impacto
  readonly cooldownSeconds: number;
  readonly magnetRangeMeters: number;
  readonly magnetPullSpeed: number;
  readonly speedMultiplier: number;
  readonly jumpMultiplier: number;
  readonly crystalMultiplier: number;
  readonly guardHits: number;
  readonly collectRadiusBonus: number;
  readonly phaseInvulnerable: boolean;
  readonly upgradeCostToNext: number | null;
}

export interface AbilityDefinition {
  readonly id: AbilityId;
  readonly name: string;
  readonly shortName: string;
  readonly description: string;
  readonly isFixedEquipped: boolean;
  readonly spawnableOnTrack: boolean;
  readonly unlockCost: number;
  readonly starterUnlocked: boolean;
  readonly accentHex: string;
  readonly colorNum: number;
  readonly infiniteDurationUntilHit: boolean;
  readonly baseDurationSeconds: number | null;
  readonly durationPerLevelSeconds: number;
  readonly baseCooldownSeconds: number;
  readonly cooldownReductionPerLevelSeconds: number;
  readonly minCooldownSeconds: number;
  readonly baseUpgradeCost: number;
  readonly upgradeCostStep: number;
}

export const ABILITY_CATALOG: Record<AbilityId, AbilityDefinition> = {
  [AbilityId.SHIELD]: {
    id: AbilityId.SHIELD,
    name: 'Escudo Bioluminescente',
    shortName: 'Escudo',
    description:
      'Item adquirido na Loja (105 Cristais) e equipado no Inventário. Ative com Tecla 1 (PC) ou Duplo Toque (Celular) para absorver 1 impacto fatal e consumir 1 unidade.',
    isFixedEquipped: true,
    spawnableOnTrack: false,
    unlockCost: 0,
    starterUnlocked: true,
    accentHex: '#10B981',
    colorNum: 0x10b981,
    infiniteDurationUntilHit: true,
    baseDurationSeconds: null,
    durationPerLevelSeconds: 0,
    baseCooldownSeconds: 26,
    cooldownReductionPerLevelSeconds: 1.6,
    minCooldownSeconds: 11,
    baseUpgradeCost: 110,
    upgradeCostStep: 75,
  },
  [AbilityId.MAGNET]: {
    id: AbilityId.MAGNET,
    name: 'Ímã de Cristais',
    shortName: 'Ímã',
    description:
      'Coletado na pista. Atrai cristais em pistas vizinhas respeitando obstáculos sólidos. Evoluir aumenta raio e duração.',
    isFixedEquipped: false,
    spawnableOnTrack: true,
    unlockCost: 0,
    starterUnlocked: true,
    accentHex: '#06B6D4',
    colorNum: 0x06b6d4,
    infiniteDurationUntilHit: false,
    baseDurationSeconds: 7.5,
    durationPerLevelSeconds: 0.75,
    baseCooldownSeconds: 0,
    cooldownReductionPerLevelSeconds: 0,
    minCooldownSeconds: 0,
    baseUpgradeCost: 90,
    upgradeCostStep: 65,
  },
  [AbilityId.SPEED_BOOST]: {
    id: AbilityId.SPEED_BOOST,
    name: 'Impulso Relâmpago',
    shortName: 'Impulso',
    description:
      'Coletado na pista. Acelera a serpente com proteção temporária que destrói obstáculos frontais e afasta o perseguidor.',
    isFixedEquipped: false,
    spawnableOnTrack: true,
    unlockCost: 0,
    starterUnlocked: true,
    accentHex: '#F59E0B',
    colorNum: 0xf59e0b,
    infiniteDurationUntilHit: false,
    baseDurationSeconds: 4.5,
    durationPerLevelSeconds: 0.45,
    baseCooldownSeconds: 0,
    cooldownReductionPerLevelSeconds: 0,
    minCooldownSeconds: 0,
    baseUpgradeCost: 100,
    upgradeCostStep: 70,
  },
  [AbilityId.CRYSTAL_MULTIPLIER]: {
    id: AbilityId.CRYSTAL_MULTIPLIER,
    name: 'Multiplicador de Pontos',
    shortName: '2x Pontos',
    description:
      'Coletado na pista. Amplifica apenas os pontos de corrida obtidos com cristais (não multiplica cristais na carteira).',
    isFixedEquipped: false,
    spawnableOnTrack: true,
    unlockCost: 0,
    starterUnlocked: true,
    accentHex: '#C084FC',
    colorNum: 0xc084fc,
    infiniteDurationUntilHit: false,
    baseDurationSeconds: 8.5,
    durationPerLevelSeconds: 0.85,
    baseCooldownSeconds: 0,
    cooldownReductionPerLevelSeconds: 0,
    minCooldownSeconds: 0,
    baseUpgradeCost: 115,
    upgradeCostStep: 75,
  },
  [AbilityId.HIGH_JUMP]: {
    id: AbilityId.HIGH_JUMP,
    name: 'Salto Aprimorado',
    shortName: 'Salto+',
    description:
      'Coletado na pista. Amplia o impulso vertical para transpor sequências altas e alcançar cristais aéreos.',
    isFixedEquipped: false,
    spawnableOnTrack: true,
    unlockCost: 0,
    starterUnlocked: true,
    accentHex: '#34D399',
    colorNum: 0x34d399,
    infiniteDurationUntilHit: false,
    baseDurationSeconds: 9.0,
    durationPerLevelSeconds: 0.85,
    baseCooldownSeconds: 0,
    cooldownReductionPerLevelSeconds: 0,
    minCooldownSeconds: 0,
    baseUpgradeCost: 85,
    upgradeCostStep: 60,
  },
  [AbilityId.TIME_SLOW]: {
    id: AbilityId.TIME_SLOW,
    name: 'Desaceleração Temporal',
    shortName: 'Tempo-',
    description:
      'Coletado na pista. Reduz a velocidade da corrida mantendo resposta instantânea em trechos críticos.',
    isFixedEquipped: false,
    spawnableOnTrack: true,
    unlockCost: 0,
    starterUnlocked: true,
    accentHex: '#38BDF8',
    colorNum: 0x38bdf8,
    infiniteDurationUntilHit: false,
    baseDurationSeconds: 6.0,
    durationPerLevelSeconds: 0.55,
    baseCooldownSeconds: 0,
    cooldownReductionPerLevelSeconds: 0,
    minCooldownSeconds: 0,
    baseUpgradeCost: 100,
    upgradeCostStep: 70,
  },
  [AbilityId.OBSTACLE_GUARD]: {
    id: AbilityId.OBSTACLE_GUARD,
    name: 'Proteção Extra',
    shortName: 'Guarda',
    description:
      'Coletado na pista. Gera carapaça reforçada temporária que fragmenta impactos extras independentemente do Escudo.',
    isFixedEquipped: false,
    spawnableOnTrack: true,
    unlockCost: 0,
    starterUnlocked: true,
    accentHex: '#FB7185',
    colorNum: 0xfb7185,
    infiniteDurationUntilHit: false,
    baseDurationSeconds: 8.5,
    durationPerLevelSeconds: 0.75,
    baseCooldownSeconds: 0,
    cooldownReductionPerLevelSeconds: 0,
    minCooldownSeconds: 0,
    baseUpgradeCost: 115,
    upgradeCostStep: 75,
  },
  [AbilityId.WIDE_COLLECT]: {
    id: AbilityId.WIDE_COLLECT,
    name: 'Coleta Ampliada',
    shortName: 'Coleta+',
    description:
      'Coletado na pista. Amplia o alcance de coleta da serpente sem atravessar barreiras sólidas.',
    isFixedEquipped: false,
    spawnableOnTrack: true,
    unlockCost: 0,
    starterUnlocked: true,
    accentHex: '#A855F7',
    colorNum: 0xa855f7,
    infiniteDurationUntilHit: false,
    baseDurationSeconds: 9.0,
    durationPerLevelSeconds: 0.85,
    baseCooldownSeconds: 0,
    cooldownReductionPerLevelSeconds: 0,
    minCooldownSeconds: 0,
    baseUpgradeCost: 95,
    upgradeCostStep: 65,
  },
  [AbilityId.PHASE_DASH]: {
    id: AbilityId.PHASE_DASH,
    name: 'Esquiva Espectral',
    shortName: 'Esquiva',
    description:
      'Coletado na pista. Torna a serpente intangível por instantes, atravessando bloqueios e ganhando fôlego contra o perseguidor.',
    isFixedEquipped: false,
    spawnableOnTrack: true,
    unlockCost: 0,
    starterUnlocked: true,
    accentHex: '#818CF8',
    colorNum: 0x818cf8,
    infiniteDurationUntilHit: false,
    baseDurationSeconds: 3.2,
    durationPerLevelSeconds: 0.35,
    baseCooldownSeconds: 0,
    cooldownReductionPerLevelSeconds: 0,
    minCooldownSeconds: 0,
    baseUpgradeCost: 120,
    upgradeCostStep: 80,
  },
};

export function clampAbilityLevel(level: number): number {
  if (!Number.isFinite(level)) return 1;
  return Math.max(1, Math.min(ABILITY_MAX_LEVEL, Math.floor(level)));
}

export function getAbilityStatsAtLevel(id: AbilityId, rawLevel: number): AbilityLevelStats {
  const def = ABILITY_CATALOG[id];
  const level = clampAbilityLevel(rawLevel);
  const lvlIdx = level - 1;

  const durationSeconds =
    def.baseDurationSeconds === null
      ? null
      : Math.round((def.baseDurationSeconds + lvlIdx * def.durationPerLevelSeconds) * 10) / 10;

  const cooldownSeconds =
    def.baseCooldownSeconds <= 0
      ? 0
      : Math.max(
          def.minCooldownSeconds,
          Math.round((def.baseCooldownSeconds - lvlIdx * def.cooldownReductionPerLevelSeconds) * 10) / 10,
        );

  const upgradeCostToNext =
    level >= ABILITY_MAX_LEVEL
      ? null
      : Math.round(
          (def.baseUpgradeCost +
            lvlIdx * def.upgradeCostStep * ECONOMY_BALANCE.abilityUpgradeScale.stepMultiplier) *
            ECONOMY_BALANCE.abilityUpgradeScale.baseMultiplier,
        );

  let magnetRangeMeters = 0;
  let magnetPullSpeed = 0;
  let speedMultiplier = 1;
  let jumpMultiplier = 1;
  let crystalMultiplier = 1;
  let guardHits = 0;
  let collectRadiusBonus = 0;
  let phaseInvulnerable = false;

  switch (id) {
    case AbilityId.MAGNET:
      magnetRangeMeters = 7.4 + lvlIdx * 0.75;
      magnetPullSpeed = 22 + lvlIdx * 2.0;
      break;
    case AbilityId.SPEED_BOOST:
      speedMultiplier = 1.24 + lvlIdx * 0.022;
      phaseInvulnerable = true;
      break;
    case AbilityId.CRYSTAL_MULTIPLIER:
      crystalMultiplier = level >= 7 ? 3 : 2;
      break;
    case AbilityId.HIGH_JUMP:
      jumpMultiplier = 1.18 + lvlIdx * 0.022;
      break;
    case AbilityId.TIME_SLOW:
      speedMultiplier = Math.max(0.56, 0.78 - lvlIdx * 0.02);
      break;
    case AbilityId.OBSTACLE_GUARD:
      guardHits = level >= 8 ? 3 : level >= 4 ? 2 : 1;
      break;
    case AbilityId.WIDE_COLLECT:
      collectRadiusBonus = 1.05 + lvlIdx * 0.22;
      break;
    case AbilityId.PHASE_DASH:
      speedMultiplier = 1.15 + lvlIdx * 0.015;
      phaseInvulnerable = true;
      break;
    case AbilityId.SHIELD:
    default:
      break;
  }

  return {
    level,
    durationSeconds,
    cooldownSeconds,
    magnetRangeMeters,
    magnetPullSpeed,
    speedMultiplier,
    jumpMultiplier,
    crystalMultiplier,
    guardHits,
    collectRadiusBonus,
    phaseInvulnerable,
    upgradeCostToNext,
  };
}
