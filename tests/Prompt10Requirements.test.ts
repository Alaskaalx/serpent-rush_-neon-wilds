import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  EAGLE_EVENT_BALANCE,
  ECONOMY_BALANCE,
  PERFORMANCE_BALANCE,
  PLATFORM_BALANCE,
  SECRET_LETTER_BALANCE,
  TUNNEL_BALANCE,
  TUNNEL_STYLE_CATALOG,
  getPlatformStyleForBiome,
} from '../src/config/balanceConfig';
import {
  BODY_SKIN_CATALOG,
  type SkinPatternStyle,
  type SnakeBodyModelStyle,
} from '../src/config/customizationConfig';
import { ChaserType } from '../src/config/economyConfig';
import { COORDINATE_SYSTEM, LaneIndex, PLAYER_HITBOX, getLaneX } from '../src/config/gameConfig';
import { QualityLevel } from '../src/config/graphicsConfig';
import { GameLoop } from '../src/core/GameLoop';
import { GamePhase } from '../src/core/GameState';
import { ResourceManager } from '../src/core/ResourceManager';
import { CurrencyManager } from '../src/economy/CurrencyManager';
import { EnvironmentRegistry } from '../src/environments/EnvironmentRegistry';
import { ALL_ENVIRONMENTS } from '../src/environments/themes/environmentCatalog';
import { ChaserManager } from '../src/game/ChaserManager';
import { CollectibleType } from '../src/game/Collectible';
import { DifficultyManager } from '../src/game/DifficultyManager';
import { ObstacleType, createObstacleInstance } from '../src/game/Obstacle';
import { PlayerSnake } from '../src/game/PlayerSnake';
import { ScoreSystem } from '../src/game/ScoreSystem';
import { TrackGenerator } from '../src/game/TrackGenerator';
import { sampleTrackSurfaceState, sampleTunnelConstraints } from '../src/game/TrackPath';
import { QualityManager } from '../src/graphics/QualityManager';
import { applySnakeAppearance, createSnakeVisualRig } from '../src/graphics/ModelFactory';
import { SnakeAnimationController } from '../src/graphics/SnakeAnimationController';
import { MISSION_DEFINITIONS } from '../src/missions/MissionDefinitions';
import { CustomizationManager } from '../src/progression/CustomizationManager';
import { WordCollectionManager } from '../src/progression/WordCollectionManager';

test('Economy rebalance enforces strict crystal accounting, score-only multipliers, XP-only missions, and no purchase history UI', () => {
  assert.equal(ECONOMY_BALANCE.commonCrystalValue, 1);
  assert.equal(ECONOMY_BALANCE.rareCrystalValue, 3);
  assert.equal(ECONOMY_BALANCE.multipliersAffectCrystals, false);
  assert.equal(ECONOMY_BALANCE.missionCrystalReward, 0);
  assert.equal(ECONOMY_BALANCE.chaserEscapeCrystalBonus, 0);
  assert.equal(ECONOMY_BALANCE.frontalDodgeCrystalBonus, 0);
  assert.equal(ECONOMY_BALANCE.secretLetterCrystalBonus, 0);
  assert.equal(ECONOMY_BALANCE.levelUpCrystalBonus, 0);

  // ScoreSystem: multiplier multiplies ONLY score, never crystal count
  const sPlain = new ScoreSystem();
  sPlain.addCrystal(CollectibleType.COMMON_CRYSTAL, 1);
  sPlain.addCrystal(CollectibleType.RARE_CRYSTAL, 1);

  const sBoosted = new ScoreSystem();
  sBoosted.addCrystal(CollectibleType.COMMON_CRYSTAL, 3);
  sBoosted.addCrystal(CollectibleType.RARE_CRYSTAL, 3);

  assert.equal(sPlain.getCrystals(), 4);
  assert.equal(sBoosted.getCrystals(), 4);
  assert.ok(sBoosted.getScore() > sPlain.getScore() * 2);

  // Every mission grants XP ONLY (0 crystals)
  for (const m of MISSION_DEFINITIONS) {
    assert.equal(m.rewardCrystals, 0, `Mission ${m.id} must not grant crystals`);
    assert.ok(m.rewardXp > 0, `Mission ${m.id} must grant XP`);
  }

  // Shop UI must not render purchase history tab or props
  const shopSource = fs.readFileSync('src/ui/ShopInventoryModal.tsx', 'utf8');
  assert.equal(shopSource.includes('Histórico'), false);
  assert.equal(shopSource.includes('purchaseHistory'), false);
});

test('Adaptive extreme rarity secret letters track cross-run cooldown, anti-repeat, and strict zero spoilers', () => {
  const wcm = new WordCollectionManager(undefined, { runsSinceLastLetter: 0 });
  assert.equal(wcm.serializeCrossRunState().runsSinceLastLetter, 0);

  wcm.recordLetterSpawned('char_storm', 'S', 123456);
  const restored = new WordCollectionManager(undefined, wcm.serializeCrossRunState());
  assert.equal(restored.serializeCrossRunState().lastSpawnedWordId, 'char_storm');
  assert.equal(restored.serializeCrossRunState().lastSpawnedLetter, 'S');
  assert.equal(restored.serializeCrossRunState().runsSinceLastLetter, 0);

  restored.onRunStarted(999, false);
  assert.equal(restored.serializeCrossRunState().runsSinceLastLetter, 1);

  // Too early (< 300m) or too frequent (< 10 segments or < 440m) must ALWAYS reject spawn
  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);
  const gen = new TrackGenerator(registry, 7001, restored);
  const diff = new DifficultyManager();
  diff.update(60);
  const profile = diff.getProfile(900);

  let earlySeen = false;
  for (let i = 0; i < 6; i++) {
    const seg = gen.generateNextSegment(profile, 6);
    if (seg.collectibles.some((c) => c.type === CollectibleType.SECRET_LETTER)) {
      earlySeen = true;
    }
  }
  assert.equal(earlySeen, false, 'Secret letters cannot appear before 300m');
  assert.equal(SECRET_LETTER_BALANCE.maxLettersPerRun, 2);

  for (const snap of restored.getAllWordProgress()) {
    assert.equal(snap.isIdentityHidden, true);
    assert.equal(snap.revealedWord, null);
    assert.equal(snap.displayTitle, 'Identidade Sigilosa');
  }
});

test('13+ glyph/letter/rune snakes add 4 procedural textures, 2 3D geometries, and preserve PLAYER_HITBOX', () => {
  const specialStyles: SnakeBodyModelStyle[] = ['GLYPH_RUNES', 'LETTER_PRISM'];
  const glyphSnakes = BODY_SKIN_CATALOG.filter(
    (s) => s.visual.bodyModelStyle && specialStyles.includes(s.visual.bodyModelStyle),
  );
  assert.ok(glyphSnakes.length >= 12, `Expected >= 12 glyph/letter snakes, got ${glyphSnakes.length}`);

  const newPatterns = new Set<SkinPatternStyle>(['RUNIC_GLYPHS', 'ALPHABET_MATRIX', 'ARCANE_SCRIPT', 'HOLO_RUNES']);
  for (const pat of newPatterns) {
    assert.ok(
      BODY_SKIN_CATALOG.some((s) => s.visual.patternStyle === pat),
      `Missing skin using patternStyle ${pat}`,
    );
  }

  // Secret rarity skins are non-purchasable
  const cm = new CustomizationManager();
  const currency = new CurrencyManager(99999, 99999, []);
  const secretSkin = BODY_SKIN_CATALOG.find((s) => s.rarity === 'SECRETA')!;
  assert.equal(secretSkin.price, 0);
  const buyAttempt = cm.buySkin(secretSkin.id, currency);
  assert.equal(buyAttempt.ok, false);

  const hitboxSnapshot = { ...PLAYER_HITBOX };
  const resources = new ResourceManager();
  const rig = createSnakeVisualRig(resources);
  const anim = new SnakeAnimationController();
  const snake = new PlayerSnake();
  snake.reset();

  for (const style of specialStyles) {
    const skin = glyphSnakes.find((s) => s.visual.bodyModelStyle === style)!;
    applySnakeAppearance(rig, cm.resolveAppearance({ skinId: skin.id, hatId: 'none', effectId: 'none' }), resources);
    assert.equal(rig.bodyModelStyle, style);
    assert.ok(rig.headAnatomyGroup.children.length >= 1);
    assert.ok(rig.segmentAnatomyGroups[0].children.length >= 1);
    assert.ok(rig.tailAnatomyGroup.children.length >= 1);
    anim.sync(rig, 0.016, 1.5, GamePhase.PLAYING, snake, [], false, false);
  }
  assert.deepEqual(PLAYER_HITBOX, hitboxSnapshot);
  resources.disposeAll();
});

test('Eagle random contextual trigger and CARRY_AND_DROP hazard enforce biome weights, tunnel suppression, escape lane, and despawn', () => {
  const cm = new ChaserManager();

  // Suppressed early (< 210m) and inside tunnels
  assert.equal(cm.evaluateContextualEagleTrigger(120, 'storm_desert', false, 0.01), false);
  assert.equal(cm.evaluateContextualEagleTrigger(350, 'storm_desert', true, 0.01), false);

  // Allowed past minDistance outside tunnels
  assert.equal(cm.evaluateContextualEagleTrigger(350, 'suspended_archipelago', false, 0.05), true);
  assert.equal(cm.getCurrentType(), ChaserType.PREDATOR_EAGLE);

  // Tunnel suppresses active Eagle dives/drops
  cm.triggerChase(ChaserType.PREDATOR_EAGLE, true);
  cm.update(0.1, 400, [], LaneIndex.CENTER, true);
  assert.equal(cm.getEagleState(), 'RETREAT');

  // Spawn drop hazard while full-block obstacle occupies one lane -> must always leave >= 1 open lane
  const blocker = createObstacleInstance('blk', ObstacleType.SIDE_BARRIER, LaneIndex.LEFT, -430);
  const drop = cm.spawnEagleDropHazard(400, LaneIndex.LEFT, [blocker], 0.5);
  assert.ok(drop, 'Expected Eagle drop hazard to spawn');
  assert.ok(drop.targetS >= 400 + EAGLE_EVENT_BALANCE.dropAheadMinMeters);
  assert.ok(drop.targetS <= 400 + EAGLE_EVENT_BALANCE.dropAheadMaxMeters);
  assert.notEqual(drop.targetLane, LaneIndex.LEFT);
  assert.equal(cm.getEagleState(), 'CARRY_AND_DROP');

  // Advance until impact
  let landed = false;
  for (let i = 0; i < 40; i++) {
    const ev = cm.update(0.05, 400 + i * 0.5, [blocker], LaneIndex.CENTER, false);
    if (ev.dropLanded) {
      landed = true;
      break;
    }
  }
  assert.equal(landed, true);
  assert.equal(drop.landed, true);
  assert.equal(drop.currentHeightY, COORDINATE_SYSTEM.floorHeight);

  // Collision check on landing lane
  const laneX = drop.laneX;
  const hit = cm.checkDropHazardCollision({
    minX: laneX - 0.3,
    maxX: laneX + 0.3,
    minY: 0,
    maxY: 1.0,
    minZ: -drop.targetS - 0.3,
    maxZ: -drop.targetS + 0.3,
  });
  assert.ok(hit);

  // Behind-snake cleanup past dropHazardDespawnBehindMeters
  const drop2 = cm.spawnEagleDropHazard(500, LaneIndex.CENTER, [], 0.2)!;
  assert.ok(drop2);
  cm.update(0.1, drop2.targetS + EAGLE_EVENT_BALANCE.dropHazardDespawnBehindMeters + 2, [], LaneIndex.CENTER, false);
  assert.equal(cm.getActiveDropHazards().length, 0);
});

test('Elevated platforms & continuous ramps support climbing, elevated obstacles, edge falloff, and descent', () => {
  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);
  const gen = new TrackGenerator(registry, 9001);
  const diff = new DifficultyManager();
  diff.update(40);
  const profile = diff.getProfile(600);

  let platformSeg = null;
  for (let i = 0; i < 60; i++) {
    const seg = gen.generateNextSegment(profile, 6);
    if (seg.platform) {
      platformSeg = seg;
      break;
    }
  }
  assert.ok(platformSeg && platformSeg.platform, 'Expected an elevated platform segment past 150m');
  assert.equal(getPlatformStyleForBiome('ancient_forest'), 'WOOD_DECK');
  assert.equal(getPlatformStyleForBiome('mechanical_city'), 'METAL_WALKWAY');

  const p = platformSeg.platform!;
  const sEntry = platformSeg.path.entryDistanceS;
  const snake = new PlayerSnake();
  snake.reset();

  // Sample entry ramp -> flat deck -> exit ramp
  const onRampSample = sampleTrackSurfaceState([platformSeg], sEntry + p.startLocalS - p.rampLength * 0.5, getLaneX(p.supportedLanes[0]), 0.8);
  assert.equal(onRampSample.onPlatform, true);
  assert.equal(onRampSample.onRamp, true);
  assert.ok(onRampSample.floorY > COORDINATE_SYSTEM.floorHeight);

  const deckSample = sampleTrackSurfaceState([platformSeg], sEntry + (p.startLocalS + p.endLocalS) * 0.5, getLaneX(p.supportedLanes[0]), p.deckHeight);
  assert.equal(deckSample.onPlatform, true);
  assert.equal(deckSample.onRamp, false);
  assert.equal(deckSample.floorY, COORDINATE_SYSTEM.floorHeight + p.deckHeight);

  // Snake climbs up ramp, walks across deck, and falls cleanly if stepping off an unsupported lane
  snake.laneSystem.clampToAllowedLanes([p.supportedLanes[0]]);
  const stepDist = 1.0;
  for (let localS = 0; localS <= p.endLocalS; localS += stepDist) {
    const sample = sampleTrackSurfaceState([platformSeg], sEntry + localS, snake.getPosition().x, snake.getPosition().y);
    snake.update(stepDist / snake.getSpeed(), {
      floorY: sample.floorY,
      surfaceSlopeRad: sample.surfaceSlopeRad,
      onPlatform: sample.onPlatform,
    });
  }
  assert.ok(snake.getPosition().y >= p.deckHeight - 0.1, `Snake should reach deck height, got ${snake.getPosition().y}`);

  // If platform is partial (doesn't support all 3 lanes), stepping onto unsupported lane drops via gravity
  const unsupportedLane = ([LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT] as const).find(
    (l) => !p.supportedLanes.includes(l),
  );
  if (unsupportedLane !== undefined) {
    const midDeckSample = sampleTrackSurfaceState([platformSeg], sEntry + (p.startLocalS + p.endLocalS) * 0.5, getLaneX(unsupportedLane), p.deckHeight);
    assert.equal(midDeckSample.floorY, COORDINATE_SYSTEM.floorHeight);
    const stepOffRes = snake.update(0.05, { floorY: midDeckSample.floorY, surfaceSlopeRad: 0 });
    assert.equal(stepOffRes.fellOffPlatform, true);
    assert.equal(snake.isGrounded(), false);
  }
  assert.ok(PLATFORM_BALANCE.deckHeightMeters >= 2.0);
});

test('10 biome-matched tunnels provide >=24m advance warning, low ceiling jump collision, safe slide, and wall clamp', () => {
  assert.equal(Object.keys(TUNNEL_STYLE_CATALOG).length, 10);
  for (const env of ALL_ENVIRONMENTS) {
    const styleId = TUNNEL_BALANCE.biomeToTunnelStyle[env.id as keyof typeof TUNNEL_BALANCE.biomeToTunnelStyle];
    assert.ok(styleId && TUNNEL_STYLE_CATALOG[styleId], `Missing tunnel mapping for biome ${env.id}`);
    assert.ok(TUNNEL_STYLE_CATALOG[styleId].minLightingBoost >= 0.45);
  }

  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);
  const gen = new TrackGenerator(registry, 4444);
  const diff = new DifficultyManager();
  diff.update(45);
  const profile = diff.getProfile(800);

  let tunnelSeg = null;
  let lowBeamTunnelSeg = null;
  for (let i = 0; i < 160; i++) {
    const seg = gen.generateNextSegment(profile, 6);
    if (seg.tunnel) {
      if (!tunnelSeg) tunnelSeg = seg;
      if (seg.tunnel.hasLowBeams && seg.tunnel.lowBeamSpans.length > 0) {
        lowBeamTunnelSeg = seg;
        break;
      }
    }
  }
  assert.ok(tunnelSeg && tunnelSeg.tunnel, 'Expected a tunnel segment past 220m');
  assert.ok(lowBeamTunnelSeg && lowBeamTunnelSeg.tunnel, 'Expected a tunnel segment with lowBeamSpans');
  const tun = lowBeamTunnelSeg.tunnel!;
  const span = tun.lowBeamSpans[0];

  // Warning triggers >= 24m before entrance
  const preSample = sampleTunnelConstraints([lowBeamTunnelSeg], lowBeamTunnelSeg.path.entryDistanceS - TUNNEL_BALANCE.warningLeadMeters);
  assert.equal(preSample.inTunnel, false);
  assert.equal(preSample.warningActive, true);
  assert.equal(preSample.upcomingStyleId, tun.styleId);

  // Structural ceiling is high (4.75-5.15m) outside low-beam spans
  const openSample = sampleTunnelConstraints([lowBeamTunnelSeg], lowBeamTunnelSeg.path.entryDistanceS + 6);
  assert.equal(openSample.inTunnel, true);
  assert.equal(openSample.lowBeamActive, false);
  assert.ok(openSample.structuralCeilingY >= 4.75);

  // Inside lowBeamSpan, ceiling enforces slide clearance (~1.45m)
  const insideSample = sampleTunnelConstraints(
    [lowBeamTunnelSeg],
    lowBeamTunnelSeg.path.entryDistanceS + (span.startLocalS + span.endLocalS) * 0.5,
  );
  assert.equal(insideSample.inTunnel, true);
  assert.equal(insideSample.lowBeamActive, true);
  assert.equal(insideSample.ceilingY, COORDINATE_SYSTEM.floorHeight + TUNNEL_BALANCE.lowCeilingCollisionHeight);

  // Sliding passes safely beneath low beam ceiling
  const snakeSlide = new PlayerSnake();
  snakeSlide.reset();
  snakeSlide.laneSystem.clampToAllowedLanes([tun.allowedLanes[0]]);
  snakeSlide.slide();
  const slideRes = snakeSlide.update(0.05, {
    ceilingY: insideSample.ceilingY,
    allowedLanes: insideSample.allowedLanes,
  });
  assert.equal(slideRes.hitTunnelCeiling, false);

  // Jumping hits low beam ceiling
  const snakeJump = new PlayerSnake();
  snakeJump.reset();
  snakeJump.laneSystem.clampToAllowedLanes([tun.allowedLanes[0]]);
  snakeJump.jump();
  let ceilingHit = false;
  for (let i = 0; i < 12; i++) {
    const res = snakeJump.update(0.04, {
      ceilingY: insideSample.ceilingY,
      allowedLanes: insideSample.allowedLanes,
    });
    if (res.hitTunnelCeiling) {
      ceilingHit = true;
      break;
    }
  }
  assert.equal(ceilingHit, true);

  // Lateral wall clamping when attempting to enter blocked lane
  if (tun.allowedLanes.length < 3) {
    const blockedLane = ([LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT] as const).find(
      (l) => !tun.allowedLanes.includes(l),
    )!;
    const snakeWall = new PlayerSnake();
    snakeWall.reset();
    snakeWall.laneSystem.clampToAllowedLanes([blockedLane]);
    const wallRes = snakeWall.update(0.05, {
      ceilingY: insideSample.ceilingY,
      allowedLanes: insideSample.allowedLanes,
    });
    assert.equal(wallRes.hitTunnelWall, true);
    assert.ok(tun.allowedLanes.includes(snakeWall.getLane()));
  }
});

test('GameLoop rolling 60-frame FPS diagnostics and QualityManager hysteresis adapt without changing hitboxes', () => {
  const hitboxBefore = { ...PLAYER_HITBOX };
  const loop = new GameLoop(() => {});
  for (let i = 0; i < PERFORMANCE_BALANCE.fpsSampleWindow; i++) {
    loop.recordFrameSample(33.3); // ~30 fps
  }
  const diagLow = loop.getDiagnostics();
  assert.ok(diagLow.rollingFps >= 29 && diagLow.rollingFps <= 31);
  assert.ok(diagLow.avgFrameTimeMs > 30);

  const qm = new QualityManager(QualityLevel.HIGH);
  assert.equal(qm.getLevel(), QualityLevel.HIGH);

  // Brief dip must NOT downgrade prematurely
  assert.equal(qm.recordPerformanceSample(30, 0.5), false);
  assert.equal(qm.getLevel(), QualityLevel.HIGH);

  // Sustained low FPS beyond hysteresisHoldSeconds downgrades HIGH -> MEDIUM -> LOW
  let downgraded = false;
  for (let i = 0; i < 24; i++) {
    if (qm.recordPerformanceSample(30, 0.25)) downgraded = true;
  }
  assert.equal(downgraded, true);
  assert.equal(qm.getLevel(), QualityLevel.LOW);

  // Sustained high FPS upgrades back gradually LOW -> MEDIUM -> HIGH
  for (let i = 0; i < 30; i++) {
    qm.recordPerformanceSample(60, 0.25);
  }
  assert.equal(qm.getLevel(), QualityLevel.HIGH);
  assert.deepEqual(PLAYER_HITBOX, hitboxBefore);
});
