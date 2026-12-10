import { AbilityId } from '../config/abilityConfig';
import { ECONOMY_BALANCE, PROGRESSION_BALANCE } from '../config/balanceConfig';

export type MissionCategory =
  | 'MOVEMENT'
  | 'SURVIVAL'
  | 'EXPLORATION'
  | 'COLLECTION'
  | 'COMBAT_CHASE'
  | 'MASTERY'
  | 'SPECIAL_COMPOUND';

export type MissionCycle = 'PER_RUN' | 'DAILY' | 'WEEKLY' | 'EVENT';
export type MissionDifficulty = 'DIFICIL' | 'MUITO_DIFICIL' | 'EXTREMA' | 'LENDARIA' | 'MITICA';

export type MissionMetricKey =
  | 'airTimeSeconds'
  | 'obstaclesJumpedInRun'
  | 'obstaclesSlidUnder'
  | 'laneSwitchesNoCollision'
  | 'consecutiveObstaclesCleared'
  | 'crystalsInSingleRun'
  | 'survivalTimeInRunSeconds'
  | 'distanceWithoutAbility'
  | 'perfectDodges'
  | 'shieldBlocks'
  | 'airborneCrystals'
  | 'sameLaneObstacles'
  | 'highSpeedSurvivalSeconds'
  | 'forestCrystals'
  | 'biomeTransitionsCrossed'
  | 'volcanicOrDragonDistance'
  | 'glacialOrCrystalDistance'
  | 'shadowOrAbyssDistance'
  | 'centerLaneDistance'
  | 'chaseSurvivalSeconds'
  | 'chaseEscapedCount'
  | 'chaseEscapedNoShield'
  | 'frontalAdversariesDodged'
  | 'noHitDistance'
  | 'distanceInRunMeters'
  | 'totalPickupsCollected'
  | 'secretLettersCollected';

export interface CompoundSubCondition {
  readonly metric: MissionMetricKey;
  readonly target: number;
  readonly label: string;
}

export interface MissionDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly category: MissionCategory;
  readonly cycle: MissionCycle;
  readonly difficulty: MissionDifficulty;
  readonly metric: MissionMetricKey;
  readonly target: number;
  readonly rewardCrystals: number;
  readonly rewardXp: number;
  readonly singleRunOnly: boolean;
  readonly unitLabel?: string;
  readonly requiredAbility?: AbilityId;
  readonly incompatibleWithAbility?: AbilityId;
  readonly minPlayerLevel?: number;
  readonly compoundConditions?: readonly CompoundSubCondition[];
}

export const MISSION_CATEGORY_LABELS: Record<MissionCategory, string> = {
  MOVEMENT: 'Movimentação',
  SURVIVAL: 'Sobrevivência',
  EXPLORATION: 'Exploração',
  COLLECTION: 'Coleta',
  COMBAT_CHASE: 'Perseguição & Duelo',
  MASTERY: 'Maestria',
  SPECIAL_COMPOUND: 'Compostas',
};

export const MISSION_CYCLE_LABELS: Record<MissionCycle, string> = {
  PER_RUN: 'Por Partida',
  DAILY: 'Diária',
  WEEKLY: 'Semanal',
  EVENT: 'Evento',
};

const CORE_HANDCRAFTED_MISSIONS: readonly MissionDefinition[] = [
  {
    id: 'skill_air_master',
    name: 'Domínio Aéreo',
    description: 'Acumule 35 segundos no ar executando saltos precisos.',
    category: 'MOVEMENT',
    cycle: 'DAILY',
    difficulty: 'DIFICIL',
    metric: 'airTimeSeconds',
    target: 35,
    rewardCrystals: ECONOMY_BALANCE.missionCrystalReward,
    rewardXp: 180,
    singleRunOnly: false,
    unitLabel: 's',
  },
  {
    id: 'skill_leap_35',
    name: 'Salto Implacável',
    description: 'Pule 30 obstáculos em uma única partida.',
    category: 'MOVEMENT',
    cycle: 'PER_RUN',
    difficulty: 'MUITO_DIFICIL',
    metric: 'obstaclesJumpedInRun',
    target: 30,
    rewardCrystals: 95,
    rewardXp: 240,
    singleRunOnly: true,
  },
  {
    id: 'skill_slide_30',
    name: 'Rasteira Letal',
    description: 'Deslize por baixo de 25 obstáculos.',
    category: 'MOVEMENT',
    cycle: 'DAILY',
    difficulty: 'DIFICIL',
    metric: 'obstaclesSlidUnder',
    target: 25,
    rewardCrystals: 65,
    rewardXp: 165,
    singleRunOnly: false,
  },
  {
    id: 'skill_lane_dance',
    name: 'Dança entre Pistas',
    description: 'Troque de pista 50 vezes seguidas sem colidir.',
    category: 'MOVEMENT',
    cycle: 'PER_RUN',
    difficulty: 'MUITO_DIFICIL',
    metric: 'laneSwitchesNoCollision',
    target: 50,
    rewardCrystals: 90,
    rewardXp: 220,
    singleRunOnly: true,
  },
  {
    id: 'skill_streak_25',
    name: 'Fluxo Absoluto',
    description: 'Supere 25 obstáculos consecutivos sem errar.',
    category: 'MASTERY',
    cycle: 'PER_RUN',
    difficulty: 'MUITO_DIFICIL',
    metric: 'consecutiveObstaclesCleared',
    target: 25,
    rewardCrystals: 105,
    rewardXp: 250,
    singleRunOnly: true,
  },
  {
    id: 'skill_crystals_120',
    name: 'Mineração Intensa',
    description: 'Colete 110 cristais em uma única corrida.',
    category: 'COLLECTION',
    cycle: 'WEEKLY',
    difficulty: 'EXTREMA',
    metric: 'crystalsInSingleRun',
    target: 110,
    rewardCrystals: 130,
    rewardXp: 310,
    singleRunOnly: true,
  },
  {
    id: 'skill_survive_4m',
    name: 'Maratona Neon',
    description: 'Sobreviva por 210 segundos em uma partida.',
    category: 'SURVIVAL',
    cycle: 'WEEKLY',
    difficulty: 'EXTREMA',
    metric: 'survivalTimeInRunSeconds',
    target: 210,
    rewardCrystals: 160,
    rewardXp: 380,
    singleRunOnly: true,
    unitLabel: 's',
  },
  {
    id: 'skill_purist_2500',
    name: 'Corredor Purista',
    description: 'Percorra 2.000 metros em uma corrida sem ativar o Escudo.',
    category: 'MASTERY',
    cycle: 'EVENT',
    difficulty: 'LENDARIA',
    metric: 'distanceWithoutAbility',
    target: 2000,
    rewardCrystals: 220,
    rewardXp: 480,
    singleRunOnly: true,
    unitLabel: 'm',
  },
  {
    id: 'skill_perfect_dodges',
    name: 'Reflexos Supremos',
    description: 'Execute 20 esquivas perfeitas (salto ou deslize limpo).',
    category: 'MASTERY',
    cycle: 'DAILY',
    difficulty: 'DIFICIL',
    metric: 'perfectDodges',
    target: 20,
    rewardCrystals: 75,
    rewardXp: 195,
    singleRunOnly: false,
  },
  {
    id: 'skill_shield_block',
    name: 'Muralha de Energia',
    description: 'Bloqueie 3 impactos usando o Escudo Bioluminescente.',
    category: 'MASTERY',
    cycle: 'DAILY',
    difficulty: 'DIFICIL',
    metric: 'shieldBlocks',
    target: 3,
    rewardCrystals: 80,
    rewardXp: 210,
    singleRunOnly: false,
    requiredAbility: AbilityId.SHIELD,
  },
  {
    id: 'skill_air_crystals',
    name: 'Caça Celeste',
    description: 'Colete 25 cristais enquanto estiver no ar.',
    category: 'COLLECTION',
    cycle: 'WEEKLY',
    difficulty: 'DIFICIL',
    metric: 'airborneCrystals',
    target: 25,
    rewardCrystals: 85,
    rewardXp: 215,
    singleRunOnly: false,
  },
  {
    id: 'skill_high_speed_60',
    name: 'Hipervelocidade',
    description: 'Sobreviva 55 segundos em alta velocidade (>= 26 u/s).',
    category: 'SURVIVAL',
    cycle: 'PER_RUN',
    difficulty: 'EXTREMA',
    metric: 'highSpeedSurvivalSeconds',
    target: 55,
    rewardCrystals: 140,
    rewardXp: 330,
    singleRunOnly: false,
    unitLabel: 's',
  },
  {
    id: 'exp_forest_crystals',
    name: 'Essência da Selva',
    description: 'Colete 55 cristais em florestas antigas ou bioluminescentes.',
    category: 'EXPLORATION',
    cycle: 'DAILY',
    difficulty: 'DIFICIL',
    metric: 'forestCrystals',
    target: 55,
    rewardCrystals: 75,
    rewardXp: 190,
    singleRunOnly: false,
  },
  {
    id: 'exp_biome_transitions',
    name: 'Expedicionário dos Reinos',
    description: 'Atravesse 6 portais de transição entre biomas.',
    category: 'EXPLORATION',
    cycle: 'WEEKLY',
    difficulty: 'MUITO_DIFICIL',
    metric: 'biomeTransitionsCrossed',
    target: 6,
    rewardCrystals: 120,
    rewardXp: 275,
    singleRunOnly: false,
  },
  {
    id: 'exp_volcanic_dragon',
    name: 'Coração das Chamas',
    description: 'Percorra 550m pelo Vulcão Ativo, Cavernas de Magma ou Vale dos Dragões.',
    category: 'EXPLORATION',
    cycle: 'EVENT',
    difficulty: 'EXTREMA',
    metric: 'volcanicOrDragonDistance',
    target: 550,
    rewardCrystals: 135,
    rewardXp: 320,
    singleRunOnly: false,
    unitLabel: 'm',
  },
  {
    id: 'exp_center_lane',
    name: 'Eixo de Precisão',
    description: 'Percorra 400 metros consecutivos na pista central.',
    category: 'EXPLORATION',
    cycle: 'PER_RUN',
    difficulty: 'MUITO_DIFICIL',
    metric: 'centerLaneDistance',
    target: 400,
    rewardCrystals: 110,
    rewardXp: 260,
    singleRunOnly: true,
    unitLabel: 'm',
  },
  {
    id: 'exp_secret_letters',
    name: 'Decifrador de Runas',
    description: 'Colete 6 letras secretas flutuantes na pista.',
    category: 'COLLECTION',
    cycle: 'WEEKLY',
    difficulty: 'DIFICIL',
    metric: 'secretLettersCollected',
    target: 6,
    rewardCrystals: 100,
    rewardXp: 250,
    singleRunOnly: false,
  },
  {
    id: 'spec_chase_90',
    name: 'Fuga Implacável',
    description: 'Sobreviva a perseguições ativas durante 80 segundos acumulados.',
    category: 'COMBAT_CHASE',
    cycle: 'DAILY',
    difficulty: 'MUITO_DIFICIL',
    metric: 'chaseSurvivalSeconds',
    target: 80,
    rewardCrystals: 125,
    rewardXp: 290,
    singleRunOnly: false,
    unitLabel: 's',
  },
  {
    id: 'spec_chase_no_shield',
    name: 'Sobrevivente Nato',
    description: 'Escape de 2 perseguições sem quebrar ou ativar escudo.',
    category: 'COMBAT_CHASE',
    cycle: 'WEEKLY',
    difficulty: 'EXTREMA',
    metric: 'chaseEscapedNoShield',
    target: 2,
    rewardCrystals: 145,
    rewardXp: 340,
    singleRunOnly: false,
  },
  {
    id: 'spec_no_hit_900',
    name: 'Intocável',
    description: 'Percorra 900 metros em uma corrida sem sofrer impacto ou captura.',
    category: 'SURVIVAL',
    cycle: 'PER_RUN',
    difficulty: 'LENDARIA',
    metric: 'noHitDistance',
    target: 900,
    rewardCrystals: 195,
    rewardXp: 440,
    singleRunOnly: true,
    unitLabel: 'm',
  },
  // Compostas e Duelos Frontais
  {
    id: 'cmp_neon_voyager',
    name: 'Viajante Duplo',
    description: 'Percorra 1.200m e colete 60 cristais na mesma corrida.',
    category: 'SPECIAL_COMPOUND',
    cycle: 'PER_RUN',
    difficulty: 'MUITO_DIFICIL',
    metric: 'distanceInRunMeters',
    target: 100,
    rewardCrystals: 135,
    rewardXp: 320,
    singleRunOnly: true,
    unitLabel: '%',
    compoundConditions: [
      { metric: 'distanceInRunMeters', target: 1200, label: '1.200m' },
      { metric: 'crystalsInSingleRun', target: 60, label: '60 cristais' },
    ],
  },
  {
    id: 'cmp_acrobat_run',
    name: 'Acrobacia Dupla',
    description: 'Pule 12 obstáculos e deslize sob 10 obstáculos na mesma partida.',
    category: 'SPECIAL_COMPOUND',
    cycle: 'DAILY',
    difficulty: 'MUITO_DIFICIL',
    metric: 'obstaclesJumpedInRun',
    target: 100,
    rewardCrystals: 120,
    rewardXp: 280,
    singleRunOnly: true,
    unitLabel: '%',
    compoundConditions: [
      { metric: 'obstaclesJumpedInRun', target: 12, label: '12 saltos' },
      { metric: 'obstaclesSlidUnder', target: 10, label: '10 deslizes' },
    ],
  },
  {
    id: 'cmp_hunter_evasion',
    name: 'Duelo na Trilha',
    description: 'Desvie de 2 adversários frontais e escape de 1 perseguição.',
    category: 'SPECIAL_COMPOUND',
    cycle: 'EVENT',
    difficulty: 'EXTREMA',
    metric: 'frontalAdversariesDodged',
    target: 100,
    rewardCrystals: 165,
    rewardXp: 390,
    singleRunOnly: false,
    unitLabel: '%',
    compoundConditions: [
      { metric: 'frontalAdversariesDodged', target: 2, label: '2 frontais' },
      { metric: 'chaseEscapedCount', target: 1, label: '1 fuga' },
    ],
  },
  {
    id: 'cmp_realm_miner',
    name: 'Minerador dos Reinos',
    description: 'Atravesse 3 portais de bioma e colete 90 cristais.',
    category: 'SPECIAL_COMPOUND',
    cycle: 'WEEKLY',
    difficulty: 'EXTREMA',
    metric: 'biomeTransitionsCrossed',
    target: 100,
    rewardCrystals: 155,
    rewardXp: 360,
    singleRunOnly: false,
    unitLabel: '%',
    compoundConditions: [
      { metric: 'biomeTransitionsCrossed', target: 3, label: '3 biomas' },
      { metric: 'crystalsInSingleRun', target: 90, label: '90 cristais' },
    ],
  },
  {
    id: 'cmp_mythic_ascension',
    name: 'Ascensão Mítica',
    description: 'Percorra 2.400m sem impacto, supere 35 obstáculos seguidos e desvie de 3 frontais.',
    category: 'SPECIAL_COMPOUND',
    cycle: 'EVENT',
    difficulty: 'MITICA',
    metric: 'noHitDistance',
    target: 100,
    rewardCrystals: 320,
    rewardXp: 720,
    singleRunOnly: true,
    minPlayerLevel: 3,
    unitLabel: '%',
    compoundConditions: [
      { metric: 'noHitDistance', target: 2400, label: '2.400m sem dano' },
      { metric: 'consecutiveObstaclesCleared', target: 35, label: '35 seguidos' },
      { metric: 'frontalAdversariesDodged', target: 3, label: '3 frontais' },
    ],
  },
];

interface MissionTemplateSpec {
  readonly prefix: string;
  readonly category: MissionCategory;
  readonly metric: MissionMetricKey;
  readonly unitLabel?: string;
  readonly singleRunOnly: boolean;
  readonly tiers: readonly [number, number, number, number, number];
  readonly baseNames: readonly [string, string, string, string, string];
  readonly makeDesc: (target: number) => string;
}

const EXPANSION_TEMPLATES: readonly MissionTemplateSpec[] = [
  {
    prefix: 'mov_air',
    category: 'MOVEMENT',
    metric: 'airTimeSeconds',
    unitLabel: 's',
    singleRunOnly: false,
    tiers: [15, 30, 60, 110, 180],
    baseNames: ['Plana Curta', 'Voo Rasante', 'Asas Neon', 'Senhor dos Céus', 'Ascensão Aérea'],
    makeDesc: (t) => `Acumule ${t}s no ar durante saltos precisos.`,
  },
  {
    prefix: 'mov_jump',
    category: 'MOVEMENT',
    metric: 'obstaclesJumpedInRun',
    singleRunOnly: true,
    tiers: [10, 20, 42, 60, 85],
    baseNames: ['Salto Ágil', 'Impulso Duplo', 'Salto Supremo', 'Barreira Infinita', 'Voo Mítico'],
    makeDesc: (t) => `Salte por cima de ${t} obstáculos em uma partida.`,
  },
  {
    prefix: 'mov_slide',
    category: 'MOVEMENT',
    metric: 'obstaclesSlidUnder',
    singleRunOnly: false,
    tiers: [10, 22, 45, 75, 110],
    baseNames: ['Deslize Rápido', 'Sombra Baixa', 'Passagem Oculta', 'Fluidez Total', 'Mestre da Rasteira'],
    makeDesc: (t) => `Deslize sob ${t} portais ou lasers na pista.`,
  },
  {
    prefix: 'mov_switch',
    category: 'MOVEMENT',
    metric: 'laneSwitchesNoCollision',
    singleRunOnly: true,
    tiers: [25, 45, 75, 115, 160],
    baseNames: ['Ziguezague', 'Mudança Precisa', 'Labirinto Veloz', 'Fantasma das Pistas', 'Espectro Lateral'],
    makeDesc: (t) => `Execute ${t} trocas de pista seguidas sem sofrer dano.`,
  },
  {
    prefix: 'surv_time',
    category: 'SURVIVAL',
    metric: 'survivalTimeInRunSeconds',
    unitLabel: 's',
    singleRunOnly: true,
    tiers: [60, 120, 180, 280, 380],
    baseNames: ['Resistência I', 'Fôlego Firme', 'Prova de Ferro', 'Expedição Longa', 'Imortalidade Neon'],
    makeDesc: (t) => `Sobreviva por ${t} segundos em uma única corrida.`,
  },
  {
    prefix: 'surv_nohit',
    category: 'SURVIVAL',
    metric: 'noHitDistance',
    unitLabel: 'm',
    singleRunOnly: true,
    tiers: [350, 700, 1200, 1900, 2800],
    baseNames: ['Passo Limpo', 'Escama Intacta', 'Percurso Seguro', 'Armadura Invisível', 'Perfecionismo Mítico'],
    makeDesc: (t) => `Percorra ${t}m seguidos sem sofrer colisões.`,
  },
  {
    prefix: 'surv_speed',
    category: 'SURVIVAL',
    metric: 'highSpeedSurvivalSeconds',
    unitLabel: 's',
    singleRunOnly: false,
    tiers: [20, 45, 90, 150, 240],
    baseNames: ['Aceleração', 'Turbulência', 'Vento Cortante', 'Rompimento Sônico', 'Velocidade da Luz'],
    makeDesc: (t) => `Corra por ${t}s acumulados acima de 26 u/s.`,
  },
  {
    prefix: 'surv_dist',
    category: 'SURVIVAL',
    metric: 'distanceInRunMeters',
    unitLabel: 'm',
    singleRunOnly: true,
    tiers: [500, 1000, 1800, 2800, 4200],
    baseNames: ['Primeira Légua', 'Marco Milenar', 'Grande Travessia', 'Odisséia Neon', 'Horizonte Sem Fim'],
    makeDesc: (t) => `Alcance ${t} metros em uma única partida.`,
  },
  {
    prefix: 'exp_trans',
    category: 'EXPLORATION',
    metric: 'biomeTransitionsCrossed',
    singleRunOnly: false,
    tiers: [2, 4, 8, 14, 22],
    baseNames: ['Primeiro Portal', 'Nômade dos Reinos', 'Cartógrafo Neon', 'Caminhante Planar', 'Conquistador dos 20 Biomas'],
    makeDesc: (t) => `Atravesse ${t} portais de transição entre biomas.`,
  },
  {
    prefix: 'exp_volc',
    category: 'EXPLORATION',
    metric: 'volcanicOrDragonDistance',
    unitLabel: 'm',
    singleRunOnly: false,
    tiers: [220, 480, 900, 1500, 2400],
    baseNames: ['Cinzas Quentes', 'Rota da Lava', 'Forja Dracônica', 'Coração Vulcânico', 'Soberano do Fogo'],
    makeDesc: (t) => `Percorra ${t}m em biomas vulcânicos ou Vale dos Dragões.`,
  },
  {
    prefix: 'exp_ice',
    category: 'EXPLORATION',
    metric: 'glacialOrCrystalDistance',
    unitLabel: 'm',
    singleRunOnly: false,
    tiers: [220, 480, 900, 1500, 2400],
    baseNames: ['Brisa Fria', 'Trilha de Quartzo', 'Eco Glacial', 'Palácio de Cristal', 'Soberana do Gelo'],
    makeDesc: (t) => `Percorra ${t}m em biomas glaciais ou de cristal.`,
  },
  {
    prefix: 'exp_shadow',
    category: 'EXPLORATION',
    metric: 'shadowOrAbyssDistance',
    unitLabel: 'm',
    singleRunOnly: false,
    tiers: [220, 480, 900, 1500, 2400],
    baseNames: ['Névoa Escura', 'Pântano Oculto', 'Véu do Abismo', 'Reino Sombrio', 'Senhor das Sombras'],
    makeDesc: (t) => `Percorra ${t}m pelo Reino das Sombras, Pântano ou Abismo.`,
  },
  {
    prefix: 'col_cryst',
    category: 'COLLECTION',
    metric: 'crystalsInSingleRun',
    singleRunOnly: true,
    tiers: [35, 70, 130, 190, 260],
    baseNames: ['Garimpeiro', 'Colecionador', 'Filão Raro', 'Tesouro Vivo', 'Avalanche de Cristais'],
    makeDesc: (t) => `Colete ${t} cristais em uma única corrida.`,
  },
  {
    prefix: 'col_air',
    category: 'COLLECTION',
    metric: 'airborneCrystals',
    singleRunOnly: false,
    tiers: [10, 22, 45, 80, 130],
    baseNames: ['Garra Aérea', 'Pesca Celeste', 'Brilho Alto', 'Tempestade Cristalina', 'Estrela Cadente'],
    makeDesc: (t) => `Colete ${t} cristais enquanto estiver no ar.`,
  },
  {
    prefix: 'col_letters',
    category: 'COLLECTION',
    metric: 'secretLettersCollected',
    singleRunOnly: false,
    tiers: [2, 5, 10, 18, 28],
    baseNames: ['Runa Inicial', 'Arquivista', 'Criptógrafo', 'Sábio Secreto', 'Guardião dos Códigos'],
    makeDesc: (t) => `Colete ${t} letras secretas douradas na pista.`,
  },
  {
    prefix: 'col_pickups',
    category: 'COLLECTION',
    metric: 'totalPickupsCollected',
    singleRunOnly: false,
    tiers: [4, 10, 20, 35, 55],
    baseNames: ['Energizado', 'Sintonia Rápida', 'Arsenal Vivo', 'Sobrecarga Neon', 'Maestria Energética'],
    makeDesc: (t) => `Recolha ${t} habilidades temporárias na pista.`,
  },
  {
    prefix: 'cmb_frontal',
    category: 'COMBAT_CHASE',
    metric: 'frontalAdversariesDodged',
    singleRunOnly: false,
    tiers: [1, 3, 6, 12, 20],
    baseNames: ['Frente a Frente', 'Desvio Frio', 'Duelista', 'Quebra-Cerco', 'Terror dos Investidores'],
    makeDesc: (t) => `Esquive-se com sucesso de ${t} adversários frontais.`,
  },
  {
    prefix: 'cmb_escape',
    category: 'COMBAT_CHASE',
    metric: 'chaseEscapedCount',
    singleRunOnly: false,
    tiers: [1, 2, 4, 7, 12],
    baseNames: ['Fuga Limpa', 'Fora de Alcance', 'Presa Impossível', 'Velocidade Letal', 'Rei das Fugas'],
    makeDesc: (t) => `Sobreviva e escape de ${t} perseguições completas.`,
  },
  {
    prefix: 'mst_streak',
    category: 'MASTERY',
    metric: 'consecutiveObstaclesCleared',
    singleRunOnly: true,
    tiers: [12, 22, 38, 55, 80],
    baseNames: ['Ritmo Limpo', 'Sequência Pura', 'Sem Falhas', 'Precisão Absoluta', 'Fluxo Divino'],
    makeDesc: (t) => `Supere ${t} obstáculos seguidos sem colidir.`,
  },
  {
    prefix: 'mst_dodges',
    category: 'MASTERY',
    metric: 'perfectDodges',
    singleRunOnly: false,
    tiers: [12, 28, 55, 95, 150],
    baseNames: ['Reflexo Ágil', 'Olhar Preciso', 'Instinto Puro', 'Mestre da Esquiva', 'Lenda Intangível'],
    makeDesc: (t) => `Execute ${t} esquivas perfeitas com salto ou deslize.`,
  },
];

const DIFFICULTIES_ORDER: readonly MissionDifficulty[] = [
  'DIFICIL',
  'MUITO_DIFICIL',
  'EXTREMA',
  'LENDARIA',
  'MITICA',
];

const CYCLES_ORDER: readonly MissionCycle[] = ['PER_RUN', 'DAILY', 'WEEKLY', 'EVENT'];

function buildGeneratedMissions(): MissionDefinition[] {
  const generated: MissionDefinition[] = [];
  let idx = 0;

  for (const tpl of EXPANSION_TEMPLATES) {
    for (let tIdx = 0; tIdx < 5; tIdx++) {
      const target = tpl.tiers[tIdx];
      const difficulty = DIFFICULTIES_ORDER[tIdx];
      const cycle = CYCLES_ORDER[(idx + tIdx) % CYCLES_ORDER.length];
      const rewardCrystals = ECONOMY_BALANCE.missionCrystalReward;
      const cycleXpBonus = cycle === 'WEEKLY' ? 50 : cycle === 'EVENT' ? 85 : 0;
      const rewardXp =
        PROGRESSION_BALANCE.missionBaseXp + tIdx * PROGRESSION_BALANCE.missionTierXpStep + cycleXpBonus;
      generated.push({
        id: `${tpl.prefix}_t${tIdx + 1}`,
        name: tpl.baseNames[tIdx],
        description: tpl.makeDesc(target),
        category: tpl.category,
        cycle,
        difficulty,
        metric: tpl.metric,
        target,
        rewardCrystals,
        rewardXp,
        singleRunOnly: tpl.singleRunOnly,
        unitLabel: tpl.unitLabel,
        minPlayerLevel: tIdx >= 3 ? tIdx : undefined,
      });
      idx += 1;
    }
  }

  return generated;
}

export const MISSION_DEFINITIONS: readonly MissionDefinition[] = [
  ...CORE_HANDCRAFTED_MISSIONS.map((m) => ({
    ...m,
    rewardCrystals: ECONOMY_BALANCE.missionCrystalReward,
    rewardXp: Math.round(m.rewardXp * 1.15),
  })),
  ...buildGeneratedMissions(),
];
