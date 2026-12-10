import * as THREE from 'three';
import {
  COORDINATE_SYSTEM,
  MOVEMENT_CONFIG,
  SNAKE_BODY_MOTION_CONFIG,
  SNAKE_VISUAL_CONFIG,
} from '../config/gameConfig';
import { GamePhase } from '../core/GameState';
import { PlayerSnake } from '../game/PlayerSnake';
import {
  sampleTrackPathWorldPoseInto,
  sampleTrackSurfaceStateInto,
  type MutableTrackSurfaceSample,
  type MutableWorldPose,
} from '../game/TrackPath';
import type { ActiveTrackSegment } from '../game/TrackSegment';
import { clamp, damp } from '../utils/math';
import type { SnakeVisualRig } from './ModelFactory';

interface SpineState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  slopeRad: number;
}

interface TrailSample {
  s: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  lateralX: number;
  floorY: number;
  slopeRad: number;
}

const TRAIL_CAPACITY = 64;

function normalizeAngleDelta(target: number, current: number): number {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function stepAngleLimited(current: number, target: number, maxStepRad: number): number {
  const delta = normalizeAngleDelta(target, current);
  return current + clamp(delta, -maxStepRad, maxStepRad);
}

/**
 * Controlador de animação orgânica da serpente (zero-allocation):
 * - Ring buffer pré-alocado de trajetória (sem shift/push ou alocações por frame)
 * - Cursor monotônico único da cabeça à cauda O(N + M)
 * - Acompanhamento estrutural por segmento da altura e inclinação das rampas/plataformas
 * - Ondulação orgânica proporcional à velocidade, curvatura natural e atraso progressivo na cauda
 */
export class SnakeAnimationController {
  private readonly segmentWorldPoses: SpineState[] = [];
  private readonly trailRing: TrailSample[] = [];
  private trailStart = 0;
  private trailCount = 0;
  private tailPose: SpineState = { x: 0, y: 0.24, z: 4, yaw: 0, slopeRad: 0 };
  private headYaw = 0;

  // Scratch structs reutilizados a cada frame (zero GC)
  private readonly headSurfaceScratch: MutableTrackSurfaceSample = {
    floorY: COORDINATE_SYSTEM.floorHeight,
    surfaceSlopeRad: 0,
    onPlatform: false,
    onRamp: false,
    supportedAtLaneX: true,
    supportedLanes: [],
    platformStyleId: null,
  };
  private readonly segSurfaceScratch: MutableTrackSurfaceSample = {
    floorY: COORDINATE_SYSTEM.floorHeight,
    surfaceSlopeRad: 0,
    onPlatform: false,
    onRamp: false,
    supportedAtLaneX: true,
    supportedLanes: [],
    platformStyleId: null,
  };
  private readonly headPoseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly pathPoseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly trailOutScratch: TrailSample = {
    s: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    lateralX: 0,
    floorY: COORDINATE_SYSTEM.floorHeight,
    slopeRad: 0,
  };

  constructor() {
    for (let i = 0; i < TRAIL_CAPACITY; i++) {
      this.trailRing.push({
        s: 0,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        lateralX: 0,
        floorY: COORDINATE_SYSTEM.floorHeight,
        slopeRad: 0,
      });
    }
    for (let i = 0; i < SNAKE_VISUAL_CONFIG.maxSegments; i++) {
      this.segmentWorldPoses.push({ x: 0, y: 0.24, z: (i + 1) * SNAKE_VISUAL_CONFIG.segmentSpacing, yaw: 0, slopeRad: 0 });
    }
  }

  private getTrailAt(logicalIndex: number): TrailSample {
    return this.trailRing[(this.trailStart + logicalIndex) % TRAIL_CAPACITY];
  }

  private pushTrailSample(
    s: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    lateralX: number,
    floorY: number,
    slopeRad: number,
  ): void {
    let slot: TrailSample;
    if (this.trailCount < TRAIL_CAPACITY) {
      slot = this.trailRing[(this.trailStart + this.trailCount) % TRAIL_CAPACITY];
      this.trailCount += 1;
    } else {
      slot = this.trailRing[this.trailStart];
      this.trailStart = (this.trailStart + 1) % TRAIL_CAPACITY;
    }
    slot.s = s;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.yaw = yaw;
    slot.lateralX = lateralX;
    slot.floorY = floorY;
    slot.slopeRad = slopeRad;
  }

  reset(snake: PlayerSnake, segments: readonly ActiveTrackSegment[] = []): void {
    const pos = snake.getPosition();
    const s = snake.getDistanceTraveled();
    const headSurface = sampleTrackSurfaceStateInto(segments, s, pos.x, pos.y + 0.35, this.headSurfaceScratch);
    const headY = Math.max(pos.y, headSurface.floorY);
    const headPose = sampleTrackPathWorldPoseInto(segments, s, pos.x, headY, this.headPoseScratch);
    this.headYaw = headPose.yaw;

    this.trailStart = 0;
    this.trailCount = 0;
    for (let k = 27; k >= 0; k--) {
      const sampleS = s - k * 0.28;
      const surf = sampleTrackSurfaceStateInto(segments, sampleS, pos.x, headY + 0.45, this.segSurfaceScratch);
      const spY = Math.max(COORDINATE_SYSTEM.floorHeight, surf.floorY);
      const sp = sampleTrackPathWorldPoseInto(segments, sampleS, pos.x, spY, this.pathPoseScratch);
      this.pushTrailSample(
        sampleS,
        sp.x,
        sp.y,
        sp.z,
        sp.yaw,
        pos.x,
        surf.floorY,
        surf.surfaceSlopeRad,
      );
    }

    for (let i = 0; i < SNAKE_VISUAL_CONFIG.maxSegments; i++) {
      const segS = s - (i + 1) * SNAKE_VISUAL_CONFIG.segmentSpacing;
      const surf = sampleTrackSurfaceStateInto(segments, segS, pos.x, headY + 0.45, this.segSurfaceScratch);
      const segY = Math.max(COORDINATE_SYSTEM.floorHeight, surf.floorY);
      const p = sampleTrackPathWorldPoseInto(segments, segS, pos.x, segY, this.pathPoseScratch);
      const slot = this.segmentWorldPoses[i];
      slot.x = p.x;
      slot.y = p.y;
      slot.z = p.z;
      slot.yaw = p.yaw;
      slot.slopeRad = surf.surfaceSlopeRad;
    }

    const tailS = s - (SNAKE_VISUAL_CONFIG.initialSegments + 1) * SNAKE_VISUAL_CONFIG.segmentSpacing;
    const tailSurf = sampleTrackSurfaceStateInto(segments, tailS, pos.x, headY + 0.45, this.segSurfaceScratch);
    const tp = sampleTrackPathWorldPoseInto(
      segments,
      tailS,
      pos.x,
      Math.max(COORDINATE_SYSTEM.floorHeight, tailSurf.floorY),
      this.pathPoseScratch,
    );
    this.tailPose.x = tp.x;
    this.tailPose.y = tp.y;
    this.tailPose.z = tp.z;
    this.tailPose.yaw = tp.yaw;
    this.tailPose.slopeRad = tailSurf.surfaceSlopeRad;
  }

  /**
   * Amostra o histórico usando cursor monotônico decrescente `cursorRef` (evita varredura O(N*M))
   * e escreve resultado em `this.trailOutScratch` sem alocar objetos.
   */
  private sampleTrailOrPathInto(
    segments: readonly ActiveTrackSegment[],
    targetS: number,
    fallbackLateralX: number,
    fallbackY: number,
    cursorStart: number,
  ): number {
    const out = this.trailOutScratch;
    let cursor = cursorStart;

    if (this.trailCount >= 2) {
      while (cursor > 0) {
        const b = this.getTrailAt(cursor);
        const a = this.getTrailAt(cursor - 1);
        if (targetS >= a.s && targetS <= b.s) {
          const span = Math.max(0.0001, b.s - a.s);
          const t = clamp((targetS - a.s) / span, 0, 1);
          const interpLatX = a.lateralX + (b.lateralX - a.lateralX) * t;
          const interpY = a.y + (b.y - a.y) * t;
          const surf = sampleTrackSurfaceStateInto(
            segments,
            targetS,
            interpLatX,
            interpY + 0.55,
            this.segSurfaceScratch,
          );
          out.s = targetS;
          out.x = a.x + (b.x - a.x) * t;
          out.y = Math.max(interpY, surf.floorY);
          out.z = a.z + (b.z - a.z) * t;
          out.yaw = a.yaw + normalizeAngleDelta(b.yaw, a.yaw) * t;
          out.lateralX = interpLatX;
          out.floorY = surf.floorY;
          out.slopeRad = surf.surfaceSlopeRad;
          return cursor;
        }
        if (targetS > b.s) break;
        cursor -= 1;
      }
    }

    const surf = sampleTrackSurfaceStateInto(
      segments,
      targetS,
      fallbackLateralX,
      fallbackY + 0.55,
      this.segSurfaceScratch,
    );
    const safeY = Math.max(surf.floorY, fallbackY);
    const p = sampleTrackPathWorldPoseInto(segments, targetS, fallbackLateralX, safeY, this.pathPoseScratch);
    out.s = targetS;
    out.x = p.x;
    out.y = p.y;
    out.z = p.z;
    out.yaw = p.yaw;
    out.lateralX = fallbackLateralX;
    out.floorY = surf.floorY;
    out.slopeRad = surf.surfaceSlopeRad;
    return cursor;
  }

  sync(
    rig: SnakeVisualRig,
    dt: number,
    elapsedSeconds: number,
    phase: GamePhase,
    snake: PlayerSnake,
    segments: readonly ActiveTrackSegment[],
    shieldActive: boolean,
    abilityBoostActive: boolean,
    abilityColorHex?: number,
  ): void {
    const pos = snake.getPosition();
    const s = snake.getDistanceTraveled();
    const speed = snake.getSpeed();
    const lean = snake.laneSystem.getLeanAngle();
    const squash = snake.getSquashScale();
    const slideBlend = snake.getSlideBlend();
    const airborneBlend = snake.isGrounded() ? 0 : 1;
    const isCrashed = snake.isCrashed();
    const visibleCount = snake.getVisibleSegmentCount();
    const motion = SNAKE_BODY_MOTION_CONFIG;

    if (this.trailCount === 0) {
      this.reset(snake, segments);
    }

    const headSurface = sampleTrackSurfaceStateInto(
      segments,
      s,
      pos.x,
      pos.y + 0.35,
      this.headSurfaceScratch,
    );
    const effectiveHeadY = Math.max(pos.y, headSurface.floorY);
    const headTrackPose = sampleTrackPathWorldPoseInto(
      segments,
      s,
      pos.x,
      effectiveHeadY,
      this.headPoseScratch,
    );
    const maxYawStep = motion.maxAngularSpeed * Math.max(0.001, dt);

    // Registra histórico no ring buffer sem alocar objetos ou reindexar array
    const lastSample = this.trailCount > 0 ? this.getTrailAt(this.trailCount - 1) : null;
    if (!lastSample || s - lastSample.s >= 0.14) {
      this.pushTrailSample(
        s,
        headTrackPose.x,
        headTrackPose.y,
        headTrackPose.z,
        headTrackPose.yaw,
        pos.x,
        headSurface.floorY,
        headSurface.surfaceSlopeRad,
      );
    } else {
      lastSample.x = headTrackPose.x;
      lastSample.y = headTrackPose.y;
      lastSample.z = headTrackPose.z;
      lastSample.yaw = headTrackPose.yaw;
      lastSample.lateralX = pos.x;
      lastSample.floorY = headSurface.floorY;
      lastSample.slopeRad = headSurface.surfaceSlopeRad;
    }

    const speedRatio = clamp(speed / MOVEMENT_CONFIG.baseSpeed, 0.85, 1.85);
    const slitherPhase =
      phase === GamePhase.PLAYING
        ? s * motion.frequency
        : elapsedSeconds * 3.4;

    // Cabeça com oscilação natural de busca + inclinação ao trocar de pista e subir/descer rampas
    const headSearchOsc = Math.sin(slitherPhase * 0.85) * 0.075 * motion.headMotion * (1 - slideBlend * 0.5);
    const desiredHeadYaw = headTrackPose.yaw + lean * motion.lateralLean * 0.45 + headSearchOsc;
    this.headYaw = stepAngleLimited(this.headYaw, desiredHeadYaw, maxYawStep);

    rig.root.position.set(headTrackPose.x, headTrackPose.y, headTrackPose.z);
    rig.root.rotation.y = headTrackPose.yaw;

    const headScaleProp = rig.proportion.headScale;
    const targetScaleY = squash.y * headScaleProp * (1 - slideBlend * 0.42);
    const targetScaleX = squash.x * headScaleProp * (1 + slideBlend * 0.16);
    rig.headGroup.scale.x = damp(rig.headGroup.scale.x, targetScaleX, 18, dt);
    rig.headGroup.scale.y = damp(rig.headGroup.scale.y, targetScaleY, 18, dt);
    rig.headGroup.scale.z = headScaleProp;

    const slitherDamp =
      (1 - slideBlend * (1 - motion.slideDampingScale)) *
      (1 - airborneBlend * (1 - motion.jumpDampingScale));

    const headBob = Math.abs(Math.sin(slitherPhase)) * 0.055 * motion.headMotion * slitherDamp;
    const slopePitch = snake.isGrounded() ? headSurface.surfaceSlopeRad * 0.88 : 0;
    const headPitch = isCrashed
      ? Math.sin(snake.getCrashElapsed() * 18) * 0.45
      : !snake.isGrounded()
        ? clamp(snake.getVerticalVelocity() * 0.026 * motion.jumpIntensity, -0.32, 0.36)
        : clamp(slopePitch + Math.sin(slitherPhase * 2) * 0.025 * motion.headMotion, -0.65, 0.65);

    rig.headGroup.position.set(
      Math.sin(slitherPhase) * 0.035 * motion.headMotion * slitherDamp,
      0.44 - slideBlend * 0.16 + headBob,
      0,
    );
    rig.headGroup.rotation.z = lean * motion.lateralLean;
    const headRelYaw = normalizeAngleDelta(this.headYaw, headTrackPose.yaw);
    rig.headGroup.rotation.y = headRelYaw;
    rig.headGroup.rotation.x = headPitch;

    // Ancoragem anatômica do pescoço (borda traseira da cabeça) -> acompanha inclinação na rampa
    const rootYawCos = Math.cos(headTrackPose.yaw);
    const rootYawSin = Math.sin(headTrackPose.yaw);
    const neckLocalX = rig.headGroup.position.x + Math.sin(headRelYaw) * 0.3;
    const neckLocalY = rig.headGroup.position.y - 0.04 - Math.sin(slopePitch) * 0.22;
    const neckLocalZ = Math.cos(headRelYaw) * 0.3;

    let prevWorldX = headTrackPose.x;
    let prevWorldZ = headTrackPose.z;
    let prevLocalX = neckLocalX;
    let prevLocalY = neckLocalY;
    let prevLocalZ = neckLocalZ;

    const bodyScaleProp = rig.proportion.bodyScale;
    const spacing = motion.segmentSpacing;
    let trailCursor = this.trailCount - 1;

    for (let i = 0; i < rig.segments.length; i++) {
      const seg = rig.segments[i];
      const active = i < visibleCount;
      seg.visible = active;
      if (!active) continue;

      const tProgress = i / Math.max(1, visibleCount - 1);
      const followRate =
        motion.torsoFollowSpeed + (motion.tailFollowSpeed - motion.torsoFollowSpeed) * tProgress;

      const waveAmp =
        motion.amplitude *
        motion.flexibility *
        motion.curveIntensity *
        slitherDamp *
        (0.55 + tProgress * 0.72) *
        clamp(speedRatio * 0.92, 0.9, 1.32);

      const waveOffset = Math.sin(slitherPhase - (i + 1) * 0.68) * waveAmp;
      const slideCoil = slideBlend * Math.sin(elapsedSeconds * 11 - i * 0.85) * 0.14;

      const idealSegS = s - (i + 1) * spacing;
      trailCursor = this.sampleTrailOrPathInto(
        segments,
        idealSegS,
        pos.x,
        effectiveHeadY,
        trailCursor,
      );
      const trailPose = this.trailOutScratch;

      const rx = Math.cos(trailPose.yaw);
      const rz = -Math.sin(trailPose.yaw);
      const desiredWorldX = trailPose.x + rx * (waveOffset + slideCoil);
      const desiredWorldZ = trailPose.z + rz * (waveOffset + slideCoil);
      const desiredWorldY = Math.max(trailPose.y, trailPose.floorY);

      const curPose = this.segmentWorldPoses[i];
      curPose.x = damp(curPose.x, desiredWorldX, followRate, dt);
      curPose.z = damp(curPose.z, desiredWorldZ, followRate, dt);
      curPose.y = Math.max(
        trailPose.floorY,
        damp(curPose.y, desiredWorldY, Math.max(followRate * 1.45, 18), dt),
      );
      curPose.yaw = stepAngleLimited(curPose.yaw, trailPose.yaw, maxYawStep * 0.95);
      curPose.slopeRad = trailPose.slopeRad;

      // Converte mundo -> local de rig.root
      const dxW = curPose.x - headTrackPose.x;
      const dzW = curPose.z - headTrackPose.z;
      let localX = dxW * rootYawCos - dzW * rootYawSin;
      let localZ = dxW * rootYawSin + dzW * rootYawCos;

      // Restrição anatômica de curvatura e distância articular com o segmento anterior
      const dxLink = clamp(localX - prevLocalX, -motion.maxCurvature, motion.maxCurvature);
      localX = prevLocalX + dxLink;

      const targetLinkZ = i === 0 ? Math.max(prevLocalZ + 0.14, spacing) : prevLocalZ + spacing;
      localZ = clamp(localZ, prevLocalZ + 0.24, targetLinkZ + 0.04);

      const taper = (1 - (i / (SNAKE_VISUAL_CONFIG.maxSegments + 3)) * 0.52) * bodyScaleProp;
      const jumpArchOffset =
        airborneBlend * Math.sin(tProgress * Math.PI) * 0.16 * motion.jumpIntensity;
      const vertWave = Math.cos(slitherPhase * 2 - i * 0.55) * 0.022 * slitherDamp;
      const baseClearanceY = 0.34 * taper * (1 - slideBlend * 0.42);
      const minSurfaceLocalY = (trailPose.floorY - headTrackPose.y) + Math.max(0.22, baseClearanceY * 0.88);

      let localY =
        baseClearanceY +
        (curPose.y - headTrackPose.y) +
        vertWave +
        jumpArchOffset;

      // Suaviza transição vertical entre segmentos adjacentes permitindo inclinação total de rampa
      localY = clamp(localY, prevLocalY - 0.28, prevLocalY + 0.28);

      // Mantém distância Euclidiana máxima entre elos
      const vx = localX - prevLocalX;
      const vy = localY - prevLocalY;
      const vz = localZ - prevLocalZ;
      const dist = Math.sqrt(vx * vx + vy * vy + vz * vz);
      const maxJoint = i === 0 ? 0.38 : 0.4;
      if (dist > maxJoint && dist > 0.0001) {
        const scale = maxJoint / dist;
        localX = prevLocalX + vx * scale;
        localY = prevLocalY + vy * scale;
        localZ = prevLocalZ + vz * scale;
      }

      // Garantia física pós-restrição: NENHUM segmento pode penetrar o piso da rampa ou plataforma
      localY = Math.max(localY, minSurfaceLocalY);

      seg.scale.setScalar(taper);
      seg.position.set(localX, localY, localZ);

      const dxSeg = prevWorldX - curPose.x;
      const dzSeg = prevWorldZ - curPose.z;
      const segTrackRelYaw = normalizeAngleDelta(curPose.yaw, headTrackPose.yaw);
      const spineTangentYaw = Math.atan2(prevLocalX - localX, localZ - prevLocalZ);
      const bendYaw = clamp(dxSeg * 0.22 - dzSeg * 0.04, -0.34, 0.34);
      const spinePitch = Math.atan2(prevLocalY - localY, Math.max(0.12, localZ - prevLocalZ));

      seg.rotation.y = spineTangentYaw * 0.65 + (segTrackRelYaw + bendYaw * 0.35) * 0.35;
      seg.rotation.x = clamp(spinePitch * 0.72 + curPose.slopeRad * 0.32, -0.65, 0.65);
      seg.rotation.z = lean * motion.lateralLean * Math.max(0.2, 0.68 - i * 0.035);

      prevWorldX = curPose.x;
      prevWorldZ = curPose.z;
      prevLocalX = seg.position.x;
      prevLocalY = seg.position.y;
      prevLocalZ = seg.position.z;
    }

    // Cauda articulada acompanhando altura e inclinação do terreno sem afundar na rampa
    const tailTargetS = s - (visibleCount + 1) * spacing;
    trailCursor = this.sampleTrailOrPathInto(
      segments,
      tailTargetS,
      pos.x,
      effectiveHeadY,
      trailCursor,
    );
    const tailIdeal = this.trailOutScratch;
    this.tailPose.x = damp(this.tailPose.x, tailIdeal.x, motion.tailFollowSpeed, dt);
    this.tailPose.z = damp(this.tailPose.z, tailIdeal.z, motion.tailFollowSpeed, dt);
    this.tailPose.y = Math.max(
      tailIdeal.floorY,
      damp(this.tailPose.y, Math.max(tailIdeal.y, tailIdeal.floorY), motion.tailFollowSpeed * 1.35, dt),
    );
    this.tailPose.yaw = stepAngleLimited(this.tailPose.yaw, tailIdeal.yaw, maxYawStep * 0.85);
    this.tailPose.slopeRad = tailIdeal.slopeRad;

    const tailWhip =
      Math.sin(slitherPhase - visibleCount * 0.68) * 0.22 * motion.tailMotion * slitherDamp;
    const minTailLocalY = (tailIdeal.floorY - headTrackPose.y) + 0.18 * (1 - slideBlend * 0.35);
    const desiredTailLocalY = clamp(
      (this.tailPose.y - headTrackPose.y) + 0.22 * (1 - slideBlend * 0.35),
      prevLocalY - 0.24,
      prevLocalY + 0.24,
    );
    const tailLocalY = Math.max(minTailLocalY, desiredTailLocalY);
    const tailLocalZ = prevLocalZ + 0.34;

    rig.tailGroup.scale.setScalar(rig.proportion.tailScale);
    rig.tailGroup.position.set(
      clamp(prevLocalX + tailWhip * 0.42, prevLocalX - motion.maxCurvature, prevLocalX + motion.maxCurvature),
      tailLocalY,
      tailLocalZ,
    );
    rig.tailGroup.rotation.y =
      normalizeAngleDelta(this.tailPose.yaw, headTrackPose.yaw) +
      Math.sin(slitherPhase - visibleCount * 0.68) * 0.3 * motion.tailMotion * slitherDamp;
    rig.tailGroup.rotation.x = clamp(
      Math.atan2(prevLocalY - tailLocalY, 0.34) * 0.72 + tailIdeal.slopeRad * 0.3,
      -0.65,
      0.65,
    );

    // Escudo e estados especiais
    rig.shieldBubble.visible = shieldActive;
    if (shieldActive) {
      const pulse = 1 + Math.sin(elapsedSeconds * 5.5) * 0.06;
      rig.shieldBubble.scale.setScalar(pulse);
      rig.shieldBubble.rotation.y = elapsedSeconds * 1.4;
    }

    if (isCrashed) {
      const flash = Math.sin(snake.getCrashElapsed() * 32) > 0;
      rig.dorsalMaterial.emissive.setHex(flash ? 0xef4444 : 0x450a0a);
      rig.dorsalMaterial.emissiveIntensity = flash ? 1.25 : 0.35;
      rig.crestMaterial.emissiveIntensity = rig.baseCrestEmissive;
    } else if (abilityBoostActive && abilityColorHex !== undefined) {
      rig.dorsalMaterial.emissive.setHex(abilityColorHex);
      rig.dorsalMaterial.emissiveIntensity = 0.72;
      rig.crestMaterial.emissiveIntensity = rig.baseCrestEmissive + 0.35;
    } else if (
      rig.bodyModelStyle === 'NEON_PULSE' ||
      rig.bodyModelStyle === 'HOLO_CIRCUIT' ||
      rig.bodyModelStyle === 'BIO_TRANSLUCENT' ||
      rig.bodyModelStyle === 'GLYPH_RUNES' ||
      rig.bodyModelStyle === 'LETTER_PRISM'
    ) {
      rig.crestMaterial.emissiveIntensity =
        rig.baseCrestEmissive * (0.88 + Math.sin(elapsedSeconds * 4.5) * 0.24);
    } else {
      rig.crestMaterial.emissiveIntensity = rig.baseCrestEmissive;
    }

    // Sombra de contato sempre sobre e alinhada à inclinação do piso ou rampa
    const supportFloorY = Math.max(snake.getCurrentFloorY(), headSurface.floorY);
    const heightAboveFloor = Math.max(0, effectiveHeadY - supportFloorY);
    rig.contactShadow.position.y = -heightAboveFloor + 0.035;
    rig.contactShadow.rotation.x = -Math.PI / 2 + headSurface.surfaceSlopeRad;
    const shadowScale = Math.max(0.45, 1 - heightAboveFloor * 0.14);
    rig.contactShadow.scale.setScalar(shadowScale);
    (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.48 * shadowScale;
  }
}
