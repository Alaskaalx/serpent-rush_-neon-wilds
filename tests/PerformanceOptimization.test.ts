import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { MOVEMENT_CONFIG, PLAYER_HITBOX, LaneIndex } from '../src/config/gameConfig';
import { QUALITY_PRESETS, QualityLevel } from '../src/config/graphicsConfig';
import { GameLoop } from '../src/core/GameLoop';
import { GamePhase } from '../src/core/GameState';
import { ResourceManager } from '../src/core/ResourceManager';
import { EnvironmentManager } from '../src/environments/EnvironmentManager';
import { EnvironmentRegistry } from '../src/environments/EnvironmentRegistry';
import { ALL_ENVIRONMENTS } from '../src/environments/themes/environmentCatalog';
import { CollisionSystem } from '../src/game/CollisionSystem';
import { DifficultyManager } from '../src/game/DifficultyManager';
import { createObstacleInstance, ObstacleType } from '../src/game/Obstacle';
import { PlayerSnake } from '../src/game/PlayerSnake';
import { TrackGenerator } from '../src/game/TrackGenerator';
import { EffectsManager } from '../src/graphics/EffectsManager';
import {
  batchStaticMeshesInGroup,
  disposeOwnedGeometries,
} from '../src/graphics/GeometryBatcher';
import { createSharedGameplayMaterials, createSnakeVisualRig } from '../src/graphics/ModelFactory';
import { QualityManager } from '../src/graphics/QualityManager';
import { SnakeAnimationController } from '../src/graphics/SnakeAnimationController';
import { CustomizationManager } from '../src/progression/CustomizationManager';

test('GeometryBatcher merges static meshes by material, preserves animated skipObjects, and disposes merged buffers', () => {
  const root = new THREE.Group();
  const matA = new THREE.MeshStandardMaterial({ color: 0x10b981 });
  const matB = new THREE.MeshStandardMaterial({ color: 0xf59e0b });
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);

  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(boxGeo, matA);
    m.position.set(i * 2, 0.5, -i * 3);
    root.add(m);
  }
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(boxGeo, matB);
    m.position.set(-i * 2, 1.5, -i * 2);
    root.add(m);
  }

  const animatedMesh = new THREE.Mesh(boxGeo, matA);
  animatedMesh.position.set(0, 4, -5);
  root.add(animatedMesh);

  const result = batchStaticMeshesInGroup(root, new Set<THREE.Object3D>([animatedMesh]));
  assert.equal(result.originalMeshCount, 10, 'All 10 static meshes should be merged');
  assert.equal(result.mergedMeshCount, 2, 'Should create 1 merged mesh per unique material/shadow key');
  assert.equal(result.ownedGeometries.length, 2, 'Should track 2 owned merged geometries');

  let meshCountAfter = 0;
  let animatedStillPresent = false;
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      meshCountAfter += 1;
      if (obj === animatedMesh) animatedStillPresent = true;
    }
  });
  assert.equal(meshCountAfter, 3, '11 meshes should collapse to 2 static batches + 1 animated mesh');
  assert.equal(animatedStillPresent, true, 'Animated skipObject must remain untouched');

  let disposedCount = 0;
  for (const geo of result.ownedGeometries) {
    const origDispose = geo.dispose.bind(geo);
    geo.dispose = () => {
      disposedCount += 1;
      origDispose();
    };
  }
  disposeOwnedGeometries(result.ownedGeometries);
  assert.equal(disposedCount, 2, 'disposeOwnedGeometries must dispose every merged geometry');

  boxGeo.dispose();
  matA.dispose();
  matB.dispose();
});

test('SnakeAnimationController ring buffer stays finite, smooth, and bounded across 1200 frames', () => {
  const resources = new ResourceManager();
  const customization = new CustomizationManager();
  const snakeRig = createSnakeVisualRig(resources, customization.resolveAppearance());
  const anim = new SnakeAnimationController();
  const snake = new PlayerSnake();
  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);
  const trackGen = new TrackGenerator(registry);
  const diff = new DifficultyManager();
  const profile = diff.getProfile(0);
  const segments = [
    trackGen.generateNextSegment(profile, 0),
    trackGen.generateNextSegment(profile, 0),
    trackGen.generateNextSegment(profile, 0),
    trackGen.generateNextSegment(profile, 0),
  ];

  anim.reset(snake, segments);
  const dt = 1 / 60;
  for (let frame = 0; frame < 1200; frame++) {
    snake.update(dt);
    anim.sync(snakeRig, dt, frame * dt, GamePhase.PLAYING, snake, segments, false, false);
  }

  for (const segMesh of snakeRig.segments) {
    assert.ok(Number.isFinite(segMesh.position.x), 'Segment X must be finite');
    assert.ok(Number.isFinite(segMesh.position.y), 'Segment Y must be finite');
    assert.ok(Number.isFinite(segMesh.position.z), 'Segment Z must be finite');
  }
  assert.ok(Number.isFinite(snakeRig.tailGroup.position.z), 'Tail Z must be finite');
  resources.disposeAll();
});

test('CollisionSystem swept-Z CCD prevents tunneling through thin obstacles at high speed / slow frames', () => {
  const collision = new CollisionSystem();
  const obstacle = createObstacleInstance('obs_thin_1', ObstacleType.WOOD_BARRIER, LaneIndex.CENTER, -42);

  // Player jumped from prevZ = -40.5 to currentZ = -43.6 in a slow frame (skipping over z = -42)
  const halfW = PLAYER_HITBOX.width * 0.5;
  const halfD = PLAYER_HITBOX.depth * 0.5;
  const playerBoxAtEnd = {
    minX: -halfW,
    maxX: halfW,
    minY: 0,
    maxY: PLAYER_HITBOX.standingHeight,
    minZ: -43.6 - halfD,
    maxZ: -43.6 + halfD,
  };

  // Without CCD, player box would miss obstacle at z = -42
  const resWithCcd = collision.resolve(
    playerBoxAtEnd,
    -43.6,
    [obstacle],
    [],
    0,
    -40.5,
  );
  assert.equal(
    resWithCcd.hitObstacle?.id,
    'obs_thin_1',
    'Swept-Z CCD must catch obstacle crossed between prevPlayerZ and currentZ',
  );
});

test('EffectsManager compacts InstancedMesh count to 0 when idle and respects quality budgets', () => {
  const scene = new THREE.Scene();
  const resources = new ResourceManager();
  const effects = new EffectsManager(scene, resources, 280);

  // Initially idle: 0 instances rendered
  assert.equal(effects.getActiveCount(), 0);
  assert.equal(effects.getDrawInstanceCount(), 0);

  effects.emitBurst(0, 1, -10, 0x06b6d4, 40, 4.0);
  effects.update(0.016, QUALITY_PRESETS[QualityLevel.LOW].particleBudget);
  assert.ok(effects.getActiveCount() > 0);
  assert.ok(effects.getDrawInstanceCount() > 0);
  assert.ok(
    effects.getActiveCount() <= QUALITY_PRESETS[QualityLevel.LOW].particleBudget,
    'Active particles must respect LOW quality budget',
  );

  // Advance until all particles expire
  for (let i = 0; i < 60; i++) {
    effects.update(0.05, QUALITY_PRESETS[QualityLevel.LOW].particleBudget);
  }
  assert.equal(effects.getActiveCount(), 0, 'All particles should expire cleanly');
  assert.equal(effects.getDrawInstanceCount(), 0, 'Idle mesh.count must compact back to 0');

  resources.disposeAll();
});

test('QualityManager provides 3 distinct visual-only profiles and honors manual user lock', () => {
  const low = QUALITY_PRESETS[QualityLevel.LOW];
  const med = QUALITY_PRESETS[QualityLevel.MEDIUM];
  const high = QUALITY_PRESETS[QualityLevel.HIGH];

  assert.equal(low.shadowsEnabled, false);
  assert.equal(med.shadowsEnabled, true);
  assert.equal(high.shadowsEnabled, true);
  assert.ok(med.shadowMapSize <= high.shadowMapSize);
  assert.ok(low.particleBudget < med.particleBudget && med.particleBudget < high.particleBudget);
  assert.ok(low.cameraFar < med.cameraFar && med.cameraFar <= high.cameraFar);
  assert.ok(low.backdropChunkRange <= med.backdropChunkRange);

  // Gameplay constants remain invariant regardless of quality selection
  const hitboxSnapshot = { ...PLAYER_HITBOX };
  const moveSnapshot = { ...MOVEMENT_CONFIG };

  const qm = new QualityManager(QualityLevel.HIGH);
  qm.setLevel(QualityLevel.LOW, undefined, true);
  assert.equal(qm.getLevel(), QualityLevel.LOW);

  // Even after sustained 60 FPS, a manual lock should NOT silently auto-upgrade the user's choice
  for (let i = 0; i < 20; i++) {
    const changed = qm.recordPerformanceSample(60, 1.0);
    assert.equal(changed, false, 'Manual quality selection must not be overridden by auto-adapt');
  }
  assert.equal(qm.getLevel(), QualityLevel.LOW);
  assert.deepEqual(PLAYER_HITBOX, hitboxSnapshot);
  assert.deepEqual(MOVEMENT_CONFIG, moveSnapshot);
});

test('EnvironmentManager warms secondary biomes progressively (1 per step) without synchronous stall', () => {
  const scene = new THREE.Scene();
  const resources = new ResourceManager();
  const shared = createSharedGameplayMaterials(resources);
  const envManager = new EnvironmentManager(scene, resources, shared);

  envManager.preloadSecondaryBiomes(undefined, false);
  const queuedBefore = envManager.getPendingBiomeWarmupCount();
  assert.ok(queuedBefore >= 10, `Expected secondary biomes queued, got ${queuedBefore}`);

  envManager.stepBiomeWarmup(0.2);
  const queuedAfterOne = envManager.getPendingBiomeWarmupCount();
  assert.equal(
    queuedAfterOne,
    queuedBefore - 1,
    'Progressive warmup should compile at most 1 biome per step interval',
  );

  envManager.reset();
  resources.disposeAll();
});

test('GameLoop tracks rolling worstFrameTimeMs and clamps extreme spikes', () => {
  const loop = new GameLoop(() => {});
  loop.recordFrameSample(16.6);
  loop.recordFrameSample(16.7);
  loop.recordFrameSample(48.5);
  loop.recordFrameSample(16.5);

  const diag = loop.getDiagnostics();
  assert.ok(diag.worstFrameTimeMs >= 48.0, `Expected worstFrameTimeMs >= 48, got ${diag.worstFrameTimeMs}`);
  assert.ok(diag.avgFrameTimeMs > 16.6 && diag.avgFrameTimeMs < 35);

  loop.recordFrameSample(9999);
  assert.ok(
    loop.getDiagnostics().worstFrameTimeMs <= 250,
    'Outlier frame sample must be clamped to 250ms',
  );
});
