import {
  PLATFORM_BALANCE,
  TUNNEL_BALANCE,
  type PlatformStyleId,
  type TunnelStyleId,
} from '../config/balanceConfig';
import { COORDINATE_SYSTEM, LaneIndex, getLaneX } from '../config/gameConfig';
import type { ActiveTrackSegment, TunnelSegmentSpec } from './TrackSegment';
import { clamp } from '../utils/math';

export interface WorldPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export interface MutableWorldPose {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface TrackSegmentPathMeta {
  readonly entryDistanceS: number;
  readonly exitDistanceS: number;
  readonly length: number;
  readonly startWorldPos: { readonly x: number; readonly y: number; readonly z: number };
  readonly startYaw: number;
  readonly curveAngleRad: number;
}

export interface TrackSurfaceSample {
  readonly floorY: number;
  readonly surfaceSlopeRad: number;
  readonly onPlatform: boolean;
  readonly onRamp: boolean;
  readonly supportedAtLaneX: boolean;
  readonly supportedLanes: readonly LaneIndex[];
  readonly platformStyleId: PlatformStyleId | null;
}

export interface MutableTrackSurfaceSample {
  floorY: number;
  surfaceSlopeRad: number;
  onPlatform: boolean;
  onRamp: boolean;
  supportedAtLaneX: boolean;
  supportedLanes: readonly LaneIndex[];
  platformStyleId: PlatformStyleId | null;
}

export interface TunnelConstraintSample {
  readonly inTunnel: boolean;
  readonly tunnelSpec: TunnelSegmentSpec | null;
  readonly ceilingY: number;
  readonly structuralCeilingY: number;
  readonly lowBeamActive: boolean;
  readonly allowedLanes: readonly LaneIndex[];
  readonly warningActive: boolean;
  readonly metersToEntrance: number;
  readonly upcomingStyleId: TunnelStyleId | null;
}

export interface MutableTunnelConstraintSample {
  inTunnel: boolean;
  tunnelSpec: TunnelSegmentSpec | null;
  ceilingY: number;
  structuralCeilingY: number;
  lowBeamActive: boolean;
  allowedLanes: readonly LaneIndex[];
  warningActive: boolean;
  metersToEntrance: number;
  upcomingStyleId: TunnelStyleId | null;
}

const ALL_LANES: readonly LaneIndex[] = [LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT];

const _endPoseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };

/**
 * Versão sem alocação de `sampleSegmentWorldPose` — grava diretamente em `out`.
 */
export function sampleSegmentWorldPoseInto(
  path: TrackSegmentPathMeta,
  localS: number,
  laneX: number,
  y: number,
  out: MutableWorldPose,
): MutableWorldPose {
  const s = clamp(localS, 0, path.length);
  const startX = path.startWorldPos.x;
  const startY = path.startWorldPos.y;
  const startZ = path.startWorldPos.z;
  const yaw0 = path.startYaw;
  const delta = path.curveAngleRad;

  if (Math.abs(delta) < 1e-5 || path.length <= 0.001) {
    const yaw = yaw0;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    out.x = startX + fx * s + rx * laneX;
    out.y = startY + y;
    out.z = startZ + fz * s + rz * laneX;
    out.yaw = yaw;
    return out;
  }

  const u = s / path.length;
  const yaw = yaw0 + u * delta;
  const radius = path.length / delta; // Raio assinado; preserva continuidade C1 exata

  const centerX = startX + radius * (Math.cos(yaw) - Math.cos(yaw0));
  const centerZ = startZ + radius * (-Math.sin(yaw) + Math.sin(yaw0));

  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);

  out.x = centerX + rx * laneX;
  out.y = startY + y;
  out.z = centerZ + rz * laneX;
  out.yaw = yaw;
  return out;
}

/**
 * Amostra a posição 3D mundial e o ângulo tangente (yaw) de um segmento curvo ou reto
 * a partir da distância longitudinal local `localS` (0..length), deslocamento lateral `laneX`
 * e altura `y`.
 */
export function sampleSegmentWorldPose(
  path: TrackSegmentPathMeta,
  localS: number,
  laneX: number,
  y: number,
): WorldPose {
  const out: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };
  return sampleSegmentWorldPoseInto(path, localS, laneX, y, out);
}

export function getSegmentEndPose(path: TrackSegmentPathMeta): WorldPose {
  return sampleSegmentWorldPose(path, path.length, 0, 0);
}

export function findSegmentAtDistance<T extends { readonly path: TrackSegmentPathMeta }>(
  segments: readonly T[],
  distanceS: number,
): T | null {
  if (segments.length === 0) return null;
  for (let i = 0; i < segments.length; i++) {
    const p = segments[i].path;
    if (distanceS >= p.entryDistanceS - 1e-4 && distanceS <= p.exitDistanceS + 1e-4) {
      return segments[i];
    }
  }
  return distanceS < segments[0].path.entryDistanceS
    ? segments[0]
    : segments[segments.length - 1];
}

/**
 * Versão sem alocação de `sampleTrackPathWorldPose` — grava diretamente em `out`.
 */
export function sampleTrackPathWorldPoseInto(
  segments: readonly { readonly path: TrackSegmentPathMeta }[],
  distanceS: number,
  laneX: number,
  y: number,
  out: MutableWorldPose,
): MutableWorldPose {
  if (segments.length === 0) {
    out.x = laneX;
    out.y = y;
    out.z = -distanceS;
    out.yaw = 0;
    return out;
  }

  const first = segments[0].path;
  if (distanceS <= first.entryDistanceS) {
    const ds = distanceS - first.entryDistanceS; // <= 0
    const yaw = first.startYaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    out.x = first.startWorldPos.x + fx * ds + rx * laneX;
    out.y = first.startWorldPos.y + y;
    out.z = first.startWorldPos.z + fz * ds + rz * laneX;
    out.yaw = yaw;
    return out;
  }

  for (let i = 0; i < segments.length; i++) {
    const p = segments[i].path;
    if (distanceS <= p.exitDistanceS + 1e-4) {
      return sampleSegmentWorldPoseInto(p, distanceS - p.entryDistanceS, laneX, y, out);
    }
  }

  const last = segments[segments.length - 1].path;
  sampleSegmentWorldPoseInto(last, last.length, 0, 0, _endPoseScratch);
  const extraS = distanceS - last.exitDistanceS;
  const yaw = _endPoseScratch.yaw;
  out.x = _endPoseScratch.x + -Math.sin(yaw) * extraS + Math.cos(yaw) * laneX;
  out.y = _endPoseScratch.y + y;
  out.z = _endPoseScratch.z + -Math.cos(yaw) * extraS + -Math.sin(yaw) * laneX;
  out.yaw = yaw;
  return out;
}

/**
 * Mapeia distância longitudinal global `distanceS` (>= 0) através dos segmentos ativos.
 */
export function sampleTrackPathWorldPose(
  segments: readonly { readonly path: TrackSegmentPathMeta }[],
  distanceS: number,
  laneX: number,
  y: number,
): WorldPose {
  const out: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };
  return sampleTrackPathWorldPoseInto(segments, distanceS, laneX, y, out);
}

/**
 * Versão sem alocação de `sampleTrackSurfaceState` — ideal para animação por segmento e física.
 */
export function sampleTrackSurfaceStateInto(
  segments: readonly ActiveTrackSegment[],
  distanceS: number,
  laneX: number,
  currentY: number,
  out: MutableTrackSurfaceSample,
): MutableTrackSurfaceSample {
  const baseFloor = COORDINATE_SYSTEM.floorHeight;
  const seg = findSegmentAtDistance(segments, distanceS);
  if (!seg || !seg.platform || distanceS < seg.path.entryDistanceS || distanceS > seg.path.exitDistanceS) {
    out.floorY = baseFloor;
    out.surfaceSlopeRad = 0;
    out.onPlatform = false;
    out.onRamp = false;
    out.supportedAtLaneX = true;
    out.supportedLanes = ALL_LANES;
    out.platformStyleId = null;
    return out;
  }

  const p = seg.platform;
  const hasEntryRamp = p.hasEntryRamp !== false;
  const hasExitRamp = p.hasExitRamp !== false;
  const localS = clamp(distanceS - seg.path.entryDistanceS, 0, seg.path.length);
  const entryRampStart = hasEntryRamp ? Math.max(0.25, p.startLocalS - p.rampLength) : 0;
  const exitRampEnd = hasExitRamp
    ? Math.min(seg.path.length - 0.25, p.endLocalS + p.rampLength)
    : seg.path.length;

  let supportedAtLaneX = false;
  for (let i = 0; i < p.supportedLanes.length; i++) {
    if (Math.abs(laneX - getLaneX(p.supportedLanes[i])) <= PLATFORM_BALANCE.edgeStepTolerance) {
      supportedAtLaneX = true;
      break;
    }
  }
  const deckTop = baseFloor + p.deckHeight;

  out.supportedLanes = p.supportedLanes;
  out.platformStyleId = p.styleId;

  if (localS < entryRampStart || localS > exitRampEnd) {
    out.floorY = baseFloor;
    out.surfaceSlopeRad = 0;
    out.onPlatform = false;
    out.onRamp = false;
    out.supportedAtLaneX = true;
    return out;
  }

  if (localS < p.startLocalS) {
    if (!hasEntryRamp) {
      if (!supportedAtLaneX || currentY < deckTop - 0.85) {
        out.floorY = baseFloor;
        out.surfaceSlopeRad = 0;
        out.onPlatform = false;
        out.onRamp = false;
        out.supportedAtLaneX = supportedAtLaneX;
        return out;
      }
      out.floorY = deckTop;
      out.surfaceSlopeRad = 0;
      out.onPlatform = true;
      out.onRamp = false;
      out.supportedAtLaneX = true;
      return out;
    }

    const span = Math.max(0.5, p.startLocalS - entryRampStart);
    const t = clamp((localS - entryRampStart) / span, 0, 1);
    const rampY = baseFloor + t * p.deckHeight;
    if (!supportedAtLaneX || currentY < rampY - 0.85) {
      out.floorY = baseFloor;
      out.surfaceSlopeRad = 0;
      out.onPlatform = false;
      out.onRamp = false;
      out.supportedAtLaneX = supportedAtLaneX;
      return out;
    }
    out.floorY = rampY;
    out.surfaceSlopeRad = Math.atan2(p.deckHeight, span);
    out.onPlatform = true;
    out.onRamp = true;
    out.supportedAtLaneX = true;
    return out;
  }

  if (localS <= p.endLocalS) {
    if (!supportedAtLaneX || currentY < deckTop - 0.85) {
      out.floorY = baseFloor;
      out.surfaceSlopeRad = 0;
      out.onPlatform = false;
      out.onRamp = false;
      out.supportedAtLaneX = supportedAtLaneX;
      return out;
    }
    out.floorY = deckTop;
    out.surfaceSlopeRad = 0;
    out.onPlatform = true;
    out.onRamp = false;
    out.supportedAtLaneX = true;
    return out;
  }

  if (!hasExitRamp) {
    if (!supportedAtLaneX || currentY < deckTop - 0.85) {
      out.floorY = baseFloor;
      out.surfaceSlopeRad = 0;
      out.onPlatform = false;
      out.onRamp = false;
      out.supportedAtLaneX = supportedAtLaneX;
      return out;
    }
    out.floorY = deckTop;
    out.surfaceSlopeRad = 0;
    out.onPlatform = true;
    out.onRamp = false;
    out.supportedAtLaneX = true;
    return out;
  }

  const span = Math.max(0.5, exitRampEnd - p.endLocalS);
  const t = clamp(1 - (localS - p.endLocalS) / span, 0, 1);
  const rampY = baseFloor + t * p.deckHeight;
  if (!supportedAtLaneX || currentY < rampY - 0.85) {
    out.floorY = baseFloor;
    out.surfaceSlopeRad = 0;
    out.onPlatform = false;
    out.onRamp = false;
    out.supportedAtLaneX = supportedAtLaneX;
    return out;
  }
  out.floorY = rampY;
  out.surfaceSlopeRad = -Math.atan2(p.deckHeight, span);
  out.onPlatform = true;
  out.onRamp = true;
  out.supportedAtLaneX = true;
  return out;
}

export function sampleTrackSurfaceState(
  segments: readonly ActiveTrackSegment[],
  distanceS: number,
  laneX: number,
  currentY = Infinity,
): TrackSurfaceSample {
  return sampleTrackSurfaceStateInto(segments, distanceS, laneX, currentY, {
    floorY: COORDINATE_SYSTEM.floorHeight,
    surfaceSlopeRad: 0,
    onPlatform: false,
    onRamp: false,
    supportedAtLaneX: true,
    supportedLanes: ALL_LANES,
    platformStyleId: null,
  });
}

/**
 * Versão sem alocação de `sampleTunnelConstraints` para loops de física e sincronização por frame.
 */
export function sampleTunnelConstraintsInto(
  segments: readonly ActiveTrackSegment[],
  distanceS: number,
  out: MutableTunnelConstraintSample,
): MutableTunnelConstraintSample {
  const currentSeg = findSegmentAtDistance(segments, distanceS);
  if (
    currentSeg &&
    currentSeg.tunnel &&
    distanceS >= currentSeg.path.entryDistanceS &&
    distanceS <= currentSeg.path.exitDistanceS
  ) {
    const tunnel = currentSeg.tunnel;
    const localS = clamp(distanceS - currentSeg.path.entryDistanceS, 0, currentSeg.path.length);
    const structuralCeilingY = COORDINATE_SYSTEM.floorHeight + tunnel.ceilingHeight;
    const spans = tunnel.lowBeamSpans;
    let lowBeamActive = false;
    if (tunnel.hasLowBeams && spans) {
      for (let i = 0; i < spans.length; i++) {
        if (localS >= spans[i].startLocalS && localS <= spans[i].endLocalS) {
          lowBeamActive = true;
          break;
        }
      }
    }
    const ceilingY = lowBeamActive
      ? COORDINATE_SYSTEM.floorHeight + TUNNEL_BALANCE.lowCeilingCollisionHeight
      : structuralCeilingY;

    out.inTunnel = true;
    out.tunnelSpec = tunnel;
    out.ceilingY = ceilingY;
    out.structuralCeilingY = structuralCeilingY;
    out.lowBeamActive = lowBeamActive;
    out.allowedLanes = tunnel.allowedLanes;
    out.warningActive = false;
    out.metersToEntrance = 0;
    out.upcomingStyleId = tunnel.styleId;
    return out;
  }

  let warningActive = false;
  let metersToEntrance = Infinity;
  let upcomingStyleId: TunnelStyleId | null = null;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!seg.tunnel) continue;
    const dist = seg.path.entryDistanceS - distanceS;
    if (dist > 0 && dist <= TUNNEL_BALANCE.warningLeadMeters + 8) {
      warningActive = true;
      metersToEntrance = dist;
      upcomingStyleId = seg.tunnel.styleId;
      break;
    }
  }

  out.inTunnel = false;
  out.tunnelSpec = null;
  out.ceilingY = Infinity;
  out.structuralCeilingY = Infinity;
  out.lowBeamActive = false;
  out.allowedLanes = ALL_LANES;
  out.warningActive = warningActive;
  out.metersToEntrance = metersToEntrance;
  out.upcomingStyleId = upcomingStyleId;
  return out;
}

export function sampleTunnelConstraints(
  segments: readonly ActiveTrackSegment[],
  distanceS: number,
): TunnelConstraintSample {
  return sampleTunnelConstraintsInto(segments, distanceS, {
    inTunnel: false,
    tunnelSpec: null,
    ceilingY: Infinity,
    structuralCeilingY: Infinity,
    lowBeamActive: false,
    allowedLanes: ALL_LANES,
    warningActive: false,
    metersToEntrance: Infinity,
    upcomingStyleId: null,
  });
}

export interface PlatformStructureSample {
  /** Verdadeiro se existe estrutura de plataforma/rampa nesta posição longitudinal */
  readonly hasPlatformAtS: boolean;
  /** Verdadeiro se o volume físico [laneX - halfWidth, laneX + halfWidth] invade alguma faixa da estrutura */
  readonly overlapsFootprintX: boolean;
  /** Verdadeiro se o centro da entidade está sobre uma faixa suportada pela plataforma */
  readonly centerOnSupportedLane: boolean;
  /** Altura do topo estrutural da plataforma/rampa nesta posição (ou chão base se fora do footprint) */
  readonly structureTopY: number;
  /** Inclinação longitudinal da superfície no topo estrutural */
  readonly surfaceSlopeRad: number;
  /** Verdadeiro se localS está dentro de uma rampa de entrada ou saída */
  readonly onRampZone: boolean;
  /** Verdadeiro se localS está sobre o deck elevado plano */
  readonly onFlatDeckZone: boolean;
  /** Verdadeiro se a entidade na altura `currentY` colidiria com parede lateral, pilar ou parte inferior da plataforma */
  readonly blockedByStructureWallOrUnderside: boolean;
  /** Faixas suportadas pela plataforma neste segmento */
  readonly supportedLanes: readonly LaneIndex[];
}

/**
 * Consulta centralizada da geometria física de plataformas, rampas, paredes laterais e suportes
 * considerando o volume real da entidade (`entityHalfWidth`).
 * Usada pelo Inimigo Frontal e pela validação de lançamentos da Águia para impedir clipping
 * lateral ou entrada por baixo de estruturas elevadas.
 */
export function samplePlatformStructureAt(
  segments: readonly ActiveTrackSegment[],
  distanceS: number,
  laneX: number,
  currentY: number,
  entityHalfWidth = 0.72,
): PlatformStructureSample {
  const baseFloor = COORDINATE_SYSTEM.floorHeight;
  const seg = findSegmentAtDistance(segments, distanceS);
  if (
    !seg ||
    !seg.platform ||
    distanceS < seg.path.entryDistanceS ||
    distanceS > seg.path.exitDistanceS
  ) {
    return {
      hasPlatformAtS: false,
      overlapsFootprintX: false,
      centerOnSupportedLane: false,
      structureTopY: baseFloor,
      surfaceSlopeRad: 0,
      onRampZone: false,
      onFlatDeckZone: false,
      blockedByStructureWallOrUnderside: false,
      supportedLanes: ALL_LANES,
    };
  }

  const p = seg.platform;
  const hasEntryRamp = p.hasEntryRamp !== false;
  const hasExitRamp = p.hasExitRamp !== false;
  const localS = clamp(distanceS - seg.path.entryDistanceS, 0, seg.path.length);
  const entryRampStart = hasEntryRamp ? Math.max(0.25, p.startLocalS - p.rampLength) : 0;
  const exitRampEnd = hasExitRamp
    ? Math.min(seg.path.length - 0.25, p.endLocalS + p.rampLength)
    : seg.path.length;

  if (localS < entryRampStart || localS > exitRampEnd) {
    return {
      hasPlatformAtS: false,
      overlapsFootprintX: false,
      centerOnSupportedLane: false,
      structureTopY: baseFloor,
      surfaceSlopeRad: 0,
      onRampZone: false,
      onFlatDeckZone: false,
      blockedByStructureWallOrUnderside: false,
      supportedLanes: p.supportedLanes,
    };
  }

  // Semilargura estrutural de cada faixa do deck/suportes (correspondente à malha 3D)
  const deckLaneHalfWidth = 1.32;
  const entityMinX = laneX - entityHalfWidth;
  const entityMaxX = laneX + entityHalfWidth;

  let overlapsFootprintX = false;
  let centerOnSupportedLane = false;
  for (let i = 0; i < p.supportedLanes.length; i++) {
    const lx = getLaneX(p.supportedLanes[i]);
    if (entityMaxX > lx - deckLaneHalfWidth && entityMinX < lx + deckLaneHalfWidth) {
      overlapsFootprintX = true;
    }
    if (Math.abs(laneX - lx) <= PLATFORM_BALANCE.edgeStepTolerance) {
      centerOnSupportedLane = true;
    }
  }

  const deckTop = baseFloor + p.deckHeight;
  let structureTopY = deckTop;
  let surfaceSlopeRad = 0;
  let onRampZone = false;
  let onFlatDeckZone = false;

  if (localS < p.startLocalS) {
    if (hasEntryRamp) {
      const span = Math.max(0.5, p.startLocalS - entryRampStart);
      const t = clamp((localS - entryRampStart) / span, 0, 1);
      structureTopY = baseFloor + t * p.deckHeight;
      surfaceSlopeRad = Math.atan2(p.deckHeight, span);
      onRampZone = true;
    } else {
      structureTopY = deckTop;
      onFlatDeckZone = true;
    }
  } else if (localS <= p.endLocalS) {
    structureTopY = deckTop;
    onFlatDeckZone = true;
  } else if (hasExitRamp) {
    const span = Math.max(0.5, exitRampEnd - p.endLocalS);
    const t = clamp(1 - (localS - p.endLocalS) / span, 0, 1);
    structureTopY = baseFloor + t * p.deckHeight;
    surfaceSlopeRad = -Math.atan2(p.deckHeight, span);
    onRampZone = true;
  } else {
    structureTopY = deckTop;
    onFlatDeckZone = true;
  }

  // Se o volume físico invade o footprint lateral de uma estrutura elevada acima do nível atual
  // (paredes laterais, pilares de suporte ou parte inferior do deck), bloqueia completamente!
  const blockedByStructureWallOrUnderside =
    overlapsFootprintX &&
    structureTopY > baseFloor + 0.42 &&
    currentY < structureTopY - 0.58;

  return {
    hasPlatformAtS: true,
    overlapsFootprintX,
    centerOnSupportedLane,
    structureTopY: overlapsFootprintX ? structureTopY : baseFloor,
    surfaceSlopeRad: centerOnSupportedLane ? surfaceSlopeRad : 0,
    onRampZone,
    onFlatDeckZone,
    blockedByStructureWallOrUnderside,
    supportedLanes: p.supportedLanes,
  };
}

