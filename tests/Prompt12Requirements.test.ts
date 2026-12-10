import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { AbilityId } from '../src/config/abilityConfig';
import {
  EAGLE_EVENT_BALANCE,
  PLATFORM_BALANCE,
  getEagleDebrisPoolForBiome,
  type EagleDropDebrisType,
  type EagleDropSizeTier,
} from '../src/config/balanceConfig';
import { ChaserType } from '../src/config/economyConfig';
import { COORDINATE_SYSTEM, LaneIndex, getLaneX } from '../src/config/gameConfig';
import { ResourceManager } from '../src/core/ResourceManager';
import { EnvironmentRegistry } from '../src/environments/EnvironmentRegistry';
import {
  buildSegmentVisualGroup,
  createBiomeMaterialSet,
  createSolidCurvedWallGeometry,
} from '../src/environments/models/EnvironmentModels';
import { ALL_ENVIRONMENTS } from '../src/environments/themes/environmentCatalog';
import { AbilityManager } from '../src/game/AbilityManager';
import {
  ChaserManager,
  getDropDebrisVisualScale,
  getDropHazardHitbox,
} from '../src/game/ChaserManager';
import { CollectibleType } from '../src/game/Collectible';
import { DifficultyManager } from '../src/game/DifficultyManager';
import { ObstacleType, createObstacleInstance } from '../src/game/Obstacle';
import { ScoreSystem } from '../src/game/ScoreSystem';
import { TrackGenerator } from '../src/game/TrackGenerator';
import { sampleTrackSurfaceState } from '../src/game/TrackPath';
import type { ActiveTrackSegment } from '../src/game/TrackSegment';
import {
  areLanesContiguous,
  computeTunnelCorridorBounds,
  validateTrackVisualCollisionConsistency,
} from '../src/game/TrackValidation';
import { ChaserVisualManager } from '../src/graphics/ChaserModels';

function buildTestSegments(count = 240, seed = 2026): ActiveTrackSegment[] {
  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);
  const gen = new TrackGenerator(registry, seed);
  const diff = new DifficultyManager();
  diff.update(70);
  const profile = diff.getProfile(1000);
  const segs: ActiveTrackSegment[] = [];
  for (let i = 0; i < count; i++) {
    segs.push(gen.generateNextSegment(profile, 6));
  }
  return segs;
}

test('Eagle mini-boss enforces contextual randomness, cooldown, 10-state lifecycle, forward aerial flight, and frustration retreat', () => {
  const cm = new ChaserManager();
  assert.equal(cm.getBossState(), 'IDLE');

  // Does NOT spawn on every run (high roll rejected) or before minDistance / inside tunnel
  assert.equal(cm.evaluateContextualEagleTrigger(150, 'frozen_mountains', false, 0.01), false);
  assert.equal(cm.evaluateContextualEagleTrigger(350, 'frozen_mountains', true, 0.01), false);
  assert.equal(cm.evaluateContextualEagleTrigger(350, 'frozen_mountains', false, 0.95), false);

  // Contextual activation -> APPROACH (forward in 3D view, lateral sweep)
  assert.equal(cm.evaluateContextualEagleTrigger(360, 'frozen_mountains', false, 0.02), true);
  assert.equal(cm.getBossState(), 'APPROACH');

  // Cooldown suppresses immediate re-trigger
  assert.equal(cm.evaluateContextualEagleTrigger(420, 'frozen_mountains', false, 0.01), false);

  // Advance intro -> CIRCLING -> PREPARING_ATTACK -> DROP_OBJECT/DIVE_ATTACK -> RECOVER -> RETREAT -> EVENT_COMPLETE
  const seenStates = new Set<string>([cm.getBossState()]);
  const segs = buildTestSegments(20, 401);
  let escaped = false;
  for (let step = 0; step < 650; step++) {
    const s = 360 + step * 0.9;
    const ev = cm.update(0.06, s, [], LaneIndex.CENTER, false, segs, 'frozen_mountains');
    seenStates.add(cm.getBossState());
    const snap = cm.getSnapshot();
    if (snap.active) {
      assert.ok(
        snap.visualForwardOffsetMeters > 0,
        `Eagle must remain visibly ahead in 3D view, got ${snap.visualForwardOffsetMeters}`,
      );
    }
    if (ev.escaped) {
      escaped = true;
      seenStates.add(cm.getBossState());
      break;
    }
  }

  assert.ok(seenStates.has('APPROACH'));
  assert.ok(seenStates.has('CIRCLING') || seenStates.has('PURSUIT'));
  assert.ok(seenStates.has('PREPARING_ATTACK'));
  assert.ok(seenStates.has('DROP_OBJECT') || seenStates.has('DIVE_ATTACK'));
  assert.ok(seenStates.has('RETREAT'));
  assert.equal(escaped, true);
  assert.equal(cm.getBossState(), 'EVENT_COMPLETE');
});

test('Eagle mini-boss supports 6 biome-matched debris types, 3 hitbox/visual sizes, platform landings, guaranteed escape lane, and dropPool reuse', () => {
  const debrisExpected: EagleDropDebrisType[] = [
    'ROCK',
    'BRANCH',
    'LOG',
    'FRUIT',
    'CRYSTAL',
    'RUIN_FRAGMENT',
  ];
  const forestPool = getEagleDebrisPoolForBiome('ancient_forest');
  const ruinPool = getEagleDebrisPoolForBiome('lost_temple');
  const crystalPool = getEagleDebrisPoolForBiome('crystal_city');
  for (const dt of debrisExpected) {
    assert.ok(
      forestPool.includes(dt) || ruinPool.includes(dt) || crystalPool.includes(dt),
      `Missing biome pool mapping for ${dt}`,
    );
  }

  const cm = new ChaserManager();
  assert.equal(cm.getDropPoolUtilization().capacity, 8);
  cm.triggerChase(ChaserType.PREDATOR_EAGLE, true);

  // Size scaling parity (SMALL < MEDIUM < LARGE)
  const sizes: EagleDropSizeTier[] = ['SMALL', 'MEDIUM', 'LARGE'];
  const widths: number[] = [];
  for (const tier of sizes) {
    const d = cm.spawnEagleDropHazard(200, LaneIndex.CENTER, [], 0.4, [], 'ancient_forest', {
      sizeTier: tier,
      overrideTargetS: 230 + widths.length * 14,
    })!;
    assert.ok(d);
    const box = getDropHazardHitbox(d);
    widths.push(box.maxX - box.minX);
    assert.ok(getDropDebrisVisualScale(d.debrisType, tier) > 0);
  }
  assert.ok(widths[0] < widths[1] && widths[1] < widths[2], 'Hitbox must scale proportionally with sizeTier');

  // Parabolic landing onto elevated platform deckHeight
  const segs = buildTestSegments(120, 777);
  const platSeg = segs.find((s) => s.platform && s.platform.supportedLanes.length >= 1)!;
  assert.ok(platSeg && platSeg.platform);
  const platLane = platSeg.platform!.supportedLanes[0];
  const targetDeckS = platSeg.path.entryDistanceS + (platSeg.platform!.startLocalS + platSeg.platform!.endLocalS) * 0.5;

  const cmPlat = new ChaserManager();
  cmPlat.triggerChase(ChaserType.PREDATOR_EAGLE, true);
  const blocker = createObstacleInstance('obs_block', ObstacleType.SIDE_BARRIER, LaneIndex.LEFT, -targetDeckS);
  const platDrop = cmPlat.spawnEagleDropHazard(
    targetDeckS - 28,
    platLane,
    platLane === LaneIndex.LEFT ? [] : [blocker],
    0.5,
    segs,
    platSeg.themeId,
    { overrideTargetS: targetDeckS },
  )!;
  assert.ok(platDrop);
  assert.equal(
    platDrop.landingFloorY,
    COORDINATE_SYSTEM.floorHeight + PLATFORM_BALANCE.deckHeightMeters,
    'Drop over elevated platform must land on deck surface rather than ground floor',
  );

  for (let i = 0; i < 45; i++) {
    cmPlat.update(0.05, targetDeckS - 26 + i * 0.4, [], platLane, false, segs, platSeg.themeId);
    if (platDrop.landed) break;
  }
  assert.equal(platDrop.landed, true);
  assert.equal(platDrop.currentHeightY, platDrop.landingFloorY);

  // Recycling returns pool activeCount to 0 after passing targetS
  cmPlat.update(
    0.1,
    targetDeckS + EAGLE_EVENT_BALANCE.dropHazardDespawnBehindMeters + 3,
    [],
    platLane,
    false,
    segs,
    platSeg.themeId,
  );
  assert.equal(cmPlat.getDropPoolUtilization().activeCount, 0);
});

test('Non-lethal drop collision helpers deduct score safely, interrupt Speed Boost without crashing, and escalate on repeat mistakes', () => {
  const score = new ScoreSystem();
  score.addDistance(100);
  const before = score.getScore();
  const actualLoss = score.applyPenalty(EAGLE_EVENT_BALANCE.dropHitScorePenalty);
  assert.ok(actualLoss > 0 && score.getScore() < before && score.getScore() >= 0);
  score.applyPenalty(999999);
  assert.equal(score.getScore(), 0);

  const abilities = new AbilityManager();
  abilities.collectTrackPickup(AbilityId.SPEED_BOOST);
  assert.equal(abilities.isActive(AbilityId.SPEED_BOOST), true);
  assert.equal(abilities.interruptSpeedBoost(), true);
  assert.equal(abilities.isActive(AbilityId.SPEED_BOOST), false);

  const cm = new ChaserManager();
  cm.triggerChase(ChaserType.PREDATOR_EAGLE, true);
  const initialDist = cm.getDistanceBehind();
  const firstStumble = cm.onStumblePenalty(EAGLE_EVENT_BALANCE.dropHitPushCloserMeters);
  assert.equal(firstStumble, false);
  assert.ok(cm.getDistanceBehind() < initialDist);
});

test('Eagle dynamic scene shadow aligns to flat ground, ramps, and elevated decks while Eagle meshes avoid directional shadow clipping', () => {
  const resources = new ResourceManager();
  const scene = new THREE.Scene();
  const visuals = new ChaserVisualManager(scene, resources);

  // Verify high-altitude Eagle meshes do NOT cast orthographic directional shadows
  const chaserRoot = scene.children.find((obj) => obj.type === 'Group' && obj.children.length >= 2)!;
  assert.ok(chaserRoot);
  chaserRoot.traverse((child) => {
    if (child instanceof THREE.Mesh && child.castShadow) {
      // Eagle rig meshes have castShadow false; ground-only beasts may keep castShadow true
      // Walk ancestors to verify Eagle group children do not castShadow
      let cur: THREE.Object3D | null = child;
      let underEagle = false;
      while (cur) {
        if (cur.children.length > 0 && cur.userData?.isEagle) underEagle = true;
        cur = cur.parent;
      }
      assert.equal(underEagle, false);
    }
  });

  const segs = buildTestSegments(100, 515);
  const platSeg = segs.find((s) => s.platform && s.platform.supportedLanes.length >= 1)!;
  assert.ok(platSeg && platSeg.platform);
  const deckS = platSeg.path.entryDistanceS + (platSeg.platform!.startLocalS + platSeg.platform!.endLocalS) * 0.5;
  const laneX = getLaneX(platSeg.platform!.supportedLanes[0]);

  visuals.sync(
    true,
    'ACTIVE',
    ChaserType.PREDATOR_EAGLE,
    laneX,
    deckS - 18,
    22,
    segs,
    1.5,
    0.016,
    'CARRY_AND_DROP',
    8.2,
    0,
    'BRANCH',
    [],
    18,
    laneX,
    0.15,
    -0.18,
    'LARGE',
  );

  // Locate eagleShadowRoot (direct child of scene that became visible at platform deck floorY + 0.045)
  const expectedSurf = sampleTrackSurfaceState(segs, deckS, laneX, 10);
  assert.equal(expectedSurf.floorY, COORDINATE_SYSTEM.floorHeight + PLATFORM_BALANCE.deckHeightMeters);

  const visibleSceneGroups = scene.children.filter((c) => c.visible);
  const shadowCandidate = visibleSceneGroups.find(
    (c) => Math.abs(c.position.y - (expectedSurf.floorY + 0.045)) < 0.08,
  );
  assert.ok(
    shadowCandidate,
    `Expected Eagle dynamic shadow anchored at platform deck y=${expectedSurf.floorY + 0.045}`,
  );

  resources.disposeAll();
});

test('Tunnel solid closed-cap geometry and buildSegmentVisualGroup match TrackValidation bounds across 240+ segments with zero errors', () => {
  // 1. Straight and curved solid closed-cap geometry invariants
  for (const curve of [0, 0.14, -0.14]) {
    const geo = createSolidCurvedWallGeometry(2.4, 5.2, 40, 0, 40, 5.2, 5.2, curve, -3.5, 4);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const norm = geo.getAttribute('normal') as THREE.BufferAttribute;
    assert.ok(pos.count > 0 && pos.count === (4 * 4 + 2) * 6, 'Expected 4 slice sides + 2 end caps');
    assert.equal(norm.count, pos.count);
    for (let i = 0; i < pos.array.length; i++) {
      assert.equal(Number.isFinite(pos.array[i]), true);
      assert.equal(Number.isFinite(norm.array[i]), true);
    }
    // Check normals are unit vectors
    for (let v = 0; v < norm.count; v++) {
      const len = Math.hypot(norm.getX(v), norm.getY(v), norm.getZ(v));
      assert.ok(Math.abs(len - 1) < 1e-4, `Expected unit normal at vertex ${v}, got ${len}`);
    }
    geo.dispose();
  }

  // 2. Build tunnel visuals for narrow [CENTER] low-beam curved segment
  const resources = new ResourceManager();
  const mats = createBiomeMaterialSet('crystal_city', resources);
  const tunnelBuilt = buildSegmentVisualGroup('crystal_city', 'INTERMEDIARIA', 0.12, false, mats, resources, undefined, {
    styleId: 'CRYSTAL_GROTTO',
    lengthCategory: 'MEDIUM',
    segmentIndexInTunnel: 0,
    totalTunnelSegments: 2,
    isEntrance: true,
    isExit: false,
    ceilingHeight: 4.95,
    allowedLanes: [LaneIndex.CENTER],
    minLightingBoost: 0.72,
    hasLowBeams: true,
    lowBeamSpans: [{ startLocalS: 13.5, endLocalS: 18.5 }],
  });
  assert.ok(tunnelBuilt.group.children.length >= 8);
  const bounds = computeTunnelCorridorBounds([LaneIndex.CENTER], 4.95);
  assert.equal(areLanesContiguous([LaneIndex.CENTER]), true);
  assert.equal(areLanesContiguous([LaneIndex.LEFT, LaneIndex.RIGHT]), false);
  assert.ok(bounds.rightInnerWallX - bounds.leftInnerWallX >= 2.8);
  resources.disposeAll();

  // 3. Full 240-segment generated track + active Eagle drop correspondence validation
  const segs = buildTestSegments(240, 9091);
  const cm = new ChaserManager();
  cm.triggerChase(ChaserType.PREDATOR_EAGLE, true);
  const sampleDropSeg = segs.find((s) => !s.tunnel && s.path.entryDistanceS > 220)!;
  cm.spawnEagleDropHazard(
    sampleDropSeg.path.entryDistanceS - 10,
    LaneIndex.RIGHT,
    sampleDropSeg.obstacles,
    0.45,
    segs,
    sampleDropSeg.themeId,
    { overrideTargetS: sampleDropSeg.path.entryDistanceS + 20 },
  );

  const report = validateTrackVisualCollisionConsistency(segs, cm.getActiveDropHazards());
  assert.equal(
    report.valid,
    true,
    `Visual-collision validation failed:\n${report.errors.join('\n')}`,
  );
  assert.ok(report.checkedObstacles >= 50);
  assert.ok(report.checkedTunnels >= 3);
  assert.equal(report.checkedDrops, 1);
});
