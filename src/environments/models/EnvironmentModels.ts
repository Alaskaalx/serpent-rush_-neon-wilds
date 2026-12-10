import * as THREE from 'three';
import {
  TUNNEL_BALANCE,
  TUNNEL_STYLE_CATALOG,
  type PlatformStyleId,
  type TunnelStyleId,
} from '../../config/balanceConfig';
import { COORDINATE_SYSTEM, LaneIndex, getLaneX } from '../../config/gameConfig';
import { ResourceManager } from '../../core/ResourceManager';
import {
  sampleSegmentWorldPose,
  sampleSegmentWorldPoseInto,
  type MutableWorldPose,
  type TrackSegmentPathMeta,
} from '../../game/TrackPath';
import type { PlatformSegmentSpec, TunnelSegmentSpec } from '../../game/TrackSegment';
import { computeTunnelCorridorBounds } from '../../game/TrackValidation';
import {
  ENVIRONMENT_THEMES,
  type BiomeInternalStage,
  type EnvironmentThemeId,
  type TrackSurfaceStyle,
} from '../themes/environmentCatalog';
import { batchStaticMeshesInGroup } from '../../graphics/GeometryBatcher';

function createSurfaceDeckTexture(
  themeId: EnvironmentThemeId,
  floorColor: number,
  style: TrackSurfaceStyle,
  laneGlowHex: number,
  resources: ResourceManager,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  return resources.getCachedTexture(`deck_tex_${themeId}`, () => {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const baseHex = `#${floorColor.toString(16).padStart(6, '0')}`;
    const glowCss = `#${laneGlowHex.toString(16).padStart(6, '0')}`;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(0,0,0,0.42)';
    ctx.lineWidth = 3;

    switch (style) {
      case 'WOOD_PLANK': {
        for (let y = 0; y < 256; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(256, y);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,215,160,0.08)';
        ctx.fillRect(0, 16, 256, 8);
        ctx.fillRect(0, 144, 256, 8);
        break;
      }

      case 'MOSS_TRAIL':
      case 'SWAMP_BOG':
      case 'SHADOW_ROOTS': {
        ctx.fillStyle =
          style === 'MOSS_TRAIL'
            ? 'rgba(16,185,129,0.16)'
            : style === 'SWAMP_BOG'
              ? 'rgba(163,230,53,0.16)'
              : 'rgba(168,85,247,0.16)';
        for (let i = 0; i < 10; i++) {
          ctx.fillRect((i * 53) % 220, (i * 71) % 230, 34, 18);
        }
        for (let y = 0; y < 256; y += 64) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(256, y);
          ctx.stroke();
        }
        break;
      }

      case 'METAL_GRID':
      case 'FORTRESS_SLATE': {
        for (let y = 0; y < 256; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(256, y);
          ctx.stroke();
        }
        for (let x = 0; x < 256; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, 256);
          ctx.stroke();
        }
        ctx.strokeStyle = glowCss;
        ctx.globalAlpha = 0.3;
        ctx.lineWidth = 2;
        ctx.strokeRect(10, 10, 236, 236);
        ctx.globalAlpha = 1;
        break;
      }

      case 'BASALT_MAGMA': {
        ctx.strokeStyle = '#f97316';
        ctx.globalAlpha = 0.36;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(96, 88);
        ctx.lineTo(64, 176);
        ctx.lineTo(148, 256);
        ctx.moveTo(188, 0);
        ctx.lineTo(140, 128);
        ctx.lineTo(224, 256);
        ctx.stroke();
        ctx.globalAlpha = 1;
        break;
      }

      case 'GLACIAL_ICE':
      case 'CRYSTAL_TILE':
      case 'SUBMERGED_MARBLE': {
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 2;
        for (let i = -256; i < 512; i += 64) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + 128, 256);
          ctx.stroke();
        }
        break;
      }

      case 'GOLDEN_PAVING':
      case 'CELESTIAL_GOLD': {
        ctx.strokeStyle = glowCss;
        ctx.globalAlpha = 0.34;
        ctx.lineWidth = 2;
        ctx.strokeRect(16, 16, 224, 224);
        ctx.strokeRect(48, 48, 160, 160);
        if (style === 'GOLDEN_PAVING') {
          ctx.beginPath();
          ctx.moveTo(128, 0);
          ctx.lineTo(128, 256);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        break;
      }

      case 'CRACKED_ASPHALT':
      case 'CANYON_SANDSTONE':
      case 'CARVED_STONE':
      default: {
        for (let y = 0; y <= 256; y += 64) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(256, y);
          ctx.stroke();
        }
        for (let r = 0; r < 4; r++) {
          const offset = (r % 2) * 64;
          for (let x = offset; x < 256; x += 128) {
            ctx.beginPath();
            ctx.moveTo(x, r * 64);
            ctx.lineTo(x, (r + 1) * 64);
            ctx.stroke();
          }
        }
        break;
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 10);
  return tex;
  });
}

export interface BiomeMaterialSet {
  readonly deckMat: THREE.MeshStandardMaterial;
  readonly trimMat: THREE.MeshStandardMaterial;
  readonly structureMat: THREE.MeshStandardMaterial;
  readonly laneMat: THREE.MeshStandardMaterial;
  readonly accentGlowMat: THREE.MeshPhysicalMaterial;
  readonly foliageMat: THREE.MeshStandardMaterial;
}

export function createBiomeMaterialSet(
  themeId: EnvironmentThemeId,
  resources: ResourceManager,
): BiomeMaterialSet {
  const theme = ENVIRONMENT_THEMES[themeId];
  const deckTex = createSurfaceDeckTexture(
    themeId,
    theme.floorColor,
    theme.surfaceStyle,
    theme.laneGlowColor,
    resources,
  );

  const isGlossy =
    themeId === 'crystal_city' ||
    themeId === 'mechanical_city' ||
    themeId === 'frozen_mountains' ||
    themeId === 'glacial_kingdom' ||
    themeId === 'crystalline_abyss' ||
    themeId === 'firmament_ruins' ||
    themeId === 'submerged_ruins';

  return {
    deckMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: deckTex ? 0xffffff : theme.floorColor,
        map: deckTex ?? null,
        roughness: isGlossy ? 0.3 : 0.82,
        metalness: themeId === 'mechanical_city' || themeId === 'golden_plains' ? 0.44 : 0.1,
      }),
    ),
    trimMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: theme.trimColor,
        roughness: 0.35,
        metalness: 0.65,
      }),
    ),
    structureMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: theme.floorColor,
        roughness: 0.84,
        metalness: 0.08,
      }),
    ),
    laneMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: theme.laneGlowColor,
        emissive: theme.laneGlowColor,
        emissiveIntensity: 0.36,
        roughness: 0.35,
      }),
    ),
    accentGlowMat: resources.trackMaterial(
      new THREE.MeshPhysicalMaterial({
        color: theme.accentCrystalColor,
        emissive: theme.accentCrystalColor,
        emissiveIntensity: 0.62,
        roughness: 0.14,
        metalness: 0.1,
        clearcoat: 1.0,
      }),
    ),
    foliageMat: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color:
          themeId === 'shadow_realm'
            ? 0x4c1d95
            : themeId === 'bioluminescent_forest'
              ? 0x14b8a6
              : themeId === 'spectral_swamp'
                ? 0x3f6212
                : 0x10b981,
        emissive:
          themeId === 'shadow_realm'
            ? 0x2e1065
            : themeId === 'spectral_swamp'
              ? 0x365314
              : 0x047857,
        emissiveIntensity: 0.42,
        roughness: 0.65,
        flatShading: true,
      }),
    ),
  };
}

const _geomPoseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };

/**
 * Constrói uma malha 3D prismática ao longo de um arco curvo ou trecho reto.
 * Delega para geometria sólida não-indexada com tampas fechadas e normais planas nítidas,
 * garantindo continuidade geométrica exata com `TrackPath` sem distorção diagonal nas bordas.
 */
function createCurvedRibbonGeometry(
  width: number,
  height: number,
  length: number,
  curveAngleRad: number,
  lateralOffset: number,
  yCenter: number,
  slices = 10,
): THREE.BufferGeometry {
  const topY = yCenter + height * 0.5;
  return createSolidCurvedWallGeometry(
    width,
    height,
    length,
    0,
    length,
    topY,
    topY,
    curveAngleRad,
    lateralOffset,
    slices,
  );
}

function pushQuadNonIndexed(
  positions: number[],
  normalsOut: number[],
  uvs: number[],
  p0x: number, p0y: number, p0z: number,
  p1x: number, p1y: number, p1z: number,
  p2x: number, p2y: number, p2z: number,
  p3x: number, p3y: number, p3z: number,
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number,
): void {
  const ax = p1x - p0x;
  const ay = p1y - p0y;
  const az = p1z - p0z;
  const bx = p2x - p0x;
  const by = p2y - p0y;
  const bz = p2z - p0z;
  let nx = ay * bz - az * by;
  let ny = az * bx - ax * bz;
  let nz = ax * by - ay * bx;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;

  positions.push(
    p0x, p0y, p0z,
    p1x, p1y, p1z,
    p2x, p2y, p2z,
    p0x, p0y, p0z,
    p2x, p2y, p2z,
    p3x, p3y, p3z,
  );
  for (let k = 0; k < 6; k++) {
    normalsOut.push(nx, ny, nz);
  }
  uvs.push(
    uMin, vMin,
    uMax, vMin,
    uMax, vMax,
    uMin, vMin,
    uMax, vMax,
    uMin, vMax,
  );
}

/**
 * Constrói um prisma sólido não-indexado ao longo do trecho reto ou curvo com tampas frontais/traseiras
 * fechadas (`sStart` e `sEnd`) e normais planas nítidas por face (sem interpolação diagonal nas quinas).
 */
export function createSolidCurvedWallGeometry(
  width: number,
  thickness: number,
  segmentLength: number,
  sStart: number,
  sEnd: number,
  yTopStart: number,
  yTopEnd: number,
  curveAngleRad: number,
  lateralOffset: number,
  slices = 6,
): THREE.BufferGeometry {
  const safeSlices = Math.max(1, slices);
  const localPath: TrackSegmentPathMeta = {
    entryDistanceS: 0,
    exitDistanceS: segmentLength,
    length: segmentLength,
    startWorldPos: { x: 0, y: 0, z: 0 },
    startYaw: 0,
    curveAngleRad,
  };

  const halfW = width * 0.5;
  const ringCount = safeSlices + 1;
  // Flat typed coordinate buffers: 12 floats per slice (lt, rt, lb, rb)
  const ringCoords = new Float32Array(ringCount * 12);
  const ringVs = new Float32Array(ringCount);

  for (let i = 0; i <= safeSlices; i++) {
    const v = i / safeSlices;
    const s = sStart + (sEnd - sStart) * v;
    const topY = yTopStart + (yTopEnd - yTopStart) * v;
    const botY = topY - thickness;
    const base = i * 12;

    sampleSegmentWorldPoseInto(localPath, s, lateralOffset - halfW, topY, _geomPoseScratch);
    ringCoords[base + 0] = _geomPoseScratch.x;
    ringCoords[base + 1] = _geomPoseScratch.y;
    ringCoords[base + 2] = _geomPoseScratch.z;

    sampleSegmentWorldPoseInto(localPath, s, lateralOffset + halfW, topY, _geomPoseScratch);
    ringCoords[base + 3] = _geomPoseScratch.x;
    ringCoords[base + 4] = _geomPoseScratch.y;
    ringCoords[base + 5] = _geomPoseScratch.z;

    ringCoords[base + 6] = ringCoords[base + 0];
    ringCoords[base + 7] = botY;
    ringCoords[base + 8] = ringCoords[base + 2];

    ringCoords[base + 9] = ringCoords[base + 3];
    ringCoords[base + 10] = botY;
    ringCoords[base + 11] = ringCoords[base + 5];

    ringVs[i] = v;
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  for (let i = 0; i < safeSlices; i++) {
    const a = i * 12;
    const b = (i + 1) * 12;
    const av = ringVs[i];
    const bv = ringVs[i + 1];

    // Topo (+Y): a.lt -> a.rt -> b.rt -> b.lt
    pushQuadNonIndexed(
      positions, normals, uvs,
      ringCoords[a + 0], ringCoords[a + 1], ringCoords[a + 2],
      ringCoords[a + 3], ringCoords[a + 4], ringCoords[a + 5],
      ringCoords[b + 3], ringCoords[b + 4], ringCoords[b + 5],
      ringCoords[b + 0], ringCoords[b + 1], ringCoords[b + 2],
      0, 1, av, bv,
    );
    // Base (-Y): a.rb -> a.lb -> b.lb -> b.rb
    pushQuadNonIndexed(
      positions, normals, uvs,
      ringCoords[a + 9], ringCoords[a + 10], ringCoords[a + 11],
      ringCoords[a + 6], ringCoords[a + 7], ringCoords[a + 8],
      ringCoords[b + 6], ringCoords[b + 7], ringCoords[b + 8],
      ringCoords[b + 9], ringCoords[b + 10], ringCoords[b + 11],
      0, 1, av, bv,
    );
    // Lateral esquerda (-X): a.lb -> a.lt -> b.lt -> b.lb
    pushQuadNonIndexed(
      positions, normals, uvs,
      ringCoords[a + 6], ringCoords[a + 7], ringCoords[a + 8],
      ringCoords[a + 0], ringCoords[a + 1], ringCoords[a + 2],
      ringCoords[b + 0], ringCoords[b + 1], ringCoords[b + 2],
      ringCoords[b + 6], ringCoords[b + 7], ringCoords[b + 8],
      0, 1, av, bv,
    );
    // Lateral direita (+X): a.rt -> a.rb -> b.rb -> b.rt
    pushQuadNonIndexed(
      positions, normals, uvs,
      ringCoords[a + 3], ringCoords[a + 4], ringCoords[a + 5],
      ringCoords[a + 9], ringCoords[a + 10], ringCoords[a + 11],
      ringCoords[b + 9], ringCoords[b + 10], ringCoords[b + 11],
      ringCoords[b + 3], ringCoords[b + 4], ringCoords[b + 5],
      0, 1, av, bv,
    );
  }

  // Tampa frontal (+Z voltada para quem se aproxima em sStart) e traseira (-Z em sEnd)
  const f = 0;
  const l = safeSlices * 12;
  pushQuadNonIndexed(
    positions, normals, uvs,
    ringCoords[f + 6], ringCoords[f + 7], ringCoords[f + 8],
    ringCoords[f + 9], ringCoords[f + 10], ringCoords[f + 11],
    ringCoords[f + 3], ringCoords[f + 4], ringCoords[f + 5],
    ringCoords[f + 0], ringCoords[f + 1], ringCoords[f + 2],
    0, 1, 0, 1,
  );
  pushQuadNonIndexed(
    positions, normals, uvs,
    ringCoords[l + 9], ringCoords[l + 10], ringCoords[l + 11],
    ringCoords[l + 6], ringCoords[l + 7], ringCoords[l + 8],
    ringCoords[l + 0], ringCoords[l + 1], ringCoords[l + 2],
    ringCoords[l + 3], ringCoords[l + 4], ringCoords[l + 5],
    0, 1, 0, 1,
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Constrói uma seção curva entre sStart..sEnd com transição vertical yTopStart..yTopEnd (para rampas e decks).
 */
function createCurvedRangeRibbonGeometry(
  width: number,
  thickness: number,
  segmentLength: number,
  sStart: number,
  sEnd: number,
  yTopStart: number,
  yTopEnd: number,
  curveAngleRad: number,
  lateralOffset: number,
  slices = 6,
): THREE.BufferGeometry {
  return createSolidCurvedWallGeometry(
    width,
    thickness,
    segmentLength,
    sStart,
    sEnd,
    yTopStart,
    yTopEnd,
    curveAngleRad,
    lateralOffset,
    slices,
  );
}

const PLATFORM_STYLE_PALETTE: Record<
  PlatformStyleId,
  { readonly deck: number; readonly trim: number; readonly glow: number; readonly rough: number; readonly metal: number }
> = {
  WOOD_DECK: { deck: 0x7c4a26, trim: 0x451a03, glow: 0xf59e0b, rough: 0.82, metal: 0.08 },
  STONE_BRIDGE: { deck: 0x64748b, trim: 0x334155, glow: 0x38bdf8, rough: 0.85, metal: 0.12 },
  METAL_WALKWAY: { deck: 0x334155, trim: 0x0f172a, glow: 0x22d3ee, rough: 0.34, metal: 0.78 },
  CRYSTAL_CATWALK: { deck: 0x4c1d95, trim: 0x2e1065, glow: 0xe879f9, rough: 0.18, metal: 0.25 },
  ANCIENT_VIADUCT: { deck: 0x57534e, trim: 0x78350f, glow: 0x2dd4bf, rough: 0.78, metal: 0.14 },
  SUSPENDED_SPAN: { deck: 0x92400e, trim: 0x1e293b, glow: 0xfbbf24, rough: 0.65, metal: 0.32 },
  FUTURISTIC_DECK: { deck: 0x0f172a, trim: 0x1e293b, glow: 0x38bdf8, rough: 0.24, metal: 0.82 },
};

const cachedPlatformMaterials = new WeakMap<
  ResourceManager,
  Map<
    PlatformStyleId,
    { deck: THREE.MeshStandardMaterial; trim: THREE.MeshStandardMaterial; glow: THREE.MeshStandardMaterial }
  >
>();

const cachedTunnelMaterials = new WeakMap<
  ResourceManager,
  Map<
    TunnelStyleId,
    { wall: THREE.MeshStandardMaterial; rib: THREE.MeshStandardMaterial; light: THREE.MeshStandardMaterial }
  >
>();

function getPlatformMaterials(styleId: PlatformStyleId, resources: ResourceManager) {
  let cache = cachedPlatformMaterials.get(resources);
  if (!cache) {
    cache = new Map();
    cachedPlatformMaterials.set(resources, cache);
  }
  const existing = cache.get(styleId);
  if (existing) return existing;
  const p = PLATFORM_STYLE_PALETTE[styleId];
  const created = {
    deck: resources.trackMaterial(
      new THREE.MeshStandardMaterial({ color: p.deck, roughness: p.rough, metalness: p.metal }),
    ),
    trim: resources.trackMaterial(
      new THREE.MeshStandardMaterial({ color: p.trim, roughness: 0.5, metalness: 0.45 }),
    ),
    glow: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: p.glow,
        emissive: p.glow,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      }),
    ),
  };
  cache.set(styleId, created);
  return created;
}

function createTunnelWallTexture(
  wallColor: number,
  ribColor: number,
  emissiveColor: number,
  styleId: TunnelStyleId,
  resources: ResourceManager,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  return resources.getCachedTexture(`tunnel_wall_tex_${styleId}`, () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const baseCss = `#${wallColor.toString(16).padStart(6, '0')}`;
      const ribCss = `#${ribColor.toString(16).padStart(6, '0')}`;
      const glowCss = `#${emissiveColor.toString(16).padStart(6, '0')}`;
      ctx.fillStyle = baseCss;
      ctx.fillRect(0, 0, 256, 256);

      // Alvenaria / painéis arquitetônicos para nitidez de profundidade em túneis retos e curvos
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.lineWidth = 4;
      for (let y = 0; y <= 256; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();
      }
      for (let row = 0; row < 4; row++) {
        const offset = (row % 2) * 64;
        for (let x = offset; x <= 256; x += 128) {
          ctx.beginPath();
          ctx.moveTo(x, row * 64);
          ctx.lineTo(x, (row + 1) * 64);
          ctx.stroke();
        }
      }

      // Friso estrutural sutil e brilho de destaque
      ctx.fillStyle = ribCss;
      ctx.globalAlpha = 0.28;
      ctx.fillRect(0, 120, 256, 16);
      ctx.fillStyle = glowCss;
      ctx.globalAlpha = 0.22;
      ctx.fillRect(0, 126, 256, 4);
      ctx.globalAlpha = 1.0;
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 6);
    return tex;
  });
}

function getTunnelMaterials(styleId: TunnelStyleId, resources: ResourceManager) {
  let cache = cachedTunnelMaterials.get(resources);
  if (!cache) {
    cache = new Map();
    cachedTunnelMaterials.set(resources, cache);
  }
  const existing = cache.get(styleId);
  if (existing) return existing;
  const spec = TUNNEL_STYLE_CATALOG[styleId];
  const wallTex = createTunnelWallTexture(
    spec.wallColor,
    spec.ribColor,
    spec.emissiveColor,
    styleId,
    resources,
  );
  const created = {
    wall: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: wallTex ? 0xffffff : spec.wallColor,
        map: wallTex ?? null,
        emissive: spec.wallColor,
        emissiveIntensity: Math.max(0.32, spec.minLightingBoost * 0.54),
        roughness: 0.62,
        metalness: 0.2,
        side: THREE.DoubleSide,
        transparent: false,
        depthWrite: true,
      }),
    ),
    rib: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.ribColor,
        emissive: spec.ribColor,
        emissiveIntensity: 0.34,
        roughness: 0.42,
        metalness: 0.45,
        transparent: false,
        depthWrite: true,
      }),
    ),
    light: resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: spec.emissiveColor,
        emissive: spec.emissiveColor,
        emissiveIntensity: Math.max(1.05, spec.minLightingBoost * 1.75),
        roughness: 0.2,
      }),
    ),
  };
  cache.set(styleId, created);
  return created;
}

function buildPlatformVisuals(
  platform: PlatformSegmentSpec,
  segmentLength: number,
  curveAngleRad: number,
  localPath: TrackSegmentPathMeta,
  resources: ResourceManager,
): THREE.Group {
  const pg = new THREE.Group();
  const mats = getPlatformMaterials(platform.styleId, resources);
  const floorY = COORDINATE_SYSTEM.floorHeight;
  const deckY = floorY + platform.deckHeight;
  const hasEntryRamp = platform.hasEntryRamp !== false;
  const hasExitRamp = platform.hasExitRamp !== false;
  const deckStartS = hasEntryRamp ? platform.startLocalS : 0;
  const deckEndS = hasExitRamp ? platform.endLocalS : segmentLength;
  const entryStart = Math.max(0.25, platform.startLocalS - platform.rampLength);
  const exitEnd = Math.min(segmentLength - 0.25, platform.endLocalS + platform.rampLength);
  const curveKey = Math.round(curveAngleRad * 1000);
  const slices = Math.abs(curveAngleRad) > 1e-4 ? 6 : 1;

  // Agrupa faixas suportadas contíguas (ex: [0,1] -> largura 5.3, centro -1.4)
  const sorted = [...platform.supportedLanes].sort((a, b) => a - b);
  const minLaneX = getLaneX(sorted[0]);
  const maxLaneX = getLaneX(sorted[sorted.length - 1]);
  const deckCenterX = (minLaneX + maxLaneX) * 0.5;
  const deckWidth = Math.max(2.6, maxLaneX - minLaneX + 2.55);
  const laneMask = sorted.join('_');
  const spanKey = `${Math.round(deckStartS * 10)}_${Math.round(deckEndS * 10)}_${Math.round(platform.rampLength * 10)}_${hasEntryRamp ? 1 : 0}_${hasExitRamp ? 1 : 0}`;

  if (hasEntryRamp) {
    const upRampGeo = resources.getCachedGeometry(
      `plat_up_${laneMask}_${curveKey}_${platform.deckHeight}_${spanKey}`,
      () =>
        createCurvedRangeRibbonGeometry(
          deckWidth,
          0.26,
          segmentLength,
          entryStart,
          platform.startLocalS,
          floorY + 0.005,
          deckY,
          curveAngleRad,
          deckCenterX,
          slices,
        ),
    );
    const upMesh = new THREE.Mesh(upRampGeo, mats.deck);
    upMesh.receiveShadow = true;
    pg.add(upMesh);
  }

  const deckGeo = resources.getCachedGeometry(
    `plat_deck_${laneMask}_${curveKey}_${platform.deckHeight}_${spanKey}`,
    () =>
      createCurvedRangeRibbonGeometry(
        deckWidth,
        0.38,
        segmentLength,
        deckStartS,
        deckEndS,
        deckY,
        deckY,
        curveAngleRad,
        deckCenterX,
        slices,
      ),
  );
  const deckMesh = new THREE.Mesh(deckGeo, mats.deck);
  deckMesh.receiveShadow = true;
  pg.add(deckMesh);

  if (hasExitRamp) {
    const downRampGeo = resources.getCachedGeometry(
      `plat_down_${laneMask}_${curveKey}_${platform.deckHeight}_${spanKey}`,
      () =>
        createCurvedRangeRibbonGeometry(
          deckWidth,
          0.26,
          segmentLength,
          platform.endLocalS,
          exitEnd,
          deckY,
          floorY + 0.005,
          curveAngleRad,
          deckCenterX,
          slices,
        ),
    );
    const downMesh = new THREE.Mesh(downRampGeo, mats.deck);
    downMesh.receiveShadow = true;
    pg.add(downMesh);
  }

  // Bordas luminosas e guias laterais para excelente leitura em velocidade
  for (const side of [-1, 1]) {
    const railX = deckCenterX + side * (deckWidth * 0.5 - 0.12);
    const railGeo = resources.getCachedGeometry(
      `plat_rail_${laneMask}_${curveKey}_${side}_${spanKey}`,
      () =>
        createCurvedRangeRibbonGeometry(
          0.16,
          0.22,
          segmentLength,
          deckStartS,
          deckEndS,
          deckY + 0.14,
          deckY + 0.14,
          curveAngleRad,
          railX,
          slices,
        ),
    );
    pg.add(new THREE.Mesh(railGeo, mats.glow));

    if (hasEntryRamp) {
      const rampGlowGeo = resources.getCachedGeometry(
        `plat_rglow_${laneMask}_${curveKey}_${side}_${spanKey}`,
        () =>
          createCurvedRangeRibbonGeometry(
            0.14,
            0.08,
            segmentLength,
            entryStart,
            platform.startLocalS,
            floorY + 0.04,
            deckY + 0.05,
            curveAngleRad,
            railX,
            slices,
          ),
      );
      pg.add(new THREE.Mesh(rampGlowGeo, mats.glow));
    }

    if (hasExitRamp) {
      const exitGlowGeo = resources.getCachedGeometry(
        `plat_eglow_${laneMask}_${curveKey}_${side}_${spanKey}`,
        () =>
          createCurvedRangeRibbonGeometry(
            0.14,
            0.08,
            segmentLength,
            platform.endLocalS,
            exitEnd,
            deckY + 0.05,
            floorY + 0.04,
            curveAngleRad,
            railX,
            slices,
          ),
      );
      pg.add(new THREE.Mesh(exitGlowGeo, mats.glow));
    }
  }

  // Pilares de sustentação apoiados exatamente em floorY e encaixados sob o deck elevado
  const pierHeight = Math.max(0.4, platform.deckHeight - 0.34);
  const pierGeo = resources.getCachedGeometry(
    `plat_pier_${Math.round(pierHeight * 100)}`,
    () => new THREE.BoxGeometry(0.46, pierHeight, 0.52),
  );
  for (const localS of [deckStartS + 2.5, (deckStartS + deckEndS) * 0.5, deckEndS - 2.5]) {
    for (const side of [-1, 1]) {
      const pX = deckCenterX + side * (deckWidth * 0.5 - 0.35);
      const pose = sampleSegmentWorldPose(localPath, localS, pX, floorY + pierHeight * 0.5);
      const pier = new THREE.Mesh(pierGeo, mats.trim);
      pier.position.set(pose.x, pose.y, pose.z);
      pier.rotation.y = pose.yaw;
      pg.add(pier);
    }
  }

  return pg;
}

function buildTunnelVisuals(
  tunnel: TunnelSegmentSpec,
  segmentLength: number,
  curveAngleRad: number,
  localPath: TrackSegmentPathMeta,
  resources: ResourceManager,
): THREE.Group {
  const tg = new THREE.Group();
  const mats = getTunnelMaterials(tunnel.styleId, resources);
  const floorY = COORDINATE_SYSTEM.floorHeight;
  const curveKey = Math.round(curveAngleRad * 1000);
  const slices = Math.abs(curveAngleRad) > 1e-4 ? 8 : 2;

  const sortedAllowed = [...tunnel.allowedLanes].sort((a, b) => a - b);
  const bounds = computeTunnelCorridorBounds(sortedAllowed, tunnel.ceilingHeight, floorY);
  const leftEdgeX = bounds.leftInnerWallX;
  const rightEdgeX = bounds.rightInnerWallX;
  const corridorCenterX = (leftEdgeX + rightEdgeX) * 0.5;
  const corridorWidth = rightEdgeX - leftEdgeX;
  const roofBottomY = bounds.roofBottomY;
  const roofThickness = 0.78;
  const wallHeight = tunnel.ceilingHeight + 0.92;
  const ceilingKey = Math.round(tunnel.ceilingHeight * 10);
  const corridorKey = sortedAllowed.join('_');

  // Teto sólido fechado (com tampas frontais/traseiras e normais nítidas)
  const roofGeo = resources.getCachedGeometry(
    `tun_solid_roof_${tunnel.styleId}_${corridorKey}_${curveKey}_${ceilingKey}`,
    () =>
      createSolidCurvedWallGeometry(
        corridorWidth + 1.8,
        roofThickness,
        segmentLength,
        0,
        segmentLength,
        roofBottomY + roofThickness,
        roofBottomY + roofThickness,
        curveAngleRad,
        corridorCenterX,
        slices,
      ),
  );
  const roofMesh = new THREE.Mesh(roofGeo, mats.wall);
  roofMesh.receiveShadow = true;
  tg.add(roofMesh);

  // Paredes laterais sólidas fechando 100% qualquer pista bloqueada lateralmente (incluindo anteparo frontal fechado em s=0)
  const leftWallOuterSpan = Math.max(0.9, leftEdgeX - bounds.leftOuterWallX);
  const rightWallOuterSpan = Math.max(0.9, bounds.rightOuterWallX - rightEdgeX);

  const leftWallGeo = resources.getCachedGeometry(
    `tun_solid_lwall_${corridorKey}_${curveKey}_${ceilingKey}`,
    () =>
      createSolidCurvedWallGeometry(
        leftWallOuterSpan,
        wallHeight,
        segmentLength,
        0,
        segmentLength,
        floorY + wallHeight,
        floorY + wallHeight,
        curveAngleRad,
        leftEdgeX - leftWallOuterSpan * 0.5,
        slices,
      ),
  );
  const rightWallGeo = resources.getCachedGeometry(
    `tun_solid_rwall_${corridorKey}_${curveKey}_${ceilingKey}`,
    () =>
      createSolidCurvedWallGeometry(
        rightWallOuterSpan,
        wallHeight,
        segmentLength,
        0,
        segmentLength,
        floorY + wallHeight,
        floorY + wallHeight,
        curveAngleRad,
        rightEdgeX + rightWallOuterSpan * 0.5,
        slices,
      ),
  );
  const leftWallMesh = new THREE.Mesh(leftWallGeo, mats.wall);
  const rightWallMesh = new THREE.Mesh(rightWallGeo, mats.wall);
  leftWallMesh.receiveShadow = true;
  rightWallMesh.receiveShadow = true;
  tg.add(leftWallMesh, rightWallMesh);

  // Rodapés sólidos + guias luminosas no limite exato da colisão lateral do corredor
  for (const side of [-1, 1] as const) {
    const edgeX = side === -1 ? leftEdgeX + 0.14 : rightEdgeX - 0.14;
    const baseGeo = resources.getCachedGeometry(
      `tun_solid_base_${corridorKey}_${curveKey}_${side}`,
      () =>
        createSolidCurvedWallGeometry(
          0.28,
          0.34,
          segmentLength,
          0,
          segmentLength,
          floorY + 0.34,
          floorY + 0.34,
          curveAngleRad,
          edgeX,
          slices,
        ),
    );
    tg.add(new THREE.Mesh(baseGeo, mats.rib));

    for (const stripY of [0.38, 0.92, 2.55]) {
      const stripGeo = resources.getCachedGeometry(
        `tun_solid_strip_${corridorKey}_${curveKey}_${side}_${Math.round(stripY * 10)}`,
        () =>
          createSolidCurvedWallGeometry(
            0.14,
            0.14,
            segmentLength,
            0,
            segmentLength,
            floorY + stripY,
            floorY + stripY,
            curveAngleRad,
            edgeX,
            slices,
          ),
      );
      tg.add(new THREE.Mesh(stripGeo, mats.light));
    }
  }

  // Pilastras verticais nas paredes + costelas superiores de teto
  const pilasterGeo = resources.getCachedGeometry(
    `tun_pilaster_${ceilingKey}`,
    () => new THREE.BoxGeometry(0.36, wallHeight - 0.25, 0.56),
  );
  const ribSpanGeo = resources.getCachedGeometry(
    `tun_rib_${corridorKey}`,
    () => new THREE.BoxGeometry(corridorWidth + 0.5, 0.34, 0.58),
  );
  const ribGlowGeo = resources.getCachedGeometry(
    `tun_rglow_${corridorKey}`,
    () => new THREE.BoxGeometry(corridorWidth - 0.16, 0.14, 0.6),
  );
  const ceilingPanelGeo = resources.getCachedGeometry(
    `tun_ceilpanel_${corridorKey}`,
    () => new THREE.BoxGeometry(Math.max(1.8, corridorWidth * 0.42), 0.12, 2.4),
  );

  for (const localS of [4, 12, 20, 28, 36]) {
    const panelPose = sampleSegmentWorldPose(localPath, localS, corridorCenterX, roofBottomY - 0.05);
    const panel = new THREE.Mesh(ceilingPanelGeo, mats.light);
    panel.position.set(panelPose.x, panelPose.y, panelPose.z);
    panel.rotation.y = panelPose.yaw;
    tg.add(panel);
  }

  const ribPositions = [8, 16, 24, 32];
  if (tunnel.isEntrance) ribPositions.unshift(0.45);
  if (tunnel.isExit) ribPositions.push(segmentLength - 0.45);

  for (const localS of ribPositions) {
    const isPortal = (tunnel.isEntrance && localS < 1.2) || (tunnel.isExit && localS > segmentLength - 1.2);
    const ribPose = sampleSegmentWorldPose(localPath, localS, corridorCenterX, roofBottomY - 0.04);
    const rib = new THREE.Mesh(ribSpanGeo, mats.rib);
    rib.position.set(ribPose.x, ribPose.y, ribPose.z);
    rib.rotation.y = ribPose.yaw;
    if (isPortal) {
      rib.scale.set(1.06, 1.5, 1.45);
    }

    const glow = new THREE.Mesh(ribGlowGeo, mats.light);
    glow.position.set(ribPose.x, ribPose.y - 0.18, ribPose.z);
    glow.rotation.y = ribPose.yaw;
    tg.add(rib, glow);

    for (const wallX of [leftEdgeX + 0.12, rightEdgeX - 0.12]) {
      const pPose = sampleSegmentWorldPose(localPath, localS, wallX, floorY + (wallHeight - 0.25) * 0.5);
      const pilaster = new THREE.Mesh(pilasterGeo, mats.rib);
      pilaster.position.set(pPose.x, pPose.y, pPose.z);
      pilaster.rotation.y = pPose.yaw;
      if (isPortal) pilaster.scale.set(1.35, 1.0, 1.45);
      tg.add(pilaster);
    }
  }

  // Vigas baixas suspensas ancoradas ao teto por hastes verticais (sem flutuar soltas no ar)
  if (tunnel.hasLowBeams && tunnel.lowBeamSpans.length > 0) {
    const beamBodyGeo = resources.getCachedGeometry(
      `tun_lowbeam_body_${corridorKey}`,
      () => new THREE.BoxGeometry(corridorWidth - 0.06, 0.56, 0.92),
    );
    const beamStripGeo = resources.getCachedGeometry(
      `tun_lowbeam_strip_${corridorKey}`,
      () => new THREE.BoxGeometry(corridorWidth - 0.12, 0.14, 0.96),
    );
    const beamY = floorY + TUNNEL_BALANCE.lowCeilingCollisionHeight + 0.28;
    const strutHeight = Math.max(0.6, roofBottomY - (beamY + 0.24));
    const strutGeo = resources.getCachedGeometry(
      `tun_lowbeam_strut_${Math.round(strutHeight * 10)}`,
      () => new THREE.BoxGeometry(0.28, strutHeight, 0.42),
    );

    for (const span of tunnel.lowBeamSpans) {
      const midS = (span.startLocalS + span.endLocalS) * 0.5;
      const beamPose = sampleSegmentWorldPose(localPath, midS, corridorCenterX, beamY);
      const beam = new THREE.Mesh(beamBodyGeo, mats.rib);
      beam.position.set(beamPose.x, beamPose.y, beamPose.z);
      beam.rotation.y = beamPose.yaw;

      const warnStrip = new THREE.Mesh(beamStripGeo, mats.light);
      warnStrip.position.set(beamPose.x, beamPose.y - 0.26, beamPose.z);
      warnStrip.rotation.y = beamPose.yaw;
      tg.add(beam, warnStrip);

      for (const side of [-1, 1]) {
        const strutX = corridorCenterX + side * Math.max(0.6, corridorWidth * 0.34);
        const sPose = sampleSegmentWorldPose(
          localPath,
          midS,
          strutX,
          beamY + 0.24 + strutHeight * 0.5,
        );
        const strut = new THREE.Mesh(strutGeo, mats.rib);
        strut.position.set(sPose.x, sPose.y, sPose.z);
        strut.rotation.y = sPose.yaw;
        tg.add(strut);
      }
    }
  }

  return tg;
}

function buildBiomeDecoration(
  themeId: EnvironmentThemeId,
  mats: BiomeMaterialSet,
  resources: ResourceManager,
  animatedOut: THREE.Object3D[],
): THREE.Group {
  const g = new THREE.Group();

  switch (themeId) {
    case 'lost_temple':
    case 'submerged_ruins':
    case 'ancient_fortress': {
      const plinth = new THREE.Mesh(
        resources.getCachedGeometry('ruins_plinth', () => new THREE.BoxGeometry(1.7, 0.7, 1.7)),
        mats.structureMat,
      );
      plinth.position.y = 0.35;
      const collar = new THREE.Mesh(
        resources.getCachedGeometry(
          'ruins_collar',
          () => new THREE.CylinderGeometry(0.62, 0.72, 0.28, 6),
        ),
        mats.trimMat,
      );
      collar.position.y = 0.84;
      const shaft = new THREE.Mesh(
        resources.getCachedGeometry(
          'ruins_shaft',
          () => new THREE.CylinderGeometry(0.46, 0.56, 3.2, 6),
        ),
        mats.structureMat,
      );
      shaft.position.y = 2.58;
      const crystal = new THREE.Mesh(
        resources.getCachedGeometry('ruins_crystal', () => new THREE.OctahedronGeometry(0.55, 0)),
        mats.accentGlowMat,
      );
      crystal.scale.set(0.75, 1.65, 0.75);
      crystal.position.y = 5.1;
      animatedOut.push(crystal);
      g.add(plinth, collar, shaft, crystal);
      break;
    }

    case 'ancient_forest':
    case 'bioluminescent_forest': {
      const trunk = new THREE.Mesh(
        resources.getCachedGeometry(
          'forest_trunk',
          () => new THREE.CylinderGeometry(0.32, 0.55, 4.4, 7),
        ),
        mats.trimMat,
      );
      trunk.position.y = 2.2;
      const canopy1 = new THREE.Mesh(
        resources.getCachedGeometry('forest_canopy1', () => new THREE.DodecahedronGeometry(1.65, 0)),
        mats.foliageMat,
      );
      canopy1.position.set(0, 4.8, 0);
      const canopy2 = new THREE.Mesh(
        resources.getCachedGeometry('forest_canopy2', () => new THREE.DodecahedronGeometry(1.15, 0)),
        mats.accentGlowMat,
      );
      canopy2.position.set(0.4, 5.7, -0.3);
      const mushroomStem = new THREE.Mesh(
        resources.getCachedGeometry('forest_shroom_stem', () => new THREE.CylinderGeometry(0.14, 0.18, 0.32, 6)),
        mats.trimMat,
      );
      mushroomStem.position.set(-0.7, 0.16, 0.4);
      const mushroomCap = new THREE.Mesh(
        resources.getCachedGeometry('forest_shroom', () => new THREE.ConeGeometry(0.5, 0.35, 7)),
        mats.accentGlowMat,
      );
      mushroomCap.position.set(-0.7, 0.42, 0.4);
      animatedOut.push(canopy2);
      g.add(trunk, canopy1, canopy2, mushroomStem, mushroomCap);
      break;
    }

    case 'spectral_swamp': {
      const cypress = new THREE.Mesh(
        resources.getCachedGeometry('swamp_cypress', () => new THREE.CylinderGeometry(0.28, 0.74, 5.2, 6)),
        mats.structureMat,
      );
      cypress.position.y = 2.6;
      const bough = new THREE.Mesh(
        resources.getCachedGeometry('swamp_bough', () => new THREE.BoxGeometry(1.8, 0.24, 0.24)),
        mats.trimMat,
      );
      bough.position.set(-0.7, 4.3, 0);
      bough.rotation.z = -0.18;
      const lantern = new THREE.Mesh(
        resources.getCachedGeometry('swamp_lantern', () => new THREE.OctahedronGeometry(0.36, 0)),
        mats.accentGlowMat,
      );
      lantern.position.set(-1.35, 3.65, 0);
      const reedCrown = new THREE.Mesh(
        resources.getCachedGeometry('swamp_crown', () => new THREE.DodecahedronGeometry(1.25, 0)),
        mats.foliageMat,
      );
      reedCrown.scale.set(1.2, 0.65, 1.2);
      reedCrown.position.set(0.1, 5.3, 0);
      animatedOut.push(lantern);
      g.add(cypress, bough, lantern, reedCrown);
      break;
    }

    case 'golden_plains': {
      const plinth = new THREE.Mesh(
        resources.getCachedGeometry('gold_plinth', () => new THREE.BoxGeometry(1.85, 0.75, 1.85)),
        mats.structureMat,
      );
      plinth.position.y = 0.375;
      const obelisk = new THREE.Mesh(
        resources.getCachedGeometry('gold_obelisk', () => new THREE.CylinderGeometry(0.32, 0.72, 5.4, 4)),
        mats.trimMat,
      );
      obelisk.position.y = 3.4;
      const sunHalo = new THREE.Mesh(
        resources.getCachedGeometry('gold_halo', () => new THREE.TorusGeometry(0.95, 0.08, 6, 18)),
        mats.accentGlowMat,
      );
      sunHalo.position.y = 6.9;
      const sunCore = new THREE.Mesh(
        resources.getCachedGeometry('gold_core', () => new THREE.OctahedronGeometry(0.42, 0)),
        mats.accentGlowMat,
      );
      sunCore.position.y = 6.9;
      animatedOut.push(sunHalo, sunCore);
      g.add(plinth, obelisk, sunHalo, sunCore);
      break;
    }

    case 'suspended_archipelago':
    case 'celestial_garden': {
      const pylonGeo = resources.getCachedGeometry(
        'bridge_pylon',
        () => new THREE.BoxGeometry(0.45, 9.5, 0.55),
      );
      const pylonLeft = new THREE.Mesh(pylonGeo, mats.trimMat);
      pylonLeft.position.set(-0.35, 4.75, 0);
      pylonLeft.rotation.z = -0.06;
      const pylonRight = new THREE.Mesh(pylonGeo, mats.trimMat);
      pylonRight.position.set(0.35, 4.75, 0);
      pylonRight.rotation.z = 0.06;
      const cable = new THREE.Mesh(
        resources.getCachedGeometry(
          'bridge_cable',
          () => new THREE.CylinderGeometry(0.05, 0.05, 11.5, 5),
        ),
        mats.laneMat,
      );
      cable.position.set(0, 4.6, 3.6);
      cable.rotation.x = Math.PI * 0.28;
      const beacon = new THREE.Mesh(
        resources.getCachedGeometry('bridge_beacon', () => new THREE.OctahedronGeometry(0.42, 0)),
        mats.accentGlowMat,
      );
      beacon.position.set(0, 9.8, 0);
      animatedOut.push(beacon);
      g.add(pylonLeft, pylonRight, cable, beacon);
      break;
    }

    case 'crystal_city':
    case 'crystalline_abyss': {
      const altar = new THREE.Mesh(
        resources.getCachedGeometry('temple_altar', () => new THREE.BoxGeometry(2.1, 0.9, 2.1)),
        mats.structureMat,
      );
      altar.position.y = 0.45;
      const mainSpire = new THREE.Mesh(
        resources.getCachedGeometry('temple_spire1', () => new THREE.ConeGeometry(0.55, 5.2, 6)),
        mats.accentGlowMat,
      );
      mainSpire.position.set(0, 3.2, 0);
      const sideSpire = new THREE.Mesh(
        resources.getCachedGeometry('temple_spire2', () => new THREE.ConeGeometry(0.38, 3.3, 6)),
        mats.trimMat,
      );
      sideSpire.position.set(0.6, 2.2, 0.3);
      sideSpire.rotation.z = -0.35;
      animatedOut.push(mainSpire);
      g.add(altar, mainSpire, sideSpire);
      break;
    }

    case 'firmament_ruins': {
      const ped = new THREE.Mesh(
        resources.getCachedGeometry('firm_ped', () => new THREE.CylinderGeometry(0.62, 0.96, 2.4, 8)),
        mats.structureMat,
      );
      ped.position.y = 1.2;
      const outerAstrolabe = new THREE.Mesh(
        resources.getCachedGeometry('firm_astro_out', () => new THREE.TorusGeometry(1.35, 0.08, 6, 20)),
        mats.trimMat,
      );
      outerAstrolabe.position.y = 5.4;
      const innerAstrolabe = new THREE.Mesh(
        resources.getCachedGeometry('firm_astro_in', () => new THREE.TorusGeometry(0.88, 0.06, 6, 16)),
        mats.laneMat,
      );
      innerAstrolabe.position.y = 5.4;
      innerAstrolabe.rotation.x = Math.PI * 0.35;
      const starGem = new THREE.Mesh(
        resources.getCachedGeometry('firm_star', () => new THREE.OctahedronGeometry(0.46, 0)),
        mats.accentGlowMat,
      );
      starGem.position.y = 5.4;
      animatedOut.push(outerAstrolabe, innerAstrolabe, starGem);
      g.add(ped, outerAstrolabe, innerAstrolabe, starGem);
      break;
    }

    case 'storm_desert': {
      const cliffWall = new THREE.Mesh(
        resources.getCachedGeometry('canyon_cliff', () => new THREE.BoxGeometry(3.4, 9.5, 8.5)),
        mats.structureMat,
      );
      cliffWall.position.set(0, 4.75, 0);
      const rockRidge = new THREE.Mesh(
        resources.getCachedGeometry('canyon_ridge', () => new THREE.DodecahedronGeometry(1.9, 0)),
        mats.trimMat,
      );
      rockRidge.position.set(-0.6, 9.15, 0.8);
      const torch = new THREE.Mesh(
        resources.getCachedGeometry('canyon_torch', () => new THREE.OctahedronGeometry(0.42, 0)),
        mats.accentGlowMat,
      );
      torch.position.set(-1.3, 2.1, -2.5);
      animatedOut.push(torch);
      g.add(cliffWall, rockRidge, torch);
      break;
    }

    case 'mechanical_city': {
      const tower = new THREE.Mesh(
        resources.getCachedGeometry('tech_tower', () => new THREE.BoxGeometry(0.95, 7.6, 1.3)),
        mats.structureMat,
      );
      tower.position.y = 3.8;
      const ribGeo = resources.getCachedGeometry(
        'tech_rib',
        () => new THREE.BoxGeometry(1.1, 0.25, 1.45),
      );
      const rib1 = new THREE.Mesh(ribGeo, mats.laneMat);
      rib1.position.y = 2.4;
      const rib2 = new THREE.Mesh(ribGeo, mats.accentGlowMat);
      rib2.position.y = 5.4;
      const halo = new THREE.Mesh(
        resources.getCachedGeometry('tech_ring', () => new THREE.TorusGeometry(0.85, 0.08, 6, 16)),
        mats.accentGlowMat,
      );
      halo.position.set(0, 8.3, 0);
      animatedOut.push(halo);
      g.add(tower, rib1, rib2, halo);
      break;
    }

    case 'active_volcano':
    case 'dragon_valley':
    case 'magma_caverns': {
      const crag = new THREE.Mesh(
        resources.getCachedGeometry('volc_crag', () => new THREE.ConeGeometry(1.4, 7.2, 5)),
        mats.structureMat,
      );
      crag.position.y = 3.6;
      const vent = new THREE.Mesh(
        resources.getCachedGeometry('volc_vent', () => new THREE.CylinderGeometry(0.55, 0.75, 1.8, 6)),
        mats.trimMat,
      );
      vent.position.set(-0.6, 0.9, 1.2);
      const magmaOrb = new THREE.Mesh(
        resources.getCachedGeometry('volc_orb', () => new THREE.OctahedronGeometry(0.52, 0)),
        mats.accentGlowMat,
      );
      magmaOrb.position.set(-0.6, 2.5, 1.2);
      if (themeId === 'magma_caverns') {
        const archRib = new THREE.Mesh(
          resources.getCachedGeometry('magma_arch_rib', () => new THREE.BoxGeometry(0.8, 4.6, 0.9)),
          mats.trimMat,
        );
        archRib.position.set(-1.1, 5.4, 0);
        archRib.rotation.z = 0.48;
        g.add(archRib);
      }
      animatedOut.push(magmaOrb);
      g.add(crag, vent, magmaOrb);
      break;
    }

    case 'frozen_mountains':
    case 'glacial_kingdom': {
      const iceTower = new THREE.Mesh(
        resources.getCachedGeometry('ice_tower', () => new THREE.ConeGeometry(1.15, 7.8, 5)),
        mats.accentGlowMat,
      );
      iceTower.position.y = 3.9;
      const snowBase = new THREE.Mesh(
        resources.getCachedGeometry('ice_base', () => new THREE.DodecahedronGeometry(1.45, 0)),
        mats.trimMat,
      );
      snowBase.scale.set(1.2, 0.65, 1.2);
      snowBase.position.y = 0.68;
      const frostShard = new THREE.Mesh(
        resources.getCachedGeometry('ice_shard', () => new THREE.OctahedronGeometry(0.45, 0)),
        mats.laneMat,
      );
      frostShard.position.set(-0.7, 2.8, 0.6);
      if (themeId === 'glacial_kingdom') {
        const crownRing = new THREE.Mesh(
          resources.getCachedGeometry('glacial_crown', () => new THREE.TorusGeometry(0.95, 0.08, 6, 12)),
          mats.laneMat,
        );
        crownRing.position.set(0, 6.2, 0);
        crownRing.rotation.x = Math.PI * 0.5;
        g.add(crownRing);
      }
      animatedOut.push(frostShard);
      g.add(snowBase, iceTower, frostShard);
      break;
    }

    case 'shadow_realm':
    default: {
      const deadTrunk = new THREE.Mesh(
        resources.getCachedGeometry('sh_trunk', () => new THREE.CylinderGeometry(0.28, 0.6, 6.2, 6)),
        mats.structureMat,
      );
      deadTrunk.position.y = 3.1;
      deadTrunk.rotation.z = 0.08;
      const shadowCrown = new THREE.Mesh(
        resources.getCachedGeometry('sh_crown', () => new THREE.DodecahedronGeometry(1.75, 0)),
        mats.foliageMat,
      );
      shadowCrown.position.set(0.3, 6.2, 0);
      const wispOrb = new THREE.Mesh(
        resources.getCachedGeometry('sh_wisp', () => new THREE.OctahedronGeometry(0.38, 0)),
        mats.accentGlowMat,
      );
      wispOrb.position.set(-0.8, 2.9, 0.2);
      animatedOut.push(wispOrb);
      g.add(deadTrunk, shadowCrown, wispOrb);
      break;
    }
  }

  return g;
}

export interface SegmentVisualBuildResult {
  readonly group: THREE.Group;
  readonly animatedProps: THREE.Object3D[];
  readonly decorGroup: THREE.Group;
  readonly ownedGeometries: THREE.BufferGeometry[];
}

export function buildSegmentVisualGroup(
  themeId: EnvironmentThemeId,
  biomeStage: BiomeInternalStage,
  curveAngleRad: number,
  isTransitionGateway: boolean,
  mats: BiomeMaterialSet,
  resources: ResourceManager,
  platform?: PlatformSegmentSpec,
  tunnel?: TunnelSegmentSpec,
): SegmentVisualBuildResult {
  const group = new THREE.Group();
  const staticStructureGroup = new THREE.Group();
  const decorGroup = new THREE.Group();
  const animatedProps: THREE.Object3D[] = [];
  const width = COORDINATE_SYSTEM.trackWidth;
  const length = COORDINATE_SYSTEM.defaultSegmentLength;
  const floorY = COORDINATE_SYSTEM.floorHeight;
  const curveKey = Math.round(curveAngleRad * 1000);
  const slices = Math.abs(curveAngleRad) > 1e-4 ? 10 : 1;

  const localPath: TrackSegmentPathMeta = {
    entryDistanceS: 0,
    exitDistanceS: length,
    length,
    startWorldPos: { x: 0, y: 0, z: 0 },
    startYaw: 0,
    curveAngleRad,
  };

  // 1. Pista principal acompanhando o arco exato do segmento
  const deckGeo = resources.getCachedGeometry(
    `seg_deck_${width}_${length}_${curveKey}`,
    () => createCurvedRibbonGeometry(width, 0.8, length, curveAngleRad, 0, floorY - 0.4, slices),
  );
  const deck = new THREE.Mesh(deckGeo, mats.deckMat);
  deck.receiveShadow = true;
  staticStructureGroup.add(deck);

  // 2. Parapeitos / meios-fios curvos laterais encaixados rente à borda da pista sem frestas
  const curbTopH = themeId === 'suspended_archipelago' ? 0.28 : 0.48;
  const curbTotalH = curbTopH + 0.4;
  const curbCenterY = floorY + (curbTopH - 0.4) * 0.5;
  for (const side of [-1, 1]) {
    const latOffset = side * (width * 0.5 + 0.29);
    const curbGeo = resources.getCachedGeometry(
      `seg_curb_${curbTopH}_${length}_${curveKey}_${side}`,
      () =>
        createCurvedRibbonGeometry(
          0.58,
          curbTotalH,
          length,
          curveAngleRad,
          latOffset,
          curbCenterY,
          slices,
        ),
    );
    const curb = new THREE.Mesh(
      curbGeo,
      themeId === 'mechanical_city' ? mats.trimMat : mats.structureMat,
    );
    curb.receiveShadow = true;
    staticStructureGroup.add(curb);
  }

  // 3. Faixas luminosas das 3 pistas seguindo a curvatura exata
  for (let i = 0; i < COORDINATE_SYSTEM.lanes.length; i++) {
    const laneX = COORDINATE_SYSTEM.lanes[i];
    const stripGeo = resources.getCachedGeometry(
      `seg_strip_${length}_${curveKey}_${i}`,
      () =>
        createCurvedRibbonGeometry(
          0.1,
          0.035,
          length,
          curveAngleRad,
          laneX,
          floorY + 0.02,
          slices,
        ),
    );
    const strip = new THREE.Mesh(stripGeo, mats.laneMat);
    staticStructureGroup.add(strip);
  }

  // 4. Pilares e decoração temática alinhados à borda externa da pista e ancorados no piso do vale (y=-16.5)
  const connectorGeo = resources.getCachedGeometry(
    'seg_connector_v2',
    () => new THREE.BoxGeometry(2.6, 0.6, 2.2),
  );
  const pierGeo = resources.getCachedGeometry(
    'seg_pier_v2',
    () => new THREE.BoxGeometry(1.4, 18.0, 1.4),
  );
  const lateralX = themeId === 'storm_desert' ? 8.0 : 7.5;
  const stageScale =
    biomeStage === 'ENTRADA'
      ? 0.9
      : biomeStage === 'INICIAL'
        ? 0.96
        : biomeStage === 'INTERMEDIARIA'
          ? 1.02
          : biomeStage === 'AVANCADA'
            ? 1.09
            : biomeStage === 'ESPECIAL'
              ? 1.18
              : 1.04;

  for (const localS of [10, 28]) {
    for (const side of [-1, 1]) {
      // Conector inicia exatamente na borda da pista (x = ±6.0 -> ±8.6), topo em -0.005 (zero Z-fighting com o deck)
      const connPose = sampleSegmentWorldPose(localPath, localS, side * 7.3, floorY - 0.305);
      const connector = new THREE.Mesh(connectorGeo, mats.structureMat);
      connector.position.set(connPose.x, connPose.y, connPose.z);
      connector.rotation.y = connPose.yaw;
      staticStructureGroup.add(connector);

      // Pilar desce de -0.6 até -18.6, ancorado 2.1m abaixo do valleyFloor (-16.5)
      const pierPose = sampleSegmentWorldPose(localPath, localS, side * 7.5, floorY - 9.6);
      const pier = new THREE.Mesh(pierGeo, mats.structureMat);
      pier.position.set(pierPose.x, pierPose.y, pierPose.z);
      pier.rotation.y = pierPose.yaw;
      staticStructureGroup.add(pier);

      const decoPose = sampleSegmentWorldPose(localPath, localS, side * lateralX, floorY - 0.005);
      const deco = buildBiomeDecoration(themeId, mats, resources, animatedProps);
      deco.position.set(decoPose.x, decoPose.y, decoPose.z);
      deco.rotation.y = decoPose.yaw + (side === 1 ? Math.PI : 0);
      deco.scale.setScalar(stageScale);
      decorGroup.add(deco);
    }
  }

  // 5. Portal de transição entre biomas com sapatas e pilares ancorados até o vale (nunca flutuando)
  if (isTransitionGateway) {
    const archColGeo = resources.getCachedGeometry(
      'arch_col',
      () => new THREE.BoxGeometry(1.5, 9.2, 1.5),
    );
    const archLintelGeo = resources.getCachedGeometry(
      'arch_lintel',
      () => new THREE.BoxGeometry(16.6, 1.4, 1.8),
    );
    const glowBandGeo = resources.getCachedGeometry(
      'arch_glow',
      () => new THREE.BoxGeometry(16.8, 0.25, 1.9),
    );

    const archCenter = sampleSegmentWorldPose(localPath, 2, 0, 0);
    const archGroup = new THREE.Group();
    archGroup.position.set(archCenter.x, archCenter.y, archCenter.z);
    archGroup.rotation.y = archCenter.yaw;

    for (const side of [-1, 1]) {
      const archConnector = new THREE.Mesh(connectorGeo, mats.structureMat);
      archConnector.position.set(side * 7.3, floorY - 0.305, 0);
      const archPier = new THREE.Mesh(pierGeo, mats.structureMat);
      archPier.position.set(side * 7.5, floorY - 9.6, 0);
      archGroup.add(archConnector, archPier);
    }

    const leftCol = new THREE.Mesh(archColGeo, mats.structureMat);
    leftCol.position.set(-7.5, 4.6, 0);
    const rightCol = new THREE.Mesh(archColGeo, mats.structureMat);
    rightCol.position.set(7.5, 4.6, 0);
    const lintel = new THREE.Mesh(archLintelGeo, mats.trimMat);
    lintel.position.set(0, 9.2, 0);
    const glowBand = new THREE.Mesh(glowBandGeo, mats.accentGlowMat);
    glowBand.position.set(0, 8.6, 0);

    archGroup.add(leftCol, rightCol, lintel, glowBand);
    staticStructureGroup.add(archGroup);
  }

  if (platform) {
    staticStructureGroup.add(buildPlatformVisuals(platform, length, curveAngleRad, localPath, resources));
  }
  if (tunnel) {
    staticStructureGroup.add(buildTunnelVisuals(tunnel, length, curveAngleRad, localPath, resources));
  }

  // Consolida geometrias estáticas por material sem alterar visual nem objetos animados
  const ownedGeometries: THREE.BufferGeometry[] = [];
  const structBatch = batchStaticMeshesInGroup(staticStructureGroup);
  for (let i = 0; i < structBatch.ownedGeometries.length; i++) {
    ownedGeometries.push(structBatch.ownedGeometries[i]);
  }

  const animatedSet = new Set<THREE.Object3D>(animatedProps);
  const decorBatch = batchStaticMeshesInGroup(decorGroup, animatedSet);
  for (let i = 0; i < decorBatch.ownedGeometries.length; i++) {
    ownedGeometries.push(decorBatch.ownedGeometries[i]);
  }

  while (staticStructureGroup.children.length > 0) {
    group.add(staticStructureGroup.children[0]);
  }
  group.add(decorGroup);

  return { group, animatedProps, decorGroup, ownedGeometries };
}
