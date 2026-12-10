import * as THREE from 'three';
import { ABILITY_CATALOG, AbilityId } from '../config/abilityConfig';
import {
  DEFAULT_SNAKE_PROPORTIONS,
  getBodyEffectById,
  getBodySkinById,
  getHatById,
  type BodyEffectStyle,
  type BodySkinVisualSpec,
  type HatSpec,
  type SkinPatternStyle,
  type SnakeBodyModelStyle,
  type SnakeProportionSpec,
} from '../config/customizationConfig';
import { SNAKE_VISUAL_CONFIG } from '../config/gameConfig';
import { NEON_WILDS_PALETTE } from '../config/graphicsConfig';
import { ResourceManager } from '../core/ResourceManager';
import { CollectibleType } from '../game/Collectible';
import { OBSTACLE_SPECS, ObstacleType } from '../game/Obstacle';
import type { ActiveAppearanceLoadout } from '../progression/CustomizationManager';

export interface SnakeVisualRig {
  readonly root: THREE.Group;
  readonly headGroup: THREE.Group;
  readonly headAnatomyGroup: THREE.Group;
  readonly hatAnchor: THREE.Group;
  readonly headHatGroup: THREE.Group;
  readonly neckAnchor: THREE.Group;
  readonly bodyAnchor: THREE.Group;
  readonly segments: THREE.Group[];
  readonly segmentAnatomyGroups: THREE.Group[];
  readonly segmentAccessories: THREE.Group[];
  readonly tailAnchor: THREE.Group;
  readonly tailGroup: THREE.Group;
  readonly tailAnatomyGroup: THREE.Group;
  readonly tailAccessoryGroup: THREE.Group;
  readonly contactShadow: THREE.Mesh;
  readonly shieldBubble: THREE.Mesh;
  readonly dorsalMaterial: THREE.MeshPhysicalMaterial;
  readonly scalePlateMaterial: THREE.MeshStandardMaterial;
  readonly bellyMaterial: THREE.MeshStandardMaterial;
  readonly crestMaterial: THREE.MeshStandardMaterial;
  readonly eyeScleraMat: THREE.MeshStandardMaterial;
  readonly hatPrimaryMat: THREE.MeshStandardMaterial;
  readonly hatAccentMat: THREE.MeshStandardMaterial;
  proportion: SnakeProportionSpec;
  bodyModelStyle: SnakeBodyModelStyle;
  baseCrestEmissive: number;
  currentAppearanceKey: string;
}

export interface SharedGameplayMaterials {
  readonly rockMat: THREE.MeshStandardMaterial;
  readonly mossMat: THREE.MeshStandardMaterial;
  readonly woodMat: THREE.MeshStandardMaterial;
  readonly woodTrimMat: THREE.MeshStandardMaterial;
  readonly hazardCrystalMat: THREE.MeshPhysicalMaterial;
  readonly gateStoneMat: THREE.MeshStandardMaterial;
  readonly warningAmberMat: THREE.MeshStandardMaterial;
  readonly abyssDarkMat: THREE.MeshStandardMaterial;
  readonly commonCrystalMat: THREE.MeshPhysicalMaterial;
  readonly rareCrystalMat: THREE.MeshPhysicalMaterial;
  readonly ringGlowMat: THREE.MeshBasicMaterial;
  readonly magmaGlowMat: THREE.MeshStandardMaterial;
  readonly iceSpikeMat: THREE.MeshPhysicalMaterial;
  readonly techLaserMat: THREE.MeshStandardMaterial;
}

export function createSharedGameplayMaterials(
  resources: ResourceManager,
): SharedGameplayMaterials {
  return {
    rockMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x3b4952,
        roughness: 0.88,
        metalness: 0.06,
        flatShading: true,
      }),
    ),
    mossMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x1d4d3a,
        roughness: 0.82,
        metalness: 0.04,
      }),
    ),
    woodMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x6b4423,
        roughness: 0.85,
        metalness: 0.05,
      }),
    ),
    woodTrimMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x9c6b3b,
        roughness: 0.72,
        metalness: 0.08,
      }),
    ),
    hazardCrystalMat: resources.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: NEON_WILDS_PALETTE.dangerRuby,
        emissive: 0x991b1b,
        emissiveIntensity: 0.65,
        roughness: 0.16,
        metalness: 0.12,
        clearcoat: 1.0,
        flatShading: true,
      }),
    ),
    gateStoneMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x26353d,
        roughness: 0.74,
        metalness: 0.18,
      }),
    ),
    warningAmberMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: NEON_WILDS_PALETTE.amberKey,
        emissive: NEON_WILDS_PALETTE.amberKey,
        emissiveIntensity: 0.55,
        roughness: 0.28,
        metalness: 0.45,
      }),
    ),
    abyssDarkMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x05090b,
        emissive: 0x991b1b,
        emissiveIntensity: 0.18,
        roughness: 0.95,
        metalness: 0.0,
      }),
    ),
    commonCrystalMat: resources.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: NEON_WILDS_PALETTE.cyanCrystal,
        emissive: NEON_WILDS_PALETTE.cyanCrystal,
        emissiveIntensity: 0.55,
        roughness: 0.14,
        metalness: 0.1,
        clearcoat: 1.0,
      }),
    ),
    rareCrystalMat: resources.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: NEON_WILDS_PALETTE.amberKey,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.7,
        roughness: 0.12,
        metalness: 0.25,
        clearcoat: 1.0,
      }),
    ),
    ringGlowMat: resources.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.75,
      }),
    ),
    magmaGlowMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 1.05,
        roughness: 0.3,
        metalness: 0.1,
      }),
    ),
    iceSpikeMat: resources.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        emissive: 0x0284c7,
        emissiveIntensity: 0.42,
        roughness: 0.12,
        metalness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.9,
        flatShading: true,
      }),
    ),
    techLaserMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 1.2,
        roughness: 0.2,
        metalness: 0.2,
      }),
    ),
  };
}

function populateHatMesh(
  headHatGroup: THREE.Group,
  hat: HatSpec,
  hatPrimaryMat: THREE.MeshStandardMaterial,
  hatAccentMat: THREE.MeshStandardMaterial,
  resources: ResourceManager,
): void {
  while (headHatGroup.children.length > 0) {
    headHatGroup.remove(headHatGroup.children[0]);
  }

  hatPrimaryMat.color.setHex(hat.primaryColor);
  hatPrimaryMat.needsUpdate = true;
  hatAccentMat.color.setHex(hat.accentColor);
  hatAccentMat.emissive.setHex(hat.accentColor);
  hatAccentMat.emissiveIntensity = 0.55;
  hatAccentMat.needsUpdate = true;

  switch (hat.style) {
    case 'NONE':
      break;

    case 'CROWN':
    case 'SHADOW_CROWN': {
      const band = new THREE.Mesh(
        resources.getCachedGeometry('hat_crown_band', () => new THREE.CylinderGeometry(0.28, 0.24, 0.12, 8)),
        hatPrimaryMat,
      );
      band.position.set(0, 0.28, -0.04);
      headHatGroup.add(band);

      const spikeGeo = resources.getCachedGeometry('hat_crown_spike', () => new THREE.ConeGeometry(0.06, 0.24, 4));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const s = new THREE.Mesh(spikeGeo, hatAccentMat);
        s.position.set(Math.cos(a) * 0.22, 0.42, -0.04 + Math.sin(a) * 0.22);
        headHatGroup.add(s);
      }
      break;
    }

    case 'MEDIEVAL_HELMET':
    case 'WARRIOR_HELM':
    case 'VOLCANIC_HELM': {
      const dome = new THREE.Mesh(
        resources.getCachedGeometry('hat_helm_dome', () => new THREE.BoxGeometry(0.82, 0.34, 0.84)),
        hatPrimaryMat,
      );
      dome.position.set(0, 0.2, -0.02);
      const crest = new THREE.Mesh(
        resources.getCachedGeometry('hat_helm_crest', () => new THREE.BoxGeometry(0.14, 0.28, 0.68)),
        hatAccentMat,
      );
      crest.position.set(0, 0.44, -0.02);
      const visor = new THREE.Mesh(
        resources.getCachedGeometry('hat_helm_visor', () => new THREE.BoxGeometry(0.76, 0.12, 0.16)),
        hatAccentMat,
      );
      visor.position.set(0, 0.1, -0.44);
      headHatGroup.add(dome, crest, visor);
      break;
    }

    case 'EXPLORER_HAT':
    case 'ADVENTURER_HAT':
    case 'PIRATE_HAT': {
      const brim = new THREE.Mesh(
        resources.getCachedGeometry('hat_brim', () => new THREE.CylinderGeometry(0.64, 0.68, 0.07, 12)),
        hatPrimaryMat,
      );
      brim.position.set(0, 0.26, -0.05);
      const crown = new THREE.Mesh(
        resources.getCachedGeometry('hat_top', () => new THREE.CylinderGeometry(0.32, 0.38, 0.3, 8)),
        hatPrimaryMat,
      );
      crown.position.set(0, 0.42, -0.05);
      const ribbon = new THREE.Mesh(
        resources.getCachedGeometry('hat_ribbon', () => new THREE.CylinderGeometry(0.39, 0.39, 0.08, 8)),
        hatAccentMat,
      );
      ribbon.position.set(0, 0.32, -0.05);
      headHatGroup.add(brim, crown, ribbon);
      break;
    }

    case 'WIZARD_HAT': {
      const brim = new THREE.Mesh(
        resources.getCachedGeometry('hat_wiz_brim', () => new THREE.CylinderGeometry(0.64, 0.66, 0.06, 12)),
        hatPrimaryMat,
      );
      brim.position.set(0, 0.26, -0.04);
      const cone = new THREE.Mesh(
        resources.getCachedGeometry('hat_wiz_cone', () => new THREE.ConeGeometry(0.36, 0.85, 9)),
        hatPrimaryMat,
      );
      cone.position.set(0, 0.66, 0.02);
      cone.rotation.x = 0.22;
      const band = new THREE.Mesh(
        resources.getCachedGeometry('hat_wiz_band', () => new THREE.TorusGeometry(0.33, 0.04, 6, 14)),
        hatAccentMat,
      );
      band.rotation.x = Math.PI * 0.5;
      band.position.set(0, 0.33, -0.02);
      headHatGroup.add(brim, cone, band);
      break;
    }

    case 'TECH_HELMET':
    case 'MECH_HELMET': {
      const shell = new THREE.Mesh(
        resources.getCachedGeometry('hat_tech_shell', () => new THREE.BoxGeometry(0.84, 0.32, 0.86)),
        hatPrimaryMat,
      );
      shell.position.set(0, 0.22, -0.04);
      const visor = new THREE.Mesh(
        resources.getCachedGeometry('hat_tech_visor', () => new THREE.BoxGeometry(0.86, 0.12, 0.22)),
        hatAccentMat,
      );
      visor.position.set(0, 0.12, -0.38);
      const antGeo = resources.getCachedGeometry('hat_tech_ant', () => new THREE.BoxGeometry(0.06, 0.36, 0.06));
      for (const side of [-1, 1]) {
        const ant = new THREE.Mesh(antGeo, hatAccentMat);
        ant.position.set(side * 0.36, 0.42, 0.16);
        ant.rotation.x = -0.25;
        headHatGroup.add(ant);
      }
      headHatGroup.add(shell, visor);
      break;
    }

    case 'BANDANA': {
      const wrap = new THREE.Mesh(
        resources.getCachedGeometry('hat_bandana', () => new THREE.BoxGeometry(0.8, 0.14, 0.82)),
        hatPrimaryMat,
      );
      wrap.position.set(0, 0.22, -0.02);
      const tailGeo = resources.getCachedGeometry('hat_bandana_tail', () => new THREE.BoxGeometry(0.12, 0.07, 0.45));
      for (const side of [-1, 1]) {
        const tail = new THREE.Mesh(tailGeo, hatAccentMat);
        tail.position.set(side * 0.18, 0.24, 0.48);
        tail.rotation.y = side * 0.35;
        tail.rotation.x = -0.2;
        headHatGroup.add(tail);
      }
      headHatGroup.add(wrap);
      break;
    }

    case 'ANCIENT_MASK':
    case 'DRAGON_MASK': {
      const plate = new THREE.Mesh(
        resources.getCachedGeometry('hat_mask_plate', () => new THREE.BoxGeometry(0.76, 0.34, 0.38)),
        hatPrimaryMat,
      );
      plate.position.set(0, 0.14, -0.36);
      const crest = new THREE.Mesh(
        resources.getCachedGeometry('hat_mask_crest', () => new THREE.OctahedronGeometry(0.14, 0)),
        hatAccentMat,
      );
      crest.position.set(0, 0.32, -0.4);
      const hornGeo = resources.getCachedGeometry('hat_horn', () => new THREE.ConeGeometry(0.1, 0.45, 5));
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(hornGeo, hatAccentMat);
        horn.position.set(side * 0.28, 0.34, 0.1);
        horn.rotation.x = -Math.PI * 0.3;
        horn.rotation.z = side * -0.25;
        headHatGroup.add(horn);
      }
      headHatGroup.add(plate, crest);
      break;
    }

    case 'CRYSTAL_HELM': {
      const shardGeo = resources.getCachedGeometry('hat_cry_shard', () => new THREE.OctahedronGeometry(0.16, 0));
      for (const side of [-1, 0, 1]) {
        const shard = new THREE.Mesh(shardGeo, side === 0 ? hatAccentMat : hatPrimaryMat);
        shard.scale.set(0.65, 2.0, 0.65);
        shard.position.set(side * 0.24, 0.36, 0.04);
        shard.rotation.x = -0.35;
        shard.rotation.z = -side * 0.22;
        headHatGroup.add(shard);
      }
      break;
    }

    case 'DECO_HORNS': {
      const hornGeo = resources.getCachedGeometry('hat_deco_horn', () => new THREE.ConeGeometry(0.11, 0.52, 5));
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(hornGeo, hatPrimaryMat);
        horn.position.set(side * 0.27, 0.3, 0.2);
        horn.rotation.x = -Math.PI * 0.32;
        horn.rotation.z = side * -0.24;
        headHatGroup.add(horn);
      }
      break;
    }

    case 'CYBER_GOGGLES': {
      const frame = new THREE.Mesh(
        resources.getCachedGeometry('hat_goggle_frame', () => new THREE.BoxGeometry(0.86, 0.16, 0.16)),
        hatPrimaryMat,
      );
      frame.position.set(0, 0.1, -0.44);
      const lens = new THREE.Mesh(
        resources.getCachedGeometry('hat_goggle_lens', () => new THREE.BoxGeometry(0.76, 0.11, 0.18)),
        hatAccentMat,
      );
      lens.position.set(0, 0.1, -0.46);
      headHatGroup.add(frame, lens);
      break;
    }

    case 'TIARA': {
      const arc = new THREE.Mesh(
        resources.getCachedGeometry('hat_tiara_arc', () => new THREE.TorusGeometry(0.28, 0.035, 6, 12, Math.PI)),
        hatPrimaryMat,
      );
      arc.position.set(0, 0.26, -0.15);
      const gem = new THREE.Mesh(
        resources.getCachedGeometry('hat_tiara_gem', () => new THREE.OctahedronGeometry(0.1, 0)),
        hatAccentMat,
      );
      gem.position.set(0, 0.44, -0.2);
      headHatGroup.add(arc, gem);
      break;
    }

    case 'HOOD': {
      const cowl = new THREE.Mesh(
        resources.getCachedGeometry('hat_hood_cowl', () => new THREE.BoxGeometry(0.92, 0.52, 0.9)),
        hatPrimaryMat,
      );
      cowl.position.set(0, 0.16, 0.05);
      const trim = new THREE.Mesh(
        resources.getCachedGeometry('hat_hood_trim', () => new THREE.BoxGeometry(0.94, 0.1, 0.16)),
        hatAccentMat,
      );
      trim.position.set(0, 0.36, -0.36);
      headHatGroup.add(cowl, trim);
      break;
    }

    case 'LUMINOUS_HALO': {
      const ring = new THREE.Mesh(
        resources.getCachedGeometry('hat_halo_ring', () => new THREE.TorusGeometry(0.46, 0.045, 8, 22)),
        hatAccentMat,
      );
      ring.position.set(0, 0.52, 0.05);
      ring.rotation.x = Math.PI * 0.45;
      headHatGroup.add(ring);
      break;
    }

    case 'ABYSSAL_CREST': {
      const fin = new THREE.Mesh(
        resources.getCachedGeometry('hat_abyss_fin', () => new THREE.BoxGeometry(0.12, 0.52, 0.72)),
        hatPrimaryMat,
      );
      fin.position.set(0, 0.38, 0.08);
      fin.rotation.x = -0.24;
      const orb = new THREE.Mesh(
        resources.getCachedGeometry('hat_abyss_orb', () => new THREE.OctahedronGeometry(0.14, 0)),
        hatAccentMat,
      );
      orb.position.set(0, 0.46, -0.34);
      headHatGroup.add(fin, orb);
      break;
    }

    case 'CELESTIAL_DIADEM': {
      const band = new THREE.Mesh(
        resources.getCachedGeometry('hat_cel_band', () => new THREE.TorusGeometry(0.32, 0.04, 6, 16, Math.PI)),
        hatPrimaryMat,
      );
      band.position.set(0, 0.25, -0.1);
      const wingGeo = resources.getCachedGeometry('hat_cel_wing', () => new THREE.BoxGeometry(0.36, 0.14, 0.08));
      for (const side of [-1, 1]) {
        const w = new THREE.Mesh(wingGeo, hatAccentMat);
        w.position.set(side * 0.42, 0.34, 0.02);
        w.rotation.z = side * 0.45;
        w.rotation.y = side * -0.3;
        headHatGroup.add(w);
      }
      headHatGroup.add(band);
      break;
    }

    case 'TEMPLE_MITER': {
      const crown = new THREE.Mesh(
        resources.getCachedGeometry('hat_miter_body', () => new THREE.CylinderGeometry(0.22, 0.36, 0.48, 6)),
        hatPrimaryMat,
      );
      crown.position.set(0, 0.4, -0.02);
      const gem = new THREE.Mesh(
        resources.getCachedGeometry('hat_miter_gem', () => new THREE.OctahedronGeometry(0.14, 0)),
        hatAccentMat,
      );
      gem.position.set(0, 0.44, -0.32);
      headHatGroup.add(crown, gem);
      break;
    }

    case 'SAMURAI_KABUTO': {
      const dome = new THREE.Mesh(
        resources.getCachedGeometry('hat_kabuto_dome', () => new THREE.CylinderGeometry(0.46, 0.56, 0.26, 8)),
        hatPrimaryMat,
      );
      dome.position.set(0, 0.28, 0.02);
      const crestGeo = resources.getCachedGeometry('hat_kabuto_horn', () => new THREE.BoxGeometry(0.08, 0.36, 0.1));
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(crestGeo, hatAccentMat);
        horn.position.set(side * 0.16, 0.48, -0.36);
        horn.rotation.z = side * -0.55;
        headHatGroup.add(horn);
      }
      headHatGroup.add(dome);
      break;
    }

    case 'FROST_CIRCLET': {
      const ring = new THREE.Mesh(
        resources.getCachedGeometry('hat_frost_ring', () => new THREE.TorusGeometry(0.32, 0.04, 6, 12)),
        hatPrimaryMat,
      );
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(0, 0.3, -0.04);
      const spikeGeo = resources.getCachedGeometry('hat_frost_spike', () => new THREE.ConeGeometry(0.06, 0.32, 4));
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const s = new THREE.Mesh(spikeGeo, hatAccentMat);
        s.position.set(Math.cos(a) * 0.3, 0.44, -0.04 + Math.sin(a) * 0.3);
        headHatGroup.add(s);
      }
      headHatGroup.add(ring);
      break;
    }

    case 'ASTRO_VISOR': {
      const dome = new THREE.Mesh(
        resources.getCachedGeometry('hat_astro_dome', () => new THREE.SphereGeometry(0.48, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
        hatAccentMat,
      );
      dome.position.set(0, 0.16, -0.04);
      const rim = new THREE.Mesh(
        resources.getCachedGeometry('hat_astro_rim', () => new THREE.TorusGeometry(0.46, 0.05, 6, 16)),
        hatPrimaryMat,
      );
      rim.rotation.x = Math.PI * 0.5;
      rim.position.set(0, 0.16, -0.04);
      headHatGroup.add(dome, rim);
      break;
    }

    case 'FEATHER_PLUME': {
      const band = new THREE.Mesh(
        resources.getCachedGeometry('hat_plume_band', () => new THREE.CylinderGeometry(0.34, 0.36, 0.1, 10)),
        hatPrimaryMat,
      );
      band.position.set(0, 0.25, -0.02);
      const plume = new THREE.Mesh(
        resources.getCachedGeometry('hat_plume_leaf', () => new THREE.ConeGeometry(0.11, 0.52, 5)),
        hatAccentMat,
      );
      plume.position.set(0.28, 0.44, 0.12);
      plume.rotation.z = -0.5;
      plume.rotation.x = -0.35;
      headHatGroup.add(band, plume);
      break;
    }

    case 'PHARAOH_NEMES': {
      const cap = new THREE.Mesh(
        resources.getCachedGeometry('hat_nemes_cap', () => new THREE.BoxGeometry(0.96, 0.32, 0.86)),
        hatPrimaryMat,
      );
      cap.position.set(0, 0.24, 0.02);
      const snakeCrest = new THREE.Mesh(
        resources.getCachedGeometry('hat_nemes_uraeus', () => new THREE.ConeGeometry(0.08, 0.28, 5)),
        hatAccentMat,
      );
      snakeCrest.position.set(0, 0.44, -0.38);
      headHatGroup.add(cap, snakeCrest);
      break;
    }

    case 'CHAOS_SPIKES': {
      const spikeGeo = resources.getCachedGeometry('hat_chaos_spike', () => new THREE.ConeGeometry(0.09, 0.48, 4));
      const offsets: Array<[number, number, number, number]> = [
        [0, 0.46, -0.1, 0],
        [-0.26, 0.42, 0.04, 0.42],
        [0.26, 0.42, 0.04, -0.42],
        [-0.18, 0.4, 0.25, 0.28],
        [0.18, 0.4, 0.25, -0.28],
      ];
      for (const [x, y, z, rz] of offsets) {
        const s = new THREE.Mesh(spikeGeo, x === 0 ? hatAccentMat : hatPrimaryMat);
        s.position.set(x, y, z);
        s.rotation.z = rz;
        headHatGroup.add(s);
      }
      break;
    }

    case 'INFINITY_RINGS': {
      const outer = new THREE.Mesh(
        resources.getCachedGeometry('hat_inf_outer', () => new THREE.TorusGeometry(0.46, 0.04, 6, 18)),
        hatAccentMat,
      );
      outer.position.set(0, 0.55, 0.02);
      outer.rotation.x = Math.PI * 0.4;
      const inner = new THREE.Mesh(
        resources.getCachedGeometry('hat_inf_inner', () => new THREE.TorusGeometry(0.3, 0.035, 6, 16)),
        hatPrimaryMat,
      );
      inner.position.set(0, 0.55, 0.02);
      inner.rotation.y = Math.PI * 0.35;
      headHatGroup.add(outer, inner);
      break;
    }
  }
}

function populateSegmentEffects(
  segAccessoryGroup: THREE.Group,
  style: BodyEffectStyle,
  effectMat: THREE.MeshStandardMaterial,
  resources: ResourceManager,
): void {
  while (segAccessoryGroup.children.length > 0) {
    segAccessoryGroup.remove(segAccessoryGroup.children[0]);
  }

  switch (style) {
    case 'NONE':
      break;
    case 'NEON_TRAIL':
    case 'SCALE_RUNES': {
      const strip = new THREE.Mesh(
        resources.getCachedGeometry('fx_strip', () => new THREE.BoxGeometry(0.72, 0.06, 0.16)),
        effectMat,
      );
      strip.position.set(0, 0.05, 0);
      segAccessoryGroup.add(strip);
      break;
    }
    case 'TITANIUM_ARMOR': {
      const plate = new THREE.Mesh(
        resources.getCachedGeometry('fx_armor', () => new THREE.BoxGeometry(0.78, 0.14, 0.28)),
        effectMat,
      );
      plate.position.set(0, 0.24, 0);
      segAccessoryGroup.add(plate);
      break;
    }
    case 'CRYSTAL_SPINES':
    case 'FROST_AURA': {
      const shard = new THREE.Mesh(
        resources.getCachedGeometry('fx_crystal', () => new THREE.OctahedronGeometry(0.12, 0)),
        effectMat,
      );
      shard.scale.set(0.65, 1.75, 0.65);
      shard.position.set(0, 0.3, 0.02);
      shard.rotation.x = -0.35;
      segAccessoryGroup.add(shard);
      break;
    }
    case 'AQUA_FINS': {
      const finGeo = resources.getCachedGeometry('fx_fin', () => new THREE.BoxGeometry(0.28, 0.06, 0.32));
      for (const side of [-1, 1]) {
        const fin = new THREE.Mesh(finGeo, effectMat);
        fin.position.set(side * 0.44, 0.02, 0);
        fin.rotation.z = side * 0.3;
        segAccessoryGroup.add(fin);
      }
      break;
    }
    case 'SOLAR_ARCS':
    case 'ELECTRIC_COILS': {
      const arc = new THREE.Mesh(
        resources.getCachedGeometry('fx_arc', () => new THREE.TorusGeometry(0.46, 0.035, 6, 14)),
        effectMat,
      );
      segAccessoryGroup.add(arc);
      break;
    }
    case 'FLAME_TAIL':
    case 'PHOENIX_FEATHERS': {
      const plume = new THREE.Mesh(
        resources.getCachedGeometry('fx_flame', () => new THREE.ConeGeometry(0.11, 0.38, 5)),
        effectMat,
      );
      plume.position.set(0, 0.28, 0.06);
      plume.rotation.x = -0.65;
      segAccessoryGroup.add(plume);
      break;
    }
    case 'MAGMA_RIBS':
    case 'EMERALD_LEAVES': {
      const ribGeo = resources.getCachedGeometry('fx_rib', () => new THREE.BoxGeometry(0.24, 0.14, 0.2));
      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(ribGeo, effectMat);
        rib.position.set(side * 0.39, 0.06, 0);
        rib.rotation.z = side * -0.45;
        segAccessoryGroup.add(rib);
      }
      break;
    }
    case 'SHADOW_BLADES':
    case 'TEMPEST_WINGS':
    case 'ABYSS_TENDRILS': {
      const bladeGeo = resources.getCachedGeometry('fx_blade', () => new THREE.BoxGeometry(0.32, 0.05, 0.26));
      for (const side of [-1, 1]) {
        const blade = new THREE.Mesh(bladeGeo, effectMat);
        blade.position.set(side * 0.46, 0.1, 0.04);
        blade.rotation.z = side * 0.42;
        blade.rotation.y = side * -0.35;
        segAccessoryGroup.add(blade);
      }
      break;
    }
    case 'PRISM_SHIELDS': {
      const shieldGeo = resources.getCachedGeometry('fx_prism_shield', () => new THREE.CylinderGeometry(0.16, 0.16, 0.06, 6));
      for (const side of [-1, 1]) {
        const plate = new THREE.Mesh(shieldGeo, effectMat);
        plate.position.set(side * 0.4, 0.05, 0);
        plate.rotation.z = Math.PI * 0.5;
        segAccessoryGroup.add(plate);
      }
      break;
    }
    case 'CHRONO_RINGS':
    case 'INFINITY_ORBIT': {
      const ring = new THREE.Mesh(
        resources.getCachedGeometry('fx_chrono_ring', () => new THREE.TorusGeometry(0.5, 0.03, 6, 16)),
        effectMat,
      );
      ring.rotation.y = Math.PI * 0.2;
      segAccessoryGroup.add(ring);
      break;
    }
    case 'VOID_WISPS':
    case 'STARLIGHT_DUST':
    default: {
      const gem = new THREE.Mesh(
        resources.getCachedGeometry('fx_wisp', () => new THREE.OctahedronGeometry(0.09, 0)),
        effectMat,
      );
      gem.position.set(0, 0.3, 0);
      segAccessoryGroup.add(gem);
      break;
    }
  }
}

function getPatternTexture(
  patternStyle: SkinPatternStyle,
  accentHex: number,
  resources: ResourceManager,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const cacheKey = `skin_pat_${patternStyle}_${accentHex.toString(16)}`;
  return resources.getCachedTexture(cacheKey, () => {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 64, 64);

  const r = (accentHex >> 16) & 255;
  const g = (accentHex >> 8) & 255;
  const b = accentHex & 255;
  const accentCss = `rgba(${r}, ${g}, ${b}, 0.52)`;
  const darkCss = 'rgba(10, 15, 22, 0.36)';

  ctx.strokeStyle = accentCss;
  ctx.fillStyle = darkCss;
  ctx.lineWidth = 2;

  switch (patternStyle) {
    case 'MAGMA_VEINS':
    case 'THUNDER_BOLTS': {
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(22, 28);
      ctx.lineTo(36, 12);
      ctx.lineTo(64, 34);
      ctx.moveTo(8, 52);
      ctx.lineTo(28, 38);
      ctx.lineTo(52, 56);
      ctx.stroke();
      break;
    }
    case 'COSMIC_STARS': {
      ctx.fillStyle = darkCss;
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = accentCss;
      for (const [sx, sy, sr] of [
        [12, 14, 2.5],
        [44, 22, 3],
        [26, 46, 2],
        [52, 50, 2.5],
        [10, 40, 1.5],
      ]) {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'CIRCUITS':
    case 'VOID_RUNES': {
      ctx.strokeRect(10, 10, 18, 18);
      ctx.strokeRect(36, 36, 18, 18);
      ctx.beginPath();
      ctx.moveTo(28, 19);
      ctx.lineTo(46, 19);
      ctx.lineTo(46, 36);
      ctx.moveTo(19, 28);
      ctx.lineTo(19, 46);
      ctx.lineTo(36, 46);
      ctx.stroke();
      break;
    }
    case 'AURORA_WAVES': {
      for (let y = 12; y <= 54; y += 16) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(16, y - 8, 32, y);
        ctx.quadraticCurveTo(48, y + 8, 64, y);
        ctx.stroke();
      }
      break;
    }
    case 'FROST_FACETS':
    case 'OBSIDIAN_SHARDS': {
      ctx.beginPath();
      ctx.moveTo(32, 4);
      ctx.lineTo(58, 32);
      ctx.lineTo(32, 60);
      ctx.lineTo(6, 32);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'RUNIC_GLYPHS': {
      ctx.fillStyle = darkCss;
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = accentCss;
      ctx.lineWidth = 2.2;
      // Runas geométricas simétricas e traços angulares
      ctx.beginPath();
      ctx.moveTo(16, 10);
      ctx.lineTo(16, 54);
      ctx.moveTo(16, 22);
      ctx.lineTo(30, 12);
      ctx.moveTo(16, 34);
      ctx.lineTo(30, 44);
      ctx.moveTo(46, 10);
      ctx.lineTo(46, 54);
      ctx.moveTo(36, 20);
      ctx.lineTo(56, 32);
      ctx.lineTo(36, 44);
      ctx.stroke();
      break;
    }
    case 'ALPHABET_MATRIX': {
      ctx.fillStyle = 'rgba(4, 10, 14, 0.48)';
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = accentCss;
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const glyphs = ['A', 'X', 'Σ', 'N', 'Ω', 'R', 'Δ', 'K'];
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
          ctx.fillText(glyphs[(row * 3 + col) % glyphs.length], 11 + col * 21, 12 + row * 20);
        }
      }
      break;
    }
    case 'ARCANE_SCRIPT': {
      ctx.strokeStyle = accentCss;
      ctx.lineWidth = 2;
      ctx.strokeRect(6, 6, 52, 52);
      ctx.fillStyle = accentCss;
      ctx.font = 'bold 24px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Ψ', 21, 24);
      ctx.fillText('Ξ', 44, 42);
      ctx.beginPath();
      ctx.moveTo(12, 48);
      ctx.lineTo(30, 48);
      ctx.moveTo(36, 16);
      ctx.lineTo(52, 16);
      ctx.stroke();
      break;
    }
    case 'HOLO_RUNES': {
      ctx.fillStyle = darkCss;
      ctx.fillRect(0, 0, 64, 64);
      ctx.strokeStyle = accentCss;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(32, 32, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = accentCss;
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Δ', 32, 33);
      break;
    }
    case 'ROYAL_FILIGREE':
    case 'DRACONIC_ARMOR':
    case 'SCALES':
    default: {
      for (let y = 0; y < 64; y += 16) {
        for (let x = 0; x < 64; x += 16) {
          ctx.beginPath();
          ctx.arc(x + ((y / 16) % 2) * 8, y + 8, 7, 0, Math.PI, false);
          ctx.stroke();
        }
      }
      break;
    }
  }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
  });
}

function clearGroupChildren(group: THREE.Group): void {
  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }
}

function populateSnakeBodyAnatomy(
  rig: SnakeVisualRig,
  style: SnakeBodyModelStyle,
  resources: ResourceManager,
): void {
  clearGroupChildren(rig.headAnatomyGroup);
  for (const segGroup of rig.segmentAnatomyGroups) {
    clearGroupChildren(segGroup);
  }
  clearGroupChildren(rig.tailAnatomyGroup);

  if (style === 'CLASSIC') {
    return;
  }

  switch (style) {
    case 'NEON_PULSE': {
      const headRailGeo = resources.getCachedGeometry(
        'anat_neon_head_rail',
        () => new THREE.BoxGeometry(0.06, 0.08, 0.86),
      );
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(headRailGeo, rig.crestMaterial);
        rail.position.set(side * 0.39, 0.14, -0.06);
        rig.headAnatomyGroup.add(rail);
      }
      const headVisorArc = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_neon_head_bridge',
          () => new THREE.BoxGeometry(0.54, 0.06, 0.12),
        ),
        rig.crestMaterial,
      );
      headVisorArc.position.set(0, 0.24, -0.26);
      rig.headAnatomyGroup.add(headVisorArc);

      const segRailGeo = resources.getCachedGeometry(
        'anat_neon_seg_rail',
        () => new THREE.BoxGeometry(0.065, 0.09, 0.54),
      );
      const segRidgeGeo = resources.getCachedGeometry(
        'anat_neon_seg_ridge',
        () => new THREE.BoxGeometry(0.14, 0.11, 0.44),
      );
      for (const seg of rig.segmentAnatomyGroups) {
        for (const side of [-1, 1]) {
          const rail = new THREE.Mesh(segRailGeo, rig.crestMaterial);
          rail.position.set(side * 0.35, 0.06, 0);
          seg.add(rail);
        }
        const ridge = new THREE.Mesh(segRidgeGeo, rig.crestMaterial);
        ridge.position.set(0, 0.25, 0);
        seg.add(ridge);
      }

      const tailFinGeo = resources.getCachedGeometry(
        'anat_neon_tail_fin',
        () => new THREE.BoxGeometry(0.05, 0.18, 0.52),
      );
      for (const side of [-1, 1]) {
        const fin = new THREE.Mesh(tailFinGeo, rig.crestMaterial);
        fin.position.set(side * 0.14, 0.04, 0.2);
        fin.rotation.z = side * -0.4;
        rig.tailAnatomyGroup.add(fin);
      }
      break;
    }

    case 'CRYSTAL_FACET': {
      const headSpire = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_cry_head_spire',
          () => new THREE.OctahedronGeometry(0.16, 0),
        ),
        rig.crestMaterial,
      );
      headSpire.scale.set(0.65, 1.7, 1.2);
      headSpire.position.set(0, 0.28, -0.05);
      headSpire.rotation.x = -0.35;
      rig.headAnatomyGroup.add(headSpire);

      const shardGeo = resources.getCachedGeometry(
        'anat_cry_seg_shard',
        () => new THREE.OctahedronGeometry(0.13, 0),
      );
      for (let i = 0; i < rig.segmentAnatomyGroups.length; i++) {
        const seg = rig.segmentAnatomyGroups[i];
        const dorsalShard = new THREE.Mesh(shardGeo, rig.crestMaterial);
        dorsalShard.scale.set(0.55, 1.5, 0.7);
        dorsalShard.position.set(0, 0.28, 0);
        dorsalShard.rotation.x = -0.3;
        seg.add(dorsalShard);

        if (i % 2 === 0) {
          for (const side of [-1, 1]) {
            const flank = new THREE.Mesh(shardGeo, rig.scalePlateMaterial);
            flank.scale.set(0.45, 0.9, 0.75);
            flank.position.set(side * 0.36, 0.08, 0);
            flank.rotation.z = side * -0.65;
            seg.add(flank);
          }
        }
      }

      const tailCluster = new THREE.Mesh(shardGeo, rig.crestMaterial);
      tailCluster.scale.set(0.8, 0.8, 1.9);
      tailCluster.position.set(0, 0.02, 0.56);
      rig.tailAnatomyGroup.add(tailCluster);
      break;
    }

    case 'ARMOR_CARAPACE': {
      const brow = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_arm_brow',
          () => new THREE.BoxGeometry(0.84, 0.16, 0.56),
        ),
        rig.scalePlateMaterial,
      );
      brow.position.set(0, 0.22, -0.14);
      const snoutGuard = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_arm_snout',
          () => new THREE.BoxGeometry(0.62, 0.14, 0.36),
        ),
        rig.crestMaterial,
      );
      snoutGuard.position.set(0, 0.14, -0.54);
      rig.headAnatomyGroup.add(brow, snoutGuard);

      const shieldGeo = resources.getCachedGeometry(
        'anat_arm_shield',
        () => new THREE.BoxGeometry(0.78, 0.14, 0.42),
      );
      const paulGeo = resources.getCachedGeometry(
        'anat_arm_pauldron',
        () => new THREE.BoxGeometry(0.14, 0.24, 0.34),
      );
      for (const seg of rig.segmentAnatomyGroups) {
        const plate = new THREE.Mesh(shieldGeo, rig.scalePlateMaterial);
        plate.position.set(0, 0.23, 0);
        seg.add(plate);
        for (const side of [-1, 1]) {
          const paul = new THREE.Mesh(paulGeo, rig.dorsalMaterial);
          paul.position.set(side * 0.36, 0.06, 0);
          paul.rotation.z = side * -0.22;
          seg.add(paul);
        }
      }

      const tailBlade = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_arm_tail_blade',
          () => new THREE.BoxGeometry(0.26, 0.07, 0.46),
        ),
        rig.scalePlateMaterial,
      );
      tailBlade.position.set(0, 0.03, 0.34);
      rig.tailAnatomyGroup.add(tailBlade);
      break;
    }

    case 'DRAGON_CREST': {
      const hornGeo = resources.getCachedGeometry(
        'anat_drg_horn',
        () => new THREE.ConeGeometry(0.09, 0.58, 5),
      );
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(hornGeo, rig.crestMaterial);
        horn.position.set(side * 0.28, 0.28, 0.24);
        horn.rotation.x = -Math.PI * 0.36;
        horn.rotation.z = side * -0.26;
        rig.headAnatomyGroup.add(horn);
      }

      const finGeo = resources.getCachedGeometry(
        'anat_drg_fin',
        () => new THREE.ConeGeometry(0.08, 0.34, 4),
      );
      for (const seg of rig.segmentAnatomyGroups) {
        const fin = new THREE.Mesh(finGeo, rig.crestMaterial);
        fin.scale.set(0.55, 1.0, 1.5);
        fin.position.set(0, 0.31, 0.02);
        fin.rotation.x = -0.35;
        seg.add(fin);
      }

      const tailBarb = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_drg_tail_barb',
          () => new THREE.ConeGeometry(0.16, 0.44, 4),
        ),
        rig.crestMaterial,
      );
      tailBarb.rotation.x = Math.PI * 0.5;
      tailBarb.scale.set(1.3, 1.0, 0.55);
      tailBarb.position.set(0, 0.02, 0.54);
      rig.tailAnatomyGroup.add(tailBarb);
      break;
    }

    case 'BIO_TRANSLUCENT': {
      const headCore = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_bio_head_core',
          () => new THREE.SphereGeometry(0.18, 10, 8),
        ),
        rig.crestMaterial,
      );
      headCore.position.set(0, 0.12, -0.08);
      rig.headAnatomyGroup.add(headCore);

      const coreGeo = resources.getCachedGeometry(
        'anat_bio_seg_core',
        () => new THREE.BoxGeometry(0.18, 0.16, 0.48),
      );
      const gillGeo = resources.getCachedGeometry(
        'anat_bio_gill',
        () => new THREE.BoxGeometry(0.22, 0.05, 0.22),
      );
      for (const seg of rig.segmentAnatomyGroups) {
        const core = new THREE.Mesh(coreGeo, rig.crestMaterial);
        core.position.set(0, 0.21, 0);
        seg.add(core);
        for (const side of [-1, 1]) {
          const gill = new THREE.Mesh(gillGeo, rig.crestMaterial);
          gill.position.set(side * 0.4, 0.04, 0);
          gill.rotation.z = side * 0.28;
          seg.add(gill);
        }
      }

      const tailBulb = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_bio_tail_bulb',
          () => new THREE.SphereGeometry(0.15, 10, 8),
        ),
        rig.crestMaterial,
      );
      tailBulb.position.set(0, 0, 0.48);
      rig.tailAnatomyGroup.add(tailBulb);
      break;
    }

    case 'MAGMA_CORE': {
      const crownPlate = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_mag_head_plate',
          () => new THREE.BoxGeometry(0.8, 0.14, 0.72),
        ),
        rig.scalePlateMaterial,
      );
      crownPlate.position.set(0, 0.22, -0.02);
      const lavaBrow = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_mag_head_core',
          () => new THREE.BoxGeometry(0.24, 0.16, 0.76),
        ),
        rig.crestMaterial,
      );
      lavaBrow.position.set(0, 0.24, -0.05);
      rig.headAnatomyGroup.add(crownPlate, lavaBrow);

      const basaltGeo = resources.getCachedGeometry(
        'anat_mag_basalt',
        () => new THREE.BoxGeometry(0.24, 0.15, 0.46),
      );
      const veinGeo = resources.getCachedGeometry(
        'anat_mag_vein',
        () => new THREE.BoxGeometry(0.16, 0.12, 0.5),
      );
      for (const seg of rig.segmentAnatomyGroups) {
        for (const side of [-1, 1]) {
          const basalt = new THREE.Mesh(basaltGeo, rig.scalePlateMaterial);
          basalt.position.set(side * 0.25, 0.22, 0);
          seg.add(basalt);
        }
        const vein = new THREE.Mesh(veinGeo, rig.crestMaterial);
        vein.position.set(0, 0.23, 0);
        seg.add(vein);
      }

      const emberTip = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_mag_tail',
          () => new THREE.DodecahedronGeometry(0.15, 0),
        ),
        rig.crestMaterial,
      );
      emberTip.position.set(0, 0, 0.48);
      rig.tailAnatomyGroup.add(emberTip);
      break;
    }

    case 'FROST_SPIRE': {
      const crestGeo = resources.getCachedGeometry(
        'anat_frst_crown',
        () => new THREE.ConeGeometry(0.07, 0.34, 4),
      );
      for (const side of [-1, 0, 1]) {
        const spire = new THREE.Mesh(crestGeo, rig.crestMaterial);
        spire.position.set(side * 0.2, 0.31, 0.1);
        spire.rotation.x = -0.4;
        spire.rotation.z = -side * 0.25;
        rig.headAnatomyGroup.add(spire);
      }

      const segSpireGeo = resources.getCachedGeometry(
        'anat_frst_seg_spire',
        () => new THREE.ConeGeometry(0.08, 0.3, 4),
      );
      for (const seg of rig.segmentAnatomyGroups) {
        const s = new THREE.Mesh(segSpireGeo, rig.crestMaterial);
        s.position.set(0, 0.3, 0.04);
        s.rotation.x = -0.35;
        seg.add(s);
      }

      const tailStar = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_frst_tail',
          () => new THREE.OctahedronGeometry(0.15, 0),
        ),
        rig.crestMaterial,
      );
      tailStar.scale.set(1.2, 0.5, 1.5);
      tailStar.position.set(0, 0, 0.52);
      rig.tailAnatomyGroup.add(tailStar);
      break;
    }

    case 'HOLO_CIRCUIT': {
      const sensorGeo = resources.getCachedGeometry(
        'anat_holo_sensor',
        () => new THREE.BoxGeometry(0.05, 0.22, 0.42),
      );
      for (const side of [-1, 1]) {
        const fin = new THREE.Mesh(sensorGeo, rig.crestMaterial);
        fin.position.set(side * 0.44, 0.2, 0.02);
        fin.rotation.z = side * -0.2;
        rig.headAnatomyGroup.add(fin);
      }

      const ringGeo = resources.getCachedGeometry(
        'anat_holo_ring',
        () => new THREE.TorusGeometry(0.45, 0.028, 6, 14),
      );
      const nodeGeo = resources.getCachedGeometry(
        'anat_holo_node',
        () => new THREE.BoxGeometry(0.14, 0.06, 0.38),
      );
      for (let i = 0; i < rig.segmentAnatomyGroups.length; i++) {
        const seg = rig.segmentAnatomyGroups[i];
        const node = new THREE.Mesh(nodeGeo, rig.crestMaterial);
        node.position.set(0, 0.24, 0);
        seg.add(node);
        if (i % 2 === 0) {
          const ring = new THREE.Mesh(ringGeo, rig.crestMaterial);
          seg.add(ring);
        }
      }

      const tailRing = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_holo_tail_ring',
          () => new THREE.TorusGeometry(0.22, 0.028, 6, 12),
        ),
        rig.crestMaterial,
      );
      tailRing.position.set(0, 0, 0.38);
      rig.tailAnatomyGroup.add(tailRing);
      break;
    }

    case 'ANCESTRAL_SCALE': {
      const glyph = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_anc_glyph',
          () => new THREE.OctahedronGeometry(0.11, 0),
        ),
        rig.crestMaterial,
      );
      glyph.scale.set(1.2, 0.65, 1.2);
      glyph.position.set(0, 0.26, -0.22);
      const collar = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_anc_collar',
          () => new THREE.BoxGeometry(0.86, 0.16, 0.22),
        ),
        rig.scalePlateMaterial,
      );
      collar.position.set(0, 0.14, 0.26);
      rig.headAnatomyGroup.add(glyph, collar);

      const stepGeo = resources.getCachedGeometry(
        'anat_anc_step',
        () => new THREE.BoxGeometry(0.38, 0.11, 0.3),
      );
      for (const seg of rig.segmentAnatomyGroups) {
        const step = new THREE.Mesh(stepGeo, rig.scalePlateMaterial);
        step.position.set(0, 0.24, 0);
        seg.add(step);
      }

      const tailTotem = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_anc_tail',
          () => new THREE.CylinderGeometry(0.12, 0.06, 0.42, 6),
        ),
        rig.crestMaterial,
      );
      tailTotem.rotation.x = Math.PI * 0.5;
      tailTotem.position.set(0, 0, 0.44);
      rig.tailAnatomyGroup.add(tailTotem);
      break;
    }

    case 'GLYPH_RUNES': {
      const browTablet = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_glyph_brow',
          () => new THREE.OctahedronGeometry(0.13, 0),
        ),
        rig.crestMaterial,
      );
      browTablet.scale.set(1.2, 0.55, 1.45);
      browTablet.position.set(0, 0.27, -0.24);
      const templeTileGeo = resources.getCachedGeometry(
        'anat_glyph_temple',
        () => new THREE.BoxGeometry(0.06, 0.16, 0.46),
      );
      for (const side of [-1, 1]) {
        const tile = new THREE.Mesh(templeTileGeo, rig.crestMaterial);
        tile.position.set(side * 0.41, 0.14, -0.04);
        rig.headAnatomyGroup.add(tile);
      }
      rig.headAnatomyGroup.add(browTablet);

      const dorsalTabletGeo = resources.getCachedGeometry(
        'anat_glyph_seg_tab',
        () => new THREE.BoxGeometry(0.32, 0.09, 0.24),
      );
      const flankRuneGeo = resources.getCachedGeometry(
        'anat_glyph_seg_flank',
        () => new THREE.BoxGeometry(0.06, 0.18, 0.26),
      );
      for (let i = 0; i < rig.segmentAnatomyGroups.length; i++) {
        const seg = rig.segmentAnatomyGroups[i];
        const dorsal = new THREE.Mesh(dorsalTabletGeo, rig.crestMaterial);
        dorsal.position.set(0, 0.25, 0);
        dorsal.rotation.y = i % 2 === 0 ? 0.22 : -0.22;
        seg.add(dorsal);

        for (const side of [-1, 1]) {
          const flank = new THREE.Mesh(flankRuneGeo, rig.crestMaterial);
          flank.position.set(side * 0.36, 0.05, 0);
          seg.add(flank);
        }
      }

      const tailBlade = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_glyph_tail',
          () => new THREE.OctahedronGeometry(0.16, 0),
        ),
        rig.crestMaterial,
      );
      tailBlade.scale.set(0.6, 1.0, 2.0);
      tailBlade.position.set(0, 0.02, 0.52);
      rig.tailAnatomyGroup.add(tailBlade);
      break;
    }

    case 'LETTER_PRISM': {
      const crownPrism = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_lprism_crown',
          () => new THREE.BoxGeometry(0.24, 0.22, 0.28),
        ),
        rig.crestMaterial,
      );
      crownPrism.position.set(0, 0.31, -0.1);
      crownPrism.rotation.y = Math.PI * 0.25;
      const haloBand = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_lprism_halo',
          () => new THREE.TorusGeometry(0.42, 0.03, 5, 16),
        ),
        rig.crestMaterial,
      );
      haloBand.rotation.x = Math.PI * 0.5;
      haloBand.position.set(0, 0.26, -0.02);
      rig.headAnatomyGroup.add(crownPrism, haloBand);

      const segPrismGeo = resources.getCachedGeometry(
        'anat_lprism_seg',
        () => new THREE.CylinderGeometry(0.14, 0.14, 0.16, 4),
      );
      for (let i = 0; i < rig.segmentAnatomyGroups.length; i++) {
        const seg = rig.segmentAnatomyGroups[i];
        const prism = new THREE.Mesh(segPrismGeo, rig.crestMaterial);
        prism.position.set(0, 0.27, 0);
        prism.rotation.y = Math.PI * 0.25 + (i % 2) * 0.35;
        seg.add(prism);
      }

      const tailSpear = new THREE.Mesh(
        resources.getCachedGeometry(
          'anat_lprism_tail',
          () => new THREE.ConeGeometry(0.14, 0.48, 4),
        ),
        rig.crestMaterial,
      );
      tailSpear.rotation.x = Math.PI * 0.5;
      tailSpear.position.set(0, 0, 0.54);
      rig.tailAnatomyGroup.add(tailSpear);
      break;
    }
  }
}

export function applySnakeAppearance(
  rig: SnakeVisualRig,
  loadout: ActiveAppearanceLoadout,
  resources: ResourceManager,
): void {
  const key = `${loadout.characterId ?? loadout.skinId}|${loadout.hat.id}|${loadout.effect.id}`;
  rig.currentAppearanceKey = key;

  const v: BodySkinVisualSpec = loadout.skinVisual;
  rig.dorsalMaterial.color.setHex(v.dorsalColor);
  rig.dorsalMaterial.emissive.setHex(v.dorsalEmissive);
  rig.dorsalMaterial.emissiveIntensity = v.dorsalEmissiveIntensity;
  rig.dorsalMaterial.metalness = v.metalness;
  rig.dorsalMaterial.roughness = v.roughness;
  rig.dorsalMaterial.clearcoat = v.clearcoat;
  rig.dorsalMaterial.transparent = v.opacity < 1;
  rig.dorsalMaterial.opacity = v.opacity;
  const patternTex = getPatternTexture(v.patternStyle ?? 'SCALES', v.crestColor, resources);
  if (patternTex) {
    rig.dorsalMaterial.map = patternTex;
    rig.dorsalMaterial.bumpMap = patternTex;
    rig.dorsalMaterial.bumpScale = 0.03;
  }
  rig.dorsalMaterial.needsUpdate = true;

  rig.scalePlateMaterial.color.setHex(v.scalePlateColor);
  rig.scalePlateMaterial.metalness = Math.min(0.95, v.metalness + 0.08);
  rig.scalePlateMaterial.roughness = v.roughness;
  rig.scalePlateMaterial.needsUpdate = true;

  rig.bellyMaterial.color.setHex(v.bellyColor);
  rig.bellyMaterial.needsUpdate = true;

  const crestColor =
    loadout.effect.style !== 'NONE' ? loadout.effect.colorNum : v.crestColor;
  rig.crestMaterial.color.setHex(crestColor);
  rig.crestMaterial.emissive.setHex(crestColor);
  rig.baseCrestEmissive = v.crestEmissiveIntensity;
  rig.crestMaterial.emissiveIntensity = v.crestEmissiveIntensity;
  rig.crestMaterial.needsUpdate = true;

  rig.eyeScleraMat.color.setHex(v.eyeColor);
  rig.eyeScleraMat.emissive.setHex(v.eyeColor);
  rig.eyeScleraMat.needsUpdate = true;

  rig.proportion = loadout.secretCharacter?.proportions ?? DEFAULT_SNAKE_PROPORTIONS;
  rig.bodyModelStyle = v.bodyModelStyle ?? 'CLASSIC';
  rig.hatAnchor.position.set(0, rig.proportion.hatOffsetY, rig.proportion.hatOffsetZ);
  rig.neckAnchor.position.set(0, -0.05, rig.proportion.neckOffsetZ);

  populateSnakeBodyAnatomy(rig, rig.bodyModelStyle, resources);

  populateHatMesh(
    rig.headHatGroup,
    loadout.hat,
    rig.hatPrimaryMat,
    rig.hatAccentMat,
    resources,
  );

  for (const segAcc of rig.segmentAccessories) {
    populateSegmentEffects(segAcc, loadout.effect.style, rig.crestMaterial, resources);
  }

  while (rig.tailAccessoryGroup.children.length > 0) {
    rig.tailAccessoryGroup.remove(rig.tailAccessoryGroup.children[0]);
  }
  if (loadout.effect.style !== 'NONE') {
    const plume = new THREE.Mesh(
      resources.getCachedGeometry('tail_plume', () => new THREE.OctahedronGeometry(0.19, 0)),
      rig.crestMaterial,
    );
    plume.scale.set(0.85, 0.85, 1.85);
    plume.position.z = 0.52;
    rig.tailAccessoryGroup.add(plume);
  }
}

export function createSnakeVisualRig(
  resources: ResourceManager,
  initialLoadout?: ActiveAppearanceLoadout,
): SnakeVisualRig {
  const fallbackSkin = getBodySkinById('emerald');
  const defaultLoadout: ActiveAppearanceLoadout = initialLoadout ?? {
    skinId: 'emerald',
    hatId: 'none',
    effectId: 'none',
    characterId: null,
    skinVisual: fallbackSkin.visual,
    hat: getHatById('none'),
    effect: getBodyEffectById('none'),
    secretCharacter: null,
  };

  const root = new THREE.Group();
  const v = defaultLoadout.skinVisual;

  const dorsalMaterial = resources.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: v.dorsalColor,
      emissive: v.dorsalEmissive,
      emissiveIntensity: v.dorsalEmissiveIntensity,
      roughness: v.roughness,
      metalness: v.metalness,
      clearcoat: v.clearcoat,
      clearcoatRoughness: 0.28,
    }),
  );

  const bellyMaterial = resources.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: v.bellyColor,
      roughness: 0.65,
      metalness: 0.05,
    }),
  );

  const crestMaterial = resources.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: v.crestColor,
      emissive: v.crestColor,
      emissiveIntensity: v.crestEmissiveIntensity,
      roughness: 0.22,
      metalness: 0.25,
    }),
  );

  const eyeScleraMat = resources.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: v.eyeColor,
      emissive: v.eyeColor,
      emissiveIntensity: 0.78,
      roughness: 0.15,
    }),
  );

  const pupilMat = resources.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0x050a0c,
      roughness: 0.1,
    }),
  );

  const scalePlateMaterial = resources.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: v.scalePlateColor,
      roughness: 0.55,
      metalness: 0.18,
    }),
  );

  const hatPrimaryMat = resources.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.35,
      metalness: 0.45,
    }),
  );

  const hatAccentMat = resources.trackMaterial(
    new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.35,
    }),
  );

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.44, 0);

  const craniumGeo = resources.trackGeometry(new THREE.BoxGeometry(0.76, 0.46, 0.78));
  const cranium = new THREE.Mesh(craniumGeo, dorsalMaterial);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const snoutGeo = resources.trackGeometry(new THREE.BoxGeometry(0.56, 0.34, 0.48));
  const snout = new THREE.Mesh(snoutGeo, dorsalMaterial);
  snout.position.set(0, -0.04, -0.52);
  snout.castShadow = true;
  headGroup.add(snout);

  const jawGeo = resources.trackGeometry(new THREE.BoxGeometry(0.52, 0.14, 0.86));
  const jaw = new THREE.Mesh(jawGeo, bellyMaterial);
  jaw.position.set(0, -0.22, -0.22);
  headGroup.add(jaw);

  const hatAnchor = new THREE.Group();
  const headHatGroup = new THREE.Group();
  hatAnchor.add(headHatGroup);
  headGroup.add(hatAnchor);

  // Colar anatômico do pescoço para eliminar qualquer espaço entre cabeça e 1º segmento
  const neckAnchor = new THREE.Group();
  neckAnchor.position.set(0, -0.05, DEFAULT_SNAKE_PROPORTIONS.neckOffsetZ);
  const neckCollarGeo = resources.trackGeometry(new THREE.BoxGeometry(0.68, 0.42, 0.34));
  const neckCollar = new THREE.Mesh(neckCollarGeo, dorsalMaterial);
  neckCollar.position.set(0, 0.02, -0.06);
  neckAnchor.add(neckCollar);
  headGroup.add(neckAnchor);

  const eyeGeo = resources.trackGeometry(new THREE.SphereGeometry(0.11, 10, 10));
  const pupilGeo = resources.trackGeometry(new THREE.BoxGeometry(0.04, 0.13, 0.05));
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeScleraMat);
    eye.position.set(side * 0.34, 0.08, -0.34);
    headGroup.add(eye);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(side * 0.41, 0.08, -0.37);
    headGroup.add(pupil);
  }

  const nostrilGeo = resources.trackGeometry(new THREE.BoxGeometry(0.06, 0.05, 0.08));
  for (const side of [-1, 1]) {
    const nostril = new THREE.Mesh(nostrilGeo, crestMaterial);
    nostril.position.set(side * 0.15, 0.04, -0.74);
    headGroup.add(nostril);
  }

  const headAnatomyGroup = new THREE.Group();
  headGroup.add(headAnatomyGroup);

  root.add(headGroup);

  const bodyAnchor = new THREE.Group();
  root.add(bodyAnchor);

  const segBodyGeo = resources.trackGeometry(new THREE.BoxGeometry(0.68, 0.42, 0.52));
  const segScaleGeo = resources.trackGeometry(new THREE.BoxGeometry(0.54, 0.1, 0.34));
  const segBellyGeo = resources.trackGeometry(new THREE.BoxGeometry(0.5, 0.13, 0.46));

  const segments: THREE.Group[] = [];
  const segmentAnatomyGroups: THREE.Group[] = [];
  const segmentAccessories: THREE.Group[] = [];
  for (let i = 0; i < SNAKE_VISUAL_CONFIG.maxSegments; i++) {
    const segGroup = new THREE.Group();
    const taper = 1 - (i / (SNAKE_VISUAL_CONFIG.maxSegments + 3)) * 0.52;

    const body = new THREE.Mesh(segBodyGeo, dorsalMaterial);
    body.castShadow = true;
    segGroup.add(body);

    const scalePlate = new THREE.Mesh(segScaleGeo, scalePlateMaterial);
    scalePlate.position.y = 0.19;
    segGroup.add(scalePlate);

    const belly = new THREE.Mesh(segBellyGeo, bellyMaterial);
    belly.position.y = -0.18;
    segGroup.add(belly);

    const anatGroup = new THREE.Group();
    segGroup.add(anatGroup);
    segmentAnatomyGroups.push(anatGroup);

    const accGroup = new THREE.Group();
    segGroup.add(accGroup);
    segmentAccessories.push(accGroup);

    segGroup.scale.setScalar(taper);
    segGroup.position.set(0, 0.36 * taper, (i + 1) * SNAKE_VISUAL_CONFIG.segmentSpacing);
    segGroup.visible = i < SNAKE_VISUAL_CONFIG.initialSegments;

    segments.push(segGroup);
    bodyAnchor.add(segGroup);
  }

  const tailAnchor = new THREE.Group();
  const tailGroup = tailAnchor;
  const tailConeGeo = resources.trackGeometry(new THREE.ConeGeometry(0.19, 0.76, 6));
  const tailCone = new THREE.Mesh(tailConeGeo, dorsalMaterial);
  tailCone.rotation.x = Math.PI * 0.5;
  tailCone.position.z = 0.1;
  tailGroup.add(tailCone);

  const tailGemGeo = resources.trackGeometry(new THREE.OctahedronGeometry(0.14, 0));
  const tailGem = new THREE.Mesh(tailGemGeo, crestMaterial);
  tailGem.position.z = 0.46;
  tailGem.scale.set(0.7, 0.7, 1.4);
  tailGroup.add(tailGem);

  const tailAnatomyGroup = new THREE.Group();
  tailGroup.add(tailAnatomyGroup);

  const tailAccessoryGroup = new THREE.Group();
  tailGroup.add(tailAccessoryGroup);
  root.add(tailGroup);

  const shieldGeo = resources.trackGeometry(new THREE.IcosahedronGeometry(1.08, 1));
  const shieldMat = resources.trackMaterial(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  const shieldBubble = new THREE.Mesh(shieldGeo, shieldMat);
  shieldBubble.position.set(0, 0.55, 0.2);
  shieldBubble.visible = false;
  root.add(shieldBubble);

  const shadowGeo = resources.trackGeometry(new THREE.CircleGeometry(0.78, 16));
  const shadowMat = resources.trackMaterial(
    new THREE.MeshBasicMaterial({
      color: 0x030709,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI * 0.5;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const rig: SnakeVisualRig = {
    root,
    headGroup,
    headAnatomyGroup,
    hatAnchor,
    headHatGroup,
    neckAnchor,
    bodyAnchor,
    segments,
    segmentAnatomyGroups,
    segmentAccessories,
    tailAnchor,
    tailGroup,
    tailAnatomyGroup,
    tailAccessoryGroup,
    contactShadow,
    shieldBubble,
    dorsalMaterial,
    scalePlateMaterial,
    bellyMaterial,
    crestMaterial,
    eyeScleraMat,
    hatPrimaryMat,
    hatAccentMat,
    proportion: defaultLoadout.secretCharacter?.proportions ?? DEFAULT_SNAKE_PROPORTIONS,
    bodyModelStyle: v.bodyModelStyle ?? 'CLASSIC',
    baseCrestEmissive: v.crestEmissiveIntensity,
    currentAppearanceKey: '',
  };

  applySnakeAppearance(rig, defaultLoadout, resources);
  return rig;
}

export function createObstacleModel(
  type: ObstacleType,
  materials: SharedGameplayMaterials,
  resources: ResourceManager,
): THREE.Group {
  const group = new THREE.Group();
  const spec = OBSTACLE_SPECS[type];

  switch (type) {
    case ObstacleType.ROCK: {
      const mainGeo = resources.getCachedGeometry(
        'obs_rock_main',
        () => new THREE.DodecahedronGeometry(0.68, 0),
      );
      const main = new THREE.Mesh(mainGeo, materials.rockMat);
      main.scale.set(1.25, 0.92, 1.05);
      main.position.set(0, 0.55, 0);
      main.castShadow = true;
      main.receiveShadow = true;

      const subGeo = resources.getCachedGeometry(
        'obs_rock_sub',
        () => new THREE.DodecahedronGeometry(0.42, 0),
      );
      const leftSub = new THREE.Mesh(subGeo, materials.rockMat);
      leftSub.position.set(-0.55, 0.34, 0.15);

      const mossCap = new THREE.Mesh(
        resources.getCachedGeometry('obs_rock_moss', () => new THREE.DodecahedronGeometry(0.38, 0)),
        materials.mossMat,
      );
      mossCap.position.set(0.42, 0.36, -0.18);
      mossCap.scale.set(1.1, 0.65, 1.1);

      group.add(main, leftSub, mossCap);
      break;
    }

    case ObstacleType.LOG: {
      const trunkGeo = resources.getCachedGeometry(
        `obs_log_trunk_${spec.width}`,
        () => new THREE.CylinderGeometry(0.44, 0.46, spec.width, 10),
      );
      const trunk = new THREE.Mesh(trunkGeo, materials.woodMat);
      trunk.rotation.z = Math.PI * 0.5;
      trunk.position.y = 0.45;
      trunk.castShadow = true;
      trunk.receiveShadow = true;

      const capGeo = resources.getCachedGeometry(
        `obs_log_cap_${spec.width}`,
        () => new THREE.CylinderGeometry(0.36, 0.36, spec.width + 0.04, 10),
      );
      const cap = new THREE.Mesh(capGeo, materials.woodTrimMat);
      cap.rotation.z = Math.PI * 0.5;
      cap.position.y = 0.45;

      const mossPatch = new THREE.Mesh(
        resources.getCachedGeometry('obs_log_moss', () => new THREE.BoxGeometry(0.85, 0.16, 0.46)),
        materials.mossMat,
      );
      mossPatch.position.set(-0.25, 0.86, 0);

      group.add(trunk, cap, mossPatch);
      break;
    }

    case ObstacleType.WOOD_BARRIER: {
      const postGeo = resources.getCachedGeometry(
        `obs_barrier_post_${spec.height}`,
        () => new THREE.BoxGeometry(0.24, spec.height, 0.24),
      );
      const leftPost = new THREE.Mesh(postGeo, materials.woodMat);
      leftPost.position.set(-0.95, spec.height * 0.5, 0);
      leftPost.castShadow = true;

      const rightPost = new THREE.Mesh(postGeo, materials.woodMat);
      rightPost.position.set(0.95, spec.height * 0.5, 0);
      rightPost.castShadow = true;

      const plankGeo = resources.getCachedGeometry(
        `obs_barrier_plank_${spec.width}`,
        () => new THREE.BoxGeometry(spec.width, 0.26, 0.18),
      );
      const topPlank = new THREE.Mesh(plankGeo, materials.woodTrimMat);
      topPlank.position.set(0, 0.86, 0);
      topPlank.castShadow = true;

      const midPlank = new THREE.Mesh(plankGeo, materials.woodMat);
      midPlank.position.set(0, 0.45, 0);

      const stripe = new THREE.Mesh(
        resources.getCachedGeometry(
          `obs_barrier_stripe_${spec.width}`,
          () => new THREE.BoxGeometry(spec.width * 0.9, 0.08, 0.22),
        ),
        materials.warningAmberMat,
      );
      stripe.position.set(0, 0.86, 0);

      group.add(leftPost, rightPost, topPlank, midPlank, stripe);
      break;
    }

    case ObstacleType.HAZARD_CRYSTAL: {
      const base = new THREE.Mesh(
        resources.getCachedGeometry(
          'obs_hcrystal_base',
          () => new THREE.CylinderGeometry(0.75, 0.92, 0.35, 6),
        ),
        materials.gateStoneMat,
      );
      base.position.y = 0.175;
      group.add(base);

      const shardGeo = resources.getCachedGeometry(
        'obs_hcrystal_shard',
        () => new THREE.ConeGeometry(0.28, 1.55, 5),
      );
      const configs: Array<[number, number, number, number]> = [
        [0, 1.0, 0, 0],
        [-0.36, 0.78, 0.18, 0.32],
        [0.36, 0.78, -0.14, -0.34],
        [0.08, 0.7, 0.34, 0.2],
      ];
      for (let cIdx = 0; cIdx < configs.length; cIdx++) {
        const [sx, sy, sz, rz] = configs[cIdx];
        const shard = new THREE.Mesh(shardGeo, materials.hazardCrystalMat);
        shard.position.set(sx, sy, sz);
        shard.rotation.z = rz;
        if (cIdx === 0) {
          shard.castShadow = true;
        }
        group.add(shard);
      }
      break;
    }

    case ObstacleType.HIGH_GATE: {
      const floorOffset = -spec.clearanceBelowY;
      const totalPillarH = spec.clearanceBelowY + spec.height;

      const pillarGeo = resources.getCachedGeometry(
        `obs_gate_pillar_${totalPillarH}`,
        () => new THREE.BoxGeometry(0.32, totalPillarH, 0.42),
      );
      const leftCol = new THREE.Mesh(pillarGeo, materials.gateStoneMat);
      leftCol.position.set(-1.14, floorOffset + totalPillarH * 0.5, 0);
      leftCol.castShadow = true;

      const rightCol = new THREE.Mesh(pillarGeo, materials.gateStoneMat);
      rightCol.position.set(1.14, floorOffset + totalPillarH * 0.5, 0);
      rightCol.castShadow = true;

      const beam = new THREE.Mesh(
        resources.getCachedGeometry(
          `obs_gate_beam_${spec.width}`,
          () => new THREE.BoxGeometry(spec.width, spec.height, spec.depth * 0.85),
        ),
        materials.gateStoneMat,
      );
      beam.position.set(0, spec.height * 0.5, 0);
      beam.castShadow = true;

      const warnBar = new THREE.Mesh(
        resources.getCachedGeometry(
          `obs_gate_warn_${spec.width}`,
          () => new THREE.BoxGeometry(spec.width - 0.1, 0.14, spec.depth * 0.92),
        ),
        materials.warningAmberMat,
      );
      warnBar.position.set(0, 0.08, 0);

      group.add(leftCol, rightCol, beam, warnBar);
      break;
    }

    case ObstacleType.GAP: {
      const pit = new THREE.Mesh(
        resources.getCachedGeometry(
          `obs_gap_pit_${spec.width}`,
          () => new THREE.BoxGeometry(spec.width, 0.14, spec.depth),
        ),
        materials.abyssDarkMat,
      );
      pit.position.y = 0.04;

      const ledgeGeo = resources.getCachedGeometry(
        `obs_gap_ledge_${spec.width}`,
        () => new THREE.BoxGeometry(spec.width, 0.22, 0.28),
      );
      const frontLedge = new THREE.Mesh(ledgeGeo, materials.warningAmberMat);
      frontLedge.position.set(0, 0.12, spec.depth * 0.5 - 0.14);

      const backLedge = new THREE.Mesh(ledgeGeo, materials.warningAmberMat);
      backLedge.position.set(0, 0.12, -spec.depth * 0.5 + 0.14);

      group.add(pit, frontLedge, backLedge);
      break;
    }

    case ObstacleType.SIDE_BARRIER: {
      const monolith = new THREE.Mesh(
        resources.getCachedGeometry(
          `obs_side_mono_${spec.width}`,
          () => new THREE.BoxGeometry(spec.width, spec.height, spec.depth),
        ),
        materials.gateStoneMat,
      );
      monolith.position.y = spec.height * 0.5;
      monolith.castShadow = true;
      monolith.receiveShadow = true;

      const bandGeo = resources.getCachedGeometry(
        `obs_side_band_${spec.width}`,
        () => new THREE.BoxGeometry(spec.width + 0.08, 0.2, spec.depth + 0.08),
      );
      const lowBand = new THREE.Mesh(bandGeo, materials.warningAmberMat);
      lowBand.position.y = 0.65;

      const highBand = new THREE.Mesh(bandGeo, materials.hazardCrystalMat);
      highBand.position.y = 1.85;

      group.add(monolith, lowBand, highBand);
      break;
    }

    case ObstacleType.MAGMA_PILLAR: {
      const base = new THREE.Mesh(
        resources.getCachedGeometry(
          'obs_magma_base',
          () => new THREE.CylinderGeometry(0.72, 0.9, 0.45, 7),
        ),
        materials.rockMat,
      );
      base.position.y = 0.225;

      const shaft = new THREE.Mesh(
        resources.getCachedGeometry(
          'obs_magma_shaft',
          () => new THREE.CylinderGeometry(0.46, 0.62, spec.height - 0.4, 7),
        ),
        materials.rockMat,
      );
      shaft.position.y = spec.height * 0.5 + 0.1;
      shaft.castShadow = true;

      const ringGeo = resources.getCachedGeometry(
        'obs_magma_ring',
        () => new THREE.CylinderGeometry(0.56, 0.56, 0.22, 7),
      );
      const glowMid = new THREE.Mesh(ringGeo, materials.magmaGlowMat);
      glowMid.position.y = 1.05;
      const glowTop = new THREE.Mesh(ringGeo, materials.magmaGlowMat);
      glowTop.position.y = 1.9;

      group.add(base, shaft, glowMid, glowTop);
      break;
    }

    case ObstacleType.ICE_SPIKE: {
      const frostBase = new THREE.Mesh(
        resources.getCachedGeometry(
          'obs_ice_base',
          () => new THREE.CylinderGeometry(0.85, 1.02, 0.22, 6),
        ),
        materials.gateStoneMat,
      );
      frostBase.position.y = 0.11;
      group.add(frostBase);

      const spikeGeo = resources.getCachedGeometry(
        'obs_ice_spike',
        () => new THREE.ConeGeometry(0.32, 1.15, 5),
      );
      const placements: Array<[number, number, number, number]> = [
        [0, 0.65, 0, 0],
        [-0.45, 0.52, 0.1, 0.25],
        [0.45, 0.52, -0.1, -0.25],
      ];
      for (let pIdx = 0; pIdx < placements.length; pIdx++) {
        const [sx, sy, sz, rz] = placements[pIdx];
        const spike = new THREE.Mesh(spikeGeo, materials.iceSpikeMat);
        spike.position.set(sx, sy, sz);
        spike.rotation.z = rz;
        if (pIdx === 0) {
          spike.castShadow = true;
        }
        group.add(spike);
      }
      break;
    }

    case ObstacleType.TECH_LASER: {
      const floorOffset = -spec.clearanceBelowY;
      const totalPostH = spec.clearanceBelowY + spec.height;
      const emitterGeo = resources.getCachedGeometry(
        `obs_laser_emitter_${totalPostH}`,
        () => new THREE.BoxGeometry(0.28, totalPostH, 0.34),
      );

      const leftPost = new THREE.Mesh(emitterGeo, materials.gateStoneMat);
      leftPost.position.set(-1.14, floorOffset + totalPostH * 0.5, 0);
      leftPost.castShadow = true;

      const rightPost = new THREE.Mesh(emitterGeo, materials.gateStoneMat);
      rightPost.position.set(1.14, floorOffset + totalPostH * 0.5, 0);
      rightPost.castShadow = true;

      const beamGeo = resources.getCachedGeometry(
        `obs_laser_beam_${spec.width}`,
        () => new THREE.CylinderGeometry(0.11, 0.11, spec.width - 0.16, 8),
      );
      const upperBeam = new THREE.Mesh(beamGeo, materials.techLaserMat);
      upperBeam.rotation.z = Math.PI * 0.5;
      upperBeam.position.set(0, spec.height * 0.72, 0);

      const lowerBeam = new THREE.Mesh(beamGeo, materials.techLaserMat);
      lowerBeam.rotation.z = Math.PI * 0.5;
      lowerBeam.position.set(0, spec.height * 0.25, 0);

      const housing = new THREE.Mesh(
        resources.getCachedGeometry(
          `obs_laser_hood_${spec.width}`,
          () => new THREE.BoxGeometry(spec.width, 0.22, 0.38),
        ),
        materials.warningAmberMat,
      );
      housing.position.set(0, spec.height, 0);

      group.add(leftPost, rightPost, upperBeam, lowerBeam, housing);
      break;
    }
  }

  return group;
}

export function createCollectibleModel(
  type: CollectibleType,
  materials: SharedGameplayMaterials,
  resources: ResourceManager,
): THREE.Group {
  const group = new THREE.Group();
  const isRare = type === CollectibleType.RARE_CRYSTAL;

  const coreGeo = resources.getCachedGeometry(
    isRare ? 'col_core_rare' : 'col_core_common',
    () => new THREE.OctahedronGeometry(isRare ? 0.44 : 0.34, 0),
  );
  const core = new THREE.Mesh(
    coreGeo,
    isRare ? materials.rareCrystalMat : materials.commonCrystalMat,
  );
  core.scale.set(0.8, 1.45, 0.8);
  group.add(core);

  const ringGeo = resources.getCachedGeometry(
    isRare ? 'col_ring_rare' : 'col_ring_common',
    () => new THREE.TorusGeometry(isRare ? 0.54 : 0.42, 0.035, 6, 18),
  );
  const ring = new THREE.Mesh(
    ringGeo,
    isRare ? materials.warningAmberMat : materials.ringGlowMat,
  );
  ring.rotation.x = Math.PI * 0.35;
  group.add(ring);

  if (isRare) {
    const outerRing = new THREE.Mesh(ringGeo, materials.ringGlowMat);
    outerRing.rotation.y = Math.PI * 0.4;
    group.add(outerRing);
  }

  return group;
}

export function createSecretLetterModel(
  letter: string,
  resources: ResourceManager,
): THREE.Group {
  const group = new THREE.Group();
  const upper = (letter || '?').toUpperCase().slice(0, 1);

  const tex =
    typeof document !== 'undefined'
      ? resources.getCachedTexture(`secret_letter_tex_${upper}`, () => {
          const canvas = document.createElement('canvas');
          canvas.width = 128;
          canvas.height = 128;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#0a1220';
            ctx.fillRect(0, 0, 128, 128);
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 8;
            ctx.strokeRect(8, 8, 112, 112);
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(18, 18, 92, 92);
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 74px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(upper, 64, 67);
          }
          const createdTex = new THREE.CanvasTexture(canvas);
          createdTex.colorSpace = THREE.SRGBColorSpace;
          return createdTex;
        })
      : null;

  const plaqueMat = resources.getCachedMaterial(
    `secret_letter_mat_${upper}`,
    () =>
      new THREE.MeshStandardMaterial({
        color: tex ? 0xffffff : 0xfde047,
        map: tex,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.48,
        roughness: 0.22,
        metalness: 0.42,
      }),
  );
  const plaqueGeo = resources.getCachedGeometry(
    'secret_letter_box',
    () => new THREE.BoxGeometry(0.76, 0.76, 0.24),
  );
  const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
  group.add(plaque);

  const haloGeo = resources.getCachedGeometry(
    'secret_letter_halo',
    () => new THREE.TorusGeometry(0.64, 0.045, 6, 20),
  );
  const haloMat = resources.getCachedMaterial(
    'secret_letter_halo_mat',
    () =>
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.85,
      }),
  );
  const halo = new THREE.Mesh(haloGeo, haloMat);
  group.add(halo);

  return group;
}

export function createAbilityPickupModel(
  abilityId: AbilityId,
  resources: ResourceManager,
): THREE.Group {
  const spec = ABILITY_CATALOG[abilityId] ?? ABILITY_CATALOG[AbilityId.MAGNET];
  const colorHex = spec.colorNum ?? 0x22d3ee;

  const group = new THREE.Group();

  const emblemMat = resources.getCachedMaterial(
    `ab_pickup_emblem_${abilityId}`,
    () =>
      new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: colorHex,
        emissiveIntensity: 0.72,
        roughness: 0.18,
        metalness: 0.35,
      }),
  );

  const ringMat = resources.getCachedMaterial(
    `ab_pickup_ring_${abilityId}`,
    () =>
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.8,
      }),
  );

  const ring = new THREE.Mesh(
    resources.getCachedGeometry('ab_pickup_ring', () => new THREE.TorusGeometry(0.62, 0.045, 6, 20)),
    ringMat,
  );
  ring.rotation.x = Math.PI * 0.3;
  group.add(ring);

  const outerRing = new THREE.Mesh(
    resources.getCachedGeometry('ab_pickup_outer', () => new THREE.TorusGeometry(0.74, 0.03, 6, 20)),
    ringMat,
  );
  outerRing.rotation.y = Math.PI * 0.4;
  group.add(outerRing);

  switch (abilityId) {
    case AbilityId.MAGNET: {
      const horseshoe = new THREE.Mesh(
        resources.getCachedGeometry('ab_magnet', () => new THREE.TorusGeometry(0.28, 0.09, 6, 14, Math.PI)),
        emblemMat,
      );
      horseshoe.rotation.z = Math.PI;
      group.add(horseshoe);
      break;
    }
    case AbilityId.SPEED_BOOST:
    case AbilityId.PHASE_DASH: {
      const bolt = new THREE.Mesh(
        resources.getCachedGeometry('ab_bolt', () => new THREE.ConeGeometry(0.26, 0.72, 4)),
        emblemMat,
      );
      bolt.rotation.x = -Math.PI * 0.25;
      group.add(bolt);
      break;
    }
    case AbilityId.HIGH_JUMP: {
      const arrow = new THREE.Mesh(
        resources.getCachedGeometry('ab_jump', () => new THREE.ConeGeometry(0.32, 0.68, 5)),
        emblemMat,
      );
      arrow.position.y = 0.08;
      group.add(arrow);
      break;
    }
    case AbilityId.TIME_SLOW: {
      const top = new THREE.Mesh(
        resources.getCachedGeometry('ab_hour_top', () => new THREE.ConeGeometry(0.26, 0.34, 6)),
        emblemMat,
      );
      top.position.y = 0.16;
      top.rotation.x = Math.PI;
      const bot = new THREE.Mesh(
        resources.getCachedGeometry('ab_hour_bot', () => new THREE.ConeGeometry(0.26, 0.34, 6)),
        emblemMat,
      );
      bot.position.y = -0.16;
      group.add(top, bot);
      break;
    }
    case AbilityId.OBSTACLE_GUARD: {
      const plate = new THREE.Mesh(
        resources.getCachedGeometry('ab_guard', () => new THREE.BoxGeometry(0.56, 0.64, 0.18)),
        emblemMat,
      );
      group.add(plate);
      break;
    }
    case AbilityId.CRYSTAL_MULTIPLIER:
    case AbilityId.WIDE_COLLECT:
    default: {
      const prism = new THREE.Mesh(
        resources.getCachedGeometry('ab_prism', () => new THREE.OctahedronGeometry(0.38, 0)),
        emblemMat,
      );
      prism.scale.set(1.1, 1.35, 1.1);
      group.add(prism);
      break;
    }
  }

  return group;
}
