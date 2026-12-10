import * as THREE from 'three';
import { ChaserType } from '../config/economyConfig';
import { LaneIndex, PLAYER_HITBOX } from '../config/gameConfig';
import { GRAPHICS_CONFIG, NEON_WILDS_PALETTE } from '../config/graphicsConfig';
import { GamePhase } from '../core/GameState';
import { ResourceManager } from '../core/ResourceManager';
import { EnvironmentManager } from '../environments/EnvironmentManager';
import { getObstacleWorldHitbox, type ObstacleInstance } from '../game/Obstacle';
import { PlayerSnake } from '../game/PlayerSnake';
import {
  sampleTrackPathWorldPose,
  sampleTrackPathWorldPoseInto,
  type MutableWorldPose,
} from '../game/TrackPath';
import type { ActiveTrackSegment } from '../game/TrackSegment';
import type { ActiveAppearanceLoadout } from '../progression/CustomizationManager';
import { CameraController } from './CameraController';
import type { ChaserVisualManager } from './ChaserModels';
import { EffectsManager } from './EffectsManager';
import {
  applyLightingQuality,
  setupSceneLighting,
  updateKeyLightShadowFocus,
  type LightingRig,
} from './Lighting';
import {
  applySnakeAppearance,
  createSharedGameplayMaterials,
  createSnakeVisualRig,
  type SnakeVisualRig,
} from './ModelFactory';
import { QualityManager } from './QualityManager';
import { SnakeAnimationController } from './SnakeAnimationController';

import { PERFORMANCE_BALANCE } from '../config/balanceConfig';
import {
  getDropHazardHitbox,
  type ChaserPhase,
  type EagleDropDebrisType,
  type EagleDropHazard,
  type EagleDropSizeTier,
  type EagleFlightState,
} from '../game/ChaserManager';
import type {
  FrontalAdversaryPhase,
  FrontalAdversaryType,
} from '../game/FrontalAdversaryManager';
import type { EnemyBehaviorState } from '../game/EnemyBehaviorState';
import { computeTunnelCorridorBounds } from '../game/TrackValidation';
import type { FrontalAdversaryVisualManager } from './FrontalAdversaryModels';

export interface SceneVisualState {
  readonly shieldActive: boolean;
  readonly abilityBoostActive: boolean;
  readonly abilityColorHex?: number;
  readonly chaserActive: boolean;
  readonly chaserPhase: ChaserPhase;
  readonly chaserType: ChaserType;
  readonly chaserEagleState?: EagleFlightState;
  readonly chaserAltitudeMeters?: number;
  readonly chaserShadowOffsetMeters?: number;
  readonly chaserVisualForwardOffsetMeters?: number;
  readonly chaserLateralOffsetX?: number;
  readonly chaserBankAngleRad?: number;
  readonly chaserPitchAngleRad?: number;
  readonly chaserCarryingDebris?: EagleDropDebrisType | null;
  readonly chaserCarryingDebrisSize?: EagleDropSizeTier;
  readonly chaserDropHazards?: readonly EagleDropHazard[];
  readonly chaserDistanceBehind: number;
  readonly chaserProximityPercent: number;
  readonly inTunnel?: boolean;
  readonly floorY?: number;
  readonly tunnelStructuralRoofY?: number;
  readonly tunnelAllowedLanes?: readonly LaneIndex[];
  readonly metersToTunnelEntrance?: number;
  readonly particleBudgetOverride?: number;
  readonly frontalActive: boolean;
  readonly frontalPhase: FrontalAdversaryPhase;
  readonly frontalType: FrontalAdversaryType;
  readonly frontalDistanceS: number;
  readonly frontalLaneX: number;
  readonly frontalFloorY?: number;
  readonly frontalSlopeRad?: number;
  readonly frontalHesitationProgress: number;
  readonly frontalBehaviorState?: EnemyBehaviorState;
  readonly frontalRetreatProgress?: number;
}

export interface RendererDiagnostics {
  readonly drawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly textures: number;
  readonly activeObjects: number;
  readonly activeMeshes: number;
}

export class SceneManager {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly resources = new ResourceManager();
  readonly cameraController: CameraController;
  readonly effectsManager: EffectsManager;
  readonly environmentManager: EnvironmentManager;

  private readonly container: HTMLElement;
  private readonly qualityManager: QualityManager;
  private readonly snakeRig: SnakeVisualRig;
  private readonly snakeAnim = new SnakeAnimationController();
  private chaserVisuals: ChaserVisualManager | null = null;
  private frontalVisuals: FrontalAdversaryVisualManager | null = null;
  private deferredVisualsPromise: Promise<void> | null = null;
  private disposed = false;
  private readonly lightingRig: LightingRig;
  private resizeObserver: ResizeObserver | null = null;

  private diagnosticGroup: THREE.Group | null = null;
  private playerHitboxWire: THREE.Mesh | null = null;
  private obstacleHitboxWires: THREE.Mesh[] = [];
  private dropHitboxWires: THREE.Mesh[] = [];
  private tunnelCorridorWires: THREE.Mesh[] = [];
  private diagnosticsEnabled = false;
  private currentLoadout: ActiveAppearanceLoadout;

  private contextLost = false;
  private onContextStateChange?: (lost: boolean) => void;
  private pausedFrameRendered = false;
  private lastPhase: GamePhase = GamePhase.LOADING;
  private cachedSceneMutationVersion = -1;
  private cachedActiveObjects = 0;
  private cachedActiveMeshes = 0;
  private readonly playerPoseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly chaserPoseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };

  constructor(
    container: HTMLElement,
    qualityManager: QualityManager,
    initialLoadout: ActiveAppearanceLoadout,
    onContextStateChange?: (lost: boolean) => void,
  ) {
    this.container = container;
    this.qualityManager = qualityManager;
    this.currentLoadout = initialLoadout;
    this.onContextStateChange = onContextStateChange;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(NEON_WILDS_PALETTE.skyHorizon);
    this.scene.fog = new THREE.FogExp2(
      NEON_WILDS_PALETTE.skyHorizon,
      GRAPHICS_CONFIG.fogDensity,
    );

    const width = Math.max(1, container.clientWidth || window.innerWidth || 1280);
    const height = Math.max(1, container.clientHeight || window.innerHeight || 720);

    const initialPreset = qualityManager.getPreset();
    this.camera = new THREE.PerspectiveCamera(
      GRAPHICS_CONFIG.cameraFov,
      width / height,
      GRAPHICS_CONFIG.cameraNear,
      initialPreset.cameraFar,
    );
    this.cameraController = new CameraController(this.camera);

    this.renderer = SceneManager.createResilientRenderer(qualityManager);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = GRAPHICS_CONFIG.toneMappingExposure;
    this.renderer.setSize(width, height);
    qualityManager.applyToRenderer(this.renderer);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.attachContextListeners();

    this.lightingRig = setupSceneLighting(
      this.scene,
      this.renderer,
      initialPreset,
      qualityManager.isSoftwareGl,
    );

    const sharedMaterials = createSharedGameplayMaterials(this.resources);
    this.environmentManager = new EnvironmentManager(
      this.scene,
      this.resources,
      sharedMaterials,
    );
    this.environmentManager.setQuality(qualityManager.getLevel());
    this.effectsManager = new EffectsManager(this.scene, this.resources, 280);

    this.snakeRig = createSnakeVisualRig(this.resources, initialLoadout);
    this.scene.add(this.snakeRig.root);

    this.buildDiagnosticOverlay();
    this.setupResizeObserver();

    if (!qualityManager.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch (err) {
        console.warn('[SceneManager] Non-fatal shader pre-compile warning:', err);
      }
    }
  }

  /**
   * Dynamically loads adversary 3D visual modules (Chaser + Eagle mini-boss + Frontal enemies)
   * and warms secondary biome materials AFTER gameplayStart so initial download stays minimal.
   */
  preloadDeferredRunVisuals(): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (this.chaserVisuals && this.frontalVisuals) {
      return Promise.resolve();
    }
    if (this.deferredVisualsPromise) {
      return this.deferredVisualsPromise;
    }

    this.deferredVisualsPromise = Promise.all([
      import('./ChaserModels'),
      import('./FrontalAdversaryModels'),
    ])
      .then(async ([chaserMod, frontalMod]) => {
        if (this.disposed) return;
        if (!this.chaserVisuals) {
          this.chaserVisuals = new chaserMod.ChaserVisualManager(this.scene, this.resources);
        }
        // Yield a frame before building frontal adversary rigs to keep Play-start input responsive
        await new Promise<void>((resolve) => {
          if (typeof setTimeout === 'function') setTimeout(resolve, 0);
          else resolve();
        });
        if (this.disposed) return;
        if (!this.frontalVisuals) {
          this.frontalVisuals = new frontalMod.FrontalAdversaryVisualManager(
            this.scene,
            this.resources,
          );
        }
        this.environmentManager.preloadSecondaryBiomes();
      })
      .catch((err) => {
        console.warn('[SceneManager] Deferred run visuals failed to load; will retry on demand.', err);
      })
      .finally(() => {
        this.deferredVisualsPromise = null;
      });

    return this.deferredVisualsPromise;
  }

  private static createResilientRenderer(qualityManager: QualityManager): THREE.WebGLRenderer {
    const primaryOptions: THREE.WebGLRendererParameters = {
      antialias: !qualityManager.isSoftwareGl && qualityManager.getPreset().antialias,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: false,
    };
    try {
      return new THREE.WebGLRenderer(primaryOptions);
    } catch (primaryErr) {
      console.warn(
        '[SceneManager] Primary WebGLRenderer creation failed; retrying with conservative iframe fallback.',
        primaryErr,
      );
      try {
        return new THREE.WebGLRenderer({
          antialias: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false,
        });
      } catch (fallbackErr) {
        console.error('[SceneManager] WebGL2 initialization failed completely:', fallbackErr);
        const detail = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
        throw new Error(`WebGL2 context could not be initialized (${detail}).`);
      }
    }
  }

  private attachContextListeners(): void {
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    this.onContextStateChange?.(true);
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.onContextStateChange?.(false);
  };

  private setupResizeObserver(): void {
    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => this.handleResize());
    }
  }

  handleResize = (): void => {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight || 720);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.qualityManager.applyToRenderer(this.renderer);
    this.pausedFrameRendered = false;
  };

  private buildDiagnosticOverlay(): void {
    const group = new THREE.Group();
    group.visible = false;

    const axes = new THREE.AxesHelper(4);
    axes.position.set(0, 0.06, 0);
    group.add(axes);

    const playerBoxGeo = this.resources.trackGeometry(new THREE.BoxGeometry(1, 1, 1));
    const playerBoxMat = this.resources.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0x10b981,
        wireframe: true,
      }),
    );
    this.playerHitboxWire = new THREE.Mesh(playerBoxGeo, playerBoxMat);
    group.add(this.playerHitboxWire);

    const obsBoxMat = this.resources.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        wireframe: true,
      }),
    );
    for (let i = 0; i < 32; i++) {
      const obsWire = new THREE.Mesh(playerBoxGeo, obsBoxMat);
      obsWire.visible = false;
      group.add(obsWire);
      this.obstacleHitboxWires.push(obsWire);
    }

    const dropBoxMat = this.resources.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        wireframe: true,
      }),
    );
    for (let i = 0; i < 8; i++) {
      const dropWire = new THREE.Mesh(playerBoxGeo, dropBoxMat);
      dropWire.visible = false;
      group.add(dropWire);
      this.dropHitboxWires.push(dropWire);
    }

    const tunnelBoxMat = this.resources.trackMaterial(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        wireframe: true,
      }),
    );
    for (let i = 0; i < 16; i++) {
      const tunWire = new THREE.Mesh(playerBoxGeo, tunnelBoxMat);
      tunWire.visible = false;
      group.add(tunWire);
      this.tunnelCorridorWires.push(tunWire);
    }

    this.diagnosticGroup = group;
    this.scene.add(group);
  }

  setDiagnosticsVisible(visible: boolean): void {
    this.diagnosticsEnabled = visible;
    if (this.diagnosticGroup) {
      this.diagnosticGroup.visible = visible;
    }
    this.pausedFrameRendered = false;
  }

  setAppearance(loadout: ActiveAppearanceLoadout): void {
    this.currentLoadout = loadout;
    const key = `${loadout.characterId ?? loadout.skinId}|${loadout.hat.id}|${loadout.effect.id}`;
    if (this.snakeRig.currentAppearanceKey !== key) {
      applySnakeAppearance(this.snakeRig, loadout, this.resources);
      this.pausedFrameRendered = false;
    }
  }

  resetVisuals(
    snake: PlayerSnake,
    loadout: ActiveAppearanceLoadout,
    segments: readonly ActiveTrackSegment[],
  ): void {
    this.effectsManager.clear();
    this.environmentManager.reset();
    this.chaserVisuals?.reset();
    this.frontalVisuals?.reset();
    this.snakeAnim.reset(snake, segments);
    this.setAppearance(loadout);
    this.cameraController.reset(snake.getPosition());
    this.snakeAnim.sync(this.snakeRig, 0.016, 0, GamePhase.READY, snake, segments, false, false);
    this.pausedFrameRendered = false;
    this.cachedSceneMutationVersion = -1;
  }

  update(
    dt: number,
    elapsedSeconds: number,
    phase: GamePhase,
    snake: PlayerSnake,
    segments: readonly ActiveTrackSegment[],
    obstacles: readonly ObstacleInstance[],
    visualState: SceneVisualState,
  ): void {
    if (this.contextLost) return;

    if (phase !== this.lastPhase) {
      this.lastPhase = phase;
      this.pausedFrameRendered = false;
    }

    // While paused, render once (and on resize/quality change) then idle GPU/CPU until resumed.
    if (phase === GamePhase.PAUSED && this.pausedFrameRendered && !this.diagnosticsEnabled) {
      return;
    }

    const snakePos = snake.getPosition();
    const distanceS = snake.getDistanceTraveled();
    const worldPlayerPose = sampleTrackPathWorldPoseInto(
      segments,
      distanceS,
      snakePos.x,
      snakePos.y,
      this.playerPoseScratch,
    );
    const fx = -Math.sin(worldPlayerPose.yaw);
    const fz = -Math.cos(worldPlayerPose.yaw);

    const preset = this.qualityManager.getPreset();
    updateKeyLightShadowFocus(
      this.lightingRig.keyLight,
      worldPlayerPose.x + fx * 14,
      worldPlayerPose.z + fz * 14,
    );

    this.environmentManager.syncSegments(
      segments,
      distanceS,
      worldPlayerPose,
      elapsedSeconds,
      dt,
      this.lightingRig,
      this.effectsManager,
    );

    const v = this.currentLoadout.skinVisual;
    if (!snake.isCrashed() && !visualState.abilityBoostActive) {
      this.snakeRig.dorsalMaterial.emissive.setHex(v.dorsalEmissive);
      this.snakeRig.dorsalMaterial.emissiveIntensity = v.dorsalEmissiveIntensity;
    }

    this.snakeAnim.sync(
      this.snakeRig,
      dt,
      elapsedSeconds,
      phase,
      snake,
      segments,
      visualState.shieldActive,
      visualState.abilityBoostActive,
      visualState.abilityColorHex,
    );

    if (
      (visualState.chaserActive || visualState.frontalActive) &&
      (!this.chaserVisuals || !this.frontalVisuals)
    ) {
      void this.preloadDeferredRunVisuals();
    }

    this.chaserVisuals?.sync(
      visualState.chaserActive,
      visualState.chaserPhase,
      visualState.chaserType,
      snakePos.x,
      distanceS,
      visualState.chaserDistanceBehind,
      segments,
      elapsedSeconds,
      dt,
      visualState.chaserEagleState ?? 'NONE',
      visualState.chaserAltitudeMeters ?? 0,
      visualState.chaserShadowOffsetMeters ?? 0,
      visualState.chaserCarryingDebris ?? null,
      visualState.chaserDropHazards ?? [],
      visualState.chaserVisualForwardOffsetMeters ?? 20,
      visualState.chaserLateralOffsetX ?? 0,
      visualState.chaserBankAngleRad ?? 0,
      visualState.chaserPitchAngleRad ?? -0.1,
      visualState.chaserCarryingDebrisSize ?? 'MEDIUM',
    );

    this.frontalVisuals?.sync(
      visualState.frontalActive,
      visualState.frontalPhase,
      visualState.frontalType,
      visualState.frontalDistanceS,
      visualState.frontalLaneX,
      visualState.frontalHesitationProgress,
      segments,
      elapsedSeconds,
      visualState.frontalFloorY,
      visualState.frontalSlopeRad,
      visualState.frontalBehaviorState,
      visualState.frontalRetreatProgress ?? 0,
    );

    const isAirborneEagle =
      visualState.chaserType === ChaserType.PREDATOR_EAGLE &&
      (visualState.chaserAltitudeMeters ?? 0) > 2.2;
    if (
      visualState.chaserActive &&
      !isAirborneEagle &&
      phase === GamePhase.PLAYING &&
      visualState.chaserProximityPercent >= 55 &&
      Math.floor(elapsedSeconds * 12) !== Math.floor((elapsedSeconds - dt) * 12)
    ) {
      const chaserS = Math.max(0, distanceS - visualState.chaserDistanceBehind);
      const chaserPose = sampleTrackPathWorldPoseInto(
        segments,
        chaserS,
        snakePos.x,
        0,
        this.chaserPoseScratch,
      );
      this.effectsManager.emitBurst(chaserPose.x, chaserPose.y + 0.35, chaserPose.z, 0xf97316, 2, 2.2);
    }

    const levelMaxParticles = PERFORMANCE_BALANCE.maxParticlesByQuality[this.qualityManager.getLevel()];
    const particleBudget = Math.min(
      visualState.particleBudgetOverride ?? preset.particleBudget,
      levelMaxParticles,
    );
    this.effectsManager.update(dt, particleBudget);

    this.cameraController.update(
      dt,
      elapsedSeconds,
      phase,
      snakePos,
      distanceS,
      snake.getSpeed(),
      segments,
      visualState.chaserActive,
      visualState.chaserProximityPercent,
      {
        floorY: visualState.floorY ?? snake.getCurrentFloorY(),
        inTunnel: visualState.inTunnel ?? false,
        tunnelStructuralRoofY: visualState.tunnelStructuralRoofY,
        tunnelAllowedLanes: visualState.tunnelAllowedLanes,
        metersToTunnelEntrance: visualState.metersToTunnelEntrance,
      },
    );

    if (this.diagnosticsEnabled) {
      this.updateDiagnostics(snake, segments, obstacles, visualState.chaserDropHazards ?? []);
    }

    this.renderer.render(this.scene, this.camera);
    if (phase === GamePhase.PAUSED) {
      this.pausedFrameRendered = true;
    }
  }

  private updateDiagnostics(
    snake: PlayerSnake,
    segments: readonly ActiveTrackSegment[],
    obstacles: readonly ObstacleInstance[],
    dropHazards: readonly EagleDropHazard[] = [],
  ): void {
    const pBox = snake.getWorldHitbox();
    const s = snake.getDistanceTraveled();
    const snakeWorld = sampleTrackPathWorldPose(segments, s, snake.getPosition().x, 0);

    if (this.playerHitboxWire) {
      this.playerHitboxWire.position.set(
        snakeWorld.x,
        (pBox.minY + pBox.maxY) * 0.5,
        snakeWorld.z,
      );
      this.playerHitboxWire.rotation.y = snakeWorld.yaw;
      this.playerHitboxWire.scale.set(
        pBox.maxX - pBox.minX,
        pBox.maxY - pBox.minY,
        pBox.maxZ - pBox.minZ,
      );
    }

    const snakeZ = snake.getPosition().z;
    let wireIdx = 0;
    for (let i = 0; i < obstacles.length && wireIdx < this.obstacleHitboxWires.length; i++) {
      const obs = obstacles[i];
      if (!obs.active || obs.z < snakeZ - 65 || obs.z > snakeZ + 10) continue;

      const box = getObstacleWorldHitbox(obs);
      const obsS = Math.abs(obs.z);
      const obsPose = sampleTrackPathWorldPose(segments, obsS, obs.x, (box.minY + box.maxY) * 0.5);
      const wire = this.obstacleHitboxWires[wireIdx++];
      wire.visible = true;
      wire.position.set(obsPose.x, obsPose.y, obsPose.z);
      wire.rotation.y = obsPose.yaw;
      wire.scale.set(
        box.maxX - box.minX,
        box.maxY - box.minY,
        box.maxZ - box.minZ,
      );
    }

    for (let i = wireIdx; i < this.obstacleHitboxWires.length; i++) {
      this.obstacleHitboxWires[i].visible = false;
    }

    // Wireframes dos projéteis da Águia (F9)
    let dropIdx = 0;
    for (let i = 0; i < dropHazards.length && dropIdx < this.dropHitboxWires.length; i++) {
      const drop = dropHazards[i];
      if (!drop.active) continue;
      const box = getDropHazardHitbox(drop);
      const dPose = sampleTrackPathWorldPose(
        segments,
        drop.currentS,
        drop.currentX,
        (box.minY + box.maxY) * 0.5,
      );
      const wire = this.dropHitboxWires[dropIdx++];
      wire.visible = true;
      wire.position.set(dPose.x, dPose.y, dPose.z);
      wire.rotation.y = dPose.yaw;
      wire.scale.set(box.maxX - box.minX, box.maxY - box.minY, box.maxZ - box.minZ);
    }
    for (let i = dropIdx; i < this.dropHitboxWires.length; i++) {
      this.dropHitboxWires[i].visible = false;
    }

    // Wireframes das paredes internas e vigas baixas dos túneis próximos (F9)
    let tunIdx = 0;
    for (let i = 0; i < segments.length && tunIdx < this.tunnelCorridorWires.length; i++) {
      const seg = segments[i];
      if (!seg.tunnel) continue;
      if (seg.path.exitDistanceS < s - 10 || seg.path.entryDistanceS > s + 90) continue;
      const bounds = computeTunnelCorridorBounds(seg.tunnel.allowedLanes, seg.tunnel.ceilingHeight);
      const midS = (seg.path.entryDistanceS + seg.path.exitDistanceS) * 0.5;
      const wallH = seg.tunnel.ceilingHeight;

      if (tunIdx + 1 < this.tunnelCorridorWires.length) {
        const lwPose = sampleTrackPathWorldPose(
          segments,
          midS,
          bounds.leftInnerWallX - 0.35,
          bounds.floorY + wallH * 0.5,
        );
        const lWire = this.tunnelCorridorWires[tunIdx++];
        lWire.visible = true;
        lWire.position.set(lwPose.x, lwPose.y, lwPose.z);
        lWire.rotation.y = lwPose.yaw;
        lWire.scale.set(0.7, wallH, seg.path.length);

        const rwPose = sampleTrackPathWorldPose(
          segments,
          midS,
          bounds.rightInnerWallX + 0.35,
          bounds.floorY + wallH * 0.5,
        );
        const rWire = this.tunnelCorridorWires[tunIdx++];
        rWire.visible = true;
        rWire.position.set(rwPose.x, rwPose.y, rwPose.z);
        rWire.rotation.y = rwPose.yaw;
        rWire.scale.set(0.7, wallH, seg.path.length);
      }
    }
    for (let i = tunIdx; i < this.tunnelCorridorWires.length; i++) {
      this.tunnelCorridorWires[i].visible = false;
    }
  }

  scheduleAfterDraw = (callback: () => void): number => {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          window.setTimeout(callback, 80);
        }
      };
      return window.setTimeout(poll, 5);
    }
    return window.setTimeout(callback, 80);
  };

  applyQualitySettings(): void {
    this.qualityManager.applyToRenderer(this.renderer);
    const preset = this.qualityManager.getPreset();
    applyLightingQuality(
      this.lightingRig,
      preset,
      this.qualityManager.isSoftwareGl,
    );
    if (this.camera.far !== preset.cameraFar) {
      this.camera.far = preset.cameraFar;
      this.camera.updateProjectionMatrix();
    }
    this.environmentManager.setQuality(this.qualityManager.getLevel());
    this.pausedFrameRendered = false;
  }

  getActiveObjectCount(): number {
    return this.scene.children.length;
  }

  getRendererDiagnostics(): RendererDiagnostics {
    const mutationVersion = this.environmentManager.getSegmentMutationVersion();
    if (this.diagnosticsEnabled && this.cachedSceneMutationVersion !== mutationVersion) {
      this.cachedSceneMutationVersion = mutationVersion;
      let objects = 0;
      let meshes = 0;
      this.scene.traverse((obj) => {
        objects += 1;
        if ((obj as THREE.Mesh).isMesh && obj.visible) {
          meshes += 1;
        }
      });
      this.cachedActiveObjects = objects;
      this.cachedActiveMeshes = meshes;
    }
    return {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      activeObjects: this.diagnosticsEnabled ? this.cachedActiveObjects : this.scene.children.length,
      activeMeshes: this.diagnosticsEnabled ? this.cachedActiveMeshes : 0,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
    );
    this.lightingRig.dispose();
    this.resources.disposeAll();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export { PLAYER_HITBOX };
