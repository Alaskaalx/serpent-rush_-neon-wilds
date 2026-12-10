import { AbilityId, ABILITY_CATALOG } from '../config/abilityConfig';
import { TUNNEL_STYLE_CATALOG, type TunnelStyleId } from '../config/balanceConfig';
import type {
  BodyEffectSpec,
  BodySkinSpec,
  HatSpec,
  SecretWordCharacterSpec,
  UnlockMethod,
} from '../config/customizationConfig';
import {
  CHASER_CATALOG,
  ChaserType,
  POWERUP_CATALOG,
  PowerUpType,
  type SkinRarity,
} from '../config/economyConfig';
import {
  BIOME_STAGE_LABELS,
  ENVIRONMENT_THEMES,
  type BiomeInternalStage,
  type EnvironmentThemeId,
} from '../environments/themes/environmentCatalog';
import type { ChaserSnapshot } from '../game/ChaserManager';
import { FRONTAL_ADVERSARY_CATALOG, type FrontalAdversaryType } from '../game/FrontalAdversaryManager';
import type {
  MissionCategory,
  MissionCycle,
  MissionDefinition,
  MissionDifficulty,
} from '../missions/MissionDefinitions';
import { i18n, type LocaleId } from './index';

interface LocalizedNameDesc {
  readonly name: string;
  readonly description: string;
}

interface LocalizedAbilityCopy extends LocalizedNameDesc {
  readonly shortName: string;
}

interface LocalizedSecretCopy {
  readonly name: string;
  readonly title: string;
  readonly lore: string;
}

const BIOME_NAMES_EN: Record<EnvironmentThemeId, string> = {
  ancient_forest: 'Ancient Forest',
  submerged_ruins: 'Submerged Ruins',
  crystal_city: 'Crystal City',
  frozen_mountains: 'Frozen Mountains',
  active_volcano: 'Active Volcano',
  storm_desert: 'Storm Desert',
  shadow_realm: 'Shadow Realm',
  celestial_garden: 'Celestial Garden',
  mechanical_city: 'Mechanical City',
  dragon_valley: 'Dragon Valley',
  bioluminescent_forest: 'Bioluminescent Forest',
  lost_temple: 'Lost Temple',
  crystalline_abyss: 'Crystalline Abyss',
  ancient_fortress: 'Ancient Fortress',
  suspended_archipelago: 'Suspended Archipelago',
  spectral_swamp: 'Spectral Swamp',
  golden_plains: 'Golden Plains',
  magma_caverns: 'Magma Caverns',
  glacial_kingdom: 'Glacial Kingdom',
  firmament_ruins: 'Firmament Ruins',
};

const TUNNEL_NAMES_EN: Record<TunnelStyleId, string> = {
  ROCK_CAVERN: 'Rock Cavern',
  ANCIENT_RUINS: 'Ancient Ruins',
  TIMBER_MINE: 'Timber Mine',
  MECH_CONDUIT: 'Mech Conduit',
  CRYSTAL_GROTTO: 'Crystal Grotto',
  SUBTERRANEAN_SEWER: 'Subterranean Conduit',
  GLACIAL_ICE_TUBE: 'Glacial Ice Tunnel',
  MAGMA_TUBE: 'Magma Tube',
  LIVING_ROOTS: 'Living Roots Corridor',
  FUTURISTIC_HYPERLOOP: 'Futuristic Hyperloop',
};

const CHASER_NAMES_EN: Record<ChaserType, string> = {
  [ChaserType.PREDATOR_EAGLE]: 'Predator Eagle',
  [ChaserType.WILD_BEAST]: 'Wild Beast',
  [ChaserType.RIVAL_SERPENT]: 'Rival Serpent',
  [ChaserType.MECH_GUARDIAN]: 'Mech Guardian',
  [ChaserType.SHADOW_STALKER]: 'Shadow Stalker',
};

const FRONTAL_NAMES_EN: Record<FrontalAdversaryType, string> = {
  CHARGER_BEAST: 'Charging Beast',
  IRON_RAM: 'Cyber Ram',
  VENOM_VIPER: 'Head-On Viper',
  ABYSSAL_KNIGHT: 'Abyssal Sentinel',
};

const ABILITY_EN: Record<AbilityId, LocalizedAbilityCopy> = {
  [AbilityId.SHIELD]: {
    name: 'Bioluminescent Shield',
    shortName: 'Shield',
    description:
      'Purchased in the Shop and equipped in Inventory. Press Key 1 (PC) or Double-Tap (Mobile) to absorb 1 fatal impact and consume 1 charge.',
  },
  [AbilityId.MAGNET]: {
    name: 'Crystal Magnet',
    shortName: 'Magnet',
    description:
      'Track pickup. Pulls crystals from adjacent lanes while respecting solid barriers. Upgrading boosts range and duration.',
  },
  [AbilityId.SPEED_BOOST]: {
    name: 'Lightning Boost',
    shortName: 'Boost',
    description:
      'Track pickup. Accelerates the serpent with temporary protection that shatters frontal obstacles and pushes pursuers back.',
  },
  [AbilityId.CRYSTAL_MULTIPLIER]: {
    name: 'Score Multiplier',
    shortName: '2x Score',
    description:
      'Track pickup. Multiplies run score earned from crystals (does not multiply wallet crystals).',
  },
  [AbilityId.HIGH_JUMP]: {
    name: 'Enhanced Jump',
    shortName: 'Jump+',
    description:
      'Track pickup. Boosts vertical leap height to clear tall obstacles and reach airborne crystals.',
  },
  [AbilityId.TIME_SLOW]: {
    name: 'Time Slow',
    shortName: 'Slow-Mo',
    description:
      'Track pickup. Slows run pace while keeping controls crisp through tight hazard sequences.',
  },
  [AbilityId.OBSTACLE_GUARD]: {
    name: 'Extra Guard',
    shortName: 'Guard',
    description:
      'Track pickup. Generates a temporary reinforced shell that shatters extra collisions independently of the Shield.',
  },
  [AbilityId.WIDE_COLLECT]: {
    name: 'Wide Collect',
    shortName: 'Collect+',
    description:
      'Track pickup. Expands pickup collection radius around the serpent without passing through solid walls.',
  },
  [AbilityId.PHASE_DASH]: {
    name: 'Spectral Phase',
    shortName: 'Phase',
    description:
      'Track pickup. Turns the serpent briefly intangible to slip through barriers and gain distance from pursuers.',
  },
};

const POWERUP_EN: Record<PowerUpType, LocalizedAbilityCopy> = {
  [PowerUpType.MAGNET]: {
    name: 'Crystal Magnet',
    shortName: 'Magnet',
    description: 'Pulls nearby crystals without crossing solid barriers.',
  },
  [PowerUpType.SHIELD]: {
    name: 'Bioluminescent Shield',
    shortName: 'Shield',
    description: 'Absorbs one fatal impact and grants brief invulnerability.',
  },
  [PowerUpType.SPEED_BOOST]: {
    name: 'Speed Boost',
    shortName: 'Boost',
    description: 'Accelerates the serpent with temporary impact protection.',
  },
  [PowerUpType.CRYSTAL_MULTIPLIER]: {
    name: 'Score Multiplier',
    shortName: '2x Score',
    description: 'Multiplies score gained from crystals (does not alter crystal count).',
  },
  [PowerUpType.HIGH_JUMP]: {
    name: 'Enhanced Jump',
    shortName: 'Jump+',
    description: 'Increases jump height while keeping full lane control.',
  },
  [PowerUpType.TIME_SLOW]: {
    name: 'Time Slow',
    shortName: 'Slow-Mo',
    description: 'Reduces forward pace while maintaining responsive controls.',
  },
  [PowerUpType.REVIVE]: {
    name: 'Revive',
    shortName: 'Revive',
    description: 'Continue your run after a fatal collision with brief safety immunity.',
  },
};

const BODY_SKIN_EN: Record<string, LocalizedNameDesc> = {
  emerald: { name: 'Emerald', description: 'Vibrant emerald scales with bioluminescent cyan crests.' },
  wild: { name: 'Wild', description: 'Earthy jungle tones streaked with emerald stripes.' },
  arctic: { name: 'Arctic', description: 'Polar white with silver frost-resistant scales.' },
  jungle_moss: { name: 'Ancient Moss', description: 'Botanical camouflage from primeval forests with jade veins.' },
  desert_dune: { name: 'Golden Dune', description: 'Compacted canyon sand illuminated by solar markings.' },
  volcanic: { name: 'Volcanic', description: 'Dark basalt carved with embers and glowing magma fissures.' },
  glacial: { name: 'Glacial', description: 'Translucent ice-blue scales with arctic sheen.' },
  ancient: { name: 'Ancient', description: 'Carved millennial stone detailed with bronze and turquoise.' },
  toxic: { name: 'Toxic', description: 'Acid-green venomous scales with a fluorescent core.' },
  abyssal: { name: 'Abyssal', description: 'Deep-sea abyssal blue with cold bioluminescent light.' },
  lunar: { name: 'Lunar', description: 'Serene pearlescent silver with nocturnal blue highlights.' },
  ruby: { name: 'Ruby', description: 'Faceted crimson gem scales with deep ruby radiance.' },
  sapphire: { name: 'Sapphire', description: 'Crystalline royal blue with refined glassy finish.' },
  depths_serpent: { name: 'Serpent of the Depths', description: 'Dark marine carapace with glowing turquoise gills.' },
  nature_warden: { name: 'Nature Serpent', description: 'Living bark intertwined with emerald sprouts and amber blooms.' },
  coral_reef: { name: 'Prismatic Coral', description: 'Vibrant bioluminescent reef hues in a turquoise gradient.' },
  golden: { name: 'Golden', description: 'Polished royal gold with rich metallic reflections.' },
  shadow: { name: 'Shadow', description: 'Ebony shadow carapace lined with spectral violet veins.' },
  mechanical: { name: 'Mechanical', description: 'Brushed titanium plating with cybernetic copper joints.' },
  electric: { name: 'Electric', description: 'Electric-blue conductors charged with static arcs.' },
  solar: { name: 'Solar', description: 'Incandescent amber and white-gold glow of a young star.' },
  obsidian: { name: 'Obsidian', description: 'Razor-sharp black volcanic glass edged in scarlet.' },
  phantom: { name: 'Phantom', description: 'Semi-transparent ethereal form wrapped in cyan mist.' },
  spectral: { name: 'Spectral', description: 'Shimmering spectral turquoise drifting between dimensions.' },
  storm: { name: 'Storm', description: 'Thunder-gray plating charged with turquoise and amber bolts.' },
  thunder_arc: { name: 'Thunder Serpent', description: 'Golden electric arcs surge down its spine on every lane shift.' },
  magma_core: { name: 'Magma Serpent', description: 'Living incandescent rock with a molten volcanic core.' },
  aurora_borealis: { name: 'Aurora Serpent', description: 'Iridescent emerald and violet waves from polar skies.' },
  imperial_jade: { name: 'Imperial Serpent', description: 'Carved royal jade adorned with dynastic gold ornaments.' },
  neon_cyber: { name: 'Neon Circuit', description: 'Dark synthetic fiber chassis traced with glowing cyan circuits.' },
  cosmic: { name: 'Cosmic', description: 'Deep stellar indigo illuminated by neon constellations.' },
  crystalline: { name: 'Crystalline', description: 'Translucent prismatic quartz with high-refraction facets.' },
  draconic: { name: 'Draconic', description: 'Armored crimson scales worthy of ancient dragon valleys.' },
  celestial: { name: 'Celestial', description: 'Luminous ivory adorned with golden celestial filigree.' },
  guardian: { name: 'Guardian', description: 'Sacred fortress bronze with a protective emerald core.' },
  eclipse_duality: { name: 'Eclipse Serpent', description: 'Half solar penumbra, half blazing gold of a total eclipse.' },
  tempest_lord: { name: 'Tempest Sovereign', description: 'Armored cyclonic mantle powered by a blue lightning core.' },
  astral_weaver: { name: 'Astral Serpent', description: 'Woven from violet nebula dust and living constellations.' },
  ancient_sovereign: { name: 'Serpent of the Ancients', description: 'Living dark jade sculpture etched with ancestral glyphs.' },
  chaos_hydra: { name: 'Chaos Serpent', description: 'Unstable crimson and violet rifts radiating entropic energy.' },
  chrono_time: { name: 'Chrono Serpent', description: 'Golden clockwork and sapphire temporal streams in sync.' },
  void_null: { name: 'Void Serpent', description: 'Pure dimensional abyss silhouette outlined in ultraviolet.' },
  infinity_primordial: { name: 'Infinity Serpent', description: 'Supreme relic forged in prismatic platinum and boundless light.' },
  bamboo_viper: { name: 'Bamboo Viper', description: 'Segmented bamboo green with sleek high-jungle dorsal plates.' },
  canyon_copper: { name: 'Canyon Copper', description: 'Copper-tinted scales with warm metallic desert sheen.' },
  tidal_aqua: { name: 'Turquoise Tide', description: 'Hydrodynamic turquoise body with sleek dorsal fins.' },
  slate_sentinel: { name: 'Slate Sentinel', description: 'Reinforced slate-gray plates built for ruin expeditions.' },
  ember_skink: { name: 'Young Ember', description: 'Warm charcoal scales split by glowing orange crests.' },
  mist_crawler: { name: 'Mist Crawler', description: 'Semi-translucent silver scales shaped by swamp vapors.' },
  quartz_prism: { name: 'Quartz Prism', description: 'Translucent prismatic blades reflecting rose and cyan light.' },
  biolume_fern: { name: 'Biolume Fern', description: 'Luminous botanical veins pulsing to the rhythm of the run.' },
  sandstorm_cobalt: { name: 'Storm Cobalt', description: 'Cobalt-blue carapace honed against fierce desert gales.' },
  frostbite_fang: { name: 'Frostbite Fang', description: 'Swept glacial spikes sculpted from eternal ice.' },
  swamp_oracle: { name: 'Swamp Oracle', description: 'Dark scales inscribed with phosphorescent swamp runes.' },
  temple_bronze: { name: 'Temple Bronze', description: 'Ceremonial engraved bronze armor from the Lost Temple.' },
  crimson_scale: { name: 'Crimson Scale', description: 'Young draconic shell in deep ruby with golden crests.' },
  neon_emerald_edge: { name: 'Neon Emerald', description: 'Entry-tier Neon Line with laser-green energy rails.' },
  aero_dart: { name: 'Aero Dart', description: 'Tapered silhouette built for crisp dodges against head-on charges.' },
  silver_crest: { name: 'Silver Crest', description: 'Polished silver scales accented with sky-blue trim.' },
  crystal_citadel: { name: 'Crystal Guardian', description: 'Prismatic form faceted in the spires of Crystal City.' },
  mech_overdrive: { name: 'Cyber-Titanium', description: 'Modular exoskeleton with plasma core and articulated plates.' },
  eagle_challenger: { name: 'Sky Hunter', description: 'Golden plumes and light plating tempered in aerial duels.' },
  dragon_valley_apex: { name: 'Valley Wyrm', description: 'Sculpted dragon horns and blazing crest of Dragon Valley.' },
  glacial_empress: { name: 'Glacial Empress', description: 'Absolute frost crown with translucent prisms of the Glacial Kingdom.' },
  magma_leviathan: { name: 'Lava Leviathan', description: 'Deep magma rifts beneath incandescent basalt plates.' },
  neon_hyper_cyan: { name: 'Neon Hyper-Cyan', description: 'Legendary Neon Line with continuous photonic rails and ice-blue core.' },
  sky_archon: { name: 'Archipelago Archon', description: 'Winged ivory and sapphire armor forged in the Suspended Archipelago.' },
  abyssal_crystal_emperor: { name: 'Abyssal Crystal Sovereign', description: 'Translucent abyssal structure crowned with ultraviolet quartz spikes.' },
  celestial_garden_seraph: { name: 'Celestial Garden Seraph', description: 'Solar gold and luminous translucent filigree from sacred heights.' },
  firmament_titan: { name: 'Firmament Titan', description: 'Floating monolithic sculpture from the Firmament Ruins.' },
  sky_predator_bane: { name: 'Eagle Nemesis', description: 'Winged armor forged by surviving repeated Predator Eagle strikes.' },
  vortex_sovereign: { name: 'Vortex Sovereign', description: 'Translucent bioluminescent core sustained by pure energy rings.' },
  pyroclast_god: { name: 'Pyroclast Deity', description: 'Living magma crowned with obsidian plates and fiery horns.' },
  omega_holo_wyrm: { name: 'Omega Holo-Wyrm', description: 'Quantum circuit structure engineered for peak velocity.' },
  neon_pulse_cyan: { name: 'Cyan Neon Pulse', description: 'Exclusive Neon Line: dark carbon body with pulsing cyan spine and rails.' },
  neon_crimson_blade: { name: 'Neon Crimson Blade', description: 'Neon Line: graphite chassis sliced by high-contrast ruby streaks.' },
  neon_violet_synth: { name: 'Neon Violet Synth', description: 'Neon Line: energized ultraviolet outlines glowing on every turn.' },
  neon_solar_gold: { name: 'Neon Solar Gold', description: 'Neon Line: radiant golden tracks across anodized black armor.' },
  neon_acid_volt: { name: 'Neon Acid Volt', description: 'Neon Line: high-voltage lime discharge running along the flanks.' },
  neon_magenta_prism: { name: 'Neon Magenta Prism', description: 'Neon Line: holographic magenta and cyan rings orbiting the body.' },
  neon_phantom_ice: { name: 'Neon Spectral Ice', description: 'Neon Line: translucent arctic-blue core lined with photonic filaments.' },
  neon_jade_flux: { name: 'Neon Jade Flux', description: 'Neon Line: cybernetic jade geometry honoring the Neon Wilds.' },
  festival_aurora: { name: 'Festive Aurora', description: 'Special iridescent edition featuring multi-faceted lateral crystals.' },
  sky_interceptor: { name: 'Royal Interceptor', description: 'Aerodynamic special edition awarded to challengers of the skies.' },
  obsidian_prism_sp: { name: 'Prismatic Obsidian', description: 'Special edition in faceted black glass with an amber core.' },
  neon_overlord: { name: 'Neon Sovereign', description: 'Pinnacle of the Neon Line with twin holo rings and blazing crest.' },
  secret_rune_keeper: { name: 'Hidden Rune Keeper', description: 'Secret relic engraved with indecipherable glyphs from lost expeditions.' },
  secret_neon_ghost: { name: 'Neon Phantom Zero', description: 'Secret Neon Line prototype gliding through the night in translucent cyan.' },
  secret_abyss_wyrm: { name: 'Abyssal Veil Serpent', description: 'Secret entity sculpted from dark crystal and liquid shadows.' },
  secret_solar_cipher: { name: 'Golden Solar Cipher', description: 'Secret relic forged in celestial gold and starfire.' },
  secret_eagle_sovereign: { name: 'Secret Black Plume', description: 'Clandestine trophy earned by outlasting the Eagle dives.' },
  secret_magma_core_x: { name: 'Hidden Crimson Core', description: 'Secret volcanic rift uncovered only on relentless endurance runs.' },
  secret_frost_monolith: { name: 'Secret Arctic Monolith', description: 'Ancestral crystallization found beyond the borders of the Glacial Kingdom.' },
  secret_quantum_matrix: { name: 'Secret Quantum Matrix', description: 'Secret entity of floating circuits unlocked through absolute mastery.' },
  runa_alfabetica: { name: 'Alphabetic Rune', description: 'Dark blue-obsidian scales etched with shimmering arcane letters.' },
  escriba_neon: { name: 'Neon Scribe', description: 'Luminous cyan-emerald typography etched over a dark synthetic shell.' },
  sigilo_solar: { name: 'Solar Sigil', description: 'Ancient golden letters carved into bronze plates and glowing amber.' },
  codigo_prismatico: { name: 'Prismatic Code', description: 'Translucent prisms projecting glowing characters along the spine.' },
  matriz_alfanumerica: { name: 'Alphanumeric Matrix', description: 'High-frequency neon-green stream of living codes and characters.' },
  grimorio_escarlate: { name: 'Scarlet Grimoire', description: 'Ruby draconic binding traced with flaming runic verses.' },
  oraculo_dos_glifos: { name: 'Glyph Oracle', description: 'Orbital sapphire and gold glyphs brightening with serpent speed.' },
  serpente_codex: { name: 'Codex Serpent', description: 'Ancestral relic engraved with prismatic tablets of ancient lore.' },
  cripto_hidra: { name: 'Holo Crypto-Hydra', description: 'Floating holographic runes synced in dual ultraviolet frequency.' },
  imperatriz_dos_sigilos: { name: 'Sigil Empress', description: 'Mythic ivory and platinum sculpture adorned with living celestial letters.' },
  quimera_criptica: { name: 'Cryptic Chimera', description: 'Mirrored black plates sliced by a quantum character matrix.' },
  secreta_alfabeto_primordial: { name: 'Primordial Alphabet', description: 'Secret entity channeling the entire runic alphabet in golden prisms.' },
  secreta_biblia_runica: { name: 'Secret Rune Codex', description: 'Holographic secret relic forged by masters of hidden script.' },
};

const HAT_EN: Record<string, LocalizedNameDesc> = {
  none: { name: 'No Headwear', description: 'Uncovered head showcasing the serpent’s natural silhouette.' },
  explorer_hat: { name: 'Explorer Hat', description: 'Wide-brimmed rugged hat built for ruin expeditions.' },
  bandana: { name: 'Tactical Bandana', description: 'Tactical headband with trailing ribbons behind the crest.' },
  adventurer_hat: { name: 'Adventurer Hat', description: 'Classic hunter hat trimmed with an emerald band.' },
  tiara: { name: 'Royal Tiara', description: 'Delicate tiara set with a shimmering central gem.' },
  leaf_crest: { name: 'Jungle Plume', description: 'Natural ornament featuring a bioluminescent side feather.' },
  medieval_helmet: { name: 'Medieval Helmet', description: 'Steel helm fitted with a reinforced front visor.' },
  warrior_helm: { name: 'Warrior Helm', description: 'Spartan helm topped with a high dorsal crest.' },
  pirate_hat: { name: 'Pirate Tricorne', description: 'Classic tricorne marked with a golden front emblem.' },
  ancient_mask: { name: 'Ancient Mask', description: 'Ritual stone mask carved with turquoise inlays.' },
  deco_horns: { name: 'Sculpted Horns', description: 'Pair of curved sculpted horns sweeping backward.' },
  cyber_goggles: { name: 'Cyber Goggles', description: 'Panoramic visor with energized lenses.' },
  hood: { name: 'Arcane Hood', description: 'Shadowed hood tailored to the serpent’s head.' },
  frost_circlet: { name: 'Glacial Circlet', description: 'Eternal ice band tipped with sapphire points.' },
  samurai_kabuto: { name: 'Kabuto Helm', description: 'Layered eastern armor topped with a golden crescent crest.' },
  crown: { name: 'Royal Crown', description: 'Jeweled five-point royal gold crown.' },
  wizard_hat: { name: 'Wizard Hat', description: 'Mystical pointed hat wrapped in a glowing arcane ribbon.' },
  tech_helmet: { name: 'Tech Helmet', description: 'Aerodynamic helmet with integrated neon visor.' },
  volcanic_helm: { name: 'Volcanic Helm', description: 'Forged iron helm glowing with living embers.' },
  mech_helmet: { name: 'Mech Helmet', description: 'Modular armor fitted with twin telemetry antennae.' },
  astro_visor: { name: 'Orbital Visor', description: 'Translucent stellar dome built for extreme speeds.' },
  temple_miter: { name: 'Temple Miter', description: 'Ceremonial bronze and emerald temple relic.' },
  pharaoh_nemes: { name: 'Nemes Crown', description: 'Golden ornament of the eternal sands with a cyan core.' },
  crystal_helm: { name: 'Crystal Helm', description: 'Crown and plates forged from luminous quartz.' },
  shadow_crown: { name: 'Shadow Crown', description: 'Black obsidian spikes radiating violet energy.' },
  dragon_mask: { name: 'Dragon Mask', description: 'Armored draconic faceplate with blazing horns.' },
  luminous_halo: { name: 'Luminous Halo', description: 'Radiant orbital ring hovering above the head.' },
  abyssal_crest: { name: 'Abyssal Crest', description: 'Deep-trench dorsal fin crowned with glowing gems.' },
  celestial_diadem: { name: 'Celestial Diadem', description: 'Golden frontal wings consecrated in the firmament.' },
  chaos_spikes: { name: 'Chaos Spikes', description: 'Asymmetric crown of obsidian shards and plasma.' },
  infinity_rings: { name: 'Infinity Rings', description: 'Triple luminous gyroscope floating above the crown.' },
};

const EFFECT_EN: Record<string, LocalizedNameDesc> = {
  none: { name: 'Natural Default', description: 'No extra ornaments along the body and tail.' },
  emerald_leaves: { name: 'Emerald Sprouts', description: 'Vibrant leafy crests growing along the body.' },
  neon_trail: { name: 'Luminous Trail', description: 'Energy ribbons and bright particles streaming along the body.' },
  scale_runes: { name: 'Runic Scales', description: 'Luminous ancestral markings etched onto every segment.' },
  aqua_fins: { name: 'Lateral Fins', description: 'Aerodynamic fins mounted along the flanks.' },
  frost_aura: { name: 'Ice Crystals', description: 'Glacial side blades and a chill shimmer on the tail.' },
  magma_ribs: { name: 'Magma Ribs', description: 'Incandescent thermal plates lining the flanks.' },
  titanium_armor: { name: 'Armor Plates', description: 'Segmented heavy-duty dorsal titanium plating.' },
  crystal_spines: { name: 'Crystal Spines', description: 'Prismatic spikes aligned down the entire spine.' },
  flame_tail: { name: 'Blazing Tail', description: 'Fiery tail crest trailing continuous sparks.' },
  electric_coils: { name: 'Electric Coils', description: 'Voltaic arc conductors encircling each segment.' },
  shadow_blades: { name: 'Shadow Blades', description: 'Razor-sharp purple obsidian fins slicing the air.' },
  prism_shields: { name: 'Prism Shields', description: 'Defensive hexagonal crystal side plates.' },
  abyss_tendrils: { name: 'Abyssal Fins', description: 'Bioluminescent deep-sea fins trailing cool light.' },
  void_wisps: { name: 'Shadow Aura', description: 'Violet shards drifting beside the spine and tail.' },
  solar_arcs: { name: 'Solar Arcs', description: 'Golden rings orbiting the serpent’s body.' },
  starlight_dust: { name: 'Starlight Dust', description: 'Radiant orbital gems leaving a cosmic trail.' },
  tempest_wings: { name: 'Tempest Wings', description: 'Twin aerodynamic winglets charged with lightning.' },
  phoenix_feathers: { name: 'Phoenix Plumes', description: 'Fiery golden feathers running down the spine.' },
  chrono_rings: { name: 'Chrono Rings', description: 'Twin chronometric hoops spinning around the body.' },
  infinity_orbit: { name: 'Infinity Orbit', description: 'Prismatic satellites orbiting smoothly around the serpent.' },
};

const SECRET_CHAR_EN: Record<string, LocalizedSecretCopy> = {
  char_ancient: {
    name: 'Elder Relic',
    title: 'Living Monolith',
    lore: 'Awakened after centuries asleep beneath the pillars of the Lost Temple.',
  },
  char_storm: {
    name: 'Thunder Fury',
    title: 'Voltaic Core',
    lore: 'Channels magnetic lightning into every high-speed turn.',
  },
  char_frost: {
    name: 'Glacial Valkyrie',
    title: 'Mountain Blade',
    lore: 'Carved by the winds of the Frozen Mountains—swift and razor-sharp.',
  },
  char_shadow: {
    name: 'Umbral Wraith',
    title: 'Veil Walker',
    lore: 'Glides silently between dimensions draped in liquid twilight and arcane runes.',
  },
  char_crystal: {
    name: 'Prismatic Sovereign',
    title: 'Keeper of the Abyss',
    lore: 'Sculpted in pure quartz, refracting every neon beam along the track.',
  },
  char_tempest: {
    name: 'Cyclone Serpent',
    title: 'Fury of the Gales',
    lore: 'Born above the Suspended Archipelago where lightning shapes the path.',
  },
  char_guardian: {
    name: 'Golden Sentinel',
    title: 'Fortress Protector',
    lore: 'Armored to endure relentless pursuits through the fallen bastions.',
  },
  char_inferno: {
    name: 'Blazing Hydra',
    title: 'Magma Sovereign',
    lore: 'Tempered in molten magma of the Active Volcano, every scale burns like live embers.',
  },
  char_eclipse: {
    name: 'Lunar Umbra',
    title: 'Balance of Sun & Night',
    lore: 'Unites the gold of the solar crown with the dark veil of endless night.',
  },
  char_dragon: {
    name: 'Neon Wyrm',
    title: 'Lord of Draconic Flames',
    lore: 'Forged in the volcanic furnaces, merging armored scales with bioluminescent fire.',
  },
  char_phoenix: {
    name: 'Solar Firebird',
    title: 'Reborn from Embers',
    lore: 'Shines with golden plumage and pure flame that lights the deepest caverns.',
  },
  char_celestial: {
    name: 'Astral Seraph',
    title: 'Starfarer',
    lore: 'Luminous entity of the starlit sanctuaries and the Firmament Ruins.',
  },
  char_infinity: {
    name: 'Eternal Ouroboros',
    title: 'Prismatic Eternity',
    lore: 'Conceived beyond the borders of every known biome.',
  },
};

const CORE_MISSIONS_EN: Record<string, LocalizedNameDesc> = {
  skill_air_master: {
    name: 'Air Mastery',
    description: 'Accumulate 35 seconds airborne through precise jumps.',
  },
  skill_leap_35: {
    name: 'Relentless Leap',
    description: 'Jump over 30 obstacles in a single run.',
  },
  skill_slide_30: {
    name: 'Lethal Slide',
    description: 'Slide underneath 25 obstacles.',
  },
  skill_lane_dance: {
    name: 'Lane Dance',
    description: 'Switch lanes 50 times in a row without colliding.',
  },
  skill_streak_25: {
    name: 'Absolute Flow',
    description: 'Clear 25 consecutive obstacles without a mistake.',
  },
  skill_crystals_120: {
    name: 'Intense Mining',
    description: 'Collect 110 crystals in a single run.',
  },
  skill_survive_4m: {
    name: 'Neon Marathon',
    description: 'Survive for 210 seconds in a single run.',
  },
  skill_purist_2500: {
    name: 'Purist Runner',
    description: 'Travel 2,000 meters in one run without activating the Shield.',
  },
  skill_perfect_dodges: {
    name: 'Supreme Reflexes',
    description: 'Perform 20 perfect dodges (clean jump or slide).',
  },
  skill_shield_block: {
    name: 'Energy Bulwark',
    description: 'Block 3 impacts using the Bioluminescent Shield.',
  },
  skill_air_crystals: {
    name: 'Sky Hunt',
    description: 'Collect 25 crystals while airborne.',
  },
  skill_high_speed_60: {
    name: 'Hypervelocity',
    description: 'Survive 55 seconds at high speed (>= 26 u/s).',
  },
  exp_forest_crystals: {
    name: 'Jungle Essence',
    description: 'Collect 55 crystals in Ancient or Bioluminescent Forests.',
  },
  exp_biome_transitions: {
    name: 'Realm Expeditionary',
    description: 'Cross 6 biome transition portals.',
  },
  exp_volcanic_dragon: {
    name: 'Heart of Flames',
    description: 'Travel 550m through Active Volcano, Magma Caverns, or Dragon Valley.',
  },
  exp_center_lane: {
    name: 'Precision Axis',
    description: 'Travel 400 consecutive meters in the center lane.',
  },
  exp_secret_letters: {
    name: 'Rune Decipherer',
    description: 'Collect 6 glowing secret runes on the track.',
  },
  spec_chase_90: {
    name: 'Relentless Escape',
    description: 'Survive active pursuits for 80 cumulative seconds.',
  },
  spec_chase_no_shield: {
    name: 'Natural Survivor',
    description: 'Escape 2 pursuits without breaking or activating a Shield.',
  },
  spec_no_hit_900: {
    name: 'Untouchable',
    description: 'Travel 900 meters in one run without taking a hit or being caught.',
  },
  cmp_neon_voyager: {
    name: 'Twin Voyager',
    description: 'Travel 1,200m and collect 60 crystals in the same run.',
  },
  cmp_acrobat_run: {
    name: 'Double Acrobat',
    description: 'Jump 12 obstacles and slide under 10 obstacles in the same run.',
  },
  cmp_hunter_evasion: {
    name: 'Trail Duel',
    description: 'Dodge 2 head-on adversaries and escape 1 pursuit.',
  },
  cmp_realm_miner: {
    name: 'Realm Miner',
    description: 'Cross 3 biome portals and collect 90 crystals.',
  },
  cmp_mythic_ascension: {
    name: 'Mythic Ascension',
    description: 'Travel 2,400m hitless, clear 35 obstacles in a row, and dodge 3 head-on threats.',
  },
};

const GENERATED_MISSION_EN: Record<
  string,
  {
    readonly names: readonly [string, string, string, string, string];
    readonly makeDesc: (target: number) => string;
  }
> = {
  mov_air: {
    names: ['Short Glide', 'Low Flight', 'Neon Wings', 'Sky Lord', 'Aerial Ascension'],
    makeDesc: (t) => `Accumulate ${t}s airborne during precise jumps.`,
  },
  mov_jump: {
    names: ['Agile Leap', 'Double Thrust', 'Supreme Vault', 'Endless Hurdle', 'Mythic Flight'],
    makeDesc: (t) => `Jump over ${t} obstacles in a single run.`,
  },
  mov_slide: {
    names: ['Quick Slide', 'Low Shadow', 'Hidden Passage', 'Total Flow', 'Slide Master'],
    makeDesc: (t) => `Slide under ${t} gates or lasers on the track.`,
  },
  mov_switch: {
    names: ['Zigzag', 'Sharp Shift', 'Swift Labyrinth', 'Lane Phantom', 'Lateral Specter'],
    makeDesc: (t) => `Perform ${t} consecutive lane switches without taking damage.`,
  },
  surv_time: {
    names: ['Endurance I', 'Steady Breath', 'Iron Trial', 'Long Expedition', 'Neon Immortality'],
    makeDesc: (t) => `Survive for ${t} seconds in a single run.`,
  },
  surv_nohit: {
    names: ['Clean Step', 'Intact Scales', 'Safe Passage', 'Invisible Armor', 'Mythic Perfection'],
    makeDesc: (t) => `Travel ${t}m straight without colliding.`,
  },
  surv_speed: {
    names: ['Acceleration', 'Turbulence', 'Cutting Wind', 'Sonic Break', 'Light Speed'],
    makeDesc: (t) => `Run for ${t} cumulative seconds above 26 u/s.`,
  },
  surv_dist: {
    names: ['First League', 'Millennial Mark', 'Grand Crossing', 'Neon Odyssey', 'Endless Horizon'],
    makeDesc: (t) => `Reach ${t} meters in a single run.`,
  },
  exp_trans: {
    names: ['First Portal', 'Realm Nomad', 'Neon Cartographer', 'Planar Walker', 'Conqueror of 20 Biomes'],
    makeDesc: (t) => `Cross ${t} biome transition portals.`,
  },
  exp_volc: {
    names: ['Hot Ashes', 'Lava Route', 'Draconic Forge', 'Volcanic Heart', 'Flame Sovereign'],
    makeDesc: (t) => `Travel ${t}m in volcanic biomes or Dragon Valley.`,
  },
  exp_ice: {
    names: ['Cold Breeze', 'Quartz Trail', 'Glacial Echo', 'Crystal Palace', 'Ice Sovereign'],
    makeDesc: (t) => `Travel ${t}m in glacial or crystal biomes.`,
  },
  exp_shadow: {
    names: ['Dark Mist', 'Hidden Swamp', 'Abyssal Veil', 'Shadow Realm', 'Shadow Lord'],
    makeDesc: (t) => `Travel ${t}m through Shadow Realm, Swamp, or Abyss.`,
  },
  col_cryst: {
    names: ['Prospector', 'Collector', 'Rare Vein', 'Living Treasure', 'Crystal Avalanche'],
    makeDesc: (t) => `Collect ${t} crystals in a single run.`,
  },
  col_air: {
    names: ['Sky Claw', 'Celestial Catch', 'High Gleam', 'Crystal Storm', 'Shooting Star'],
    makeDesc: (t) => `Collect ${t} crystals while airborne.`,
  },
  col_letters: {
    names: ['Initial Rune', 'Archivist', 'Cryptographer', 'Secret Sage', 'Code Keeper'],
    makeDesc: (t) => `Collect ${t} glowing secret runes on the track.`,
  },
  col_pickups: {
    names: ['Energized', 'Quick Attunement', 'Living Arsenal', 'Neon Overcharge', 'Energy Mastery'],
    makeDesc: (t) => `Pick up ${t} temporary abilities on the track.`,
  },
  cmb_frontal: {
    names: ['Head to Head', 'Cold Dodge', 'Duelist', 'Siege Breaker', 'Charger Bane'],
    makeDesc: (t) => `Successfully dodge ${t} head-on adversaries.`,
  },
  cmb_escape: {
    names: ['Clean Escape', 'Out of Reach', 'Impossible Prey', 'Lethal Velocity', 'Escape King'],
    makeDesc: (t) => `Survive and escape ${t} full pursuits.`,
  },
  mst_streak: {
    names: ['Clean Rhythm', 'Pure Sequence', 'Flawless', 'Absolute Precision', 'Divine Flow'],
    makeDesc: (t) => `Clear ${t} consecutive obstacles without colliding.`,
  },
  mst_dodges: {
    names: ['Agile Reflex', 'Sharp Eye', 'Pure Instinct', 'Dodge Master', 'Intangible Legend'],
    makeDesc: (t) => `Perform ${t} perfect dodges with jumps or slides.`,
  },
};

const COMPOUND_SUBLABEL_EN: Record<string, string> = {
  '1.200m': '1,200m',
  '60 cristais': '60 crystals',
  '12 saltos': '12 jumps',
  '10 deslizes': '10 slides',
  '2 frontais': '2 head-on',
  '1 fuga': '1 escape',
  '3 biomas': '3 biomes',
  '90 cristais': '90 crystals',
  '2.400m sem dano': '2,400m hitless',
  '35 seguidos': '35 streak',
  '3 frontais': '3 head-on',
};

export function translateRarity(rarity: SkinRarity, locale: LocaleId = i18n.getLocale()): string {
  return i18n.t(`rarity.${rarity}`, undefined, locale);
}

export function translateUnlockMethod(method: UnlockMethod, locale: LocaleId = i18n.getLocale()): string {
  return i18n.t(`unlockMethod.${method}`, undefined, locale);
}

export function translateBiomeName(themeId: EnvironmentThemeId | string, locale: LocaleId = i18n.getLocale()): string {
  const id = themeId as EnvironmentThemeId;
  if (locale === 'en' && BIOME_NAMES_EN[id]) {
    return BIOME_NAMES_EN[id];
  }
  return ENVIRONMENT_THEMES[id]?.name ?? BIOME_NAMES_EN[id] ?? String(themeId);
}

export function translateBiomeStage(stage: BiomeInternalStage, locale: LocaleId = i18n.getLocale()): string {
  if (locale === 'pt-BR') {
    return BIOME_STAGE_LABELS[stage] ?? stage;
  }
  return i18n.t(`biomeStage.${stage}`, undefined, locale);
}

export function translateTunnelStyle(styleId: TunnelStyleId | null | undefined, locale: LocaleId = i18n.getLocale()): string {
  if (!styleId) return '';
  if (locale === 'en' && TUNNEL_NAMES_EN[styleId]) {
    return TUNNEL_NAMES_EN[styleId];
  }
  return TUNNEL_STYLE_CATALOG[styleId]?.label ?? TUNNEL_NAMES_EN[styleId] ?? styleId;
}

export function translateChaserName(type: ChaserType, locale: LocaleId = i18n.getLocale()): string {
  if (locale === 'en' && CHASER_NAMES_EN[type]) {
    return CHASER_NAMES_EN[type];
  }
  return CHASER_CATALOG[type]?.name ?? CHASER_NAMES_EN[type] ?? type;
}

export function translateChaserStatus(chaser: ChaserSnapshot, locale: LocaleId = i18n.getLocale()): string {
  const isEagle = chaser.type === ChaserType.PREDATOR_EAGLE;
  if (isEagle && chaser.eagleState !== 'NONE') {
    if (chaser.eagleBossState && chaser.eagleBossState !== 'IDLE') {
      return i18n.t(`chaser.eagleBoss.${chaser.eagleBossState}`, undefined, locale);
    }
    return i18n.t(`chaser.eagle.${chaser.eagleState}`, undefined, locale);
  }
  if (chaser.phase === 'APPROACHING_INTRO') {
    if (chaser.introStage === 'CLUE' || chaser.introStage === 'EMERGING' || chaser.introStage === 'STALKING') {
      return i18n.t(`chaser.intro.${chaser.introStage}`, undefined, locale);
    }
  }
  return i18n.t(`chaser.band.${chaser.distanceState}`, undefined, locale);
}

export function translateFrontalAdversaryName(
  type: FrontalAdversaryType,
  locale: LocaleId = i18n.getLocale(),
): string {
  if (locale === 'en' && FRONTAL_NAMES_EN[type]) {
    return FRONTAL_NAMES_EN[type];
  }
  return FRONTAL_ADVERSARY_CATALOG[type]?.name ?? FRONTAL_NAMES_EN[type] ?? type;
}

export function translateAbility(id: AbilityId, locale: LocaleId = i18n.getLocale()): LocalizedAbilityCopy {
  if (locale === 'en' && ABILITY_EN[id]) {
    return ABILITY_EN[id];
  }
  const def = ABILITY_CATALOG[id];
  return {
    name: def.name,
    shortName: def.shortName,
    description: def.description,
  };
}

export function translatePowerUp(type: PowerUpType, locale: LocaleId = i18n.getLocale()): LocalizedAbilityCopy {
  if (locale === 'en' && POWERUP_EN[type]) {
    return POWERUP_EN[type];
  }
  const spec = POWERUP_CATALOG[type];
  return {
    name: spec.name,
    shortName: spec.shortName,
    description: spec.description,
  };
}

export function translateBodySkin(spec: BodySkinSpec, locale: LocaleId = i18n.getLocale()): LocalizedNameDesc {
  if (locale === 'en' && BODY_SKIN_EN[spec.id]) {
    return BODY_SKIN_EN[spec.id];
  }
  return { name: spec.name, description: spec.description };
}

export function translateHat(spec: HatSpec, locale: LocaleId = i18n.getLocale()): LocalizedNameDesc {
  if (locale === 'en' && HAT_EN[spec.id]) {
    return HAT_EN[spec.id];
  }
  return { name: spec.name, description: spec.description };
}

export function translateBodyEffect(spec: BodyEffectSpec, locale: LocaleId = i18n.getLocale()): LocalizedNameDesc {
  if (locale === 'en' && EFFECT_EN[spec.id]) {
    return EFFECT_EN[spec.id];
  }
  return { name: spec.name, description: spec.description };
}

export function translateUnlockRequirement(
  spec: {
    readonly id: string;
    readonly price: number;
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
  },
  locale: LocaleId = i18n.getLocale(),
): string {
  if (spec.id === 'emerald') return i18n.t('unlockReq.starter', undefined, locale);
  if (spec.id === 'none') return i18n.t('unlockReq.default', undefined, locale);
  if (spec.id === 'infinity_primordial') return i18n.t('unlockReq.infinitySpecial', undefined, locale);

  const tr = spec.unlockTrigger;
  if (tr) {
    if (typeof tr.level === 'number') {
      return i18n.t('unlockReq.level', { level: tr.level }, locale);
    }
    if (tr.biomeId) {
      return i18n.t('unlockReq.biome', { biome: translateBiomeName(tr.biomeId, locale) }, locale);
    }
    if (typeof tr.minDistance === 'number') {
      return i18n.t('unlockReq.distance', { distance: i18n.formatNumber(tr.minDistance, locale) }, locale);
    }
    if (typeof tr.minMissions === 'number') {
      return i18n.t('unlockReq.missions', { count: tr.minMissions }, locale);
    }
    if (typeof tr.minChasesEscaped === 'number') {
      return i18n.t('unlockReq.chases', { count: tr.minChasesEscaped }, locale);
    }
    if (typeof tr.minEagleEscaped === 'number') {
      return tr.minEagleEscaped === 1
        ? i18n.t('unlockReq.eagleSingle', undefined, locale)
        : i18n.t('unlockReq.eaglePlural', { count: tr.minEagleEscaped }, locale);
    }
    if (typeof tr.minFrontalDodged === 'number') {
      return i18n.t('unlockReq.frontal', { count: tr.minFrontalDodged }, locale);
    }
    if (typeof tr.minSecretWords === 'number') {
      return tr.minSecretWords === 1
        ? i18n.t('unlockReq.secretSingle', undefined, locale)
        : i18n.t('unlockReq.secretPlural', { count: tr.minSecretWords }, locale);
    }
  }

  if (spec.unlockMethod === 'PURCHASE' && spec.price > 0) {
    return i18n.t('unlockReq.purchase', { price: i18n.formatNumber(spec.price, locale) }, locale);
  }

  return locale === 'pt-BR' ? spec.unlockRequirementText : i18n.t('custom.unlockByPlaying', undefined, locale);
}

/**
 * Translates a Secret Character ONLY when unlocked.
 * When locked, returns strictly non-spoiler concealed labels so no secret word,
 * hint, or character identity is ever exposed in either language.
 */
export function translateSecretCharacter(
  spec: SecretWordCharacterSpec,
  unlocked: boolean,
  locale: LocaleId = i18n.getLocale(),
): LocalizedSecretCopy {
  if (!unlocked) {
    return {
      name: i18n.t('custom.secretHiddenName', undefined, locale),
      title: i18n.t('custom.secretHiddenTitle', undefined, locale),
      lore: i18n.t('custom.secretHiddenDesc', undefined, locale),
    };
  }
  if (locale === 'en' && SECRET_CHAR_EN[spec.id]) {
    return SECRET_CHAR_EN[spec.id];
  }
  return {
    name: spec.name,
    title: spec.title,
    lore: spec.lore,
  };
}

export function translateMissionCategory(cat: MissionCategory, locale: LocaleId = i18n.getLocale()): string {
  return i18n.t(`mission.cat.${cat}`, undefined, locale);
}

export function translateMissionCycle(cycle: MissionCycle, locale: LocaleId = i18n.getLocale()): string {
  return i18n.t(`mission.cycle.${cycle}`, undefined, locale);
}

export function translateMissionDifficulty(diff: MissionDifficulty, locale: LocaleId = i18n.getLocale()): string {
  return i18n.t(`mission.diff.${diff}`, undefined, locale);
}

export function translateCompoundSubLabel(label: string, locale: LocaleId = i18n.getLocale()): string {
  if (locale === 'pt-BR') return label;
  return COMPOUND_SUBLABEL_EN[label] ?? label;
}

export function translateMission(
  def: MissionDefinition,
  locale: LocaleId = i18n.getLocale(),
): {
  readonly name: string;
  readonly description: string;
  readonly compoundLabels: readonly string[];
} {
  if (locale === 'pt-BR') {
    return {
      name: def.name,
      description: def.description,
      compoundLabels: (def.compoundConditions ?? []).map((c) => c.label),
    };
  }

  const core = CORE_MISSIONS_EN[def.id];
  if (core) {
    return {
      name: core.name,
      description: core.description,
      compoundLabels: (def.compoundConditions ?? []).map(
        (c) => COMPOUND_SUBLABEL_EN[c.label] ?? c.label,
      ),
    };
  }

  const tierMatch = def.id.match(/^(.+)_t([1-5])$/);
  if (tierMatch) {
    const [, prefix, tierStr] = tierMatch;
    const tierIdx = Number(tierStr) - 1;
    const gen = GENERATED_MISSION_EN[prefix];
    if (gen && tierIdx >= 0 && tierIdx < 5) {
      return {
        name: gen.names[tierIdx],
        description: gen.makeDesc(def.target),
        compoundLabels: [],
      };
    }
  }

  return {
    name: def.name,
    description: def.description,
    compoundLabels: (def.compoundConditions ?? []).map((c) => COMPOUND_SUBLABEL_EN[c.label] ?? c.label),
  };
}

export function translateIntegrityReason(reason: string, locale: LocaleId = i18n.getLocale()): string {
  if (locale === 'pt-BR') return reason;
  const lower = reason.toLowerCase();
  if (lower.includes('validada') || lower.includes('validated')) return i18n.t('integrity.valid', undefined, locale);
  if (lower.includes('finito') || lower.includes('nan')) return i18n.t('integrity.nonFinite', undefined, locale);
  if (lower.includes('negativ')) return i18n.t('integrity.negative', undefined, locale);
  if (lower.includes('curta') || lower.includes('duração mínima')) return i18n.t('integrity.durationTooShort', undefined, locale);
  if (lower.includes('velocidade')) return i18n.t('integrity.speedExceeded', undefined, locale);
  if (lower.includes('pontuação') || lower.includes('score')) return i18n.t('integrity.scoreExceeded', undefined, locale);
  if (lower.includes('cristais')) return i18n.t('integrity.crystalsExceeded', undefined, locale);
  if (lower.includes('distância')) return i18n.t('integrity.distanceMismatch', undefined, locale);
  return reason;
}
