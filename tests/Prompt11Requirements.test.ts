import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {
  AudioManager,
  DEFAULT_AUDIO_VOLUMES,
  EAGLE_MUSIC_TRACK_URL,
  RUN_MUSIC_TRACK_URL,
} from '../src/audio/AudioManager';
import {
  ABILITY_CATALOG,
  AbilityId,
  TRACK_PICKUP_ABILITY_IDS,
  getAbilityStatsAtLevel,
} from '../src/config/abilityConfig';
import {
  TUNNEL_BALANCE,
  TUNNEL_LENGTH_SEGMENTS,
  TUNNEL_STYLE_CATALOG,
} from '../src/config/balanceConfig';
import { PowerUpType } from '../src/config/economyConfig';
import { COORDINATE_SYSTEM, LaneIndex, getLaneX } from '../src/config/gameConfig';
import { GamePhase } from '../src/core/GameState';
import { ResourceManager } from '../src/core/ResourceManager';
import { CurrencyManager } from '../src/economy/CurrencyManager';
import { InventoryManager } from '../src/economy/InventoryManager';
import { ShopManager } from '../src/economy/ShopManager';
import { EnvironmentRegistry } from '../src/environments/EnvironmentRegistry';
import { ALL_ENVIRONMENTS } from '../src/environments/themes/environmentCatalog';
import { AbilityManager } from '../src/game/AbilityManager';
import { DifficultyManager } from '../src/game/DifficultyManager';
import { PlayerSnake } from '../src/game/PlayerSnake';
import { TrackGenerator } from '../src/game/TrackGenerator';
import { sampleTrackSurfaceState, sampleTunnelConstraints } from '../src/game/TrackPath';
import type { ActiveTrackSegment } from '../src/game/TrackSegment';
import { CameraController } from '../src/graphics/CameraController';
import { createSnakeVisualRig } from '../src/graphics/ModelFactory';
import { SnakeAnimationController } from '../src/graphics/SnakeAnimationController';
import { SkinManager } from '../src/progression/SkinManager';
import { LocalStorageAdapter } from '../src/storage/LocalStorageAdapter';

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const store = new Map<string, string>();
  return {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

test('Ramp surface tracking keeps all snake body segments & tail above floor without clipping on entry, deck, and exit ramps', () => {
  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);
  const gen = new TrackGenerator(registry, 7771);
  const diff = new DifficultyManager();
  diff.update(45);
  const profile = diff.getProfile(700);

  const segments: ActiveTrackSegment[] = [];
  let platformSeg: ActiveTrackSegment | null = null;
  for (let i = 0; i < 80; i++) {
    const seg = gen.generateNextSegment(profile, 4);
    segments.push(seg);
    if (seg.platform && seg.platform.hasEntryRamp !== false && seg.platform.hasExitRamp !== false) {
      platformSeg = seg;
      break;
    }
  }
  assert.ok(platformSeg && platformSeg.platform, 'Expected a ramp+deck platform segment');

  const plat = platformSeg.platform!;
  const supportedLane = plat.supportedLanes[0];
  const laneX = getLaneX(supportedLane);

  const resources = new ResourceManager();
  const rig = createSnakeVisualRig(resources);
  const anim = new SnakeAnimationController();
  const snake = new PlayerSnake();
  snake.reset();
  snake.setSpeed(20);
  snake.laneSystem.clampToAllowedLanes([supportedLane]);
  anim.reset(snake, segments);

  // Avança a cobra até a entrada do segmento da plataforma
  const dt = 0.032;
  while (Math.abs(snake.getPosition().z) < platformSeg.path.entryDistanceS) {
    snake.update(dt);
  }
  anim.reset(snake, segments);

  let sawPositivePitch = false;
  let sawNegativePitch = false;
  const totalDist = platformSeg.path.length - 0.5;
  const steps = Math.ceil(totalDist / (20 * dt));

  for (let i = 0; i < steps; i++) {
    const sNow = Math.abs(snake.getPosition().z);
    const surf = sampleTrackSurfaceState(segments, sNow, snake.getPosition().x, snake.getPosition().y);
    if (surf.surfaceSlopeRad > 0.08) sawPositivePitch = true;
    if (surf.surfaceSlopeRad < -0.08) sawNegativePitch = true;

    snake.update(dt, {
      floorY: surf.floorY,
      surfaceSlopeRad: surf.surfaceSlopeRad,
      onPlatform: surf.onPlatform,
    });
    anim.sync(rig, dt, i * dt, GamePhase.PLAYING, snake, segments, false, false);

    // Verifica que cabeça, segmentos e cauda em coordenadas mundiais nunca atravessam a superfície da rampa/plataforma
    const rootY = rig.root.position.y;
    const headSurf = sampleTrackSurfaceState(
      segments,
      Math.abs(snake.getPosition().z),
      snake.getPosition().x,
      snake.getPosition().y + 0.8,
    );
    const headWorldY = rootY + rig.headGroup.position.y;
    assert.ok(
      headWorldY >= headSurf.floorY + 0.2,
      `Head clipped into ramp at frame ${i}: headWorldY=${headWorldY}, floorY=${headSurf.floorY}`,
    );

    const visibleCount = snake.getVisibleSegmentCount();
    for (let k = 0; k < visibleCount; k++) {
      const segPos = rig.segments[k].position;
      const segS = Math.max(0, Math.abs(snake.getPosition().z) - (k + 1) * 0.34);
      const segSurf = sampleTrackSurfaceState(segments, segS, laneX, rootY + segPos.y + 0.8);
      const segWorldY = rootY + segPos.y;
      assert.ok(
        segWorldY >= segSurf.floorY + 0.08,
        `Segment ${k} clipped ramp/deck at frame ${i}: y=${segWorldY.toFixed(3)}, floor=${segSurf.floorY.toFixed(3)}`,
      );
    }

    const tailS = Math.max(0, Math.abs(snake.getPosition().z) - (visibleCount + 1) * 0.34);
    const tailWorldY = rootY + rig.tailGroup.position.y;
    const tailSurf = sampleTrackSurfaceState(segments, tailS, laneX, tailWorldY + 0.8);
    assert.ok(
      tailWorldY >= tailSurf.floorY + 0.05,
      `Tail clipped ramp/deck at frame ${i}: y=${tailWorldY.toFixed(3)}, floor=${tailSurf.floorY.toFixed(3)}`,
    );
  }

  assert.equal(sawPositivePitch, true, 'Expected ascending ramp slope');
  assert.equal(sawNegativePitch, true, 'Expected descending ramp slope');
  resources.disposeAll();
});

test('Tunnels support 4 length tiers (SHORT..SPECIAL), high structural roofs >= 4.75m, entrance/exit flags, and lowBeamSpans', () => {
  assert.deepEqual(TUNNEL_LENGTH_SEGMENTS, {
    SHORT: 1,
    MEDIUM: 2,
    LONG: 3,
    SPECIAL: 4,
  });

  for (const spec of Object.values(TUNNEL_STYLE_CATALOG)) {
    assert.ok(spec.ceilingHeight >= 4.75, `Tunnel style ${spec.id} ceilingHeight too low: ${spec.ceilingHeight}`);
  }

  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);
  const gen = new TrackGenerator(registry, 8888);
  const diff = new DifficultyManager();
  diff.update(75);
  const profile = diff.getProfile(1200);

  const tunnelRuns: ActiveTrackSegment[][] = [];
  let currentRun: ActiveTrackSegment[] = [];

  for (let i = 0; i < 420; i++) {
    const seg = gen.generateNextSegment(profile, 8);
    if (seg.tunnel) {
      currentRun.push(seg);
      if (seg.tunnel.isExit) {
        tunnelRuns.push(currentRun);
        currentRun = [];
      }
    } else if (currentRun.length > 0) {
      tunnelRuns.push(currentRun);
      currentRun = [];
    }
  }

  assert.ok(tunnelRuns.length >= 6, `Expected >= 6 tunnel runs, got ${tunnelRuns.length}`);
  assert.ok(
    tunnelRuns.some((r) => r.length >= 2),
    'Expected at least one multi-segment tunnel (MEDIUM/LONG/SPECIAL)',
  );

  for (const run of tunnelRuns) {
    assert.equal(run[0].tunnel!.isEntrance, true);
    assert.equal(run[run.length - 1].tunnel!.isExit, true);
    assert.equal(run.length, run[0].tunnel!.totalTunnelSegments);

    for (let idx = 0; idx < run.length; idx++) {
      const t = run[idx].tunnel!;
      assert.equal(t.segmentIndexInTunnel, idx);
      assert.equal(t.isEntrance, idx === 0);
      assert.equal(t.isExit, idx === run.length - 1);
      assert.ok(t.ceilingHeight >= 4.75);
      if (t.hasLowBeams) {
        assert.ok(t.lowBeamSpans.length >= 1);
      }
      // Garante obstáculos apenas dentro de allowedLanes
      for (const obs of run[idx].obstacles) {
        assert.ok(t.allowedLanes.includes(obs.lane));
      }
    }
  }
});

test('Dual-path elevated platforms always keep >=1 lower lane unobstructed and support seamless 2-segment bridges', () => {
  const registry = new EnvironmentRegistry();
  for (const env of ALL_ENVIRONMENTS) registry.register(env);
  const gen = new TrackGenerator(registry, 31415);
  const diff = new DifficultyManager();
  diff.update(55);
  const profile = diff.getProfile(900);

  const segments: ActiveTrackSegment[] = [];
  for (let i = 0; i < 280; i++) {
    segments.push(gen.generateNextSegment(profile, 5));
  }

  const platformSegs = segments.filter((s) => s.platform);
  assert.ok(platformSegs.length >= 8, `Expected >= 8 platform segments, got ${platformSegs.length}`);

  let sawBridgePair = false;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!seg.platform) continue;
    const p = seg.platform;
    assert.ok(
      p.supportedLanes.length >= 1 && p.supportedLanes.length <= 2,
      `Platform must leave >=1 ground lane free, got ${p.supportedLanes.length}`,
    );

    if (p.hasExitRamp === false) {
      const next = segments[i + 1];
      assert.ok(next?.platform, 'Bridge start must continue on next segment');
      assert.equal(next.platform!.hasEntryRamp, false);
      assert.equal(next.platform!.deckHeight, p.deckHeight);
      assert.deepEqual(next.platform!.supportedLanes, p.supportedLanes);
      sawBridgePair = true;
    }
  }

  assert.equal(sawBridgePair, true, 'Expected at least one seamless 2-segment elevated bridge');
});

test('CameraController elevates above ramps/decks and clamps below tunnel structural roof & corridor walls', () => {
  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 200);
  const controller = new CameraController(camera);
  controller.reset({ x: 0, y: 0, z: 0 });

  // Sobe câmera quando floorY / snakeY estão elevados na rampa/plataforma
  for (let i = 0; i < 40; i++) {
    controller.update(
      0.03,
      i * 0.03,
      GamePhase.PLAYING,
      { x: 0, y: 2.35, z: -200 - i },
      200 + i,
      20,
      [],
      false,
      0,
      { floorY: 2.35, inTunnel: false },
    );
  }
  assert.ok(camera.position.y > 4.8, `Expected elevated camera above platform deck, got ${camera.position.y}`);

  // Em túnel, câmera respeita teto estrutural - cameraCeilingClearance
  controller.reset({ x: 0, y: 0, z: -300 });
  const roofY = 4.75;
  for (let i = 0; i < 45; i++) {
    controller.update(
      0.03,
      i * 0.03,
      GamePhase.PLAYING,
      { x: 0, y: 0, z: -300 - i },
      300 + i,
      20,
      [],
      false,
      0,
      {
        floorY: COORDINATE_SYSTEM.floorHeight,
        inTunnel: true,
        tunnelStructuralRoofY: roofY,
        tunnelAllowedLanes: [LaneIndex.CENTER],
        metersToTunnelEntrance: 0,
      },
    );
  }
  assert.ok(
    camera.position.y <= roofY - TUNNEL_BALANCE.cameraCeilingClearance + 0.15,
    `Camera breached tunnel roof clearance: camY=${camera.position.y}, max=${roofY - TUNNEL_BALANCE.cameraCeilingClearance}`,
  );
});

test('AudioManager manages compressed Ogg Opus track paths, independent Music/SFX/Master sliders, Mute/Restore, Eagle sync, and LocalStorage persistence', () => {
  assert.equal(RUN_MUSIC_TRACK_URL, './audio/trilha-corrida-1.ogg');
  assert.equal(EAGLE_MUSIC_TRACK_URL, './audio/trilha-aparicao-aguia.ogg');

  const audio = new AudioManager();
  assert.equal(audio.getMasterVolume(), DEFAULT_AUDIO_VOLUMES.master);
  assert.equal(audio.getMusicVolume(), DEFAULT_AUDIO_VOLUMES.music);
  assert.equal(audio.getSfxVolume(), DEFAULT_AUDIO_VOLUMES.sfx);
  assert.equal(audio.getAudioStatus(), 'ACTIVE');

  audio.setMusicVolume(0.18);
  assert.equal(audio.getAudioStatus(), 'REDUCED');
  assert.equal(audio.getSfxVolume(), DEFAULT_AUDIO_VOLUMES.sfx); // Independente

  audio.setMuted(true);
  assert.equal(audio.getAudioStatus(), 'MUTED');

  audio.restoreDefaultVolumes();
  assert.equal(audio.isMuted(), false);
  assert.equal(audio.getMasterVolume(), DEFAULT_AUDIO_VOLUMES.master);
  assert.equal(audio.getMusicVolume(), DEFAULT_AUDIO_VOLUMES.music);
  assert.equal(audio.getSfxVolume(), DEFAULT_AUDIO_VOLUMES.sfx);
  assert.equal(audio.getAudioStatus(), 'ACTIVE');

  audio.startMusic();
  assert.equal(audio.isMusicDesired(), true);
  audio.pauseMusic(false);
  assert.equal(audio.isMusicDesired(), true);
  audio.setEagleMusicActive(true);
  assert.equal(audio.isEagleMusicActive(), true);
  audio.setEagleMusicActive(false);
  assert.equal(audio.isEagleMusicActive(), false);
  audio.stopMusic();
  assert.equal(audio.isMusicDesired(), false);

  const storage = new LocalStorageAdapter('serpent_audio_test', createMemoryStorage());
  storage.save({
    musicVolume: 0.42,
    sfxVolume: 0.91,
    masterVolume: 0.65,
    audioMuted: true,
  });
  const reloaded = storage.load();
  assert.equal(reloaded.musicVolume, 0.42);
  assert.equal(reloaded.sfxVolume, 0.91);
  assert.equal(reloaded.masterVolume, 0.65);
  assert.equal(reloaded.audioMuted, true);
});

test('Shop-purchased Shield starts at 0, cannot be granted free, consumes 1 unit on break, unequips at 0, and persists cleanly', () => {
  const mem = createMemoryStorage();
  const storage = new LocalStorageAdapter('serpent_shield_test', mem);
  const initial = storage.load();

  assert.equal(initial.inventory[PowerUpType.SHIELD], 0);
  assert.equal(initial.shieldEquipped, false);
  assert.equal(initial.shieldConsumedNotice, false);

  const currency = new CurrencyManager(initial.walletCrystals, initial.totalCrystals, []);
  const inventory = new InventoryManager(initial.inventory);
  const skins = new SkinManager(initial.unlockedSkins, initial.selectedSkinId);
  const shop = new ShopManager(currency, inventory, skins);
  const abilities = new AbilityManager(
    initial.abilities,
    AbilityId.SHIELD,
    inventory,
    initial.shieldEquipped,
    initial.shieldConsumedNotice,
  );

  // Sem compra prévia: impossível equipar ou ativar, e pickup na pista não dá Escudo grátis
  assert.equal(abilities.getShieldAvailability(), 'UNOWNED');
  assert.equal(abilities.equipShield(true), false);
  assert.equal(abilities.activateEquipped(true), false);
  assert.equal(abilities.collectTrackPickup(AbilityId.SHIELD), null);

  // Compra 1 unidade na loja (custo 105 cristais): vai para inventário sem ativar automaticamente
  currency.earn(250);
  const buy = shop.buyPowerUp(PowerUpType.SHIELD, 'tx_buy_shield_1');
  assert.equal(buy.ok, true);
  assert.equal(inventory.getCount(PowerUpType.SHIELD), 1);
  assert.equal(abilities.isShieldActive(), false);
  assert.equal(abilities.isShieldEquipped(), false);
  assert.equal(abilities.getShieldAvailability(), 'AVAILABLE');

  // Equipa no inventário -> persiste -> recarrega
  assert.equal(abilities.equipShield(true), true);
  assert.equal(abilities.getShieldAvailability(), 'EQUIPPED');
  storage.save({
    inventory: inventory.getAllCounts(),
    shieldEquipped: abilities.isShieldEquipped(),
    shieldConsumedNotice: abilities.isShieldConsumedNotice(),
  });
  const afterEquipReload = storage.load();
  assert.equal(afterEquipReload.inventory[PowerUpType.SHIELD], 1);
  assert.equal(afterEquipReload.shieldEquipped, true);

  // Ativa na partida -> absorve colisão -> consome 1 unidade -> desequipado em 0 até nova compra
  assert.equal(abilities.activateEquipped(true), true);
  assert.equal(abilities.getShieldAvailability(), 'ACTIVE');
  assert.equal(abilities.consumeOnObstacleCollision(), 'SHIELD_BROKEN');
  assert.equal(abilities.consumeOnObstacleCollision(), 'INVULNERABLE'); // Bloqueia dano duplo imediato
  assert.equal(inventory.getCount(PowerUpType.SHIELD), 0);
  assert.equal(abilities.isShieldEquipped(), false);
  assert.equal(abilities.isShieldConsumedNotice(), true);
  assert.equal(abilities.getShieldAvailability(), 'CONSUMED');
  assert.equal(abilities.activateEquipped(true), false);

  storage.save({
    inventory: inventory.getAllCounts(),
    shieldEquipped: true, // Sanitizador garante false quando contagem = 0
    shieldConsumedNotice: abilities.isShieldConsumedNotice(),
  });
  const afterBreakReload = storage.load();
  assert.equal(afterBreakReload.inventory[PowerUpType.SHIELD], 0);
  assert.equal(afterBreakReload.shieldEquipped, false);
  assert.equal(afterBreakReload.shieldConsumedNotice, true);
});

test('All 8 track pickup abilities upgrade 1-10, ShopInventoryModal keeps no Histórico, AudioControlPopover avoids backdrop-filter', () => {
  assert.equal(TRACK_PICKUP_ABILITY_IDS.length, 8);
  const currency = new CurrencyManager(50000, 50000, []);
  const am = new AbilityManager();
  for (const id of TRACK_PICKUP_ABILITY_IDS) {
    assert.equal(ABILITY_CATALOG[id].spawnableOnTrack, true);
    for (let lvl = 1; lvl < 10; lvl++) {
      const up = am.upgradeAbility(id, currency);
      assert.equal(up.ok, true);
      assert.equal(up.newLevel, lvl + 1);
      assert.ok(getAbilityStatsAtLevel(id, up.newLevel).durationSeconds! > 0);
    }
  }

  const shopSource = fs.readFileSync('src/ui/ShopInventoryModal.tsx', 'utf8');
  assert.equal(shopSource.includes('Histórico'), false);
  assert.equal(shopSource.includes('purchaseHistory'), false);

  const audioPopoverSource = fs.readFileSync('src/ui/AudioControlPopover.tsx', 'utf8');
  assert.equal(audioPopoverSource.includes('backdrop-filter'), false);
  assert.equal(audioPopoverSource.includes('backdrop-blur'), false);
});
