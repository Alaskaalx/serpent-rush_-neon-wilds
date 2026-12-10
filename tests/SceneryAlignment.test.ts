import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { COORDINATE_SYSTEM, getLaneX } from '../src/config/gameConfig';
import { ResourceManager } from '../src/core/ResourceManager';
import { EnvironmentRegistry } from '../src/environments/EnvironmentRegistry';
import { ALL_ENVIRONMENTS, ENVIRONMENT_THEMES } from '../src/environments/themes/environmentCatalog';
import {
  buildSegmentVisualGroup,
  createBiomeMaterialSet,
  createSolidCurvedWallGeometry,
} from '../src/environments/models/EnvironmentModels';
import { BiomeBackdropController } from '../src/environments/models/BiomeBackdrop';
import { DifficultyManager } from '../src/game/DifficultyManager';
import { TrackGenerator } from '../src/game/TrackGenerator';
import { sampleSegmentWorldPose, sampleTrackSurfaceState } from '../src/game/TrackPath';
import { WordCollectionManager } from '../src/progression/WordCollectionManager';
import { validateTrackVisualCollisionConsistency } from '../src/game/TrackValidation';

const VALLEY_FLOOR_Y = -16.5;

function createGenerator(seed = 2026): TrackGenerator {
  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);
  return new TrackGenerator(registry, seed, new WordCollectionManager());
}

test('SceneryAlignment 1: TrackGenerator snaps all curve angles to exact canonical 0.001 rad steps', () => {
  const gen = createGenerator(777);
  const diff = new DifficultyManager();
  let curvedCount = 0;

  for (let i = 0; i < 65; i++) {
    const seg = gen.generateNextSegment(diff.getProfile(i * 42));
    const angle = seg.path.curveAngleRad;
    const quantized = Math.round(angle * 1000) / 1000;
    assert.ok(
      Math.abs(angle - quantized) < 1e-9,
      `Segment ${i} has non-canonical curveAngleRad=${angle} (expected ${quantized})`,
    );
    if (Math.abs(angle) > 1e-4) curvedCount += 1;
  }

  assert.ok(curvedCount > 0, 'Expected at least one curved segment in 65 segments');
});

test('SceneryAlignment 2: consecutive segment deck rings align seamlessly in world space (< 1e-4 m)', () => {
  const gen = createGenerator(1234);
  const diff = new DifficultyManager();
  const segments = Array.from({ length: 24 }, (_, i) => gen.generateNextSegment(diff.getProfile(i * 42)));

  // Also run structural validator across generated segments
  const validation = validateTrackVisualCollisionConsistency(segments);
  assert.equal(
    validation.valid,
    true,
    `TrackValidation failed: ${validation.errors.join('; ')}`,
  );

  for (let i = 0; i < segments.length - 1; i++) {
    const curr = segments[i];
    const next = segments[i + 1];

    // Check TrackPath world pose continuity at exact boundary S
    const currExit = sampleSegmentWorldPose(curr.path, curr.path.length, 0, 0);
    const nextEntry = sampleSegmentWorldPose(next.path, 0, 0, 0);
    const posErr = Math.hypot(
      currExit.x - nextEntry.x,
      currExit.y - nextEntry.y,
      currExit.z - nextEntry.z,
    );
    assert.ok(posErr < 1e-4, `TrackPath seam gap between seg ${i} and ${i + 1}: ${posErr} m`);

    // Check left/right deck outer vertices match between segment N exit and segment N+1 entry
    const halfW = COORDINATE_SYSTEM.trackWidth / 2;
    const currExitLeft = sampleSegmentWorldPose(curr.path, curr.path.length, -halfW, 0);
    const nextEntryLeft = sampleSegmentWorldPose(next.path, 0, -halfW, 0);
    const leftErr = Math.hypot(currExitLeft.x - nextEntryLeft.x, currExitLeft.z - nextEntryLeft.z);
    assert.ok(leftErr < 1e-4, `Left edge seam gap between seg ${i} and ${i + 1}: ${leftErr} m`);

    const currExitRight = sampleSegmentWorldPose(curr.path, curr.path.length, halfW, 0);
    const nextEntryRight = sampleSegmentWorldPose(next.path, 0, halfW, 0);
    const rightErr = Math.hypot(currExitRight.x - nextEntryRight.x, currExitRight.z - nextEntryRight.z);
    assert.ok(rightErr < 1e-4, `Right edge seam gap between seg ${i} and ${i + 1}: ${rightErr} m`);
  }
});

test('SceneryAlignment 3: solid curved track deck has crisp vertical top normals and exact closed end caps', () => {
  const geo = createSolidCurvedWallGeometry(12, 0.8, 42, 0, 42, 0.0, 0.0, 0.14, 0, 10);
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  assert.ok(pos && norm, 'Geometry must contain position and normal attributes');
  assert.equal(geo.index, null, 'Curved solid deck must be non-indexed to prevent smeared 45° normals');

  let topVertices = 0;
  let verticalTopNormals = 0;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const ny = norm.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (Math.abs(y - 0.0) < 1e-4 && ny > 0.5) {
      topVertices += 1;
      if (Math.abs(ny - 1.0) < 1e-4) verticalTopNormals += 1;
    }
  }

  assert.ok(Math.abs(maxY - 0.0) < 1e-4, `Deck top must sit at y=0, got ${maxY}`);
  assert.ok(Math.abs(minY - -0.8) < 1e-4, `Deck bottom must sit at y=-0.8, got ${minY}`);
  assert.ok(topVertices > 0, 'Expected top face vertices');
  assert.equal(verticalTopNormals, topVertices, 'All top face vertices must have crisp (0, 1, 0) normals');
  geo.dispose();
});

test('SceneryAlignment 4: gateway arches, side piers, and all 20 biomes build grounded with zero NaN transforms', () => {
  const resources = new ResourceManager();
  const themeIds = Object.keys(ENVIRONMENT_THEMES) as Array<keyof typeof ENVIRONMENT_THEMES>;
  assert.equal(themeIds.length, 20);

  for (const themeId of themeIds) {
    const mats = createBiomeMaterialSet(themeId, resources);
    const built = buildSegmentVisualGroup(
      themeId,
      'ENTRADA',
      0.1,
      true, // includes transition gateway arch
      mats,
      resources,
    );

    built.group.updateMatrixWorld(true);
    let meshCount = 0;
    const anchoredPierFootprints = new Set<string>();
    const v = new THREE.Vector3();

    built.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        meshCount += 1;
        assert.equal(Number.isFinite(obj.position.x), true, `NaN x in ${themeId}`);
        assert.equal(Number.isFinite(obj.position.y), true, `NaN y in ${themeId}`);
        assert.equal(Number.isFinite(obj.position.z), true, `NaN z in ${themeId}`);
        const box = new THREE.Box3().setFromObject(obj);
        assert.equal(Number.isFinite(box.min.y), true, `Non-finite bbox in ${themeId}`);
        if (box.min.y <= VALLEY_FLOOR_Y) {
          const posAttr = obj.geometry.getAttribute('position');
          if (posAttr) {
            for (let vi = 0; vi < posAttr.count; vi++) {
              v.fromBufferAttribute(posAttr, vi).applyMatrix4(obj.matrixWorld);
              if (v.y <= VALLEY_FLOOR_Y) {
                // Bucket by 3m grid cell to count distinct pier bases even after static mesh merging
                anchoredPierFootprints.add(`${Math.round(v.x / 3)}_${Math.round(v.z / 3)}`);
              }
            }
          }
        }
      }
    });

    assert.ok(meshCount >= 5, `Theme ${themeId} should have valid segment meshes`);
    // At least 4 side piers + 2 gateway arch piers (6 distinct bases) must reach <= -16.5 (valleyFloor)
    assert.ok(
      anchoredPierFootprints.size >= 6,
      `Theme ${themeId} expected >= 6 distinct anchored pier bases reaching valleyFloor (${VALLEY_FLOOR_Y}), found ${anchoredPierFootprints.size}`,
    );
  }

  resources.disposeAll();
});

test('SceneryAlignment 5: elevated platforms and ramps align flush with floorY and physics surface sampling', () => {
  const gen = createGenerator(909);
  const diff = new DifficultyManager();
  const resources = new ResourceManager();

  const segments = Array.from({ length: 50 }, (_, i) => gen.generateNextSegment(diff.getProfile(300 + i * 42)));
  const segWithPlatform = segments.find((s) => Boolean(s.platform && s.platform.hasEntryRamp !== false));
  assert.ok(segWithPlatform && segWithPlatform.platform, 'Expected at least one platform segment with an entry ramp');

  const plat = segWithPlatform.platform!;
  const mats = createBiomeMaterialSet(segWithPlatform.themeId, resources);
  const built = buildSegmentVisualGroup(
    segWithPlatform.themeId,
    segWithPlatform.biomeStage,
    segWithPlatform.path.curveAngleRad,
    false,
    mats,
    resources,
    plat,
    segWithPlatform.tunnel,
  );
  built.group.updateMatrixWorld(true);

  const laneX = getLaneX(plat.supportedLanes[0]);
  const rampFootS = segWithPlatform.path.entryDistanceS + Math.max(0, plat.startLocalS - plat.rampLength);
  const rampMidS = segWithPlatform.path.entryDistanceS + Math.max(0, plat.startLocalS - plat.rampLength * 0.5);
  const deckMidS = segWithPlatform.path.entryDistanceS + (plat.startLocalS + plat.endLocalS) * 0.5;

  const entrySurface = sampleTrackSurfaceState([segWithPlatform], rampFootS, laneX);
  const rampMidSurface = sampleTrackSurfaceState([segWithPlatform], rampMidS, laneX);
  const midSurface = sampleTrackSurfaceState([segWithPlatform], deckMidS, laneX);

  assert.ok(
    Math.abs(entrySurface.floorY - COORDINATE_SYSTEM.floorHeight) <= 0.05,
    `Ramp foot must sit flush at floorY=${COORDINATE_SYSTEM.floorHeight}, got ${entrySurface.floorY}`,
  );
  assert.ok(
    rampMidSurface.onRamp && Math.abs(rampMidSurface.floorY - plat.deckHeight * 0.5) <= 0.15,
    `Ramp midpoint should climb smoothly to ~${(plat.deckHeight * 0.5).toFixed(2)}, got ${rampMidSurface.floorY}`,
  );
  assert.ok(
    Math.abs(midSurface.floorY - plat.deckHeight) <= 0.05,
    `Elevated deck must sit at deckHeight=${plat.deckHeight}, got ${midSurface.floorY}`,
  );

  resources.disposeAll();
});

test('SceneryAlignment 6: BiomeBackdrop anchors grounded landmarks into valleyFloor and never extrapolates past generated track', () => {
  const scene = new THREE.Scene();
  const resources = new ResourceManager();
  const backdrop = new BiomeBackdropController(scene, resources);
  const gen = createGenerator(3141);
  const diff = new DifficultyManager();
  const segments = Array.from({ length: 6 }, (_, i) => gen.generateNextSegment(diff.getProfile(i * 42)));
  const maxGeneratedS = segments[segments.length - 1].path.exitDistanceS;

  backdrop.update('ancient_forest', { x: 0, z: -10 }, 1.0, 0.016, segments, 10, 3);
  scene.updateMatrixWorld(true);

  // Inspect static chunks created inside vistaRoot
  let foundAnchoredLandmark = false;
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry instanceof THREE.BufferGeometry) {
      if (obj.renderOrder === -10) return; // sky dome
      const box = new THREE.Box3().setFromObject(obj);
      if (box.min.y <= VALLEY_FLOOR_Y) {
        foundAnchoredLandmark = true;
      }
    }
  });
  assert.equal(foundAnchoredLandmark, true, 'Expected grounded backdrop landmarks reaching <= valleyFloor (-16.5)');

  // Ensure vista chunks don't extrapolate past generated segments
  const internalChunks = (backdrop as unknown as { staticChunks: Map<number, { startS: number; endS: number }> })
    .staticChunks;
  for (const chunk of internalChunks.values()) {
    assert.ok(
      chunk.startS < maxGeneratedS,
      `Vista chunk [${chunk.startS}, ${chunk.endS}] extrapolated beyond maxGeneratedS=${maxGeneratedS}`,
    );
  }

  backdrop.reset();
  resources.disposeAll();
});
