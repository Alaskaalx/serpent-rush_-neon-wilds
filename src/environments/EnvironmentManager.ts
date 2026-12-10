import * as THREE from 'three';
import { TUNNEL_STYLE_CATALOG } from '../config/balanceConfig';
import { QUALITY_PRESETS, QualityLevel } from '../config/graphicsConfig';
import { ResourceManager } from '../core/ResourceManager';
import { CollectibleType, type CollectibleInstance } from '../game/Collectible';
import type { ObstacleType } from '../game/Obstacle';
import {
  sampleSegmentWorldPoseInto,
  sampleTrackPathWorldPoseInto,
  sampleTunnelConstraintsInto,
  type MutableTunnelConstraintSample,
  type MutableWorldPose,
  type TrackSegmentPathMeta,
} from '../game/TrackPath';
import type { ActiveTrackSegment } from '../game/TrackSegment';
import type { EffectsManager } from '../graphics/EffectsManager';
import { disposeOwnedGeometries } from '../graphics/GeometryBatcher';
import type { LightingRig } from '../graphics/Lighting';
import {
  createAbilityPickupModel,
  createCollectibleModel,
  createObstacleModel,
  createSecretLetterModel,
  type SharedGameplayMaterials,
} from '../graphics/ModelFactory';
import {
  buildSegmentVisualGroup,
  createBiomeMaterialSet,
  type BiomeMaterialSet,
} from './models/EnvironmentModels';
import { BiomeBackdropController } from './models/BiomeBackdrop';
import {
  BIOME_STAGE_LABELS,
  ENVIRONMENT_THEMES,
  type BiomeInternalStage,
  type EnvironmentThemeId,
} from './themes/environmentCatalog';

interface ObstacleVisualEntry {
  readonly type: ObstacleType;
  readonly group: THREE.Group;
  readonly shadowCasters: THREE.Mesh[];
}

interface CollectibleVisualEntry {
  readonly poolKey: string;
  readonly group: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  lastColX: number;
  lastColY: number;
  lastColZ: number;
}

interface MountedSegmentVisual {
  readonly group: THREE.Group;
  readonly decorGroup: THREE.Group;
  readonly ownedGeometries: THREE.BufferGeometry[];
  readonly localPath: TrackSegmentPathMeta;
  readonly animatedProps: THREE.Object3D[];
  readonly obstacleEntries: Map<string, ObstacleVisualEntry>;
  readonly collectibleEntries: Map<string, CollectibleVisualEntry>;
  shadowEnabled: boolean;
}

const MAX_POOLED_PER_OBSTACLE_TYPE = 24;
const MAX_POOLED_PER_COLLECTIBLE_KEY = 48;

const _targetSkyColor = new THREE.Color();
const _targetFogColor = new THREE.Color();
const _targetKeyColor = new THREE.Color();
const _targetAmbientColor = new THREE.Color();
const _targetGroundColor = new THREE.Color();
const _targetRimColor = new THREE.Color();
const _targetValleyColor = new THREE.Color();
const _poseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };
const _tunnelScratch: MutableTunnelConstraintSample = {
  inTunnel: false,
  tunnelSpec: null,
  ceilingY: Infinity,
  structuralCeilingY: Infinity,
  lowBeamActive: false,
  allowedLanes: [0, 1, 2],
  warningActive: false,
  metersToEntrance: Infinity,
  upcomingStyleId: null,
};

export class EnvironmentManager {
  private readonly scene: THREE.Scene;
  private readonly resources: ResourceManager;
  private readonly gameplayMaterials: SharedGameplayMaterials;
  private readonly biomeMaterials = new Map<EnvironmentThemeId, BiomeMaterialSet>();
  private readonly mountedSegments = new Map<string, MountedSegmentVisual>();
  private readonly activeSegmentIds = new Set<string>();
  private readonly obstaclePool = new Map<ObstacleType, ObstacleVisualEntry[]>();
  private readonly collectiblePool = new Map<string, THREE.Group[]>();
  private readonly pendingBiomeWarmup: EnvironmentThemeId[] = [];
  private approachDeckGroup: THREE.Group | null = null;
  private valleyFloor: THREE.Mesh | null = null;
  private readonly backdropController: BiomeBackdropController;
  private currentThemeId: EnvironmentThemeId = 'ancient_forest';
  private currentStage: BiomeInternalStage = 'ENTRADA';
  private qualityLevel: QualityLevel = QualityLevel.HIGH;
  private biomeMoteCooldown = 0;
  private biomeWarmupCooldown = 0;
  private segmentMutationVersion = 0;
  private poolHits = 0;
  private poolMisses = 0;

  constructor(
    scene: THREE.Scene,
    resources: ResourceManager,
    gameplayMaterials: SharedGameplayMaterials,
  ) {
    this.scene = scene;
    this.resources = resources;
    this.gameplayMaterials = gameplayMaterials;

    // Progressive loading: build only the initial biome before gameplayStart;
    // remaining biomes are warmed incrementally across frames or on demand before entry.
    this.ensureBiomeMaterialSet('ancient_forest');

    this.backdropController = new BiomeBackdropController(this.scene, this.resources);
    this.buildApproachAndAbyss();
  }

  setQuality(level: QualityLevel): void {
    this.qualityLevel = level;
  }

  getQuality(): QualityLevel {
    return this.qualityLevel;
  }

  getSegmentMutationVersion(): number {
    return this.segmentMutationVersion;
  }

  ensureBiomeMaterialSet(themeId: EnvironmentThemeId): BiomeMaterialSet {
    const existing = this.biomeMaterials.get(themeId);
    if (existing) return existing;
    const created = createBiomeMaterialSet(themeId, this.resources);
    this.biomeMaterials.set(themeId, created);
    return created;
  }

  /**
   * Enqueues secondary biomes for progressive 1-per-step warmup (eliminates the Play-click stall).
   * Pass `immediate = true` only when synchronous preloading is explicitly requested (e.g., tests).
   */
  preloadSecondaryBiomes(themeIds?: readonly EnvironmentThemeId[], immediate = false): void {
    const ids = themeIds ?? (Object.keys(ENVIRONMENT_THEMES) as EnvironmentThemeId[]);
    if (immediate) {
      for (const id of ids) {
        if (!this.biomeMaterials.has(id)) {
          this.ensureBiomeMaterialSet(id);
        }
      }
      this.pendingBiomeWarmup.length = 0;
      return;
    }

    for (const id of ids) {
      if (!this.biomeMaterials.has(id) && !this.pendingBiomeWarmup.includes(id)) {
        this.pendingBiomeWarmup.push(id);
      }
    }
  }

  /**
   * Warms at most ONE queued biome material set per call so frame pacing stays flat.
   */
  stepBiomeWarmup(dt: number): boolean {
    if (this.pendingBiomeWarmup.length === 0) return false;
    this.biomeWarmupCooldown -= Math.max(0, dt);
    if (this.biomeWarmupCooldown > 0) return false;

    while (this.pendingBiomeWarmup.length > 0) {
      const nextTheme = this.pendingBiomeWarmup.shift()!;
      if (!this.biomeMaterials.has(nextTheme)) {
        this.ensureBiomeMaterialSet(nextTheme);
        this.biomeWarmupCooldown = 0.25;
        return true;
      }
    }
    return false;
  }

  getPendingBiomeWarmupCount(): number {
    return this.pendingBiomeWarmup.length;
  }

  private buildApproachAndAbyss(): void {
    const mats = this.ensureBiomeMaterialSet('ancient_forest');
    const approach = buildSegmentVisualGroup('ancient_forest', 'ENTRADA', 0, false, mats, this.resources);
    for (let i = 0; i < approach.ownedGeometries.length; i++) {
      this.resources.trackGeometry(approach.ownedGeometries[i]);
    }
    approach.group.position.z = 40;
    this.scene.add(approach.group);
    this.approachDeckGroup = approach.group;

    const valleyGeo = this.resources.trackGeometry(new THREE.PlaneGeometry(1200, 1200));
    const valleyMat = this.resources.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: ENVIRONMENT_THEMES.ancient_forest.valleyColor,
        roughness: 0.95,
        metalness: 0.05,
      }),
    );
    const valley = new THREE.Mesh(valleyGeo, valleyMat);
    valley.rotation.x = -Math.PI / 2;
    valley.position.set(0, -16.5, -160);
    this.scene.add(valley);
    this.valleyFloor = valley;
  }

  getCurrentThemeName(): string {
    return ENVIRONMENT_THEMES[this.currentThemeId].name;
  }

  getCurrentThemeId(): EnvironmentThemeId {
    return this.currentThemeId;
  }

  getCurrentStage(): BiomeInternalStage {
    return this.currentStage;
  }

  getCurrentStageLabel(): string {
    return BIOME_STAGE_LABELS[this.currentStage];
  }

  getCurrentMusicRootHz(): number {
    return ENVIRONMENT_THEMES[this.currentThemeId].musicRootHz;
  }

  syncSegments(
    segments: readonly ActiveTrackSegment[],
    playerDistanceS: number,
    playerWorldPos: { x: number; y?: number; z: number },
    elapsedSeconds: number,
    dt: number,
    lighting: LightingRig | THREE.DirectionalLight,
    effects?: EffectsManager,
  ): void {
    const preset = QUALITY_PRESETS[this.qualityLevel];
    this.activeSegmentIds.clear();

    // Progressive background biome warmup (max 1 biome per cooldown window, zero stutter)
    this.stepBiomeWarmup(dt);

    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      this.activeSegmentIds.add(seg.uid);
      if (playerDistanceS >= seg.path.entryDistanceS && playerDistanceS <= seg.path.exitDistanceS) {
        this.currentThemeId = seg.themeId;
        this.currentStage = seg.biomeStage;
      }

      const segMidS = (seg.path.entryDistanceS + seg.path.exitDistanceS) * 0.5;
      const distFromPlayer = Math.abs(segMidS - playerDistanceS);

      if (!this.mountedSegments.has(seg.uid)) {
        this.mountSegment(seg);
      }

      const mounted = this.mountedSegments.get(seg.uid);
      if (mounted) {
        const isWithinCull = distFromPlayer <= preset.segmentCullRadiusMeters;
        mounted.group.visible = isWithinCull;
        if (isWithinCull) {
          mounted.decorGroup.visible = distFromPlayer <= preset.decorationLodDistanceMeters;
          const skipAnim = distFromPlayer > preset.skipFarAnimationDistanceMeters;
          const allowObstacleShadows =
            preset.shadowsEnabled && distFromPlayer <= preset.shadowCasterDistanceMeters;
          this.updateMountedSegmentItems(seg, mounted, elapsedSeconds, skipAnim, allowObstacleShadows);
        }
      }
    }

    for (const [uid, mounted] of this.mountedSegments.entries()) {
      if (!this.activeSegmentIds.has(uid)) {
        this.releaseMountedSegmentVisual(mounted);
        this.mountedSegments.delete(uid);
        this.segmentMutationVersion += 1;
      }
    }

    if (this.valleyFloor) {
      const snapX = Math.round(playerWorldPos.x / 160) * 160;
      const snapZ = Math.round(playerWorldPos.z / 160) * 160;
      this.valleyFloor.position.set(snapX, -16.5, snapZ);
    }

    if (this.approachDeckGroup) {
      this.approachDeckGroup.visible = playerDistanceS < 45;
    }

    this.backdropController.update(
      this.currentThemeId,
      playerWorldPos,
      elapsedSeconds,
      dt,
      segments,
      playerDistanceS,
      preset.backdropChunkRange,
    );

    const theme = ENVIRONMENT_THEMES[this.currentThemeId];
    const blend = Math.min(1, Math.max(0.02, dt * 2.2));

    _targetSkyColor.setHex(theme.skyColor);
    _targetFogColor.setHex(theme.fogColor);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(_targetSkyColor, blend);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(_targetFogColor, blend);
      this.scene.fog.density += (theme.fogDensity - this.scene.fog.density) * blend;
    }

    if (this.valleyFloor && this.valleyFloor.material instanceof THREE.MeshStandardMaterial) {
      _targetValleyColor.setHex(theme.valleyColor);
      this.valleyFloor.material.color.lerp(_targetValleyColor, blend);
    }

    const tunnelSample = sampleTunnelConstraintsInto(segments, playerDistanceS, _tunnelScratch);
    const tunnelLightBoost = tunnelSample.inTunnel
      ? tunnelSample.tunnelSpec?.minLightingBoost ?? 0.45
      : 0;

    if (lighting instanceof THREE.DirectionalLight) {
      _targetKeyColor.setHex(theme.keyLightColor);
      lighting.color.lerp(_targetKeyColor, blend);
      lighting.intensity += (theme.keyIntensity + tunnelLightBoost * 0.45 - lighting.intensity) * blend;
    } else {
      _targetKeyColor.setHex(theme.keyLightColor);
      lighting.keyLight.color.lerp(_targetKeyColor, blend);
      lighting.keyLight.intensity +=
        (theme.keyIntensity + tunnelLightBoost * 0.35 - lighting.keyLight.intensity) * blend;

      _targetAmbientColor.setHex(theme.ambientColor);
      _targetGroundColor.setHex(theme.groundLightColor);
      lighting.hemiLight.color.lerp(_targetAmbientColor, blend);
      lighting.hemiLight.groundColor.lerp(_targetGroundColor, blend);
      lighting.hemiLight.intensity +=
        (Math.max(theme.hemiIntensity, 0.72 + tunnelLightBoost * 0.85) - lighting.hemiLight.intensity) *
        blend;

      _targetRimColor.setHex(theme.rimLightColor);
      lighting.rimLight.color.lerp(_targetRimColor, blend);
      lighting.rimLight.intensity += (theme.rimIntensity - lighting.rimLight.intensity) * blend;

      let upcomingTunnelEntryS = Infinity;
      let upcomingStyle = tunnelSample.tunnelSpec?.styleId ?? tunnelSample.upcomingStyleId;
      if (!tunnelSample.inTunnel) {
        for (let i = 0; i < segments.length; i++) {
          const seg = segments[i];
          if (!seg.tunnel) continue;
          const dist = seg.path.entryDistanceS - playerDistanceS;
          if (dist > 0 && dist <= 48 && seg.path.entryDistanceS < upcomingTunnelEntryS) {
            upcomingTunnelEntryS = seg.path.entryDistanceS;
            upcomingStyle = seg.tunnel.styleId;
          }
        }
      }

      const tunnelNear = tunnelSample.inTunnel || upcomingTunnelEntryS < Infinity;
      const approachBlend =
        upcomingTunnelEntryS < Infinity
          ? Math.max(0.35, 1 - (upcomingTunnelEntryS - playerDistanceS) / 48)
          : 1;
      const targetTunnelIntensity = tunnelSample.inTunnel
        ? 2.1 + tunnelLightBoost * 1.4
        : tunnelNear
          ? 0.55 + approachBlend * 1.15
          : 0;
      lighting.tunnelLight.intensity +=
        (targetTunnelIntensity - lighting.tunnelLight.intensity) * blend;
      const tunnelLightActive = tunnelNear || lighting.tunnelLight.intensity > 0.03;
      lighting.tunnelLight.visible = tunnelLightActive;
      if (tunnelLightActive) {
        const lightS = tunnelSample.inTunnel
          ? playerDistanceS + 11
          : upcomingTunnelEntryS < Infinity
            ? upcomingTunnelEntryS + 4.5
            : playerDistanceS + 11;
        const aheadPose = sampleTrackPathWorldPoseInto(segments, lightS, 0, 3.35, _poseScratch);
        lighting.tunnelLight.position.set(aheadPose.x, aheadPose.y, aheadPose.z);
        const styleColor = upcomingStyle
          ? TUNNEL_STYLE_CATALOG[upcomingStyle].emissiveColor
          : theme.rimLightColor;
        lighting.tunnelLight.color.setHex(styleColor);
      }
    }

    if (effects && dt > 0) {
      this.biomeMoteCooldown -= dt;
      if (this.biomeMoteCooldown <= 0) {
        this.biomeMoteCooldown = preset.biomeMoteIntervalSeconds;
        effects.emitBiomeMote(
          playerWorldPos.x,
          playerWorldPos.y ?? 0,
          playerWorldPos.z,
          theme.particleColor,
        );
      }
    }
  }

  private acquireObstacleVisual(type: ObstacleType): ObstacleVisualEntry {
    const bucket = this.obstaclePool.get(type);
    if (bucket && bucket.length > 0) {
      this.poolHits += 1;
      const reused = bucket.pop()!;
      reused.group.rotation.set(0, 0, 0);
      reused.group.scale.set(1, 1, 1);
      return reused;
    }

    this.poolMisses += 1;
    const obsMesh = createObstacleModel(type, this.gameplayMaterials, this.resources);
    const shadowCasters: THREE.Mesh[] = [];
    obsMesh.traverse((node) => {
      const m = node as THREE.Mesh;
      if (m.isMesh && m.castShadow) {
        shadowCasters.push(m);
      }
    });
    return { type, group: obsMesh, shadowCasters };
  }

  private resolveCollectiblePoolKey(col: CollectibleInstance): string {
    if (col.type === CollectibleType.SECRET_LETTER) {
      const upper = (col.letterData?.letter ?? '?').toUpperCase().slice(0, 1);
      return `LETTER_${upper}`;
    }
    if (col.type === CollectibleType.ABILITY_PICKUP && col.abilityId) {
      return `ABILITY_${col.abilityId}`;
    }
    return `CRYSTAL_${col.type}`;
  }

  private acquireCollectibleVisual(col: CollectibleInstance): { poolKey: string; group: THREE.Group } {
    const poolKey = this.resolveCollectiblePoolKey(col);
    const bucket = this.collectiblePool.get(poolKey);
    if (bucket && bucket.length > 0) {
      this.poolHits += 1;
      const reused = bucket.pop()!;
      reused.rotation.set(0, 0, 0);
      reused.scale.set(1, 1, 1);
      return { poolKey, group: reused };
    }

    this.poolMisses += 1;
    let colMesh: THREE.Group;
    if (col.type === CollectibleType.SECRET_LETTER) {
      colMesh = createSecretLetterModel(col.letterData?.letter ?? '?', this.resources);
    } else if (col.type === CollectibleType.ABILITY_PICKUP && col.abilityId) {
      colMesh = createAbilityPickupModel(col.abilityId, this.resources);
    } else {
      colMesh = createCollectibleModel(col.type, this.gameplayMaterials, this.resources);
    }
    return { poolKey, group: colMesh };
  }

  private releaseMountedSegmentVisual(mounted: MountedSegmentVisual): void {
    for (const entry of mounted.obstacleEntries.values()) {
      mounted.group.remove(entry.group);
      entry.group.visible = false;
      let bucket = this.obstaclePool.get(entry.type);
      if (!bucket) {
        bucket = [];
        this.obstaclePool.set(entry.type, bucket);
      }
      if (bucket.length < MAX_POOLED_PER_OBSTACLE_TYPE) {
        bucket.push(entry);
      }
    }
    mounted.obstacleEntries.clear();

    for (const entry of mounted.collectibleEntries.values()) {
      mounted.group.remove(entry.group);
      entry.group.visible = false;
      let bucket = this.collectiblePool.get(entry.poolKey);
      if (!bucket) {
        bucket = [];
        this.collectiblePool.set(entry.poolKey, bucket);
      }
      if (bucket.length < MAX_POOLED_PER_COLLECTIBLE_KEY) {
        bucket.push(entry.group);
      }
    }
    mounted.collectibleEntries.clear();

    this.scene.remove(mounted.group);
    disposeOwnedGeometries(mounted.ownedGeometries);
  }

  private mountSegment(seg: ActiveTrackSegment): void {
    const mats = this.ensureBiomeMaterialSet(seg.themeId);
    const built = buildSegmentVisualGroup(
      seg.themeId,
      seg.biomeStage,
      seg.path.curveAngleRad,
      seg.isTransitionGateway,
      mats,
      this.resources,
      seg.platform,
      seg.tunnel,
    );

    built.group.position.set(
      seg.path.startWorldPos.x,
      seg.path.startWorldPos.y,
      seg.path.startWorldPos.z,
    );
    built.group.rotation.y = seg.path.startYaw;

    const localPath: TrackSegmentPathMeta = {
      entryDistanceS: 0,
      exitDistanceS: seg.path.length,
      length: seg.path.length,
      startWorldPos: { x: 0, y: 0, z: 0 },
      startYaw: 0,
      curveAngleRad: seg.path.curveAngleRad,
    };

    const obstacleEntries = new Map<string, ObstacleVisualEntry>();
    for (let i = 0; i < seg.obstacles.length; i++) {
      const obs = seg.obstacles[i];
      const entry = this.acquireObstacleVisual(obs.type);
      const localS = Math.max(0, Math.min(seg.path.length, seg.spec.entryZ - obs.z));
      sampleSegmentWorldPoseInto(localPath, localS, obs.x, obs.y, _poseScratch);
      entry.group.position.set(_poseScratch.x, _poseScratch.y, _poseScratch.z);
      entry.group.rotation.y = _poseScratch.yaw;
      entry.group.visible = obs.active;
      built.group.add(entry.group);
      obstacleEntries.set(obs.id, entry);
    }

    const collectibleEntries = new Map<string, CollectibleVisualEntry>();
    for (let i = 0; i < seg.collectibles.length; i++) {
      const col = seg.collectibles[i];
      const { poolKey, group: colMesh } = this.acquireCollectibleVisual(col);
      const localS = Math.max(0, Math.min(seg.path.length, seg.spec.entryZ - col.z));
      sampleSegmentWorldPoseInto(localPath, localS, col.x, col.y, _poseScratch);
      colMesh.position.set(_poseScratch.x, _poseScratch.y, _poseScratch.z);
      colMesh.visible = col.active && !col.collected;
      built.group.add(colMesh);
      collectibleEntries.set(col.id, {
        poolKey,
        group: colMesh,
        baseX: _poseScratch.x,
        baseY: _poseScratch.y,
        baseZ: _poseScratch.z,
        lastColX: col.x,
        lastColY: col.y,
        lastColZ: col.z,
      });
    }

    this.scene.add(built.group);
    this.mountedSegments.set(seg.uid, {
      group: built.group,
      decorGroup: built.decorGroup,
      ownedGeometries: built.ownedGeometries,
      localPath,
      animatedProps: built.animatedProps,
      obstacleEntries,
      collectibleEntries,
      shadowEnabled: true,
    });
    this.segmentMutationVersion += 1;
  }

  private updateMountedSegmentItems(
    seg: ActiveTrackSegment,
    mounted: MountedSegmentVisual,
    elapsedSeconds: number,
    skipAnimations = false,
    allowObstacleShadows = true,
  ): void {
    if (!skipAnimations && mounted.decorGroup.visible) {
      for (let i = 0; i < mounted.animatedProps.length; i++) {
        const prop = mounted.animatedProps[i];
        prop.rotation.y = elapsedSeconds * 1.1 + i * 0.7;
      }
    }

    const updateShadows = mounted.shadowEnabled !== allowObstacleShadows;
    if (updateShadows) {
      mounted.shadowEnabled = allowObstacleShadows;
    }

    for (let i = 0; i < seg.obstacles.length; i++) {
      const obs = seg.obstacles[i];
      const entry = mounted.obstacleEntries.get(obs.id);
      if (!entry) continue;
      entry.group.visible = obs.active;
      if (updateShadows) {
        for (let k = 0; k < entry.shadowCasters.length; k++) {
          entry.shadowCasters[k].castShadow = allowObstacleShadows;
        }
      }
    }

    for (let i = 0; i < seg.collectibles.length; i++) {
      const col = seg.collectibles[i];
      const entry = mounted.collectibleEntries.get(col.id);
      if (!entry) continue;

      const visible = col.active && !col.collected;
      entry.group.visible = visible;
      if (!visible) continue;

      // Re-amostra curva apenas se o coletável se moveu (ex: puxado pelo Imã)
      if (col.x !== entry.lastColX || col.y !== entry.lastColY || col.z !== entry.lastColZ) {
        const localS = Math.max(0, Math.min(seg.path.length, seg.spec.entryZ - col.z));
        sampleSegmentWorldPoseInto(mounted.localPath, localS, col.x, col.y, _poseScratch);
        entry.baseX = _poseScratch.x;
        entry.baseY = _poseScratch.y;
        entry.baseZ = _poseScratch.z;
        entry.lastColX = col.x;
        entry.lastColY = col.y;
        entry.lastColZ = col.z;
        entry.group.position.x = entry.baseX;
        entry.group.position.z = entry.baseZ;
      }

      if (!skipAnimations) {
        entry.group.rotation.y = elapsedSeconds * 2.4 + i * 0.5;
        entry.group.position.y = entry.baseY + Math.sin(elapsedSeconds * 3.5 + i) * 0.1;
      }
    }
  }

  reset(): void {
    for (const mounted of this.mountedSegments.values()) {
      this.releaseMountedSegmentVisual(mounted);
    }
    this.mountedSegments.clear();
    this.backdropController.reset();
    this.currentThemeId = 'ancient_forest';
    this.currentStage = 'ENTRADA';
    this.biomeMoteCooldown = 0;
    this.biomeWarmupCooldown = 0;
    this.segmentMutationVersion += 1;
    if (this.approachDeckGroup) {
      this.approachDeckGroup.visible = true;
    }
  }

  getMountedSegmentCount(): number {
    return this.mountedSegments.size;
  }

  getPoolStats(): {
    readonly pooledObstacles: number;
    readonly pooledCollectibles: number;
    readonly poolHits: number;
    readonly poolMisses: number;
  } {
    let pooledObstacles = 0;
    for (const bucket of this.obstaclePool.values()) {
      pooledObstacles += bucket.length;
    }
    let pooledCollectibles = 0;
    for (const bucket of this.collectiblePool.values()) {
      pooledCollectibles += bucket.length;
    }
    return {
      pooledObstacles,
      pooledCollectibles,
      poolHits: this.poolHits,
      poolMisses: this.poolMisses,
    };
  }
}
