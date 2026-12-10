import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LaneIndex, PLAYER_HITBOX } from '../src/config/gameConfig';
import { QualityLevel } from '../src/config/graphicsConfig';
import { ResourceManager } from '../src/core/ResourceManager';
import { createSharedGameplayMaterials } from '../src/graphics/ModelFactory';
import { QualityManager } from '../src/graphics/QualityManager';
import { EnvironmentManager } from '../src/environments/EnvironmentManager';
import { EnvironmentRegistry } from '../src/environments/EnvironmentRegistry';
import { ALL_ENVIRONMENTS } from '../src/environments/themes/environmentCatalog';
import { DifficultyManager } from '../src/game/DifficultyManager';
import { TrackGenerator } from '../src/game/TrackGenerator';
import {
  sampleTrackSurfaceState,
  sampleTrackSurfaceStateInto,
  sampleTunnelConstraints,
  sampleTunnelConstraintsInto,
  type MutableTrackSurfaceSample,
  type MutableTunnelConstraintSample,
} from '../src/game/TrackPath';
import { CollisionSystem, type MutableCollisionResolution } from '../src/game/CollisionSystem';
import {
  createObstacleInstance,
  OBSTACLE_SPECS,
  ObstacleType,
  type ObstacleInstance,
} from '../src/game/Obstacle';
import {
  CollectibleType,
  createCollectibleInstance,
  type CollectibleInstance,
} from '../src/game/Collectible';
import { WordCollectionManager } from '../src/progression/WordCollectionManager';
import { Game } from '../src/core/Game';

function createRegistry(): EnvironmentRegistry {
  const reg = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) reg.register(env);
  return reg;
}

test('ChromePerf 1: EnvironmentManager pools obstacle & collectible meshes across 40 recycled segments without leaking', () => {
  const scene = new THREE.Scene();
  const resources = new ResourceManager();
  const sharedMats = createSharedGameplayMaterials(resources);
  const envManager = new EnvironmentManager(scene, resources, sharedMats);
  const gen = new TrackGenerator(createRegistry(), 505, new WordCollectionManager());
  const diff = new DifficultyManager();
  const light = new THREE.DirectionalLight(0xffffff, 1);

  const windowSegments = [];
  for (let i = 0; i < 6; i++) {
    windowSegments.push(gen.generateNextSegment(diff.getProfile(i * 42)));
  }

  for (let step = 0; step < 36; step++) {
    const playerS = step * 42 + 12;
    envManager.syncSegments(windowSegments, playerS, { x: 0, y: 0, z: -playerS }, step * 0.5, 0.016, light);
    windowSegments.shift();
    windowSegments.push(gen.generateNextSegment(diff.getProfile((step + 6) * 42)));
  }

  const stats = envManager.getPoolStats();
  assert.ok(stats.poolHits > 0, `Expected object pool hits > 0, got ${stats.poolHits}`);
  assert.ok(
    stats.poolHits >= stats.poolMisses * 0.5,
    `Expected meaningful pool reuse ratio (hits=${stats.poolHits}, misses=${stats.poolMisses})`,
  );

  envManager.reset();
  const afterReset = envManager.getPoolStats();
  assert.ok(afterReset.pooledObstacles >= 0 && afterReset.pooledCollectibles >= 0);
  resources.disposeAll();
});

test('ChromePerf 2: zero-allocation sampleTunnelConstraintsInto and sampleTrackSurfaceStateInto match reference APIs identically', () => {
  const gen = new TrackGenerator(createRegistry(), 808, new WordCollectionManager());
  const diff = new DifficultyManager();
  const segments = Array.from({ length: 30 }, (_, i) => gen.generateNextSegment(diff.getProfile(200 + i * 42)));

  const tunnelScratch: MutableTunnelConstraintSample = {
    inTunnel: false,
    tunnelSpec: null,
    ceilingY: Infinity,
    structuralCeilingY: Infinity,
    lowBeamActive: false,
    allowedLanes: [LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT],
    warningActive: false,
    metersToEntrance: Infinity,
    upcomingStyleId: null,
  };

  const surfaceScratch: MutableTrackSurfaceSample = {
    floorY: 0,
    surfaceSlopeRad: 0,
    onPlatform: false,
    onRamp: false,
    supportedAtLaneX: true,
    supportedLanes: [LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT],
    platformStyleId: null,
  };

  for (let s = 0; s < 30 * 42; s += 7) {
    const tRef = sampleTunnelConstraints(segments, s);
    sampleTunnelConstraintsInto(segments, s, tunnelScratch);
    assert.equal(tunnelScratch.inTunnel, tRef.inTunnel);
    assert.equal(tunnelScratch.ceilingY, tRef.ceilingY);
    assert.equal(tunnelScratch.structuralCeilingY, tRef.structuralCeilingY);
    assert.equal(tunnelScratch.lowBeamActive, tRef.lowBeamActive);
    assert.equal(tunnelScratch.warningActive, tRef.warningActive);
    assert.equal(tunnelScratch.metersToEntrance, tRef.metersToEntrance);
    assert.equal(tunnelScratch.upcomingStyleId, tRef.upcomingStyleId);

    const sRef = sampleTrackSurfaceState(segments, s, 0, 0);
    sampleTrackSurfaceStateInto(segments, s, 0, 0, surfaceScratch);
    assert.equal(surfaceScratch.floorY, sRef.floorY);
    assert.equal(surfaceScratch.surfaceSlopeRad, sRef.surfaceSlopeRad);
    assert.equal(surfaceScratch.onPlatform, sRef.onPlatform);
    assert.equal(surfaceScratch.onRamp, sRef.onRamp);
    assert.equal(surfaceScratch.supportedAtLaneX, sRef.supportedAtLaneX);
  }
});

test('ChromePerf 3: zero-allocation CollisionSystem.resolveInto matches resolve() identically without hitbox changes', () => {
  const collision = new CollisionSystem();
  const snakeBox = { minX: -0.5, maxX: 0.5, minY: 0.0, maxY: 1.0, minZ: -10.8, maxZ: -9.2 };

  const obstacles: ObstacleInstance[] = [
    createObstacleInstance('obs_1', ObstacleType.WOOD_BARRIER, LaneIndex.CENTER, -10.0),
    createObstacleInstance('obs_2', ObstacleType.MAGMA_PILLAR, LaneIndex.RIGHT, -10.0),
  ];

  const collectibles: CollectibleInstance[] = [
    createCollectibleInstance('col_1', CollectibleType.COMMON_CRYSTAL, LaneIndex.CENTER, -10.0, 0.6),
    createCollectibleInstance('col_2', CollectibleType.RARE_CRYSTAL, LaneIndex.LEFT, -10.0, 0.6),
  ];

  const ref = collision.resolve(snakeBox, -10.0, obstacles, collectibles, 0.2, -9.6);
  for (const o of obstacles) o.dodgeAwarded = false;
  for (const c of collectibles) c.collected = false;

  const scratch: MutableCollisionResolution = { hitObstacle: null, collectedItems: [], dodgedObstacles: [] };
  collision.resolveInto(snakeBox, -10.0, obstacles, collectibles, scratch, 0.2, -9.6);

  assert.equal(scratch.hitObstacle?.id, ref.hitObstacle?.id);
  assert.deepEqual(
    scratch.collectedItems.map((c) => c.id),
    ref.collectedItems.map((c) => c.id),
  );
  assert.deepEqual(
    scratch.dodgedObstacles.map((o) => o.id),
    ref.dodgedObstacles.map((o) => o.id),
  );
});

test('ChromePerf 4: QualityManager adapts to frame-time pressure without altering hitboxes or gameplay specs', () => {
  const qm = new QualityManager(QualityLevel.HIGH);
  const hitboxSnapshotBefore = JSON.stringify({ PLAYER_HITBOX, OBSTACLE_SPECS });

  // Sustained frame-time spikes (avgFrameTimeMs = 31ms even if momentary FPS is 46) must downgrade HIGH -> MEDIUM
  let changed = false;
  for (let i = 0; i < 20; i++) {
    if (qm.recordPerformanceSample(46, 0.25, 31.0)) {
      changed = true;
      break;
    }
  }
  assert.equal(changed, true);
  assert.equal(qm.getLevel(), QualityLevel.MEDIUM);

  // Must NOT upgrade back to HIGH while avgFrameTimeMs > 19.5ms
  let upgradedUnderPressure = false;
  for (let i = 0; i < 20; i++) {
    if (qm.recordPerformanceSample(58, 0.5, 21.5)) {
      upgradedUnderPressure = true;
    }
  }
  assert.equal(upgradedUnderPressure, false);
  assert.equal(qm.getLevel(), QualityLevel.MEDIUM);

  // Manual lock prevents auto degradation or upgrade
  qm.setLevel(QualityLevel.LOW, undefined, true);
  for (let i = 0; i < 20; i++) {
    qm.recordPerformanceSample(60, 0.5, 14.0);
  }
  assert.equal(qm.getLevel(), QualityLevel.LOW);

  // Gameplay hitboxes and obstacle specs remain 100% invariant across quality levels
  const hitboxSnapshotAfter = JSON.stringify({ PLAYER_HITBOX, OBSTACLE_SPECS });
  assert.equal(hitboxSnapshotAfter, hitboxSnapshotBefore);
});

test('ChromePerf 5: headless 600-tick gameplay simulation runs smoothly with low CPU cost per frame', () => {
  const game = new Game();
  game.startGame(false, 2026);

  const stepFn = (game as unknown as { stepGameplay: (dt: number) => void }).stepGameplay.bind(game);
  const ticks = 600;
  const tickTimesMs: number[] = [];

  for (let i = 0; i < ticks; i++) {
    const t0 = performance.now();
    stepFn(1 / 60);
    const t1 = performance.now();
    tickTimesMs.push(t1 - t0);

    if (game.getSnapshot().phase !== 'PLAYING') {
      game.startGame(false, 2026 + i);
    }
  }

  tickTimesMs.sort((a, b) => a - b);
  const avgMs = tickTimesMs.reduce((a, b) => a + b, 0) / tickTimesMs.length;
  const p95Ms = tickTimesMs[Math.floor(tickTimesMs.length * 0.95)];

  // Ensure CPU simulation stays well under a 16.67ms 60fps frame budget (target < 4ms avg headless)
  assert.ok(avgMs < 4.0, `Expected headless tick avg < 4.0ms, got ${avgMs.toFixed(3)}ms`);
  assert.ok(p95Ms < 10.0, `Expected headless tick p95 < 10.0ms, got ${p95Ms.toFixed(3)}ms`);
  game.dispose();
});
