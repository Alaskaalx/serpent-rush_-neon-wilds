import * as THREE from 'three';
import { TUNNEL_BALANCE } from '../config/balanceConfig';
import { COORDINATE_SYSTEM, getLaneX, LaneIndex, MOVEMENT_CONFIG } from '../config/gameConfig';
import { GRAPHICS_CONFIG } from '../config/graphicsConfig';
import { GamePhase } from '../core/GameState';
import { sampleTrackPathWorldPoseInto, type MutableWorldPose } from '../game/TrackPath';
import type { ActiveTrackSegment } from '../game/TrackSegment';
import { clamp, damp } from '../utils/math';

const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _playerPoseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };
const _lookAheadPoseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };

export interface CameraSurfaceContext {
  readonly floorY?: number;
  readonly inTunnel?: boolean;
  readonly tunnelStructuralRoofY?: number;
  readonly tunnelAllowedLanes?: readonly LaneIndex[];
  readonly metersToTunnelEntrance?: number;
}

export class CameraController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly currentLook = new THREE.Vector3(0, 1.2, -10);
  private trauma = 0;
  private currentYaw = 0;
  private tunnelBlend = 0;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  addTrauma(amount: number): void {
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }

  reset(snakePos: { x: number; y: number; z: number }): void {
    this.trauma = 0;
    this.currentYaw = 0;
    this.tunnelBlend = 0;
    this.camera.fov = GRAPHICS_CONFIG.cameraFov;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(
      snakePos.x * 0.45 + GRAPHICS_CONFIG.cameraOffset.x,
      GRAPHICS_CONFIG.cameraOffset.y,
      snakePos.z + GRAPHICS_CONFIG.cameraOffset.z,
    );
    this.currentLook.set(
      snakePos.x * 0.35,
      GRAPHICS_CONFIG.cameraLookAtOffset.y,
      snakePos.z + GRAPHICS_CONFIG.cameraLookAtOffset.z,
    );
    this.camera.lookAt(this.currentLook);
  }

  update(
    dt: number,
    elapsedSeconds: number,
    phase: GamePhase,
    snakePos: { x: number; y: number; z: number },
    distanceS: number,
    speed: number,
    segments: readonly ActiveTrackSegment[],
    chaserActive = false,
    chaserProximityPercent = 0,
    surfaceContext: boolean | CameraSurfaceContext = false,
  ): void {
    const ctx: CameraSurfaceContext =
      typeof surfaceContext === 'boolean' ? { inTunnel: surfaceContext } : surfaceContext;
    const inTunnel = ctx.inTunnel ?? false;
    const metersToEntrance = ctx.metersToTunnelEntrance ?? Number.POSITIVE_INFINITY;
    const targetTunnelBlend = inTunnel
      ? 1
      : metersToEntrance <= 8
        ? clamp(1 - metersToEntrance / 8, 0, 1)
        : 0;
    this.tunnelBlend = damp(this.tunnelBlend, targetTunnelBlend, 7.5, dt);

    // Garante câmera dentro das paredes laterais do túnel sem alocar arrays
    let camLocalX = snakePos.x * 0.46;
    if (this.tunnelBlend > 0.05 && ctx.tunnelAllowedLanes && ctx.tunnelAllowedLanes.length > 0) {
      let minLane = ctx.tunnelAllowedLanes[0];
      let maxLane = ctx.tunnelAllowedLanes[0];
      for (let i = 1; i < ctx.tunnelAllowedLanes.length; i++) {
        const l = ctx.tunnelAllowedLanes[i];
        if (l < minLane) minLane = l;
        if (l > maxLane) maxLane = l;
      }
      const minX = getLaneX(minLane) - 0.92;
      const maxX = getLaneX(maxLane) + 0.92;
      const clampedCorridorX = clamp(camLocalX, minX, maxX);
      camLocalX = camLocalX + (clampedCorridorX - camLocalX) * this.tunnelBlend;
    }

    const playerPose = sampleTrackPathWorldPoseInto(
      segments,
      distanceS,
      camLocalX,
      0,
      _playerPoseScratch,
    );
    this.currentYaw = damp(this.currentYaw, playerPose.yaw, 7.5, dt);

    // Amostra posição à frente na curva para manter leitura antecipada de curvas e obstáculos
    const lookAheadPose = sampleTrackPathWorldPoseInto(
      segments,
      distanceS + 14,
      snakePos.x * 0.32,
      0,
      _lookAheadPoseScratch,
    );

    // Dentro de túnel reduz o recuo e ajusta altura para nunca atravessar o teto ou paredes
    const chaseExtraBack = chaserActive ? 1.9 * (1 - this.tunnelBlend * 0.65) : 0;
    const tunnelBackPull = this.tunnelBlend * 1.4;
    const camBackDist = Math.max(4.4, GRAPHICS_CONFIG.cameraOffset.z + chaseExtraBack - tunnelBackPull);
    const fx = -Math.sin(this.currentYaw);
    const fz = -Math.cos(this.currentYaw);

    if (phase === GamePhase.READY || phase === GamePhase.LOADING) {
      const swayX = Math.sin(elapsedSeconds * 0.45) * 1.4;
      _targetPos.set(
        playerPose.x - fx * (camBackDist + 1.1) + swayX,
        GRAPHICS_CONFIG.cameraOffset.y + 0.5 + Math.cos(elapsedSeconds * 0.5) * 0.25,
        playerPose.z - fz * (camBackDist + 1.1),
      );
      _targetLook.set(lookAheadPose.x, 1.35, lookAheadPose.z);
    } else {
      const floorY = ctx.floorY ?? COORDINATE_SYSTEM.floorHeight;
      const supportY = Math.max(COORDINATE_SYSTEM.floorHeight, Math.max(snakePos.y, floorY));
      const tunnelCamYDrop = this.tunnelBlend * 0.72;
      const tunnelLookYDrop = this.tunnelBlend * 0.32;

      let targetCamY =
        GRAPHICS_CONFIG.cameraOffset.y +
        supportY * 0.94 -
        tunnelCamYDrop +
        (chaserActive ? 0.32 * (1 - this.tunnelBlend) : 0);

      if (this.tunnelBlend > 0.05) {
        const structuralRoofY =
          ctx.tunnelStructuralRoofY ??
          COORDINATE_SYSTEM.floorHeight + TUNNEL_BALANCE.structuralRoofHeight;
        const maxTunnelCamY = structuralRoofY - TUNNEL_BALANCE.cameraCeilingClearance;
        targetCamY = Math.min(targetCamY, Math.max(supportY + 1.85, maxTunnelCamY));
      }

      _targetPos.set(
        playerPose.x - fx * camBackDist,
        targetCamY,
        playerPose.z - fz * camBackDist,
      );
      _targetLook.set(
        lookAheadPose.x,
        GRAPHICS_CONFIG.cameraLookAtOffset.y + supportY * 0.88 - tunnelLookYDrop,
        lookAheadPose.z,
      );
    }

    this.camera.position.x = damp(this.camera.position.x, _targetPos.x, 11, dt);
    this.camera.position.y = damp(this.camera.position.y, _targetPos.y, 10, dt);
    this.camera.position.z = damp(this.camera.position.z, _targetPos.z, 11, dt);

    this.currentLook.x = damp(this.currentLook.x, _targetLook.x, 11, dt);
    this.currentLook.y = damp(this.currentLook.y, _targetLook.y, 10, dt);
    this.currentLook.z = damp(this.currentLook.z, _targetLook.z, 11, dt);

    // FOV dinâmico proporcional à velocidade + adaptação de aspecto para telas portrait mobile
    const speedRatio = clamp(
      (speed - MOVEMENT_CONFIG.baseSpeed) /
        (MOVEMENT_CONFIG.maxSpeed - MOVEMENT_CONFIG.baseSpeed),
      0,
      1,
    );
    const portraitFovBoost =
      this.camera.aspect > 0 && this.camera.aspect < 1.0
        ? clamp((1.0 - this.camera.aspect) * 26, 0, 16)
        : 0;
    const baseFov = GRAPHICS_CONFIG.cameraFov + portraitFovBoost;
    const desiredFov = phase === GamePhase.PLAYING ? baseFov + speedRatio * 7.5 : baseFov;

    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = damp(this.camera.fov, desiredFov, 4, dt);
      this.camera.updateProjectionMatrix();
    }

    // Tremor proporcional de proximidade quando perseguidor está em PERTO / PERIGO
    const chaserTremor =
      phase === GamePhase.PLAYING && chaserActive && chaserProximityPercent >= 62
        ? ((chaserProximityPercent - 62) / 38) * 0.08
        : 0;
    const totalShake = this.trauma * this.trauma * 0.45 + chaserTremor;

    if (totalShake > 0.001) {
      this.camera.position.x += Math.sin(elapsedSeconds * 55) * totalShake;
      this.camera.position.y += Math.cos(elapsedSeconds * 48) * totalShake * 0.8;
      this.trauma = Math.max(0, this.trauma - dt * 2.2);
    }

    this.camera.lookAt(this.currentLook);
  }
}
