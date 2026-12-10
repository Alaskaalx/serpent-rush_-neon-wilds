import type { EnvironmentThemeId } from '../environments/themes/environmentCatalog';
import { ECONOMY_BALANCE } from './balanceConfig';
import type { SkinRarity } from './economyConfig';

export type UnlockMethod =
  | 'PURCHASE'
  | 'MISSION'
  | 'ACHIEVEMENT'
  | 'LEVEL'
  | 'BIOME'
  | 'SECRET_WORD'
  | 'MASTERY'
  | 'EVENT';

export type SkinPatternStyle =
  | 'SCALES'
  | 'MAGMA_VEINS'
  | 'FROST_FACETS'
  | 'COSMIC_STARS'
  | 'THUNDER_BOLTS'
  | 'VOID_RUNES'
  | 'OBSIDIAN_SHARDS'
  | 'AURORA_WAVES'
  | 'CIRCUITS'
  | 'ROYAL_FILIGREE'
  | 'DRACONIC_ARMOR'
  | 'RUNIC_GLYPHS'
  | 'ALPHABET_MATRIX'
  | 'ARCANE_SCRIPT'
  | 'HOLO_RUNES';

export type SnakeBodyModelStyle =
  | 'CLASSIC'
  | 'NEON_PULSE'
  | 'CRYSTAL_FACET'
  | 'ARMOR_CARAPACE'
  | 'DRAGON_CREST'
  | 'BIO_TRANSLUCENT'
  | 'MAGMA_CORE'
  | 'FROST_SPIRE'
  | 'HOLO_CIRCUIT'
  | 'ANCESTRAL_SCALE'
  | 'GLYPH_RUNES'
  | 'LETTER_PRISM';

export interface BodySkinVisualSpec {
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
  readonly patternStyle?: SkinPatternStyle;
  readonly bodyModelStyle?: SnakeBodyModelStyle;
  readonly isNeonLine?: boolean;
}

export interface BodySkinSpec {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly rarity: SkinRarity;
  readonly price: number;
  readonly unlockLevel: number;
  readonly unlockMethod: UnlockMethod;
  readonly unlockRequirementText: string;
  readonly unlockTrigger?: {
    readonly level?: number;
    readonly biomeId?: EnvironmentThemeId;
    readonly minDistance?: number;
    readonly minMissions?: number;
    readonly minChasesEscaped?: number;
    readonly minEagleEscaped?: number;
    readonly minFrontalDodged?: number;
    readonly minSecretWords?: number;
  };
  readonly visual: BodySkinVisualSpec;
}

export interface SnakeProportionSpec {
  readonly headScale: number;
  readonly bodyScale: number;
  readonly tailScale: number;
  readonly neckAnchorZ: number;
  readonly neckAnchorY: number;
  readonly neckOffsetZ: number;
  readonly hatOffset: readonly [number, number, number];
  readonly hatOffsetY: number;
  readonly hatOffsetZ: number;
  readonly bodyOffsetY: number;
  readonly segmentSpacingScale: number;
}

export const DEFAULT_SNAKE_PROPORTIONS: SnakeProportionSpec = {
  headScale: 1.0,
  bodyScale: 1.0,
  tailScale: 1.0,
  neckAnchorZ: 0.3,
  neckAnchorY: -0.05,
  neckOffsetZ: 0.3,
  hatOffset: [0, 0.22, -0.04],
  hatOffsetY: 0.22,
  hatOffsetZ: -0.04,
  bodyOffsetY: 0.38,
  segmentSpacingScale: 1.0,
};

const RAW_BODY_SKIN_CATALOG: readonly BodySkinSpec[] = [
  // 1-25 existentes preservadas e aprimoradas com padrões procedurais e formas variadas de desbloqueio
  {
    id: 'emerald',
    name: 'Esmeralda',
    description: 'Escamas esmeralda vibrantes com cristas ciano bioluminescentes.',
    rarity: 'COMUM',
    price: 0,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Disponível desde o início',
    visual: { dorsalColor: 0x059669, dorsalEmissive: 0x022c22, dorsalEmissiveIntensity: 0.26, scalePlateColor: 0x064e3b, bellyColor: 0xa7f3d0, crestColor: 0x06b6d4, crestEmissiveIntensity: 0.65, eyeColor: 0xfef08a, metalness: 0.14, roughness: 0.44, clearcoat: 0.36, opacity: 1, patternStyle: 'SCALES' },
  },
  {
    id: 'wild',
    name: 'Selvagem',
    description: 'Tons terrosos de selva viva com listras verde-esmeralda.',
    rarity: 'COMUM',
    price: 130,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (130 Cristais)',
    visual: { dorsalColor: 0x3f6212, dorsalEmissive: 0x14532d, dorsalEmissiveIntensity: 0.2, scalePlateColor: 0x713f12, bellyColor: 0xd9f99d, crestColor: 0x34d399, crestEmissiveIntensity: 0.55, eyeColor: 0xf59e0b, metalness: 0.08, roughness: 0.62, clearcoat: 0.22, opacity: 1, patternStyle: 'SCALES' },
  },
  {
    id: 'arctic',
    name: 'Ártica',
    description: 'Branco polar com escamas prateadas resistentes à geada.',
    rarity: 'COMUM',
    price: 150,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (150 Cristais)',
    visual: { dorsalColor: 0xe2e8f0, dorsalEmissive: 0x0ea5e9, dorsalEmissiveIntensity: 0.2, scalePlateColor: 0x94a3b8, bellyColor: 0xffffff, crestColor: 0x38bdf8, crestEmissiveIntensity: 0.72, eyeColor: 0x0284c7, metalness: 0.2, roughness: 0.32, clearcoat: 0.65, opacity: 1, patternStyle: 'FROST_FACETS' },
  },
  {
    id: 'jungle_moss',
    name: 'Musgo Antigo',
    description: 'Camuflagem botânica das florestas primitivas com veios jade.',
    rarity: 'COMUM',
    price: 140,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (140 Cristais)',
    visual: { dorsalColor: 0x166534, dorsalEmissive: 0x064e3b, dorsalEmissiveIntensity: 0.24, scalePlateColor: 0x14532d, bellyColor: 0xbef264, crestColor: 0x4ade80, crestEmissiveIntensity: 0.6, eyeColor: 0xfef08a, metalness: 0.1, roughness: 0.58, clearcoat: 0.25, opacity: 1, patternStyle: 'SCALES' },
  },
  {
    id: 'desert_dune',
    name: 'Duna Dourada',
    description: 'Areia compactada de cânion iluminada por marcas solares.',
    rarity: 'COMUM',
    price: 155,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (155 Cristais)',
    visual: { dorsalColor: 0xd97706, dorsalEmissive: 0x78350f, dorsalEmissiveIntensity: 0.2, scalePlateColor: 0x92400e, bellyColor: 0xfef3c7, crestColor: 0xfbbf24, crestEmissiveIntensity: 0.62, eyeColor: 0x06b6d4, metalness: 0.16, roughness: 0.62, clearcoat: 0.24, opacity: 1, patternStyle: 'OBSIDIAN_SHARDS' },
  },
  {
    id: 'volcanic',
    name: 'Vulcânica',
    description: 'Basalto escuro cortado por brasas e fissuras incandescentes.',
    rarity: 'RARA',
    price: 210,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (210 Cristais)',
    visual: { dorsalColor: 0x292524, dorsalEmissive: 0x9a3412, dorsalEmissiveIntensity: 0.48, scalePlateColor: 0x1c1917, bellyColor: 0xfdba74, crestColor: 0xf97316, crestEmissiveIntensity: 0.95, eyeColor: 0xfef08a, metalness: 0.24, roughness: 0.68, clearcoat: 0.18, opacity: 1, patternStyle: 'MAGMA_VEINS' },
  },
  {
    id: 'glacial',
    name: 'Glacial',
    description: 'Escamas azul-gelo translúcidas com brilho ártico.',
    rarity: 'RARA',
    price: 230,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (230 Cristais)',
    visual: { dorsalColor: 0x38bdf8, dorsalEmissive: 0x0c4a6e, dorsalEmissiveIntensity: 0.36, scalePlateColor: 0x0284c7, bellyColor: 0xe0f2fe, crestColor: 0xbae6fd, crestEmissiveIntensity: 0.78, eyeColor: 0xffffff, metalness: 0.18, roughness: 0.18, clearcoat: 0.95, opacity: 0.94, patternStyle: 'FROST_FACETS' },
  },
  {
    id: 'ancient',
    name: 'Ancestral',
    description: 'Pedra talhada milenar com detalhes em bronze e turquesa.',
    rarity: 'RARA',
    price: 250,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (250 Cristais)',
    visual: { dorsalColor: 0x44403c, dorsalEmissive: 0x115e59, dorsalEmissiveIntensity: 0.3, scalePlateColor: 0x78350f, bellyColor: 0xd6d3d1, crestColor: 0x2dd4bf, crestEmissiveIntensity: 0.72, eyeColor: 0xf59e0b, metalness: 0.28, roughness: 0.76, clearcoat: 0.14, opacity: 1, patternStyle: 'VOID_RUNES' },
  },
  {
    id: 'toxic',
    name: 'Tóxica',
    description: 'Escamas venenosas verde-ácido com núcleo fluorescente.',
    rarity: 'RARA',
    price: 240,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (240 Cristais)',
    visual: { dorsalColor: 0x365314, dorsalEmissive: 0x4d7c0f, dorsalEmissiveIntensity: 0.48, scalePlateColor: 0x1a2e05, bellyColor: 0xd9f99d, crestColor: 0xa3e635, crestEmissiveIntensity: 1.05, eyeColor: 0xfacc15, metalness: 0.16, roughness: 0.34, clearcoat: 0.65, opacity: 1, patternStyle: 'MAGMA_VEINS' },
  },
  {
    id: 'abyssal',
    name: 'Abissal',
    description: 'Azul abissal das profundezas com luz bioluminescente fria.',
    rarity: 'RARA',
    price: 260,
    unlockLevel: 1,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance o bioma Ruínas Submersas',
    unlockTrigger: { biomeId: 'submerged_ruins' },
    visual: { dorsalColor: 0x0f172a, dorsalEmissive: 0x0f766e, dorsalEmissiveIntensity: 0.42, scalePlateColor: 0x020617, bellyColor: 0x5eead4, crestColor: 0x14b8a6, crestEmissiveIntensity: 0.92, eyeColor: 0x67e8f9, metalness: 0.25, roughness: 0.38, clearcoat: 0.6, opacity: 1, patternStyle: 'AURORA_WAVES' },
  },
  {
    id: 'lunar',
    name: 'Lunar',
    description: 'Prata perolada serena com reflexos azulados noturnos.',
    rarity: 'RARA',
    price: 280,
    unlockLevel: 2,
    unlockMethod: 'LEVEL',
    unlockRequirementText: 'Alcance o Nível 2',
    unlockTrigger: { level: 2 },
    visual: { dorsalColor: 0xcbd5e1, dorsalEmissive: 0x334155, dorsalEmissiveIntensity: 0.24, scalePlateColor: 0x64748b, bellyColor: 0xf8fafc, crestColor: 0x93c5fd, crestEmissiveIntensity: 0.75, eyeColor: 0x38bdf8, metalness: 0.62, roughness: 0.26, clearcoat: 0.8, opacity: 1, patternStyle: 'COSMIC_STARS' },
  },
  {
    id: 'ruby',
    name: 'Rubi',
    description: 'Gema vermelha facetada com brilho profundo de rubi.',
    rarity: 'RARA',
    price: 290,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (290 Cristais)',
    visual: { dorsalColor: 0xe11d48, dorsalEmissive: 0x881337, dorsalEmissiveIntensity: 0.35, scalePlateColor: 0x9f1239, bellyColor: 0xfecdd3, crestColor: 0xfb7185, crestEmissiveIntensity: 0.82, eyeColor: 0xfef08a, metalness: 0.22, roughness: 0.16, clearcoat: 0.95, opacity: 0.95, patternStyle: 'FROST_FACETS' },
  },
  {
    id: 'sapphire',
    name: 'Safira',
    description: 'Azul real cristalino com acabamento vítreo refinado.',
    rarity: 'RARA',
    price: 290,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (290 Cristais)',
    visual: { dorsalColor: 0x2563eb, dorsalEmissive: 0x1e3a8a, dorsalEmissiveIntensity: 0.35, scalePlateColor: 0x1d4ed8, bellyColor: 0xdbeafe, crestColor: 0x60a5fa, crestEmissiveIntensity: 0.82, eyeColor: 0xfef08a, metalness: 0.22, roughness: 0.16, clearcoat: 0.95, opacity: 0.95, patternStyle: 'FROST_FACETS' },
  },
  {
    id: 'depths_serpent',
    name: 'Serpente das Profundezas',
    description: 'Couraça marinha escura com guelras luminescentes azul-turquesa.',
    rarity: 'RARA',
    price: 0,
    unlockLevel: 2,
    unlockMethod: 'MISSION',
    unlockRequirementText: 'Conclua 4 missões',
    unlockTrigger: { minMissions: 4 },
    visual: { dorsalColor: 0x0c4a6e, dorsalEmissive: 0x083344, dorsalEmissiveIntensity: 0.45, scalePlateColor: 0x164e63, bellyColor: 0xa5f3fc, crestColor: 0x22d3ee, crestEmissiveIntensity: 0.95, eyeColor: 0x67e8f9, metalness: 0.28, roughness: 0.3, clearcoat: 0.78, opacity: 1, patternStyle: 'AURORA_WAVES' },
  },
  {
    id: 'nature_warden',
    name: 'Serpente da Natureza',
    description: 'Madeira viva entrelaçada a brotos esmeralda e flores de âmbar.',
    rarity: 'RARA',
    price: 270,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (270 Cristais)',
    visual: { dorsalColor: 0x15803d, dorsalEmissive: 0x052e16, dorsalEmissiveIntensity: 0.3, scalePlateColor: 0x713f12, bellyColor: 0xfef08a, crestColor: 0x4ade80, crestEmissiveIntensity: 0.78, eyeColor: 0xf59e0b, metalness: 0.1, roughness: 0.5, clearcoat: 0.35, opacity: 1, patternStyle: 'SCALES' },
  },
  {
    id: 'coral_reef',
    name: 'Coral Prismático',
    description: 'Tons vibrantes de recife bioluminescente em gradiente turquesa.',
    rarity: 'RARA',
    price: 275,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (275 Cristais)',
    visual: { dorsalColor: 0xf43f5e, dorsalEmissive: 0x0d9488, dorsalEmissiveIntensity: 0.36, scalePlateColor: 0x0f766e, bellyColor: 0xfda4af, crestColor: 0x2dd4bf, crestEmissiveIntensity: 0.88, eyeColor: 0xfef08a, metalness: 0.14, roughness: 0.36, clearcoat: 0.65, opacity: 1, patternStyle: 'AURORA_WAVES' },
  },
  {
    id: 'golden',
    name: 'Dourada',
    description: 'Ouro polido real com reflexos metálicos intensos.',
    rarity: 'EPICA',
    price: 360,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (360 Cristais)',
    visual: { dorsalColor: 0xf59e0b, dorsalEmissive: 0x78350f, dorsalEmissiveIntensity: 0.24, scalePlateColor: 0xd97706, bellyColor: 0xfef3c7, crestColor: 0xfde047, crestEmissiveIntensity: 0.65, eyeColor: 0x22d3ee, metalness: 0.9, roughness: 0.2, clearcoat: 0.85, opacity: 1, patternStyle: 'ROYAL_FILIGREE' },
  },
  {
    id: 'shadow',
    name: 'Sombria',
    description: 'Carapaça sombria de ébano com veios violeta espectrais.',
    rarity: 'EPICA',
    price: 390,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (390 Cristais)',
    visual: { dorsalColor: 0x18181b, dorsalEmissive: 0x4c1d95, dorsalEmissiveIntensity: 0.5, scalePlateColor: 0x09090b, bellyColor: 0x6b21a8, crestColor: 0xc084fc, crestEmissiveIntensity: 0.95, eyeColor: 0xf43f5e, metalness: 0.36, roughness: 0.5, clearcoat: 0.32, opacity: 1, patternStyle: 'VOID_RUNES' },
  },
  {
    id: 'mechanical',
    name: 'Mecânica',
    description: 'Blindagem de titânio escovado com juntas de cobre cibernéticas.',
    rarity: 'EPICA',
    price: 410,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (410 Cristais)',
    visual: { dorsalColor: 0x64748b, dorsalEmissive: 0x0f172a, dorsalEmissiveIntensity: 0.22, scalePlateColor: 0x334155, bellyColor: 0xb45309, crestColor: 0x22d3ee, crestEmissiveIntensity: 0.9, eyeColor: 0xef4444, metalness: 0.9, roughness: 0.26, clearcoat: 0.42, opacity: 1, patternStyle: 'CIRCUITS' },
  },
  {
    id: 'electric',
    name: 'Elétrica',
    description: 'Condutores azul-elétrico percorridos por carga estática.',
    rarity: 'EPICA',
    price: 380,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (380 Cristais)',
    visual: { dorsalColor: 0x1d4ed8, dorsalEmissive: 0x0284c7, dorsalEmissiveIntensity: 0.56, scalePlateColor: 0x0f172a, bellyColor: 0x7dd3fc, crestColor: 0x38bdf8, crestEmissiveIntensity: 1.15, eyeColor: 0xfef08a, metalness: 0.55, roughness: 0.22, clearcoat: 0.78, opacity: 1, patternStyle: 'THUNDER_BOLTS' },
  },
  {
    id: 'solar',
    name: 'Solar',
    description: 'Brilho incandescente âmbar e branco-dourado de estrela jovem.',
    rarity: 'EPICA',
    price: 430,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (430 Cristais)',
    visual: { dorsalColor: 0xea580c, dorsalEmissive: 0xc2410c, dorsalEmissiveIntensity: 0.52, scalePlateColor: 0x9a3412, bellyColor: 0xfef08a, crestColor: 0xfacc15, crestEmissiveIntensity: 1.05, eyeColor: 0xffffff, metalness: 0.48, roughness: 0.24, clearcoat: 0.72, opacity: 1, patternStyle: 'ROYAL_FILIGREE' },
  },
  {
    id: 'obsidian',
    name: 'Obsidiana',
    description: 'Vidro vulcânico negro afiado com arestas escarlates.',
    rarity: 'EPICA',
    price: 400,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (400 Cristais)',
    visual: { dorsalColor: 0x09090b, dorsalEmissive: 0x450a0a, dorsalEmissiveIntensity: 0.34, scalePlateColor: 0x18181b, bellyColor: 0x7f1d1d, crestColor: 0xef4444, crestEmissiveIntensity: 0.9, eyeColor: 0xf97316, metalness: 0.65, roughness: 0.14, clearcoat: 0.96, opacity: 1, patternStyle: 'OBSIDIAN_SHARDS' },
  },
  {
    id: 'phantom',
    name: 'Fantasma',
    description: 'Forma etérea semitransparente envolta em névoa ciano.',
    rarity: 'EPICA',
    price: 440,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (440 Cristais)',
    visual: { dorsalColor: 0x99f6e4, dorsalEmissive: 0x0d9488, dorsalEmissiveIntensity: 0.55, scalePlateColor: 0x115e59, bellyColor: 0xf0fdfa, crestColor: 0x5eead4, crestEmissiveIntensity: 0.95, eyeColor: 0xffffff, metalness: 0.1, roughness: 0.25, clearcoat: 0.7, opacity: 0.72, patternStyle: 'AURORA_WAVES' },
  },
  {
    id: 'spectral',
    name: 'Espectral',
    description: 'Turquesa espectral cintilante entre dimensões.',
    rarity: 'EPICA',
    price: 420,
    unlockLevel: 2,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance o Pântano Espectral ou Reino das Sombras',
    unlockTrigger: { biomeId: 'shadow_realm' },
    visual: { dorsalColor: 0x6d28d9, dorsalEmissive: 0x4c1d95, dorsalEmissiveIntensity: 0.5, scalePlateColor: 0x2e1065, bellyColor: 0xddd6fe, crestColor: 0x22d3ee, crestEmissiveIntensity: 1.0, eyeColor: 0x67e8f9, metalness: 0.3, roughness: 0.24, clearcoat: 0.82, opacity: 0.86, patternStyle: 'VOID_RUNES' },
  },
  {
    id: 'storm',
    name: 'Tempestade',
    description: 'Cinza-trovão carregado com descargas turquesa e âmbar.',
    rarity: 'EPICA',
    price: 430,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (430 Cristais)',
    visual: { dorsalColor: 0x334155, dorsalEmissive: 0x0369a1, dorsalEmissiveIntensity: 0.44, scalePlateColor: 0x1e293b, bellyColor: 0xbae6fd, crestColor: 0xfacc15, crestEmissiveIntensity: 0.95, eyeColor: 0x38bdf8, metalness: 0.45, roughness: 0.32, clearcoat: 0.58, opacity: 1, patternStyle: 'THUNDER_BOLTS' },
  },
  {
    id: 'thunder_arc',
    name: 'Serpente Trovão',
    description: 'Arcos elétricos dourados percorrem sua espinha a cada mudança de pista.',
    rarity: 'EPICA',
    price: 0,
    unlockLevel: 3,
    unlockMethod: 'ACHIEVEMENT',
    unlockRequirementText: 'Desvie de 5 adversários frontais',
    unlockTrigger: { minFrontalDodged: 5 },
    visual: { dorsalColor: 0x0f172a, dorsalEmissive: 0x1e40af, dorsalEmissiveIntensity: 0.52, scalePlateColor: 0x1e293b, bellyColor: 0xfef08a, crestColor: 0xfacc15, crestEmissiveIntensity: 1.15, eyeColor: 0xffffff, metalness: 0.6, roughness: 0.2, clearcoat: 0.85, opacity: 1, patternStyle: 'THUNDER_BOLTS' },
  },
  {
    id: 'magma_core',
    name: 'Serpente de Magma',
    description: 'Rocha incandescente viva com núcleo líquido de vulcão ativo.',
    rarity: 'EPICA',
    price: 0,
    unlockLevel: 2,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance o Vulcão Ativo',
    unlockTrigger: { biomeId: 'active_volcano' },
    visual: { dorsalColor: 0x1c1917, dorsalEmissive: 0xea580c, dorsalEmissiveIntensity: 0.72, scalePlateColor: 0x431407, bellyColor: 0xfdba74, crestColor: 0xf97316, crestEmissiveIntensity: 1.2, eyeColor: 0xfef08a, metalness: 0.3, roughness: 0.45, clearcoat: 0.4, opacity: 1, patternStyle: 'MAGMA_VEINS' },
  },
  {
    id: 'aurora_borealis',
    name: 'Serpente Aurora',
    description: 'Ondas iridescentes verde-esmeralda e violeta dos céus polares.',
    rarity: 'EPICA',
    price: 450,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (450 Cristais)',
    visual: { dorsalColor: 0x0d9488, dorsalEmissive: 0x6d28d9, dorsalEmissiveIntensity: 0.48, scalePlateColor: 0x134e4a, bellyColor: 0xccfbf1, crestColor: 0xa78bfa, crestEmissiveIntensity: 1.0, eyeColor: 0x67e8f9, metalness: 0.25, roughness: 0.2, clearcoat: 0.92, opacity: 0.96, patternStyle: 'AURORA_WAVES' },
  },
  {
    id: 'imperial_jade',
    name: 'Serpente Imperial',
    description: 'Jade real entalhada com ornamentos dourados de antiga dinastia.',
    rarity: 'EPICA',
    price: 460,
    unlockLevel: 3,
    unlockMethod: 'LEVEL',
    unlockRequirementText: 'Alcance o Nível 3',
    unlockTrigger: { level: 3 },
    visual: { dorsalColor: 0x047857, dorsalEmissive: 0x78350f, dorsalEmissiveIntensity: 0.28, scalePlateColor: 0x064e3b, bellyColor: 0xfde68a, crestColor: 0xf59e0b, crestEmissiveIntensity: 0.85, eyeColor: 0xfef08a, metalness: 0.68, roughness: 0.22, clearcoat: 0.86, opacity: 1, patternStyle: 'ROYAL_FILIGREE' },
  },
  {
    id: 'neon_cyber',
    name: 'Circuito Neon',
    description: 'Chassi escuro de fibra sintética cortado por trilhas ciano.',
    rarity: 'EPICA',
    price: 410,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (410 Cristais)',
    visual: { dorsalColor: 0x020617, dorsalEmissive: 0x0891b2, dorsalEmissiveIntensity: 0.52, scalePlateColor: 0x0f172a, bellyColor: 0x22d3ee, crestColor: 0x06b6d4, crestEmissiveIntensity: 1.15, eyeColor: 0x34d399, metalness: 0.72, roughness: 0.2, clearcoat: 0.8, opacity: 1, patternStyle: 'CIRCUITS' },
  },
  // 31-42 Lendárias, Míticas & Secretas
  {
    id: 'cosmic',
    name: 'Cósmica',
    description: 'Índigo estelar profundo iluminado por constelações neon.',
    rarity: 'LENDARIA',
    price: 540,
    unlockLevel: 3,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (540 Cristais)',
    visual: { dorsalColor: 0x312e81, dorsalEmissive: 0x1e1b4b, dorsalEmissiveIntensity: 0.6, scalePlateColor: 0x1e1b4b, bellyColor: 0xa5b4fc, crestColor: 0x38bdf8, crestEmissiveIntensity: 1.0, eyeColor: 0xfef08a, metalness: 0.45, roughness: 0.22, clearcoat: 0.9, opacity: 1, patternStyle: 'COSMIC_STARS' },
  },
  {
    id: 'crystalline',
    name: 'Cristalina',
    description: 'Quartzo prismático translúcido de alta refração.',
    rarity: 'LENDARIA',
    price: 590,
    unlockLevel: 3,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (590 Cristais)',
    visual: { dorsalColor: 0x67e8f9, dorsalEmissive: 0x0e7490, dorsalEmissiveIntensity: 0.45, scalePlateColor: 0xa855f7, bellyColor: 0xecfeff, crestColor: 0xf0abfc, crestEmissiveIntensity: 0.88, eyeColor: 0xfef08a, metalness: 0.16, roughness: 0.1, clearcoat: 1.0, opacity: 0.84, patternStyle: 'FROST_FACETS' },
  },
  {
    id: 'draconic',
    name: 'Dragônica',
    description: 'Escamas carmesim blindadas dignas dos vales antigos.',
    rarity: 'LENDARIA',
    price: 560,
    unlockLevel: 3,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (560 Cristais)',
    visual: { dorsalColor: 0x991b1b, dorsalEmissive: 0x7f1d1d, dorsalEmissiveIntensity: 0.38, scalePlateColor: 0x450a0a, bellyColor: 0xfbbf24, crestColor: 0xf59e0b, crestEmissiveIntensity: 0.85, eyeColor: 0xfef08a, metalness: 0.42, roughness: 0.36, clearcoat: 0.55, opacity: 1, patternStyle: 'DRACONIC_ARMOR' },
  },
  {
    id: 'celestial',
    name: 'Celestial',
    description: 'Marfim luminoso adornado por filigranas celestes douradas.',
    rarity: 'LENDARIA',
    price: 640,
    unlockLevel: 3,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (640 Cristais)',
    visual: { dorsalColor: 0xfef3c7, dorsalEmissive: 0x0284c7, dorsalEmissiveIntensity: 0.36, scalePlateColor: 0xd97706, bellyColor: 0xffffff, crestColor: 0x38bdf8, crestEmissiveIntensity: 0.92, eyeColor: 0xf59e0b, metalness: 0.58, roughness: 0.18, clearcoat: 0.92, opacity: 1, patternStyle: 'ROYAL_FILIGREE' },
  },
  {
    id: 'guardian',
    name: 'Guardiã',
    description: 'Bronze sagrado das fortalezas com núcleo esmeralda protetor.',
    rarity: 'LENDARIA',
    price: 0,
    unlockLevel: 4,
    unlockMethod: 'ACHIEVEMENT',
    unlockRequirementText: 'Escape de 3 perseguições',
    unlockTrigger: { minChasesEscaped: 3 },
    visual: { dorsalColor: 0x92400e, dorsalEmissive: 0x065f46, dorsalEmissiveIntensity: 0.34, scalePlateColor: 0x451a03, bellyColor: 0xfde68a, crestColor: 0x10b981, crestEmissiveIntensity: 0.92, eyeColor: 0x34d399, metalness: 0.78, roughness: 0.25, clearcoat: 0.7, opacity: 1, patternStyle: 'DRACONIC_ARMOR' },
  },
  {
    id: 'eclipse_duality',
    name: 'Serpente do Eclipse',
    description: 'Metade penumbra solar, metade ouro incandescente de eclipse total.',
    rarity: 'LENDARIA',
    price: 0,
    unlockLevel: 4,
    unlockMethod: 'MASTERY',
    unlockRequirementText: 'Alcance 2.500m em uma corrida',
    unlockTrigger: { minDistance: 2500 },
    visual: { dorsalColor: 0x111827, dorsalEmissive: 0xd97706, dorsalEmissiveIntensity: 0.44, scalePlateColor: 0x1f2937, bellyColor: 0xfef08a, crestColor: 0xf59e0b, crestEmissiveIntensity: 1.05, eyeColor: 0xfde047, metalness: 0.66, roughness: 0.18, clearcoat: 0.92, opacity: 1, patternStyle: 'COSMIC_STARS' },
  },
  {
    id: 'tempest_lord',
    name: 'Senhora das Tempestades',
    description: 'Manto ciclônico blindado com núcleo de raio azulado.',
    rarity: 'LENDARIA',
    price: 0,
    unlockLevel: 4,
    unlockMethod: 'MISSION',
    unlockRequirementText: 'Conclua 12 missões',
    unlockTrigger: { minMissions: 12 },
    visual: { dorsalColor: 0x1e293b, dorsalEmissive: 0x0284c7, dorsalEmissiveIntensity: 0.56, scalePlateColor: 0x0f172a, bellyColor: 0xe0f2fe, crestColor: 0x38bdf8, crestEmissiveIntensity: 1.15, eyeColor: 0xfef08a, metalness: 0.58, roughness: 0.22, clearcoat: 0.82, opacity: 1, patternStyle: 'THUNDER_BOLTS' },
  },
  {
    id: 'astral_weaver',
    name: 'Serpente Astral',
    description: 'Tecida em poeira de nebulosa violeta e constelações vivas.',
    rarity: 'LENDARIA',
    price: 680,
    unlockLevel: 4,
    unlockMethod: 'LEVEL',
    unlockRequirementText: 'Alcance o Nível 5',
    unlockTrigger: { level: 5 },
    visual: { dorsalColor: 0x4c1d95, dorsalEmissive: 0x2e1065, dorsalEmissiveIntensity: 0.62, scalePlateColor: 0x3b0764, bellyColor: 0xf3e8ff, crestColor: 0xe879f9, crestEmissiveIntensity: 1.1, eyeColor: 0x67e8f9, metalness: 0.48, roughness: 0.18, clearcoat: 0.95, opacity: 0.94, patternStyle: 'COSMIC_STARS' },
  },
  {
    id: 'ancient_sovereign',
    name: 'Serpente dos Antigos',
    description: 'Escultura viva de jade obscura gravada com glifos ancestrais.',
    rarity: 'MITICA',
    price: 0,
    unlockLevel: 5,
    unlockMethod: 'MASTERY',
    unlockRequirementText: 'Conclua 20 missões',
    unlockTrigger: { minMissions: 20 },
    visual: { dorsalColor: 0x14532d, dorsalEmissive: 0x0f766e, dorsalEmissiveIntensity: 0.52, scalePlateColor: 0x78350f, bellyColor: 0xfef3c7, crestColor: 0x2dd4bf, crestEmissiveIntensity: 1.12, eyeColor: 0xfacc15, metalness: 0.62, roughness: 0.24, clearcoat: 0.85, opacity: 1, patternStyle: 'VOID_RUNES' },
  },
  {
    id: 'chaos_hydra',
    name: 'Serpente do Caos',
    description: 'Fissuras carmesim e violeta instáveis emanando energia entrópica.',
    rarity: 'MITICA',
    price: 0,
    unlockLevel: 5,
    unlockMethod: 'ACHIEVEMENT',
    unlockRequirementText: 'Escape de 6 perseguições',
    unlockTrigger: { minChasesEscaped: 6 },
    visual: { dorsalColor: 0x3b0764, dorsalEmissive: 0x9f1239, dorsalEmissiveIntensity: 0.68, scalePlateColor: 0x09090b, bellyColor: 0xfb7185, crestColor: 0xf43f5e, crestEmissiveIntensity: 1.25, eyeColor: 0xfef08a, metalness: 0.5, roughness: 0.28, clearcoat: 0.78, opacity: 1, patternStyle: 'OBSIDIAN_SHARDS' },
  },
  {
    id: 'chrono_time',
    name: 'Serpente do Tempo',
    description: 'Engrenagens douradas e fluxos temporais azul-safira sincronizados.',
    rarity: 'MITICA',
    price: 0,
    unlockLevel: 6,
    unlockMethod: 'LEVEL',
    unlockRequirementText: 'Alcance o Nível 7',
    unlockTrigger: { level: 7 },
    visual: { dorsalColor: 0x1e3a8a, dorsalEmissive: 0xb45309, dorsalEmissiveIntensity: 0.42, scalePlateColor: 0x0f172a, bellyColor: 0xfde68a, crestColor: 0x38bdf8, crestEmissiveIntensity: 1.15, eyeColor: 0xfde047, metalness: 0.82, roughness: 0.16, clearcoat: 0.92, opacity: 1, patternStyle: 'CIRCUITS' },
  },
  {
    id: 'void_null',
    name: 'Serpente do Vazio',
    description: 'Silhueta absoluta do abismo dimensional com contornos ultravioleta.',
    rarity: 'SECRETA',
    price: 0,
    unlockLevel: 5,
    unlockMethod: 'SECRET_WORD',
    unlockRequirementText: 'Desbloqueie 2 Personagens Secretos',
    unlockTrigger: { minSecretWords: 2 },
    visual: { dorsalColor: 0x030712, dorsalEmissive: 0x4c1d95, dorsalEmissiveIntensity: 0.75, scalePlateColor: 0x09090b, bellyColor: 0xc084fc, crestColor: 0xa855f7, crestEmissiveIntensity: 1.3, eyeColor: 0x22d3ee, metalness: 0.42, roughness: 0.16, clearcoat: 0.96, opacity: 0.92, patternStyle: 'VOID_RUNES' },
  },
  {
    id: 'infinity_primordial',
    name: 'Serpente do Infinito',
    description: 'Relíquia suprema em platina prismática e luz infinita.',
    rarity: 'SECRETA',
    price: 0,
    unlockLevel: 8,
    unlockMethod: 'EVENT',
    unlockRequirementText: 'Alcance 4.000m ou desbloqueie 4 Personagens Secretos',
    unlockTrigger: { minDistance: 4000 },
    visual: { dorsalColor: 0xe2e8f0, dorsalEmissive: 0x06b6d4, dorsalEmissiveIntensity: 0.6, scalePlateColor: 0xf59e0b, bellyColor: 0xffffff, crestColor: 0x67e8f9, crestEmissiveIntensity: 1.25, eyeColor: 0xfef08a, metalness: 0.86, roughness: 0.1, clearcoat: 1.0, opacity: 1, patternStyle: 'ROYAL_FILIGREE', bodyModelStyle: 'ANCESTRAL_SCALE' },
  },
  // --- INCOMUM (6 skins de transição com silhuetas variadas) ---
  {
    id: 'bamboo_viper',
    name: 'Víbora Bambu',
    description: 'Verde-bambu segmentado com placas dorsais lisas de selva alta.',
    rarity: 'INCOMUM',
    price: 175,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (175 Cristais)',
    visual: { dorsalColor: 0x15803d, dorsalEmissive: 0x052e16, dorsalEmissiveIntensity: 0.25, scalePlateColor: 0x4d7c0f, bellyColor: 0xecfccb, crestColor: 0x84cc16, crestEmissiveIntensity: 0.72, eyeColor: 0xfef08a, metalness: 0.14, roughness: 0.42, clearcoat: 0.48, opacity: 1, patternStyle: 'SCALES', bodyModelStyle: 'CLASSIC' },
  },
  {
    id: 'canyon_copper',
    name: 'Cobre do Cânion',
    description: 'Escamas acobreadas com brilho solar metálico para desertos.',
    rarity: 'INCOMUM',
    price: 185,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (185 Cristais)',
    visual: { dorsalColor: 0xb45309, dorsalEmissive: 0x451a03, dorsalEmissiveIntensity: 0.24, scalePlateColor: 0x78350f, bellyColor: 0xfde68a, crestColor: 0xf59e0b, crestEmissiveIntensity: 0.74, eyeColor: 0x38bdf8, metalness: 0.58, roughness: 0.34, clearcoat: 0.52, opacity: 1, patternStyle: 'ROYAL_FILIGREE', bodyModelStyle: 'ANCESTRAL_SCALE' },
  },
  {
    id: 'tidal_aqua',
    name: 'Maré Turquesa',
    description: 'Corpo hidrodinâmico turquesa com barbatanas dorsais suaves.',
    rarity: 'INCOMUM',
    price: 190,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (190 Cristais)',
    visual: { dorsalColor: 0x0891b2, dorsalEmissive: 0x164e63, dorsalEmissiveIntensity: 0.34, scalePlateColor: 0x0e7490, bellyColor: 0xcffafe, crestColor: 0x22d3ee, crestEmissiveIntensity: 0.84, eyeColor: 0xfef08a, metalness: 0.22, roughness: 0.28, clearcoat: 0.76, opacity: 0.96, patternStyle: 'AURORA_WAVES', bodyModelStyle: 'BIO_TRANSLUCENT' },
  },
  {
    id: 'slate_sentinel',
    name: 'Sentinela de Ardósia',
    description: 'Placas cinza-ardósia reforçadas para corridas nas ruínas.',
    rarity: 'INCOMUM',
    price: 195,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (195 Cristais)',
    visual: { dorsalColor: 0x475569, dorsalEmissive: 0x0f172a, dorsalEmissiveIntensity: 0.22, scalePlateColor: 0x334155, bellyColor: 0xe2e8f0, crestColor: 0x38bdf8, crestEmissiveIntensity: 0.78, eyeColor: 0xfbbf24, metalness: 0.55, roughness: 0.4, clearcoat: 0.38, opacity: 1, patternStyle: 'CIRCUITS', bodyModelStyle: 'ARMOR_CARAPACE' },
  },
  {
    id: 'ember_skink',
    name: 'Brasa Jovem',
    description: 'Carvão quente cortado por cristas laranja incandescentes.',
    rarity: 'INCOMUM',
    price: 0,
    unlockLevel: 2,
    unlockMethod: 'MISSION',
    unlockRequirementText: 'Conclua 2 missões',
    unlockTrigger: { minMissions: 2 },
    visual: { dorsalColor: 0x451a03, dorsalEmissive: 0x9a3412, dorsalEmissiveIntensity: 0.42, scalePlateColor: 0x292524, bellyColor: 0xfed7aa, crestColor: 0xfb923c, crestEmissiveIntensity: 0.9, eyeColor: 0xfef08a, metalness: 0.26, roughness: 0.5, clearcoat: 0.34, opacity: 1, patternStyle: 'MAGMA_VEINS', bodyModelStyle: 'MAGMA_CORE' },
  },
  {
    id: 'mist_crawler',
    name: 'Rastejante da Névoa',
    description: 'Escamas prateadas semitransparentes moldadas pelo vapor do pântano.',
    rarity: 'INCOMUM',
    price: 0,
    unlockLevel: 1,
    unlockMethod: 'ACHIEVEMENT',
    unlockRequirementText: 'Alcance 600m em uma corrida',
    unlockTrigger: { minDistance: 600 },
    visual: { dorsalColor: 0x64748b, dorsalEmissive: 0x0f766e, dorsalEmissiveIntensity: 0.32, scalePlateColor: 0x334155, bellyColor: 0xf1f5f9, crestColor: 0x5eead4, crestEmissiveIntensity: 0.85, eyeColor: 0x67e8f9, metalness: 0.3, roughness: 0.25, clearcoat: 0.72, opacity: 0.9, patternStyle: 'AURORA_WAVES', bodyModelStyle: 'BIO_TRANSLUCENT' },
  },

  // --- RARA (+10 skins => total >= 21 RARAS) ---
  {
    id: 'quartz_prism',
    name: 'Prisma de Quartzo',
    description: 'Lâminas prismáticas translúcidas com reflexo róseo e ciano.',
    rarity: 'RARA',
    price: 265,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (265 Cristais)',
    visual: { dorsalColor: 0x06b6d4, dorsalEmissive: 0x6d28d9, dorsalEmissiveIntensity: 0.38, scalePlateColor: 0xa855f7, bellyColor: 0xecfeff, crestColor: 0xf472b6, crestEmissiveIntensity: 0.92, eyeColor: 0xffffff, metalness: 0.2, roughness: 0.14, clearcoat: 0.98, opacity: 0.9, patternStyle: 'FROST_FACETS', bodyModelStyle: 'CRYSTAL_FACET' },
  },
  {
    id: 'biolume_fern',
    name: 'Samambaia Biolume',
    description: 'Nervuras botânicas luminescentes que pulsam no ritmo da corrida.',
    rarity: 'RARA',
    price: 0,
    unlockLevel: 1,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance a Floresta Bioluminescente',
    unlockTrigger: { biomeId: 'bioluminescent_forest' },
    visual: { dorsalColor: 0x065f46, dorsalEmissive: 0x10b981, dorsalEmissiveIntensity: 0.54, scalePlateColor: 0x022c22, bellyColor: 0xa7f3d0, crestColor: 0x2dd4bf, crestEmissiveIntensity: 1.05, eyeColor: 0x67e8f9, metalness: 0.14, roughness: 0.28, clearcoat: 0.72, opacity: 0.94, patternStyle: 'AURORA_WAVES', bodyModelStyle: 'BIO_TRANSLUCENT' },
  },
  {
    id: 'sandstorm_cobalt',
    name: 'Cobalto da Tempestade',
    description: 'Carapaça azul-cobalto lapidada contra ventos de tempestade.',
    rarity: 'RARA',
    price: 0,
    unlockLevel: 1,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance o Deserto da Tempestade',
    unlockTrigger: { biomeId: 'storm_desert' },
    visual: { dorsalColor: 0x1d4ed8, dorsalEmissive: 0xd97706, dorsalEmissiveIntensity: 0.32, scalePlateColor: 0x1e293b, bellyColor: 0xfde68a, crestColor: 0xfbbf24, crestEmissiveIntensity: 0.94, eyeColor: 0xfef08a, metalness: 0.62, roughness: 0.26, clearcoat: 0.65, opacity: 1, patternStyle: 'THUNDER_BOLTS', bodyModelStyle: 'ARMOR_CARAPACE' },
  },
  {
    id: 'frostbite_fang',
    name: 'Presa de Geada',
    description: 'Espigões glaciais traseiros esculpidos em gelo perene.',
    rarity: 'RARA',
    price: 0,
    unlockLevel: 2,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance as Montanhas Congeladas',
    unlockTrigger: { biomeId: 'frozen_mountains' },
    visual: { dorsalColor: 0x0369a1, dorsalEmissive: 0x0284c7, dorsalEmissiveIntensity: 0.42, scalePlateColor: 0xe0f2fe, bellyColor: 0xffffff, crestColor: 0x7dd3fc, crestEmissiveIntensity: 0.96, eyeColor: 0xffffff, metalness: 0.26, roughness: 0.12, clearcoat: 1.0, opacity: 0.92, patternStyle: 'FROST_FACETS', bodyModelStyle: 'FROST_SPIRE' },
  },
  {
    id: 'swamp_oracle',
    name: 'Oráculo do Pântano',
    description: 'Escamas escuras com runas fosforescentes do Pântano Espectral.',
    rarity: 'RARA',
    price: 0,
    unlockLevel: 2,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance o Pântano Espectral',
    unlockTrigger: { biomeId: 'spectral_swamp' },
    visual: { dorsalColor: 0x115e59, dorsalEmissive: 0x4c1d95, dorsalEmissiveIntensity: 0.48, scalePlateColor: 0x042f2e, bellyColor: 0x99f6e4, crestColor: 0xa3e635, crestEmissiveIntensity: 1.0, eyeColor: 0xc084fc, metalness: 0.22, roughness: 0.36, clearcoat: 0.56, opacity: 0.95, patternStyle: 'VOID_RUNES', bodyModelStyle: 'ANCESTRAL_SCALE' },
  },
  {
    id: 'temple_bronze',
    name: 'Bronze do Templo',
    description: 'Armadura cerimonial de bronze gravado do Templo Perdido.',
    rarity: 'RARA',
    price: 285,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (285 Cristais)',
    visual: { dorsalColor: 0x78350f, dorsalEmissive: 0x115e59, dorsalEmissiveIntensity: 0.28, scalePlateColor: 0x451a03, bellyColor: 0xfde68a, crestColor: 0x2dd4bf, crestEmissiveIntensity: 0.88, eyeColor: 0xfacc15, metalness: 0.78, roughness: 0.28, clearcoat: 0.54, opacity: 1, patternStyle: 'ROYAL_FILIGREE', bodyModelStyle: 'ANCESTRAL_SCALE' },
  },
  {
    id: 'crimson_scale',
    name: 'Escama Carmesim',
    description: 'Couraça dracônica jovem em rubi profundo com cristas douradas.',
    rarity: 'RARA',
    price: 295,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (295 Cristais)',
    visual: { dorsalColor: 0xb91c1c, dorsalEmissive: 0x450a0a, dorsalEmissiveIntensity: 0.34, scalePlateColor: 0x7f1d1d, bellyColor: 0xfecaca, crestColor: 0xf59e0b, crestEmissiveIntensity: 0.9, eyeColor: 0xfef08a, metalness: 0.38, roughness: 0.32, clearcoat: 0.62, opacity: 1, patternStyle: 'DRACONIC_ARMOR', bodyModelStyle: 'DRAGON_CREST' },
  },
  {
    id: 'neon_emerald_edge',
    name: 'Neon Esmeralda',
    description: 'Linha Neon de entrada com trilhos energéticos verde-laser.',
    rarity: 'RARA',
    price: 300,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (300 Cristais)',
    visual: { dorsalColor: 0x071318, dorsalEmissive: 0x059669, dorsalEmissiveIntensity: 0.62, scalePlateColor: 0x0f172a, bellyColor: 0x6ee7b7, crestColor: 0x34d399, crestEmissiveIntensity: 1.32, eyeColor: 0xa7f3d0, metalness: 0.65, roughness: 0.18, clearcoat: 0.88, opacity: 1, patternStyle: 'CIRCUITS', bodyModelStyle: 'NEON_PULSE', isNeonLine: true },
  },
  {
    id: 'aero_dart',
    name: 'Dardo Aéreo',
    description: 'Silhueta afilada para esquivas rápidas diante de investidas frontais.',
    rarity: 'RARA',
    price: 0,
    unlockLevel: 2,
    unlockMethod: 'ACHIEVEMENT',
    unlockRequirementText: 'Desvie de 2 adversários frontais',
    unlockTrigger: { minFrontalDodged: 2 },
    visual: { dorsalColor: 0x0f766e, dorsalEmissive: 0x0284c7, dorsalEmissiveIntensity: 0.42, scalePlateColor: 0x1e293b, bellyColor: 0xe0f2fe, crestColor: 0x38bdf8, crestEmissiveIntensity: 0.96, eyeColor: 0xfef08a, metalness: 0.56, roughness: 0.22, clearcoat: 0.78, opacity: 1, patternStyle: 'CIRCUITS', bodyModelStyle: 'HOLO_CIRCUIT' },
  },
  {
    id: 'silver_crest',
    name: 'Crista Prateada',
    description: 'Escamas de prata polida com filete azul celeste.',
    rarity: 'RARA',
    price: 0,
    unlockLevel: 3,
    unlockMethod: 'ACHIEVEMENT',
    unlockRequirementText: 'Alcance 1.200m em uma corrida',
    unlockTrigger: { minDistance: 1200 },
    visual: { dorsalColor: 0x94a3b8, dorsalEmissive: 0x1e40af, dorsalEmissiveIntensity: 0.26, scalePlateColor: 0x475569, bellyColor: 0xf8fafc, crestColor: 0x60a5fa, crestEmissiveIntensity: 0.86, eyeColor: 0x38bdf8, metalness: 0.84, roughness: 0.18, clearcoat: 0.86, opacity: 1, patternStyle: 'FROST_FACETS', bodyModelStyle: 'ARMOR_CARAPACE' },
  },

  // --- ÉPICA (+3 skins => total >= 17 ÉPICAS) ---
  {
    id: 'crystal_citadel',
    name: 'Guardiã de Cristal',
    description: 'Corpo prismático lapidado nas torres da Cidade de Cristal.',
    rarity: 'EPICA',
    price: 0,
    unlockLevel: 3,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance a Cidade de Cristal',
    unlockTrigger: { biomeId: 'crystal_city' },
    visual: { dorsalColor: 0x22d3ee, dorsalEmissive: 0x7e22ce, dorsalEmissiveIntensity: 0.5, scalePlateColor: 0x6d28d9, bellyColor: 0xf0fdff, crestColor: 0xe879f9, crestEmissiveIntensity: 1.1, eyeColor: 0xffffff, metalness: 0.24, roughness: 0.1, clearcoat: 1.0, opacity: 0.88, patternStyle: 'FROST_FACETS', bodyModelStyle: 'CRYSTAL_FACET' },
  },
  {
    id: 'mech_overdrive',
    name: 'Ciber-Titânio',
    description: 'Exoesqueleto modular com núcleo de plasma e placas articuladas.',
    rarity: 'EPICA',
    price: 0,
    unlockLevel: 3,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance a Cidade Mecânica',
    unlockTrigger: { biomeId: 'mechanical_city' },
    visual: { dorsalColor: 0x334155, dorsalEmissive: 0x0891b2, dorsalEmissiveIntensity: 0.44, scalePlateColor: 0x0f172a, bellyColor: 0x67e8f9, crestColor: 0x22d3ee, crestEmissiveIntensity: 1.18, eyeColor: 0xf43f5e, metalness: 0.88, roughness: 0.2, clearcoat: 0.72, opacity: 1, patternStyle: 'CIRCUITS', bodyModelStyle: 'HOLO_CIRCUIT' },
  },
  {
    id: 'eagle_challenger',
    name: 'Caçadora dos Céus',
    description: 'Penachos dourados e placas leves temperadas por duelos aéreos.',
    rarity: 'EPICA',
    price: 0,
    unlockLevel: 3,
    unlockMethod: 'EVENT',
    unlockRequirementText: 'Escape da Águia Predadora 1 vez',
    unlockTrigger: { minEagleEscaped: 1 },
    visual: { dorsalColor: 0x78350f, dorsalEmissive: 0xd97706, dorsalEmissiveIntensity: 0.46, scalePlateColor: 0x1c1917, bellyColor: 0xfef3c7, crestColor: 0xfacc15, crestEmissiveIntensity: 1.08, eyeColor: 0xfde047, metalness: 0.52, roughness: 0.24, clearcoat: 0.75, opacity: 1, patternStyle: 'DRACONIC_ARMOR', bodyModelStyle: 'DRAGON_CREST' },
  },

  // --- LENDÁRIA (+5 skins => total >= 13 LENDÁRIAS) ---
  {
    id: 'dragon_valley_apex',
    name: 'Wyrm do Vale',
    description: 'Chifres dracônicos esculpidos e crista dorsal flamejante do Vale dos Dragões.',
    rarity: 'LENDARIA',
    price: 0,
    unlockLevel: 4,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance o Vale dos Dragões',
    unlockTrigger: { biomeId: 'dragon_valley' },
    visual: { dorsalColor: 0x7f1d1d, dorsalEmissive: 0xea580c, dorsalEmissiveIntensity: 0.58, scalePlateColor: 0x1c1917, bellyColor: 0xfde68a, crestColor: 0xf97316, crestEmissiveIntensity: 1.22, eyeColor: 0xfef08a, metalness: 0.48, roughness: 0.26, clearcoat: 0.68, opacity: 1, patternStyle: 'DRACONIC_ARMOR', bodyModelStyle: 'DRAGON_CREST' },
  },
  {
    id: 'glacial_empress',
    name: 'Imperatriz Glacial',
    description: 'Coroa de gelo absoluto com prismas translúcidos do Reino Glacial.',
    rarity: 'LENDARIA',
    price: 0,
    unlockLevel: 4,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance o Reino Glacial',
    unlockTrigger: { biomeId: 'glacial_kingdom' },
    visual: { dorsalColor: 0xbae6fd, dorsalEmissive: 0x0284c7, dorsalEmissiveIntensity: 0.48, scalePlateColor: 0x0369a1, bellyColor: 0xffffff, crestColor: 0x38bdf8, crestEmissiveIntensity: 1.15, eyeColor: 0xffffff, metalness: 0.24, roughness: 0.08, clearcoat: 1.0, opacity: 0.88, patternStyle: 'FROST_FACETS', bodyModelStyle: 'FROST_SPIRE' },
  },
  {
    id: 'magma_leviathan',
    name: 'Leviatã de Lava',
    description: 'Fissuras magmáticas profundas sob placas basálticas incandescentes.',
    rarity: 'LENDARIA',
    price: 620,
    unlockLevel: 4,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (620 Cristais)',
    visual: { dorsalColor: 0x1c1917, dorsalEmissive: 0xdc2626, dorsalEmissiveIntensity: 0.72, scalePlateColor: 0x431407, bellyColor: 0xfdba74, crestColor: 0xf97316, crestEmissiveIntensity: 1.28, eyeColor: 0xfef08a, metalness: 0.36, roughness: 0.42, clearcoat: 0.44, opacity: 1, patternStyle: 'MAGMA_VEINS', bodyModelStyle: 'MAGMA_CORE' },
  },
  {
    id: 'neon_hyper_cyan',
    name: 'Neon Hiper-Ciano',
    description: 'Linha Neon lendária com trilhos fotônicos contínuos e núcleo azul-gelo.',
    rarity: 'LENDARIA',
    price: 650,
    unlockLevel: 4,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (650 Cristais)',
    visual: { dorsalColor: 0x020617, dorsalEmissive: 0x06b6d4, dorsalEmissiveIntensity: 0.75, scalePlateColor: 0x0f172a, bellyColor: 0xa5f3fc, crestColor: 0x22d3ee, crestEmissiveIntensity: 1.4, eyeColor: 0xffffff, metalness: 0.72, roughness: 0.14, clearcoat: 0.94, opacity: 1, patternStyle: 'CIRCUITS', bodyModelStyle: 'NEON_PULSE', isNeonLine: true },
  },
  {
    id: 'sky_archon',
    name: 'Arconte do Arquipélago',
    description: 'Blindagem alada de marfim e safira forjada no Arquipélago Suspenso.',
    rarity: 'LENDARIA',
    price: 0,
    unlockLevel: 4,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance o Arquipélago Suspenso',
    unlockTrigger: { biomeId: 'suspended_archipelago' },
    visual: { dorsalColor: 0xf8fafc, dorsalEmissive: 0x2563eb, dorsalEmissiveIntensity: 0.38, scalePlateColor: 0xf59e0b, bellyColor: 0xffffff, crestColor: 0x60a5fa, crestEmissiveIntensity: 1.08, eyeColor: 0xfacc15, metalness: 0.68, roughness: 0.16, clearcoat: 0.94, opacity: 1, patternStyle: 'ROYAL_FILIGREE', bodyModelStyle: 'ARMOR_CARAPACE' },
  },

  // --- MÍTICA (+7 skins => total >= 10 MÍTICAS) ---
  {
    id: 'abyssal_crystal_emperor',
    name: 'Soberana do Abismo Cristalino',
    description: 'Estrutura translúcida abissal com espinhos de quartzo ultravioleta.',
    rarity: 'MITICA',
    price: 0,
    unlockLevel: 5,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance o Abismo Cristalino',
    unlockTrigger: { biomeId: 'crystalline_abyss' },
    visual: { dorsalColor: 0x0f172a, dorsalEmissive: 0x7c3aed, dorsalEmissiveIntensity: 0.66, scalePlateColor: 0x2e1065, bellyColor: 0x67e8f9, crestColor: 0x22d3ee, crestEmissiveIntensity: 1.32, eyeColor: 0xf0abfc, metalness: 0.34, roughness: 0.1, clearcoat: 1.0, opacity: 0.88, patternStyle: 'FROST_FACETS', bodyModelStyle: 'CRYSTAL_FACET' },
  },
  {
    id: 'celestial_garden_seraph',
    name: 'Serafim do Jardim Celestial',
    description: 'Ouro solar e filigranas vivas translúcidas das alturas sagradas.',
    rarity: 'MITICA',
    price: 0,
    unlockLevel: 6,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance o Jardim Celestial',
    unlockTrigger: { biomeId: 'celestial_garden' },
    visual: { dorsalColor: 0xfef3c7, dorsalEmissive: 0xd97706, dorsalEmissiveIntensity: 0.48, scalePlateColor: 0xb45309, bellyColor: 0xffffff, crestColor: 0x38bdf8, crestEmissiveIntensity: 1.24, eyeColor: 0xfef08a, metalness: 0.72, roughness: 0.12, clearcoat: 0.98, opacity: 1, patternStyle: 'ROYAL_FILIGREE', bodyModelStyle: 'ANCESTRAL_SCALE' },
  },
  {
    id: 'firmament_titan',
    name: 'Titã do Firmamento',
    description: 'Escultura monolítica flutuante das Ruínas do Firmamento.',
    rarity: 'MITICA',
    price: 0,
    unlockLevel: 7,
    unlockMethod: 'BIOME',
    unlockRequirementText: 'Alcance as Ruínas do Firmamento',
    unlockTrigger: { biomeId: 'firmament_ruins' },
    visual: { dorsalColor: 0x1e1b4b, dorsalEmissive: 0x06b6d4, dorsalEmissiveIntensity: 0.62, scalePlateColor: 0xfde68a, bellyColor: 0xe0f2fe, crestColor: 0x67e8f9, crestEmissiveIntensity: 1.34, eyeColor: 0xfef08a, metalness: 0.78, roughness: 0.14, clearcoat: 0.96, opacity: 1, patternStyle: 'COSMIC_STARS', bodyModelStyle: 'DRAGON_CREST' },
  },
  {
    id: 'sky_predator_bane',
    name: 'Nêmesis da Águia',
    description: 'Armadura alada forjada após sobreviver a múltiplos ataques da Águia Predadora.',
    rarity: 'MITICA',
    price: 0,
    unlockLevel: 5,
    unlockMethod: 'EVENT',
    unlockRequirementText: 'Escape da Águia Predadora 3 vezes',
    unlockTrigger: { minEagleEscaped: 3 },
    visual: { dorsalColor: 0x451a03, dorsalEmissive: 0xf59e0b, dorsalEmissiveIntensity: 0.56, scalePlateColor: 0x18181b, bellyColor: 0xfef3c7, crestColor: 0xfde047, crestEmissiveIntensity: 1.3, eyeColor: 0x22d3ee, metalness: 0.76, roughness: 0.18, clearcoat: 0.88, opacity: 1, patternStyle: 'DRACONIC_ARMOR', bodyModelStyle: 'ARMOR_CARAPACE' },
  },
  {
    id: 'vortex_sovereign',
    name: 'Soberana do Vórtice',
    description: 'Núcleo bioluminescente translúcido sustentado por anéis de energia pura.',
    rarity: 'MITICA',
    price: 0,
    unlockLevel: 6,
    unlockMethod: 'MASTERY',
    unlockRequirementText: 'Alcance 3.200m em uma corrida',
    unlockTrigger: { minDistance: 3200 },
    visual: { dorsalColor: 0x0d9488, dorsalEmissive: 0x3b82f6, dorsalEmissiveIntensity: 0.64, scalePlateColor: 0x0f172a, bellyColor: 0xccfbf1, crestColor: 0x38bdf8, crestEmissiveIntensity: 1.35, eyeColor: 0xffffff, metalness: 0.42, roughness: 0.12, clearcoat: 0.98, opacity: 0.84, patternStyle: 'AURORA_WAVES', bodyModelStyle: 'BIO_TRANSLUCENT' },
  },
  {
    id: 'pyroclast_god',
    name: 'Deus Piroclástico',
    description: 'Magma vivo coroado por placas de obsidiana e chifres flamejantes.',
    rarity: 'MITICA',
    price: 0,
    unlockLevel: 6,
    unlockMethod: 'ACHIEVEMENT',
    unlockRequirementText: 'Desvie de 12 adversários frontais',
    unlockTrigger: { minFrontalDodged: 12 },
    visual: { dorsalColor: 0x09090b, dorsalEmissive: 0xea580c, dorsalEmissiveIntensity: 0.82, scalePlateColor: 0x7f1d1d, bellyColor: 0xfef08a, crestColor: 0xfb923c, crestEmissiveIntensity: 1.38, eyeColor: 0xffffff, metalness: 0.46, roughness: 0.24, clearcoat: 0.66, opacity: 1, patternStyle: 'MAGMA_VEINS', bodyModelStyle: 'MAGMA_CORE' },
  },
  {
    id: 'omega_holo_wyrm',
    name: 'Wyrm Holográfica Ômega',
    description: 'Estrutura quântica de circuitos projetados para velocidade máxima.',
    rarity: 'MITICA',
    price: 0,
    unlockLevel: 8,
    unlockMethod: 'LEVEL',
    unlockRequirementText: 'Alcance o Nível 8',
    unlockTrigger: { level: 8 },
    visual: { dorsalColor: 0x020617, dorsalEmissive: 0x6366f1, dorsalEmissiveIntensity: 0.72, scalePlateColor: 0x1e1b4b, bellyColor: 0xc7d2fe, crestColor: 0x22d3ee, crestEmissiveIntensity: 1.4, eyeColor: 0xf472b6, metalness: 0.78, roughness: 0.12, clearcoat: 0.96, opacity: 0.92, patternStyle: 'CIRCUITS', bodyModelStyle: 'HOLO_CIRCUIT' },
  },

  // --- ESPECIAL — LINHA NEON & EDIÇÕES ESPECIAIS (12 skins => >= 10 ESPECIAIS) ---
  {
    id: 'neon_pulse_cyan',
    name: 'Pulso Neon Ciano',
    description: 'Linha Neon exclusiva: corpo escuro de carbono com trilhos laterais e espinha ciano pulsante.',
    rarity: 'ESPECIAL',
    price: 480,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (480 Cristais)',
    visual: { dorsalColor: 0x030712, dorsalEmissive: 0x0891b2, dorsalEmissiveIntensity: 0.72, scalePlateColor: 0x0f172a, bellyColor: 0x67e8f9, crestColor: 0x22d3ee, crestEmissiveIntensity: 1.45, eyeColor: 0xffffff, metalness: 0.74, roughness: 0.14, clearcoat: 0.95, opacity: 1, patternStyle: 'CIRCUITS', bodyModelStyle: 'NEON_PULSE', isNeonLine: true },
  },
  {
    id: 'neon_crimson_blade',
    name: 'Neon Lâmina Carmesim',
    description: 'Linha Neon: chassi grafite cortado por filetes rubi de altíssimo contraste.',
    rarity: 'ESPECIAL',
    price: 510,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (510 Cristais)',
    visual: { dorsalColor: 0x09090b, dorsalEmissive: 0xe11d48, dorsalEmissiveIntensity: 0.74, scalePlateColor: 0x18181b, bellyColor: 0xfda4af, crestColor: 0xf43f5e, crestEmissiveIntensity: 1.48, eyeColor: 0xfef08a, metalness: 0.72, roughness: 0.16, clearcoat: 0.92, opacity: 1, patternStyle: 'CIRCUITS', bodyModelStyle: 'NEON_PULSE', isNeonLine: true },
  },
  {
    id: 'neon_violet_synth',
    name: 'Neon Sintético Violeta',
    description: 'Linha Neon: contornos ultravioleta energizados que brilham em cada curva.',
    rarity: 'ESPECIAL',
    price: 520,
    unlockLevel: 3,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (520 Cristais)',
    visual: { dorsalColor: 0x090514, dorsalEmissive: 0x7c3aed, dorsalEmissiveIntensity: 0.76, scalePlateColor: 0x1e1b4b, bellyColor: 0xe9d5ff, crestColor: 0xc084fc, crestEmissiveIntensity: 1.48, eyeColor: 0x22d3ee, metalness: 0.68, roughness: 0.14, clearcoat: 0.96, opacity: 1, patternStyle: 'VOID_RUNES', bodyModelStyle: 'NEON_PULSE', isNeonLine: true },
  },
  {
    id: 'neon_solar_gold',
    name: 'Neon Ouro Solar',
    description: 'Linha Neon: trilhos dourados radiantes sobre armadura preta anodizada.',
    rarity: 'ESPECIAL',
    price: 0,
    unlockLevel: 3,
    unlockMethod: 'MISSION',
    unlockRequirementText: 'Conclua 10 missões',
    unlockTrigger: { minMissions: 10 },
    visual: { dorsalColor: 0x0c0a09, dorsalEmissive: 0xd97706, dorsalEmissiveIntensity: 0.7, scalePlateColor: 0x1c1917, bellyColor: 0xfef08a, crestColor: 0xfacc15, crestEmissiveIntensity: 1.45, eyeColor: 0xffffff, metalness: 0.8, roughness: 0.15, clearcoat: 0.95, opacity: 1, patternStyle: 'CIRCUITS', bodyModelStyle: 'NEON_PULSE', isNeonLine: true },
  },
  {
    id: 'neon_acid_volt',
    name: 'Neon Volt Ácido',
    description: 'Linha Neon: descarga verde-lima de alta tensão nas costelas laterais.',
    rarity: 'ESPECIAL',
    price: 530,
    unlockLevel: 3,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (530 Cristais)',
    visual: { dorsalColor: 0x030a04, dorsalEmissive: 0x65a30d, dorsalEmissiveIntensity: 0.74, scalePlateColor: 0x052e16, bellyColor: 0xd9f99d, crestColor: 0xa3e635, crestEmissiveIntensity: 1.48, eyeColor: 0xfacc15, metalness: 0.66, roughness: 0.16, clearcoat: 0.92, opacity: 1, patternStyle: 'THUNDER_BOLTS', bodyModelStyle: 'NEON_PULSE', isNeonLine: true },
  },
  {
    id: 'neon_magenta_prism',
    name: 'Neon Prisma Magenta',
    description: 'Linha Neon: aros holográficos magenta e ciano ao redor do tronco.',
    rarity: 'ESPECIAL',
    price: 0,
    unlockLevel: 3,
    unlockMethod: 'ACHIEVEMENT',
    unlockRequirementText: 'Alcance 1.800m em uma corrida',
    unlockTrigger: { minDistance: 1800 },
    visual: { dorsalColor: 0x0f0720, dorsalEmissive: 0xdb2777, dorsalEmissiveIntensity: 0.78, scalePlateColor: 0x1e1b4b, bellyColor: 0xfbcfe8, crestColor: 0xf472b6, crestEmissiveIntensity: 1.5, eyeColor: 0x67e8f9, metalness: 0.64, roughness: 0.12, clearcoat: 0.98, opacity: 0.95, patternStyle: 'CIRCUITS', bodyModelStyle: 'HOLO_CIRCUIT', isNeonLine: true },
  },
  {
    id: 'neon_phantom_ice',
    name: 'Neon Gelo Espectral',
    description: 'Linha Neon: núcleo translúcido azul-ártico com filetes fotônicos.',
    rarity: 'ESPECIAL',
    price: 550,
    unlockLevel: 4,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (550 Cristais)',
    visual: { dorsalColor: 0x082f49, dorsalEmissive: 0x0284c7, dorsalEmissiveIntensity: 0.68, scalePlateColor: 0x0f172a, bellyColor: 0xe0f2fe, crestColor: 0x38bdf8, crestEmissiveIntensity: 1.42, eyeColor: 0xffffff, metalness: 0.42, roughness: 0.12, clearcoat: 0.98, opacity: 0.86, patternStyle: 'FROST_FACETS', bodyModelStyle: 'BIO_TRANSLUCENT', isNeonLine: true },
  },
  {
    id: 'neon_jade_flux',
    name: 'Neon Fluxo Jade',
    description: 'Linha Neon: geometria cibernética jade em homenagem às Florestas Neon.',
    rarity: 'ESPECIAL',
    price: 0,
    unlockLevel: 4,
    unlockMethod: 'LEVEL',
    unlockRequirementText: 'Alcance o Nível 4',
    unlockTrigger: { level: 4 },
    visual: { dorsalColor: 0x022c22, dorsalEmissive: 0x10b981, dorsalEmissiveIntensity: 0.72, scalePlateColor: 0x064e3b, bellyColor: 0xa7f3d0, crestColor: 0x2dd4bf, crestEmissiveIntensity: 1.44, eyeColor: 0xfef08a, metalness: 0.62, roughness: 0.14, clearcoat: 0.95, opacity: 1, patternStyle: 'CIRCUITS', bodyModelStyle: 'NEON_PULSE', isNeonLine: true },
  },
  {
    id: 'festival_aurora',
    name: 'Aurora Comemorativa',
    description: 'Edição especial iridescente com cristais laterais multifacetados.',
    rarity: 'ESPECIAL',
    price: 580,
    unlockLevel: 3,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (580 Cristais)',
    visual: { dorsalColor: 0x14b8a6, dorsalEmissive: 0x8b5cf6, dorsalEmissiveIntensity: 0.54, scalePlateColor: 0x0f766e, bellyColor: 0xf0fdfa, crestColor: 0xf472b6, crestEmissiveIntensity: 1.2, eyeColor: 0xfef08a, metalness: 0.36, roughness: 0.14, clearcoat: 0.96, opacity: 0.92, patternStyle: 'AURORA_WAVES', bodyModelStyle: 'CRYSTAL_FACET' },
  },
  {
    id: 'sky_interceptor',
    name: 'Interceptadora Real',
    description: 'Edição especial aerodinâmica concedida aos que desafiam a Águia Predadora.',
    rarity: 'ESPECIAL',
    price: 0,
    unlockLevel: 3,
    unlockMethod: 'EVENT',
    unlockRequirementText: 'Escape de 2 perseguições',
    unlockTrigger: { minChasesEscaped: 2 },
    visual: { dorsalColor: 0x1e293b, dorsalEmissive: 0x0ea5e9, dorsalEmissiveIntensity: 0.56, scalePlateColor: 0xf59e0b, bellyColor: 0xf8fafc, crestColor: 0x38bdf8, crestEmissiveIntensity: 1.28, eyeColor: 0xfde047, metalness: 0.78, roughness: 0.18, clearcoat: 0.9, opacity: 1, patternStyle: 'ROYAL_FILIGREE', bodyModelStyle: 'ARMOR_CARAPACE' },
  },
  {
    id: 'obsidian_prism_sp',
    name: 'Obsidiana Prismática',
    description: 'Edição especial em vidro negro lapidado com núcleo âmbar.',
    rarity: 'ESPECIAL',
    price: 590,
    unlockLevel: 4,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina (590 Cristais)',
    visual: { dorsalColor: 0x09090b, dorsalEmissive: 0xb45309, dorsalEmissiveIntensity: 0.52, scalePlateColor: 0x18181b, bellyColor: 0xfde68a, crestColor: 0xf59e0b, crestEmissiveIntensity: 1.26, eyeColor: 0x22d3ee, metalness: 0.72, roughness: 0.1, clearcoat: 1.0, opacity: 1, patternStyle: 'OBSIDIAN_SHARDS', bodyModelStyle: 'CRYSTAL_FACET' },
  },
  {
    id: 'neon_overlord',
    name: 'Neon Soberana',
    description: 'Ápice da Linha Neon com duplo anel holográfico e crista luminosa intensa.',
    rarity: 'ESPECIAL',
    price: 0,
    unlockLevel: 5,
    unlockMethod: 'MASTERY',
    unlockRequirementText: 'Conclua 16 missões',
    unlockTrigger: { minMissions: 16 },
    visual: { dorsalColor: 0x020617, dorsalEmissive: 0x06b6d4, dorsalEmissiveIntensity: 0.8, scalePlateColor: 0x1e1b4b, bellyColor: 0xffffff, crestColor: 0x22d3ee, crestEmissiveIntensity: 1.55, eyeColor: 0xfef08a, metalness: 0.84, roughness: 0.1, clearcoat: 1.0, opacity: 1, patternStyle: 'CIRCUITS', bodyModelStyle: 'NEON_PULSE', isNeonLine: true },
  },

  // --- SECRETA (+8 skins => total >= 10 SECRETAS exclusivas + 13 Personagens Secretos) ---
  {
    id: 'secret_rune_keeper',
    name: 'Guardiã das Runas Ocultas',
    description: 'Relíquia secreta gravada com glifos indecifráveis de antigas expedições.',
    rarity: 'SECRETA',
    price: 0,
    unlockLevel: 2,
    unlockMethod: 'SECRET_WORD',
    unlockRequirementText: 'Desbloqueie 1 Personagem Secreto',
    unlockTrigger: { minSecretWords: 1 },
    visual: { dorsalColor: 0x1c1917, dorsalEmissive: 0x0f766e, dorsalEmissiveIntensity: 0.62, scalePlateColor: 0x44403c, bellyColor: 0x99f6e4, crestColor: 0x2dd4bf, crestEmissiveIntensity: 1.25, eyeColor: 0xfef08a, metalness: 0.56, roughness: 0.28, clearcoat: 0.82, opacity: 1, patternStyle: 'VOID_RUNES', bodyModelStyle: 'ANCESTRAL_SCALE' },
  },
  {
    id: 'secret_neon_ghost',
    name: 'Neon Fantasma Zero',
    description: 'Protótipo secreto da Linha Neon que atravessa a noite em translucidez ciano.',
    rarity: 'SECRETA',
    price: 0,
    unlockLevel: 4,
    unlockMethod: 'SECRET_WORD',
    unlockRequirementText: 'Desbloqueie 3 Personagens Secretos',
    unlockTrigger: { minSecretWords: 3 },
    visual: { dorsalColor: 0x0f172a, dorsalEmissive: 0x22d3ee, dorsalEmissiveIntensity: 0.78, scalePlateColor: 0x164e63, bellyColor: 0xecfeff, crestColor: 0x67e8f9, crestEmissiveIntensity: 1.5, eyeColor: 0xffffff, metalness: 0.35, roughness: 0.1, clearcoat: 1.0, opacity: 0.78, patternStyle: 'CIRCUITS', bodyModelStyle: 'NEON_PULSE', isNeonLine: true },
  },
  {
    id: 'secret_abyss_wyrm',
    name: 'Serpente do Véu Abissal',
    description: 'Criatura secreta moldada em cristal escuro e sombras líquidas.',
    rarity: 'SECRETA',
    price: 0,
    unlockLevel: 5,
    unlockMethod: 'SECRET_WORD',
    unlockRequirementText: 'Desbloqueie 5 Personagens Secretos',
    unlockTrigger: { minSecretWords: 5 },
    visual: { dorsalColor: 0x09051a, dorsalEmissive: 0x6d28d9, dorsalEmissiveIntensity: 0.75, scalePlateColor: 0x2e1065, bellyColor: 0xddd6fe, crestColor: 0xe879f9, crestEmissiveIntensity: 1.38, eyeColor: 0x22d3ee, metalness: 0.44, roughness: 0.14, clearcoat: 0.96, opacity: 0.86, patternStyle: 'FROST_FACETS', bodyModelStyle: 'CRYSTAL_FACET' },
  },
  {
    id: 'secret_solar_cipher',
    name: 'Cifra Solar Dourada',
    description: 'Relíquia secreta forjada em ouro celestial e fogo estelar.',
    rarity: 'SECRETA',
    price: 0,
    unlockLevel: 6,
    unlockMethod: 'SECRET_WORD',
    unlockRequirementText: 'Desbloqueie 7 Personagens Secretos',
    unlockTrigger: { minSecretWords: 7 },
    visual: { dorsalColor: 0x78350f, dorsalEmissive: 0xf59e0b, dorsalEmissiveIntensity: 0.65, scalePlateColor: 0x451a03, bellyColor: 0xfef9c3, crestColor: 0xfde047, crestEmissiveIntensity: 1.38, eyeColor: 0xffffff, metalness: 0.88, roughness: 0.14, clearcoat: 0.95, opacity: 1, patternStyle: 'ROYAL_FILIGREE', bodyModelStyle: 'DRAGON_CREST' },
  },
  {
    id: 'secret_eagle_sovereign',
    name: 'Pluma Negra Secreta',
    description: 'Troféu clandestino conquistado por quem sobrevive aos mergulhos da Águia.',
    rarity: 'SECRETA',
    price: 0,
    unlockLevel: 5,
    unlockMethod: 'EVENT',
    unlockRequirementText: 'Escape da Águia Predadora 5 vezes',
    unlockTrigger: { minEagleEscaped: 5 },
    visual: { dorsalColor: 0x1c1917, dorsalEmissive: 0x92400e, dorsalEmissiveIntensity: 0.54, scalePlateColor: 0x09090b, bellyColor: 0xfef3c7, crestColor: 0xfbbf24, crestEmissiveIntensity: 1.32, eyeColor: 0xfacc15, metalness: 0.64, roughness: 0.2, clearcoat: 0.88, opacity: 1, patternStyle: 'OBSIDIAN_SHARDS', bodyModelStyle: 'ARMOR_CARAPACE' },
  },
  {
    id: 'secret_magma_core_x',
    name: 'Núcleo Rubro Oculto',
    description: 'Fenda vulcânica secreta descoberta apenas após longas jornadas sem descanso.',
    rarity: 'SECRETA',
    price: 0,
    unlockLevel: 7,
    unlockMethod: 'MASTERY',
    unlockRequirementText: 'Alcance 5.000m em uma corrida',
    unlockTrigger: { minDistance: 5000 },
    visual: { dorsalColor: 0x09090b, dorsalEmissive: 0xf43f5e, dorsalEmissiveIntensity: 0.82, scalePlateColor: 0x450a0a, bellyColor: 0xfecdd3, crestColor: 0xf97316, crestEmissiveIntensity: 1.45, eyeColor: 0xfef08a, metalness: 0.52, roughness: 0.22, clearcoat: 0.82, opacity: 1, patternStyle: 'MAGMA_VEINS', bodyModelStyle: 'MAGMA_CORE' },
  },
  {
    id: 'secret_frost_monolith',
    name: 'Monólito Ártico Secreto',
    description: 'Cristalização ancestral encontrada além dos limites do Reino Glacial.',
    rarity: 'SECRETA',
    price: 0,
    unlockLevel: 7,
    unlockMethod: 'ACHIEVEMENT',
    unlockRequirementText: 'Desvie de 20 adversários frontais',
    unlockTrigger: { minFrontalDodged: 20 },
    visual: { dorsalColor: 0x0c4a6e, dorsalEmissive: 0x38bdf8, dorsalEmissiveIntensity: 0.68, scalePlateColor: 0xe0f2fe, bellyColor: 0xffffff, crestColor: 0x7dd3fc, crestEmissiveIntensity: 1.36, eyeColor: 0xffffff, metalness: 0.32, roughness: 0.08, clearcoat: 1.0, opacity: 0.88, patternStyle: 'FROST_FACETS', bodyModelStyle: 'FROST_SPIRE' },
  },
  {
    id: 'secret_quantum_matrix',
    name: 'Matriz Quântica Secreta',
    description: 'Entidade secreta de circuitos flutuantes desbloqueada pela maestria absoluta.',
    rarity: 'SECRETA',
    price: 0,
    unlockLevel: 9,
    unlockMethod: 'MASTERY',
    unlockRequirementText: 'Conclua 30 missões',
    unlockTrigger: { minMissions: 30 },
    visual: { dorsalColor: 0x020617, dorsalEmissive: 0x10b981, dorsalEmissiveIntensity: 0.78, scalePlateColor: 0x0f172a, bellyColor: 0x6ee7b7, crestColor: 0x22d3ee, crestEmissiveIntensity: 1.48, eyeColor: 0xffffff, metalness: 0.84, roughness: 0.1, clearcoat: 1.0, opacity: 0.94, patternStyle: 'CIRCUITS', bodyModelStyle: 'HOLO_CIRCUIT', isNeonLine: true },
  },

  // --- 12+ NOVAS COBRAS ESPECIAIS INTEGRADAS A LETRAS, GLIFOS E RUNAS ---
  {
    id: 'runa_alfabetica',
    name: 'Runa Alfabética',
    description: 'Escamas escuras de obsidiana azulada gravadas com letras arcanas cintilantes.',
    rarity: 'RARA',
    price: 285,
    unlockLevel: 1,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina',
    visual: { dorsalColor: 0x1e293b, dorsalEmissive: 0x0e7490, dorsalEmissiveIntensity: 0.52, scalePlateColor: 0x0f172a, bellyColor: 0xa5f3fc, crestColor: 0x38bdf8, crestEmissiveIntensity: 1.12, eyeColor: 0xfef08a, metalness: 0.45, roughness: 0.28, clearcoat: 0.72, opacity: 1, patternStyle: 'RUNIC_GLYPHS', bodyModelStyle: 'GLYPH_RUNES' },
  },
  {
    id: 'escriba_neon',
    name: 'Escriba Neon',
    description: 'Tipografia luminosa ciano-esmeralda gravada sobre carapaça sintética escura.',
    rarity: 'RARA',
    price: 300,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina',
    visual: { dorsalColor: 0x041218, dorsalEmissive: 0x059669, dorsalEmissiveIntensity: 0.58, scalePlateColor: 0x064e3b, bellyColor: 0xa7f3d0, crestColor: 0x2dd4bf, crestEmissiveIntensity: 1.24, eyeColor: 0xffffff, metalness: 0.62, roughness: 0.2, clearcoat: 0.85, opacity: 1, patternStyle: 'ALPHABET_MATRIX', bodyModelStyle: 'GLYPH_RUNES', isNeonLine: true },
  },
  {
    id: 'sigilo_solar',
    name: 'Sigilo Solar',
    description: 'Letras douradas antigas esculpidas em placas de bronze e âmbar luminoso.',
    rarity: 'RARA',
    price: 310,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina',
    visual: { dorsalColor: 0x78350f, dorsalEmissive: 0xd97706, dorsalEmissiveIntensity: 0.44, scalePlateColor: 0x451a03, bellyColor: 0xfef3c7, crestColor: 0xfacc15, crestEmissiveIntensity: 1.05, eyeColor: 0x22d3ee, metalness: 0.74, roughness: 0.24, clearcoat: 0.68, opacity: 1, patternStyle: 'ARCANE_SCRIPT', bodyModelStyle: 'LETTER_PRISM' },
  },
  {
    id: 'codigo_prismatico',
    name: 'Código Prismático',
    description: 'Prismas translúcidos que projetam caracteres luminosos ao longo de toda a coluna.',
    rarity: 'EPICA',
    price: 440,
    unlockLevel: 2,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina',
    visual: { dorsalColor: 0x1e1b4b, dorsalEmissive: 0x0891b2, dorsalEmissiveIntensity: 0.6, scalePlateColor: 0x312e81, bellyColor: 0xe0f2fe, crestColor: 0xe879f9, crestEmissiveIntensity: 1.25, eyeColor: 0x67e8f9, metalness: 0.38, roughness: 0.14, clearcoat: 0.96, opacity: 0.9, patternStyle: 'HOLO_RUNES', bodyModelStyle: 'LETTER_PRISM' },
  },
  {
    id: 'matriz_alfanumerica',
    name: 'Matriz Alfanumérica',
    description: 'Fluxo verde-neon de códigos e caracteres vivos em alta frequência.',
    rarity: 'EPICA',
    price: 455,
    unlockLevel: 3,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina',
    visual: { dorsalColor: 0x02120c, dorsalEmissive: 0x10b981, dorsalEmissiveIntensity: 0.68, scalePlateColor: 0x052e16, bellyColor: 0x6ee7b7, crestColor: 0x34d399, crestEmissiveIntensity: 1.32, eyeColor: 0xfef08a, metalness: 0.66, roughness: 0.18, clearcoat: 0.88, opacity: 1, patternStyle: 'ALPHABET_MATRIX', bodyModelStyle: 'HOLO_CIRCUIT', isNeonLine: true },
  },
  {
    id: 'grimorio_escarlate',
    name: 'Grimório Escarlate',
    description: 'Encadernação dracônica rubi percorrida por versos rúnicos flamejantes.',
    rarity: 'EPICA',
    price: 465,
    unlockLevel: 3,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina',
    visual: { dorsalColor: 0x450a0a, dorsalEmissive: 0xdc2626, dorsalEmissiveIntensity: 0.54, scalePlateColor: 0x1c1917, bellyColor: 0xfed7aa, crestColor: 0xf97316, crestEmissiveIntensity: 1.18, eyeColor: 0xfde047, metalness: 0.48, roughness: 0.28, clearcoat: 0.7, opacity: 1, patternStyle: 'ARCANE_SCRIPT', bodyModelStyle: 'GLYPH_RUNES' },
  },
  {
    id: 'oraculo_dos_glifos',
    name: 'Oráculo dos Glifos',
    description: 'Glifos orbitais em safira e ouro que brilham com a velocidade da serpente.',
    rarity: 'LENDARIA',
    price: 650,
    unlockLevel: 4,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina',
    visual: { dorsalColor: 0x0f172a, dorsalEmissive: 0x2563eb, dorsalEmissiveIntensity: 0.64, scalePlateColor: 0x1e3a8a, bellyColor: 0xfde68a, crestColor: 0xfbbf24, crestEmissiveIntensity: 1.28, eyeColor: 0x67e8f9, metalness: 0.7, roughness: 0.16, clearcoat: 0.94, opacity: 1, patternStyle: 'RUNIC_GLYPHS', bodyModelStyle: 'GLYPH_RUNES' },
  },
  {
    id: 'serpente_codex',
    name: 'Serpente Códex',
    description: 'Relíquia ancestral gravada com tábuas prismáticas de sabedoria antiga.',
    rarity: 'LENDARIA',
    price: 0,
    unlockLevel: 4,
    unlockMethod: 'MISSION',
    unlockRequirementText: 'Conclua 14 missões',
    unlockTrigger: { minMissions: 14 },
    visual: { dorsalColor: 0x292524, dorsalEmissive: 0x0d9488, dorsalEmissiveIntensity: 0.56, scalePlateColor: 0x78350f, bellyColor: 0xfef3c7, crestColor: 0x2dd4bf, crestEmissiveIntensity: 1.22, eyeColor: 0xfacc15, metalness: 0.62, roughness: 0.24, clearcoat: 0.82, opacity: 1, patternStyle: 'ARCANE_SCRIPT', bodyModelStyle: 'LETTER_PRISM' },
  },
  {
    id: 'cripto_hidra',
    name: 'Cripto-Hidra Holográfica',
    description: 'Runas holográficas flutuantes sincronizadas em dupla frequência ultravioleta.',
    rarity: 'LENDARIA',
    price: 690,
    unlockLevel: 4,
    unlockMethod: 'PURCHASE',
    unlockRequirementText: 'Compra na oficina',
    visual: { dorsalColor: 0x090514, dorsalEmissive: 0x7c3aed, dorsalEmissiveIntensity: 0.72, scalePlateColor: 0x3b0764, bellyColor: 0xf3e8ff, crestColor: 0x22d3ee, crestEmissiveIntensity: 1.38, eyeColor: 0xf472b6, metalness: 0.58, roughness: 0.14, clearcoat: 0.96, opacity: 0.94, patternStyle: 'HOLO_RUNES', bodyModelStyle: 'LETTER_PRISM', isNeonLine: true },
  },
  {
    id: 'imperatriz_dos_sigilos',
    name: 'Imperatriz dos Sigilos',
    description: 'Escultura mítica em marfim e platina ornamentada com letras celestiais vivas.',
    rarity: 'MITICA',
    price: 0,
    unlockLevel: 6,
    unlockMethod: 'MASTERY',
    unlockRequirementText: 'Alcance 3.600m em uma corrida',
    unlockTrigger: { minDistance: 3600 },
    visual: { dorsalColor: 0xf8fafc, dorsalEmissive: 0x0284c7, dorsalEmissiveIntensity: 0.52, scalePlateColor: 0xd97706, bellyColor: 0xffffff, crestColor: 0x38bdf8, crestEmissiveIntensity: 1.34, eyeColor: 0xfef08a, metalness: 0.8, roughness: 0.12, clearcoat: 0.98, opacity: 1, patternStyle: 'RUNIC_GLYPHS', bodyModelStyle: 'GLYPH_RUNES' },
  },
  {
    id: 'quimera_criptica',
    name: 'Quimera Críptica',
    description: 'Placas negras espelhadas cortadas por matriz de caracteres quânticos.',
    rarity: 'MITICA',
    price: 0,
    unlockLevel: 7,
    unlockMethod: 'ACHIEVEMENT',
    unlockRequirementText: 'Desvie de 16 adversários frontais',
    unlockTrigger: { minFrontalDodged: 16 },
    visual: { dorsalColor: 0x030712, dorsalEmissive: 0xe11d48, dorsalEmissiveIntensity: 0.7, scalePlateColor: 0x18181b, bellyColor: 0xfecdd3, crestColor: 0xf43f5e, crestEmissiveIntensity: 1.4, eyeColor: 0x67e8f9, metalness: 0.76, roughness: 0.14, clearcoat: 0.96, opacity: 1, patternStyle: 'ALPHABET_MATRIX', bodyModelStyle: 'LETTER_PRISM', isNeonLine: true },
  },
  {
    id: 'secreta_alfabeto_primordial',
    name: 'Alfabeto Primordial',
    description: 'Entidade secreta que concentra o alfabeto rúnico inteiro em prismas dourados.',
    rarity: 'SECRETA',
    price: 0,
    unlockLevel: 6,
    unlockMethod: 'SECRET_WORD',
    unlockRequirementText: 'Desbloqueie 4 Personagens Secretos',
    unlockTrigger: { minSecretWords: 4 },
    visual: { dorsalColor: 0x0f172a, dorsalEmissive: 0xd97706, dorsalEmissiveIntensity: 0.74, scalePlateColor: 0x451a03, bellyColor: 0xfef9c3, crestColor: 0xfde047, crestEmissiveIntensity: 1.45, eyeColor: 0xffffff, metalness: 0.84, roughness: 0.12, clearcoat: 1.0, opacity: 1, patternStyle: 'ARCANE_SCRIPT', bodyModelStyle: 'LETTER_PRISM' },
  },
  {
    id: 'secreta_biblia_runica',
    name: 'Códice Secreto das Runas',
    description: 'Relíquia secreta holográfica forjada por quem domina as palavras ocultas.',
    rarity: 'SECRETA',
    price: 0,
    unlockLevel: 8,
    unlockMethod: 'SECRET_WORD',
    unlockRequirementText: 'Desbloqueie 6 Personagens Secretos',
    unlockTrigger: { minSecretWords: 6 },
    visual: { dorsalColor: 0x040714, dorsalEmissive: 0x22d3ee, dorsalEmissiveIntensity: 0.82, scalePlateColor: 0x1e1b4b, bellyColor: 0xecfeff, crestColor: 0x67e8f9, crestEmissiveIntensity: 1.52, eyeColor: 0xfef08a, metalness: 0.86, roughness: 0.08, clearcoat: 1.0, opacity: 0.95, patternStyle: 'HOLO_RUNES', bodyModelStyle: 'GLYPH_RUNES', isNeonLine: true },
  },
];

export const BODY_SKIN_CATALOG: readonly BodySkinSpec[] = RAW_BODY_SKIN_CATALOG.map((skin, idx) => {
  if (skin.rarity === 'SECRETA' || skin.unlockMethod !== 'PURCHASE' || skin.price <= 0) {
    return skin.rarity === 'SECRETA' && skin.price !== 0 ? { ...skin, price: 0 } : skin;
  }
  const basePrice = ECONOMY_BALANCE.skinPriceByRarity[skin.rarity];
  const price = basePrice + (idx % 4) * 15;
  return {
    ...skin,
    price,
    unlockRequirementText: `Compra na oficina (${price} Cristais)`,
  };
});

export type HatGeometryStyle =
  | 'NONE'
  | 'CROWN'
  | 'MEDIEVAL_HELMET'
  | 'EXPLORER_HAT'
  | 'WIZARD_HAT'
  | 'TECH_HELMET'
  | 'BANDANA'
  | 'WARRIOR_HELM'
  | 'PIRATE_HAT'
  | 'ANCIENT_MASK'
  | 'CRYSTAL_HELM'
  | 'DECO_HORNS'
  | 'CYBER_GOGGLES'
  | 'TIARA'
  | 'HOOD'
  | 'ADVENTURER_HAT'
  | 'SHADOW_CROWN'
  | 'VOLCANIC_HELM'
  | 'DRAGON_MASK'
  | 'LUMINOUS_HALO'
  | 'MECH_HELMET'
  | 'ABYSSAL_CREST'
  | 'CELESTIAL_DIADEM'
  | 'TEMPLE_MITER'
  | 'SAMURAI_KABUTO'
  | 'FROST_CIRCLET'
  | 'ASTRO_VISOR'
  | 'FEATHER_PLUME'
  | 'PHARAOH_NEMES'
  | 'CHAOS_SPIKES'
  | 'INFINITY_RINGS';

export interface HatSpec {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly style: HatGeometryStyle;
  readonly rarity: SkinRarity;
  readonly price: number;
  readonly unlockMethod: UnlockMethod;
  readonly unlockRequirementText: string;
  readonly unlockTrigger?: {
    readonly level?: number;
    readonly minMissions?: number;
    readonly minChasesEscaped?: number;
    readonly minFrontalDodged?: number;
  };
  readonly primaryColor: number;
  readonly accentColor: number;
}

const RAW_HAT_CATALOG: readonly HatSpec[] = [
  { id: 'none', name: 'Sem Chapéu', description: 'Cabeça livre exibindo apenas a forma natural da serpente.', style: 'NONE', rarity: 'COMUM', price: 0, unlockMethod: 'PURCHASE', unlockRequirementText: 'Padrão', primaryColor: 0x64748b, accentColor: 0x94a3b8 },
  { id: 'explorer_hat', name: 'Chapéu de Explorador', description: 'Aba larga resistente para expedições nas ruínas.', style: 'EXPLORER_HAT', rarity: 'COMUM', price: 85, unlockMethod: 'PURCHASE', unlockRequirementText: '85 Cristais', primaryColor: 0x92400e, accentColor: 0xf59e0b },
  { id: 'bandana', name: 'Bandana Tática', description: 'Faixa tática com pontas esvoaçantes na nuca.', style: 'BANDANA', rarity: 'COMUM', price: 75, unlockMethod: 'PURCHASE', unlockRequirementText: '75 Cristais', primaryColor: 0xdc2626, accentColor: 0xfef08a },
  { id: 'adventurer_hat', name: 'Chapéu de Aventureiro', description: 'Chapéu clássico de caçador com faixa esmeralda.', style: 'ADVENTURER_HAT', rarity: 'COMUM', price: 95, unlockMethod: 'PURCHASE', unlockRequirementText: '95 Cristais', primaryColor: 0x78350f, accentColor: 0x10b981 },
  { id: 'tiara', name: 'Tiara Real', description: 'Tiara delicada com gema central cintilante.', style: 'TIARA', rarity: 'COMUM', price: 105, unlockMethod: 'PURCHASE', unlockRequirementText: '105 Cristais', primaryColor: 0xe2e8f0, accentColor: 0x38bdf8 },
  { id: 'leaf_crest', name: 'Pena da Selva', description: 'Ornamento natural com pluma bioluminescente lateral.', style: 'FEATHER_PLUME', rarity: 'COMUM', price: 110, unlockMethod: 'PURCHASE', unlockRequirementText: '110 Cristais', primaryColor: 0x166534, accentColor: 0x4ade80 },
  { id: 'medieval_helmet', name: 'Capacete Medieval', description: 'Elmo de aço com viseira frontal reforçada.', style: 'MEDIEVAL_HELMET', rarity: 'RARA', price: 140, unlockMethod: 'PURCHASE', unlockRequirementText: '140 Cristais', primaryColor: 0x94a3b8, accentColor: 0x475569 },
  { id: 'warrior_helm', name: 'Elmo de Guerreiro', description: 'Elmo espartano com crista dorsal elevada.', style: 'WARRIOR_HELM', rarity: 'RARA', price: 170, unlockMethod: 'PURCHASE', unlockRequirementText: '170 Cristais', primaryColor: 0xb45309, accentColor: 0xef4444 },
  { id: 'pirate_hat', name: 'Chapéu Pirata', description: 'Tricórnio clássico com emblema dourado frontal.', style: 'PIRATE_HAT', rarity: 'RARA', price: 160, unlockMethod: 'PURCHASE', unlockRequirementText: '160 Cristais', primaryColor: 0x18181b, accentColor: 0xfbbf24 },
  { id: 'ancient_mask', name: 'Máscara Ancestral', description: 'Máscara ritual de pedra com entalhes turquesa.', style: 'ANCIENT_MASK', rarity: 'RARA', price: 180, unlockMethod: 'PURCHASE', unlockRequirementText: '180 Cristais', primaryColor: 0x57534e, accentColor: 0x2dd4bf },
  { id: 'deco_horns', name: 'Chifres Esculpidos', description: 'Par de chifres esculpidos curvados para trás.', style: 'DECO_HORNS', rarity: 'RARA', price: 150, unlockMethod: 'PURCHASE', unlockRequirementText: '150 Cristais', primaryColor: 0xfde68a, accentColor: 0x92400e },
  { id: 'cyber_goggles', name: 'Óculos Futuristas', description: 'Visor panorâmico com lentes energizadas.', style: 'CYBER_GOGGLES', rarity: 'RARA', price: 155, unlockMethod: 'PURCHASE', unlockRequirementText: '155 Cristais', primaryColor: 0x0f172a, accentColor: 0x10b981 },
  { id: 'hood', name: 'Capuz Arcano', description: 'Capuz sombrio ajustado à cabeça da serpente.', style: 'HOOD', rarity: 'RARA', price: 145, unlockMethod: 'PURCHASE', unlockRequirementText: '145 Cristais', primaryColor: 0x1e1b4b, accentColor: 0x7e22ce },
  { id: 'frost_circlet', name: 'Diadema Glacial', description: 'Aro de gelo eterno com pontas safira.', style: 'FROST_CIRCLET', rarity: 'RARA', price: 175, unlockMethod: 'PURCHASE', unlockRequirementText: '175 Cristais', primaryColor: 0xbae6fd, accentColor: 0x0284c7 },
  { id: 'samurai_kabuto', name: 'Elmo Kabuto', description: 'Armadura oriental laminar com crista crescente dourada.', style: 'SAMURAI_KABUTO', rarity: 'EPICA', price: 235, unlockMethod: 'PURCHASE', unlockRequirementText: '235 Cristais', primaryColor: 0x7f1d1d, accentColor: 0xfbbf24 },
  { id: 'crown', name: 'Coroa Real', description: 'Coroa dourada real com cinco pontas cravejadas.', style: 'CROWN', rarity: 'EPICA', price: 210, unlockMethod: 'PURCHASE', unlockRequirementText: '210 Cristais', primaryColor: 0xf59e0b, accentColor: 0x06b6d4 },
  { id: 'wizard_hat', name: 'Chapéu de Mago', description: 'Chapéu cônico místico com fita arcana brilhante.', style: 'WIZARD_HAT', rarity: 'EPICA', price: 230, unlockMethod: 'PURCHASE', unlockRequirementText: '230 Cristais', primaryColor: 0x312e81, accentColor: 0xa855f7 },
  { id: 'tech_helmet', name: 'Capacete Tecnológico', description: 'Capacete aerodinâmico com visor neon integrado.', style: 'TECH_HELMET', rarity: 'EPICA', price: 240, unlockMethod: 'PURCHASE', unlockRequirementText: '240 Cristais', primaryColor: 0x1e293b, accentColor: 0x22d3ee },
  { id: 'volcanic_helm', name: 'Capacete Vulcânico', description: 'Elmo de ferro forjado com brasas vivas.', style: 'VOLCANIC_HELM', rarity: 'EPICA', price: 250, unlockMethod: 'PURCHASE', unlockRequirementText: '250 Cristais', primaryColor: 0x292524, accentColor: 0xf97316 },
  { id: 'mech_helmet', name: 'Capacete Mecânico', description: 'Blindagem modular com antenas duplas de telemetria.', style: 'MECH_HELMET', rarity: 'EPICA', price: 245, unlockMethod: 'PURCHASE', unlockRequirementText: '245 Cristais', primaryColor: 0x475569, accentColor: 0x38bdf8 },
  { id: 'astro_visor', name: 'Visor Orbital', description: 'Cúpula estelar translúcida para altas velocidades.', style: 'ASTRO_VISOR', rarity: 'EPICA', price: 260, unlockMethod: 'PURCHASE', unlockRequirementText: '260 Cristais', primaryColor: 0x0f172a, accentColor: 0x818cf8 },
  { id: 'temple_miter', name: 'Mitra do Templo', description: 'Relíquia cerimonial em bronze e esmeralda.', style: 'TEMPLE_MITER', rarity: 'EPICA', price: 0, unlockMethod: 'MISSION', unlockRequirementText: 'Conclua 6 missões', unlockTrigger: { minMissions: 6 }, primaryColor: 0x92400e, accentColor: 0x10b981 },
  { id: 'pharaoh_nemes', name: 'Coroa Nemes', description: 'Ornamento dourado das areias eternas com núcleo ciano.', style: 'PHARAOH_NEMES', rarity: 'EPICA', price: 280, unlockMethod: 'PURCHASE', unlockRequirementText: '280 Cristais', primaryColor: 0xd97706, accentColor: 0x06b6d4 },
  { id: 'crystal_helm', name: 'Capacete Cristalino', description: 'Coroa e placas forjadas em quartzo luminoso.', style: 'CRYSTAL_HELM', rarity: 'LENDARIA', price: 320, unlockMethod: 'PURCHASE', unlockRequirementText: '320 Cristais', primaryColor: 0x67e8f9, accentColor: 0xa855f7 },
  { id: 'shadow_crown', name: 'Coroa Sombria', description: 'Pontas negras obsidiana emanando energia violeta.', style: 'SHADOW_CROWN', rarity: 'LENDARIA', price: 340, unlockMethod: 'PURCHASE', unlockRequirementText: '340 Cristais', primaryColor: 0x18181b, accentColor: 0xc084fc },
  { id: 'dragon_mask', name: 'Máscara de Dragão', description: 'Fronteira dracônica blindada com chifres flamejantes.', style: 'DRAGON_MASK', rarity: 'LENDARIA', price: 380, unlockMethod: 'PURCHASE', unlockRequirementText: '380 Cristais', primaryColor: 0x991b1b, accentColor: 0xf59e0b },
  { id: 'luminous_halo', name: 'Halo Luminoso', description: 'Anel orbital radiante suspenso sobre a cabeça.', style: 'LUMINOUS_HALO', rarity: 'LENDARIA', price: 360, unlockMethod: 'PURCHASE', unlockRequirementText: '360 Cristais', primaryColor: 0xfef08a, accentColor: 0x38bdf8 },
  { id: 'abyssal_crest', name: 'Crista Abissal', description: 'Barbatana dorsal abissal coroada por gemas das fossas.', style: 'ABYSSAL_CREST', rarity: 'LENDARIA', price: 0, unlockMethod: 'ACHIEVEMENT', unlockRequirementText: 'Desvie de 8 adversários frontais', unlockTrigger: { minFrontalDodged: 8 }, primaryColor: 0x0f172a, accentColor: 0x2dd4bf },
  { id: 'celestial_diadem', name: 'Diadema Celestial', description: 'Asas douradas frontais consagradas no firmamento.', style: 'CELESTIAL_DIADEM', rarity: 'MITICA', price: 0, unlockMethod: 'LEVEL', unlockRequirementText: 'Alcance o Nível 6', unlockTrigger: { level: 6 }, primaryColor: 0xfef3c7, accentColor: 0x38bdf8 },
  { id: 'chaos_spikes', name: 'Espinhos do Caos', description: 'Coroa assimétrica de cristais de obsidiana e plasma.', style: 'CHAOS_SPIKES', rarity: 'MITICA', price: 0, unlockMethod: 'ACHIEVEMENT', unlockRequirementText: 'Escape de 5 perseguições', unlockTrigger: { minChasesEscaped: 5 }, primaryColor: 0x18181b, accentColor: 0xf43f5e },
  { id: 'infinity_rings', name: 'Anéis do Infinito', description: 'Giroscópio triplo luminoso suspenso acima do crânio.', style: 'INFINITY_RINGS', rarity: 'SECRETA', price: 0, unlockMethod: 'MASTERY', unlockRequirementText: 'Conclua 18 missões', unlockTrigger: { minMissions: 18 }, primaryColor: 0xe2e8f0, accentColor: 0x22d3ee },
];

export const HAT_CATALOG: readonly HatSpec[] = RAW_HAT_CATALOG.map((hat, idx) => {
  if (hat.rarity === 'SECRETA' || hat.unlockMethod !== 'PURCHASE' || hat.price <= 0) {
    return hat;
  }
  const price = ECONOMY_BALANCE.hatPriceByRarity[hat.rarity] + (idx % 3) * 10;
  return {
    ...hat,
    price,
    unlockRequirementText: `${price} Cristais`,
  };
});

export type BodyEffectStyle =
  | 'NONE'
  | 'NEON_TRAIL'
  | 'SCALE_RUNES'
  | 'TITANIUM_ARMOR'
  | 'CRYSTAL_SPINES'
  | 'FLAME_TAIL'
  | 'AQUA_FINS'
  | 'VOID_WISPS'
  | 'SOLAR_ARCS'
  | 'FROST_AURA'
  | 'ELECTRIC_COILS'
  | 'STARLIGHT_DUST'
  | 'MAGMA_RIBS'
  | 'EMERALD_LEAVES'
  | 'SHADOW_BLADES'
  | 'CHRONO_RINGS'
  | 'PHOENIX_FEATHERS'
  | 'PRISM_SHIELDS'
  | 'TEMPEST_WINGS'
  | 'ABYSS_TENDRILS'
  | 'INFINITY_ORBIT';

export interface BodyEffectSpec {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly style: BodyEffectStyle;
  readonly rarity: SkinRarity;
  readonly price: number;
  readonly unlockMethod: UnlockMethod;
  readonly unlockRequirementText: string;
  readonly unlockTrigger?: {
    readonly level?: number;
    readonly minMissions?: number;
    readonly minChasesEscaped?: number;
    readonly minFrontalDodged?: number;
  };
  readonly colorNum: number;
}

const RAW_BODY_EFFECT_CATALOG: readonly BodyEffectSpec[] = [
  { id: 'none', name: 'Padrão Natural', description: 'Sem adornos extras no tronco e cauda.', style: 'NONE', rarity: 'COMUM', price: 0, unlockMethod: 'PURCHASE', unlockRequirementText: 'Padrão', colorNum: 0x10b981 },
  { id: 'emerald_leaves', name: 'Brotos Esmeralda', description: 'Pequenas cristas folhosas vibrantes ao longo do tronco.', style: 'EMERALD_LEAVES', rarity: 'COMUM', price: 110, unlockMethod: 'PURCHASE', unlockRequirementText: '110 Cristais', colorNum: 0x34d399 },
  { id: 'neon_trail', name: 'Rastro Luminoso', description: 'Filetes energéticos e partículas vibrantes ao longo do corpo.', style: 'NEON_TRAIL', rarity: 'RARA', price: 150, unlockMethod: 'PURCHASE', unlockRequirementText: '150 Cristais', colorNum: 0x06b6d4 },
  { id: 'scale_runes', name: 'Escamas Rúnicas', description: 'Marcações ancestrais luminosas sobre cada segmento.', style: 'SCALE_RUNES', rarity: 'RARA', price: 165, unlockMethod: 'PURCHASE', unlockRequirementText: '165 Cristais', colorNum: 0x2dd4bf },
  { id: 'aqua_fins', name: 'Barbatanas Laterais', description: 'Aletas aerodinâmicas acopladas aos flancos dos segmentos.', style: 'AQUA_FINS', rarity: 'RARA', price: 160, unlockMethod: 'PURCHASE', unlockRequirementText: '160 Cristais', colorNum: 0x38bdf8 },
  { id: 'frost_aura', name: 'Cristais de Gelo', description: 'Lâminas glaciais laterais e brilho frio na cauda.', style: 'FROST_AURA', rarity: 'RARA', price: 180, unlockMethod: 'PURCHASE', unlockRequirementText: '180 Cristais', colorNum: 0xbae6fd },
  { id: 'magma_ribs', name: 'Costelas de Magma', description: 'Placas térmicas incandescentes nos flancos corporais.', style: 'MAGMA_RIBS', rarity: 'RARA', price: 190, unlockMethod: 'PURCHASE', unlockRequirementText: '190 Cristais', colorNum: 0xf97316 },
  { id: 'titanium_armor', name: 'Placas de Armadura', description: 'Blindagem dorsal segmentada de alta resistência visual.', style: 'TITANIUM_ARMOR', rarity: 'EPICA', price: 240, unlockMethod: 'PURCHASE', unlockRequirementText: '240 Cristais', colorNum: 0x94a3b8 },
  { id: 'crystal_spines', name: 'Cristais Ornamentais', description: 'Espinhos prismáticos alinhados ao longo da espinha.', style: 'CRYSTAL_SPINES', rarity: 'EPICA', price: 260, unlockMethod: 'PURCHASE', unlockRequirementText: '260 Cristais', colorNum: 0xa855f7 },
  { id: 'flame_tail', name: 'Cauda Flamejante', description: 'Crista ígnea na cauda e faíscas contínuas.', style: 'FLAME_TAIL', rarity: 'EPICA', price: 270, unlockMethod: 'PURCHASE', unlockRequirementText: '270 Cristais', colorNum: 0xf97316 },
  { id: 'electric_coils', name: 'Bobinas Elétricas', description: 'Condutores de arco voltaico em cada anel corporal.', style: 'ELECTRIC_COILS', rarity: 'EPICA', price: 280, unlockMethod: 'PURCHASE', unlockRequirementText: '280 Cristais', colorNum: 0x38bdf8 },
  { id: 'shadow_blades', name: 'Lâminas Sombrias', description: 'Aletas afiadas de obsidiana roxa cortando o ar.', style: 'SHADOW_BLADES', rarity: 'EPICA', price: 295, unlockMethod: 'PURCHASE', unlockRequirementText: '295 Cristais', colorNum: 0xc084fc },
  { id: 'prism_shields', name: 'Escudos Prismáticos', description: 'Placas hexagonais laterais em cristal defensivo.', style: 'PRISM_SHIELDS', rarity: 'EPICA', price: 0, unlockMethod: 'MISSION', unlockRequirementText: 'Conclua 8 missões', unlockTrigger: { minMissions: 8 }, colorNum: 0x22d3ee },
  { id: 'abyss_tendrils', name: 'Aletas Abissais', description: 'Nadadeiras bioluminescentes das profundezas oceânicas.', style: 'ABYSS_TENDRILS', rarity: 'EPICA', price: 285, unlockMethod: 'PURCHASE', unlockRequirementText: '285 Cristais', colorNum: 0x14b8a6 },
  { id: 'void_wisps', name: 'Aura Sombria', description: 'Fragmentos violeta flutuando junto à cauda e dorso.', style: 'VOID_WISPS', rarity: 'LENDARIA', price: 330, unlockMethod: 'PURCHASE', unlockRequirementText: '330 Cristais', colorNum: 0xc084fc },
  { id: 'solar_arcs', name: 'Arcos Solares', description: 'Anéis dourados orbitando o tronco da serpente.', style: 'SOLAR_ARCS', rarity: 'LENDARIA', price: 350, unlockMethod: 'PURCHASE', unlockRequirementText: '350 Cristais', colorNum: 0xf59e0b },
  { id: 'starlight_dust', name: 'Poeira Estelar', description: 'Gemas orbitais brilhantes com rastro cósmico.', style: 'STARLIGHT_DUST', rarity: 'LENDARIA', price: 370, unlockMethod: 'PURCHASE', unlockRequirementText: '370 Cristais', colorNum: 0x818cf8 },
  { id: 'tempest_wings', name: 'Asas da Tempestade', description: 'Aletas duplas aerodinâmicas energizadas por raios.', style: 'TEMPEST_WINGS', rarity: 'LENDARIA', price: 0, unlockMethod: 'ACHIEVEMENT', unlockRequirementText: 'Desvie de 6 adversários frontais', unlockTrigger: { minFrontalDodged: 6 }, colorNum: 0x38bdf8 },
  { id: 'phoenix_feathers', name: 'Plumas da Fênix', description: 'Penachos ígneos dourados ao longo de toda a espinha.', style: 'PHOENIX_FEATHERS', rarity: 'MITICA', price: 0, unlockMethod: 'LEVEL', unlockRequirementText: 'Alcance o Nível 4', unlockTrigger: { level: 4 }, colorNum: 0xfb923c },
  { id: 'chrono_rings', name: 'Anéis do Tempo', description: 'Aros cronométricos duplos que giram em torno do corpo.', style: 'CHRONO_RINGS', rarity: 'MITICA', price: 0, unlockMethod: 'ACHIEVEMENT', unlockRequirementText: 'Escape de 4 perseguições', unlockTrigger: { minChasesEscaped: 4 }, colorNum: 0xfacc15 },
  { id: 'infinity_orbit', name: 'Órbita do Infinito', description: 'Satélites prismáticos flutuantes ao redor da serpente.', style: 'INFINITY_ORBIT', rarity: 'SECRETA', price: 0, unlockMethod: 'MASTERY', unlockRequirementText: 'Conclua 15 missões', unlockTrigger: { minMissions: 15 }, colorNum: 0x67e8f9 },
];

export const BODY_EFFECT_CATALOG: readonly BodyEffectSpec[] = RAW_BODY_EFFECT_CATALOG.map((fx, idx) => {
  if (fx.rarity === 'SECRETA' || fx.unlockMethod !== 'PURCHASE' || fx.price <= 0) {
    return fx;
  }
  const price = ECONOMY_BALANCE.effectPriceByRarity[fx.rarity] + (idx % 3) * 15;
  return {
    ...fx,
    price,
    unlockRequirementText: `${price} Cristais`,
  };
});

export type SecretCharacterRarity = 'RARA' | 'EPICA' | 'LENDARIA' | 'MITICA';

export interface SecretWordCharacterSpec {
  readonly id: string;
  readonly word: string;
  readonly name: string;
  readonly title: string;
  readonly lore: string;
  readonly hint: string;
  readonly rarity: SecretCharacterRarity;
  readonly preferredBiomes: readonly EnvironmentThemeId[];
  readonly minDistanceMeters: number;
  readonly minStreakRequired: number;
  readonly skinVisual: BodySkinVisualSpec;
  readonly defaultHatId: string;
  readonly defaultEffectId: string;
  readonly bonusHeadScale: number;
  readonly proportions: SnakeProportionSpec;
}

export const SECRET_CHARACTER_CATALOG: readonly SecretWordCharacterSpec[] = [
  {
    id: 'char_ancient',
    word: 'ANCIENT',
    name: 'Guardiã Ancestral',
    title: 'Relíquia Viva',
    lore: 'Despertou após séculos adormecida sob os pilares do Templo Perdido.',
    hint: 'Emana de florestas milenares e templos de pedra.',
    rarity: 'RARA',
    preferredBiomes: ['ancient_forest', 'lost_temple', 'ancient_fortress'],
    minDistanceMeters: 160,
    minStreakRequired: 0,
    defaultHatId: 'ancient_mask',
    defaultEffectId: 'scale_runes',
    bonusHeadScale: 1.02,
    proportions: { ...DEFAULT_SNAKE_PROPORTIONS, headScale: 1.02 },
    skinVisual: { dorsalColor: 0x57534e, dorsalEmissive: 0x0f766e, dorsalEmissiveIntensity: 0.38, scalePlateColor: 0x92400e, bellyColor: 0xe7e5e4, crestColor: 0x2dd4bf, crestEmissiveIntensity: 0.92, eyeColor: 0xf59e0b, metalness: 0.35, roughness: 0.65, clearcoat: 0.25, opacity: 1, patternStyle: 'VOID_RUNES' },
  },
  {
    id: 'char_storm',
    word: 'STORM',
    name: 'Fúria Trovão',
    title: 'Núcleo Voltaico',
    lore: 'Concentra tempestades magnéticas em cada curva executada em alta velocidade.',
    hint: 'Surge em regiões de tempestades e arquipélagos elevados.',
    rarity: 'RARA',
    preferredBiomes: ['storm_desert', 'suspended_archipelago', 'mechanical_city'],
    minDistanceMeters: 160,
    minStreakRequired: 0,
    defaultHatId: 'tech_helmet',
    defaultEffectId: 'electric_coils',
    bonusHeadScale: 1.02,
    proportions: { ...DEFAULT_SNAKE_PROPORTIONS, headScale: 1.02 },
    skinVisual: { dorsalColor: 0x334155, dorsalEmissive: 0x0369a1, dorsalEmissiveIntensity: 0.5, scalePlateColor: 0x1e293b, bellyColor: 0xfef08a, crestColor: 0xfacc15, crestEmissiveIntensity: 1.05, eyeColor: 0x38bdf8, metalness: 0.6, roughness: 0.28, clearcoat: 0.6, opacity: 1, patternStyle: 'THUNDER_BOLTS' },
  },
  {
    id: 'char_frost',
    word: 'FROST',
    name: 'Valkíria Glacial',
    title: 'Lâmina das Montanhas',
    lore: 'Esculpida pelos ventos das Montanhas Congeladas, rápida e cortante.',
    hint: 'Cristaliza-se entre picos gelados e o Reino Glacial.',
    rarity: 'RARA',
    preferredBiomes: ['frozen_mountains', 'glacial_kingdom', 'submerged_ruins'],
    minDistanceMeters: 180,
    minStreakRequired: 0,
    defaultHatId: 'frost_circlet',
    defaultEffectId: 'frost_aura',
    bonusHeadScale: 1.02,
    proportions: { ...DEFAULT_SNAKE_PROPORTIONS, headScale: 1.02 },
    skinVisual: { dorsalColor: 0x0284c7, dorsalEmissive: 0x0369a1, dorsalEmissiveIntensity: 0.4, scalePlateColor: 0xe0f2fe, bellyColor: 0xffffff, crestColor: 0x7dd3fc, crestEmissiveIntensity: 0.95, eyeColor: 0xffffff, metalness: 0.25, roughness: 0.14, clearcoat: 0.98, opacity: 0.94, patternStyle: 'FROST_FACETS' },
  },
  {
    id: 'char_shadow',
    word: 'SHADOW',
    name: 'Espectro Sombrio',
    title: 'Andarilho do Véu',
    lore: 'Desliza silenciosamente entre dimensões, vestindo sombras líquidas e runas arcanas.',
    hint: 'Desperta no Reino das Sombras e no Pântano Espectral.',
    rarity: 'EPICA',
    preferredBiomes: ['shadow_realm', 'spectral_swamp', 'crystalline_abyss'],
    minDistanceMeters: 350,
    minStreakRequired: 3,
    defaultHatId: 'shadow_crown',
    defaultEffectId: 'void_wisps',
    bonusHeadScale: 1.03,
    proportions: { ...DEFAULT_SNAKE_PROPORTIONS, headScale: 1.03 },
    skinVisual: { dorsalColor: 0x09090b, dorsalEmissive: 0x581c87, dorsalEmissiveIntensity: 0.62, scalePlateColor: 0x18181b, bellyColor: 0x7e22ce, crestColor: 0xe879f9, crestEmissiveIntensity: 1.1, eyeColor: 0xf43f5e, metalness: 0.42, roughness: 0.45, clearcoat: 0.4, opacity: 0.92, patternStyle: 'VOID_RUNES' },
  },
  {
    id: 'char_crystal',
    word: 'CRYSTAL',
    name: 'Soberana Cristalina',
    title: 'Guardiã do Abismo',
    lore: 'Esculpida em prisma puro, refrata cada feixe neon da Cidade de Cristal.',
    hint: 'Reluz na Cidade de Cristal e no Abismo Cristalino.',
    rarity: 'EPICA',
    preferredBiomes: ['crystal_city', 'crystalline_abyss', 'bioluminescent_forest'],
    minDistanceMeters: 350,
    minStreakRequired: 3,
    defaultHatId: 'crystal_helm',
    defaultEffectId: 'crystal_spines',
    bonusHeadScale: 1.03,
    proportions: { ...DEFAULT_SNAKE_PROPORTIONS, headScale: 1.03 },
    skinVisual: { dorsalColor: 0x22d3ee, dorsalEmissive: 0x0e7490, dorsalEmissiveIntensity: 0.52, scalePlateColor: 0x7e22ce, bellyColor: 0xecfeff, crestColor: 0xf0abfc, crestEmissiveIntensity: 1.0, eyeColor: 0xffffff, metalness: 0.2, roughness: 0.08, clearcoat: 1.0, opacity: 0.86, patternStyle: 'FROST_FACETS' },
  },
  {
    id: 'char_tempest',
    word: 'TEMPEST',
    name: 'Serpente Tempestade',
    title: 'Fúria dos Vendavais',
    lore: 'Nascida sobre o Arquipélago Suspenso onde relâmpagos moldam a trilha.',
    hint: 'Manifesta-se sob ventos fortes e ruínas suspensas.',
    rarity: 'EPICA',
    preferredBiomes: ['suspended_archipelago', 'storm_desert', 'firmament_ruins'],
    minDistanceMeters: 420,
    minStreakRequired: 4,
    defaultHatId: 'cyber_goggles',
    defaultEffectId: 'tempest_wings',
    bonusHeadScale: 1.03,
    proportions: { ...DEFAULT_SNAKE_PROPORTIONS, headScale: 1.03 },
    skinVisual: { dorsalColor: 0x1e3a8a, dorsalEmissive: 0x0284c7, dorsalEmissiveIntensity: 0.56, scalePlateColor: 0x0f172a, bellyColor: 0xbae6fd, crestColor: 0x38bdf8, crestEmissiveIntensity: 1.15, eyeColor: 0xfef08a, metalness: 0.5, roughness: 0.24, clearcoat: 0.8, opacity: 1, patternStyle: 'THUNDER_BOLTS' },
  },
  {
    id: 'char_guardian',
    word: 'GUARDIAN',
    name: 'Sentinela Dourada',
    title: 'Protetora da Fortaleza',
    lore: 'Blindada para resistir às perseguições implacáveis da Fortaleza Ancestral.',
    hint: 'Protege fortalezas antigas e planícies douradas.',
    rarity: 'EPICA',
    preferredBiomes: ['ancient_fortress', 'golden_plains', 'lost_temple'],
    minDistanceMeters: 420,
    minStreakRequired: 4,
    defaultHatId: 'warrior_helm',
    defaultEffectId: 'titanium_armor',
    bonusHeadScale: 1.04,
    proportions: { ...DEFAULT_SNAKE_PROPORTIONS, headScale: 1.04 },
    skinVisual: { dorsalColor: 0xb45309, dorsalEmissive: 0x047857, dorsalEmissiveIntensity: 0.35, scalePlateColor: 0x451a03, bellyColor: 0xfef3c7, crestColor: 0x10b981, crestEmissiveIntensity: 0.95, eyeColor: 0x34d399, metalness: 0.86, roughness: 0.22, clearcoat: 0.78, opacity: 1, patternStyle: 'ROYAL_FILIGREE' },
  },
  {
    id: 'char_inferno',
    word: 'INFERNO',
    name: 'Hidra Infernal',
    title: 'Soberana do Magma',
    lore: 'Temperada no magma líquido do Vulcão Ativo, cada escama pulsa como brasa viva.',
    hint: 'Forjada no calor extremo do Vulcão Ativo e Cavernas de Magma.',
    rarity: 'LENDARIA',
    preferredBiomes: ['active_volcano', 'magma_caverns', 'dragon_valley'],
    minDistanceMeters: 700,
    minStreakRequired: 6,
    defaultHatId: 'volcanic_helm',
    defaultEffectId: 'flame_tail',
    bonusHeadScale: 1.04,
    proportions: { ...DEFAULT_SNAKE_PROPORTIONS, headScale: 1.04 },
    skinVisual: { dorsalColor: 0x1c1917, dorsalEmissive: 0xea580c, dorsalEmissiveIntensity: 0.62, scalePlateColor: 0x431407, bellyColor: 0xfdba74, crestColor: 0xef4444, crestEmissiveIntensity: 1.1, eyeColor: 0xfef08a, metalness: 0.34, roughness: 0.55, clearcoat: 0.28, opacity: 1, patternStyle: 'MAGMA_VEINS' },
  },
  {
    id: 'char_eclipse',
    word: 'ECLIPSE',
    name: 'Eclipse Lunar',
    title: 'Equilíbrio Sol e Sombra',
    lore: 'Une o ouro da coroa solar ao véu sombrio das noites eternas.',
    hint: 'Alinha-se entre jardins celestiais e reinos sombrios em corridas longas.',
    rarity: 'LENDARIA',
    preferredBiomes: ['celestial_garden', 'shadow_realm', 'golden_plains'],
    minDistanceMeters: 850,
    minStreakRequired: 7,
    defaultHatId: 'crown',
    defaultEffectId: 'solar_arcs',
    bonusHeadScale: 1.04,
    proportions: { ...DEFAULT_SNAKE_PROPORTIONS, headScale: 1.04 },
    skinVisual: { dorsalColor: 0x1e1b4b, dorsalEmissive: 0x4338ca, dorsalEmissiveIntensity: 0.45, scalePlateColor: 0x09090b, bellyColor: 0xfde68a, crestColor: 0xf59e0b, crestEmissiveIntensity: 1.0, eyeColor: 0xfde047, metalness: 0.65, roughness: 0.2, clearcoat: 0.9, opacity: 1, patternStyle: 'COSMIC_STARS' },
  },
  {
    id: 'char_dragon',
    word: 'DRAGON',
    name: 'Dragão Neon',
    title: 'Senhor das Chamas Dracônicas',
    lore: 'Forjado nas fornalhas do Vale dos Dragões, une escamas blindadas ao fogo bioluminescente.',
    hint: 'Aparece apenas após longas sequências perfeitas perto do Vale dos Dragões.',
    rarity: 'MITICA',
    preferredBiomes: ['dragon_valley', 'magma_caverns', 'ancient_fortress'],
    minDistanceMeters: 1100,
    minStreakRequired: 9,
    defaultHatId: 'dragon_mask',
    defaultEffectId: 'flame_tail',
    bonusHeadScale: 1.05,
    proportions: { ...DEFAULT_SNAKE_PROPORTIONS, headScale: 1.05 },
    skinVisual: { dorsalColor: 0xb91c1c, dorsalEmissive: 0x7f1d1d, dorsalEmissiveIntensity: 0.48, scalePlateColor: 0x450a0a, bellyColor: 0xfde047, crestColor: 0xf97316, crestEmissiveIntensity: 1.05, eyeColor: 0xfef08a, metalness: 0.45, roughness: 0.3, clearcoat: 0.65, opacity: 1, patternStyle: 'DRACONIC_ARMOR' },
  },
  {
    id: 'char_phoenix',
    word: 'PHOENIX',
    name: 'Fênix Solar',
    title: 'Renascida das Brasas',
    lore: 'Brilha com plumagem de ouro e chama pura que ilumina as cavernas mais densas.',
    hint: 'Raríssima relíquia que exige domínio absoluto em corridas avançadas.',
    rarity: 'MITICA',
    preferredBiomes: ['golden_plains', 'active_volcano', 'celestial_garden'],
    minDistanceMeters: 1200,
    minStreakRequired: 10,
    defaultHatId: 'luminous_halo',
    defaultEffectId: 'phoenix_feathers',
    bonusHeadScale: 1.05,
    proportions: { ...DEFAULT_SNAKE_PROPORTIONS, headScale: 1.05 },
    skinVisual: { dorsalColor: 0xea580c, dorsalEmissive: 0xd97706, dorsalEmissiveIntensity: 0.58, scalePlateColor: 0x9a3412, bellyColor: 0xfef9c3, crestColor: 0xfacc15, crestEmissiveIntensity: 1.15, eyeColor: 0xffffff, metalness: 0.55, roughness: 0.22, clearcoat: 0.85, opacity: 1, patternStyle: 'ROYAL_FILIGREE' },
  },
  {
    id: 'char_celestial',
    word: 'CELESTIAL',
    name: 'Serpente Celestial',
    title: 'Viajante das Estrelas',
    lore: 'Entidade luminosa do Jardim Celestial e das Ruínas do Firmamento.',
    hint: 'Descoberta mítica reservada aos viajantes do firmamento distante.',
    rarity: 'MITICA',
    preferredBiomes: ['firmament_ruins', 'celestial_garden', 'glacial_kingdom'],
    minDistanceMeters: 1400,
    minStreakRequired: 10,
    defaultHatId: 'celestial_diadem',
    defaultEffectId: 'starlight_dust',
    bonusHeadScale: 1.05,
    proportions: { ...DEFAULT_SNAKE_PROPORTIONS, headScale: 1.05 },
    skinVisual: { dorsalColor: 0x4338ca, dorsalEmissive: 0x312e81, dorsalEmissiveIntensity: 0.55, scalePlateColor: 0xfef3c7, bellyColor: 0xffffff, crestColor: 0x67e8f9, crestEmissiveIntensity: 1.1, eyeColor: 0xfef08a, metalness: 0.55, roughness: 0.16, clearcoat: 0.95, opacity: 1, patternStyle: 'COSMIC_STARS' },
  },
  {
    id: 'char_infinity',
    word: 'INFINITY',
    name: 'Serpente do Infinito',
    title: 'Eternidade Prismática',
    lore: 'Concebida além das fronteiras de todos os biomas conhecidos.',
    hint: 'Desperta apenas quando todas as runas do horizonte se alinham.',
    rarity: 'MITICA',
    preferredBiomes: ['firmament_ruins', 'crystalline_abyss', 'celestial_garden'],
    minDistanceMeters: 1600,
    minStreakRequired: 12,
    defaultHatId: 'infinity_rings',
    defaultEffectId: 'infinity_orbit',
    bonusHeadScale: 1.05,
    proportions: { ...DEFAULT_SNAKE_PROPORTIONS, headScale: 1.05 },
    skinVisual: { dorsalColor: 0x0f172a, dorsalEmissive: 0x0891b2, dorsalEmissiveIntensity: 0.62, scalePlateColor: 0xe2e8f0, bellyColor: 0xffffff, crestColor: 0x22d3ee, crestEmissiveIntensity: 1.25, eyeColor: 0xfef08a, metalness: 0.85, roughness: 0.12, clearcoat: 1.0, opacity: 1, patternStyle: 'CIRCUITS' },
  },
];

export function getBodySkinById(id: string): BodySkinSpec {
  return BODY_SKIN_CATALOG.find((s) => s.id === id) ?? BODY_SKIN_CATALOG[0];
}

export function getHatById(id: string): HatSpec {
  return HAT_CATALOG.find((h) => h.id === id) ?? HAT_CATALOG[0];
}

export function getBodyEffectById(id: string): BodyEffectSpec {
  return BODY_EFFECT_CATALOG.find((e) => e.id === id) ?? BODY_EFFECT_CATALOG[0];
}

export function getSecretCharacterById(id: string | null): SecretWordCharacterSpec | null {
  if (!id) return null;
  return SECRET_CHARACTER_CATALOG.find((c) => c.id === id) ?? null;
}
