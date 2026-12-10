import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { AudioManager } from '../src/audio/AudioManager';
import { EAGLE_EVENT_BALANCE, PLATFORM_BALANCE } from '../src/config/balanceConfig';
import { ChaserType } from '../src/config/economyConfig';
import { COORDINATE_SYSTEM, LaneIndex, getLaneX } from '../src/config/gameConfig';
import {
  ChaserManager,
  computeEagleDropLeadDistance,
} from '../src/game/ChaserManager';
import { FrontalAdversaryManager } from '../src/game/FrontalAdversaryManager';
import { createObstacleInstance, ObstacleType } from '../src/game/Obstacle';
import { samplePlatformStructureAt, type TrackSegmentPathMeta } from '../src/game/TrackPath';
import type {
  ActiveTrackSegment,
  PlatformSegmentSpec,
  TunnelSegmentSpec,
} from '../src/game/TrackSegment';
import {
  CRAZYGAMES_INTRO_VIDEO_URL,
  CRAZYGAMES_LOGO_WHITE_URL,
  hasPlayedIntroInSession,
  markIntroPlayedInSession,
  resolveNextStartupPhase,
} from '../src/ui/StartupSequence';

function buildSegment(
  index: number,
  entryDistanceS: number,
  options?: {
    readonly curveAngleRad?: number;
    readonly platform?: PlatformSegmentSpec;
    readonly tunnel?: TunnelSegmentSpec;
  },
): ActiveTrackSegment {
  const length = COORDINATE_SYSTEM.defaultSegmentLength;
  const entryZ = -entryDistanceS;
  const pathMeta: TrackSegmentPathMeta = {
    entryDistanceS,
    exitDistanceS: entryDistanceS + length,
    length,
    startWorldPos: { x: 0, y: 0, z: entryZ },
    startYaw: 0,
    curveAngleRad: options?.curveAngleRad ?? 0,
  };
  return {
    uid: `seg_p14_${index}`,
    index,
    themeId: 'ancient_forest',
    biomeStage: 'ENTRADA',
    spec: {
      id: `ancient_forest_seg_${index}`,
      themeId: 'ancient_forest',
      length,
      width: COORDINATE_SYSTEM.trackWidth,
      floorHeight: COORDINATE_SYSTEM.floorHeight,
      lanes: [-3, 0, 3],
      entryZ,
      exitZ: entryZ - length,
      objects: [],
      obstacles: [],
      collectibles: [],
      collisionZones: [],
      decorations: [],
    },
    path: pathMeta,
    isTransitionGateway: false,
    obstacles: [],
    collectibles: [],
    platform: options?.platform,
    tunnel: options?.tunnel,
  };
}

test('Eagle drops always land ahead of snake head scaling with speed, respecting curves/ramps/tunnels, and keeping an escape lane', () => {
  const leadSlow = computeEagleDropLeadDistance(18, 0, 0.5);
  const leadMid = computeEagleDropLeadDistance(26, 0.35, 0.5);
  const leadFast = computeEagleDropLeadDistance(35, 0.8, 0.5);

  assert.ok(leadMid > leadSlow, `Expected lead distance to scale with speed (${leadMid} > ${leadSlow})`);
  assert.ok(leadFast > leadMid, `Expected lead distance to keep scaling (${leadFast} > ${leadMid})`);

  const fallTime = EAGLE_EVENT_BALANCE.dropFallTimeSeconds;
  for (const speed of [18, 26, 35]) {
    const cm = new ChaserManager();
    cm.triggerChase(ChaserType.PREDATOR_EAGLE, true);
    const startS = 300;
    const drop = cm.spawnEagleDropHazard(
      startS,
      LaneIndex.CENTER,
      [],
      0.5,
      [buildSegment(0, 280, { curveAngleRad: 0.14 }), buildSegment(1, 325, { curveAngleRad: -0.12 }), buildSegment(2, 370)],
      'ancient_forest',
      { playerSpeed: speed, difficultyFactor: 0.5 },
    );
    assert.ok(drop, `Expected valid drop at speed=${speed}`);

    // Simula a cobra correndo na velocidade real durante o tempo total de queda do objeto
    const snakeSAtImpact = startS + speed * fallTime;
    const clearAheadAtImpact = drop.targetS - snakeSAtImpact;
    assert.ok(
      clearAheadAtImpact >= EAGLE_EVENT_BALANCE.dropMinClearAheadAtImpactMeters - 0.1,
      `Drop at speed=${speed} landed too close to snake head (${clearAheadAtImpact.toFixed(1)}m ahead)`,
    );
    assert.ok(drop.launchS < drop.targetS, 'Eagle must throw object forward along track toward targetS');
  }

  // Validação inteligente: túnel bloqueia primeiro candidato -> águia recalcula posição válida à frente
  const cmRecalc = new ChaserManager();
  cmRecalc.triggerChase(ChaserType.PREDATOR_EAGLE, true);
  const segsWithTunnel: ActiveTrackSegment[] = [
    buildSegment(0, 280),
    buildSegment(1, 325, {
      tunnel: {
        styleId: 'ROCK_CAVERN',
        lengthCategory: 'SHORT',
        segmentIndexInTunnel: 0,
        totalTunnelSegments: 1,
        isEntrance: true,
        isExit: true,
        ceilingHeight: 4.4,
        allowedLanes: [LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT],
        minLightingBoost: 0.35,
        hasLowBeams: false,
        lowBeamSpans: [],
      },
    }),
    buildSegment(2, 370),
  ];
  const recalculated = cmRecalc.spawnEagleDropHazard(
    310,
    LaneIndex.CENTER,
    [],
    0.5,
    segsWithTunnel,
    'ancient_forest',
    { playerSpeed: 22 },
  );
  if (recalculated) {
    assert.ok(
      recalculated.targetS > 370 + 3.5,
      `Recalculated drop must avoid tunnel footprint (got targetS=${recalculated.targetS})`,
    );
  }

  // Nunca bloqueia todas as faixas: se 2 faixas já têm obstáculos, aborta lançamento em vez de encurralar
  const cmNoCorner = new ChaserManager();
  cmNoCorner.triggerChase(ChaserType.PREDATOR_EAGLE, true);
  const expectedLead = computeEagleDropLeadDistance(22, 0, 0.5);
  const blockS = 400 + expectedLead;
  const twoLaneBlock = [
    createObstacleInstance('b1', ObstacleType.SIDE_BARRIER, LaneIndex.LEFT, -blockS),
    createObstacleInstance('b2', ObstacleType.SIDE_BARRIER, LaneIndex.CENTER, -blockS),
    createObstacleInstance('b3', ObstacleType.SIDE_BARRIER, LaneIndex.LEFT, -(blockS + 6)),
    createObstacleInstance('b4', ObstacleType.SIDE_BARRIER, LaneIndex.CENTER, -(blockS + 6)),
    createObstacleInstance('b5', ObstacleType.SIDE_BARRIER, LaneIndex.LEFT, -(blockS + 12)),
    createObstacleInstance('b6', ObstacleType.SIDE_BARRIER, LaneIndex.CENTER, -(blockS + 12)),
    createObstacleInstance('b7', ObstacleType.SIDE_BARRIER, LaneIndex.LEFT, -(blockS - 4)),
    createObstacleInstance('b8', ObstacleType.SIDE_BARRIER, LaneIndex.CENTER, -(blockS - 4)),
    createObstacleInstance('b9', ObstacleType.SIDE_BARRIER, LaneIndex.LEFT, -(blockS + 18)),
    createObstacleInstance('b10', ObstacleType.SIDE_BARRIER, LaneIndex.CENTER, -(blockS + 18)),
  ];
  const blockedDrop = cmNoCorner.spawnEagleDropHazard(400, LaneIndex.RIGHT, twoLaneBlock, 0.5, [], 'ancient_forest', {
    playerSpeed: 22,
  });
  assert.equal(blockedDrop, null, 'Eagle must NEVER drop into the last remaining open escape lane');

  // Colisão estritamente física: objeto ainda alto no ar não atinge cobra passando abaixo
  const cmAir = new ChaserManager();
  cmAir.triggerChase(ChaserType.PREDATOR_EAGLE, true);
  const airDrop = cmAir.spawnEagleDropHazard(100, LaneIndex.CENTER, [], 0.5, [], 'ancient_forest', {
    playerSpeed: 22,
  })!;
  assert.ok(airDrop);
  assert.ok(airDrop.currentHeightY > 6);
  const hitWhileHigh = cmAir.checkDropHazardCollision({
    minX: airDrop.currentX - 0.5,
    maxX: airDrop.currentX + 0.5,
    minY: 0,
    maxY: 1.2,
    minZ: -airDrop.currentS - 0.5,
    maxZ: -airDrop.currentS + 0.5,
  });
  assert.equal(hitWhileHigh, null, 'High falling object must not collide with snake before physical overlap');
});

test('AudioManager enforces 6-state machine, imperceptible equal-power crossfade, full race fade-out during battle, concurrent reversal, and pause/mute', () => {
  const audio = new AudioManager();
  audio.setCrossfadeDurationSeconds(1.0);
  audio.startMusic();

  assert.equal(audio.getMusicState(), 'RACE_MUSIC');
  assert.equal(audio.getMusicMixSnapshot().runTrackGain, 1);
  assert.equal(audio.getMusicMixSnapshot().battleTrackGain, 0);

  // Evento da águia inicia transição suave
  audio.setEagleMusicActive(true);
  assert.equal(audio.getMusicState(), 'BATTLE_TRANSITION_IN');

  // Chamadas repetidas durante ataques não reiniciam nem duplicam estado
  audio.setEagleMusicActive(true);
  audio.setEagleMusicActive(true);
  assert.equal(audio.getMusicState(), 'BATTLE_TRANSITION_IN');

  // Avança pela curva equal-power: jamais ambas as trilhas em volume alto simultaneamente
  for (let i = 0; i < 10; i++) {
    audio.update(0.1);
    const snap = audio.getMusicMixSnapshot();
    const combinedPower = snap.runTrackGain * snap.runTrackGain + snap.battleTrackGain * snap.battleTrackGain;
    assert.ok(
      combinedPower <= 1.05,
      `Equal-power crossfade must never peak both tracks loudly (power=${combinedPower.toFixed(3)})`,
    );
  }

  // Ao fim do fade-in, música normal fica 100% silenciosa (0) e batalha em 1.0
  assert.equal(audio.getMusicState(), 'BATTLE_MUSIC');
  assert.equal(audio.getMusicMixSnapshot().runTrackGain, 0);
  assert.equal(audio.getMusicMixSnapshot().battleTrackGain, 1);

  // Pausa e retoma preservando estado de batalha
  audio.pauseMusic(false);
  assert.equal(audio.getMusicState(), 'MUSIC_PAUSED');
  audio.resumeMusic();
  assert.equal(audio.getMusicState(), 'BATTLE_MUSIC');

  // Mute de anúncio CrazyGames silencia e restaura estado de batalha sem alterar mute do jogador
  audio.setAdMuted(true);
  assert.equal(audio.getMusicState(), 'MUSIC_MUTED');
  assert.equal(audio.isMuted(), false);
  audio.setAdMuted(false);
  assert.equal(audio.getMusicState(), 'BATTLE_MUSIC');

  // Fim do evento inicia crossfade suave de volta à música normal
  audio.setEagleMusicActive(false);
  assert.equal(audio.getMusicState(), 'BATTLE_TRANSITION_OUT');
  audio.update(0.4);
  const midOut = audio.getMusicMixSnapshot();
  assert.ok(midOut.runTrackGain > 0 && midOut.runTrackGain < 1);
  assert.ok(midOut.battleTrackGain > 0 && midOut.battleTrackGain < 1);

  // Cancelamento concorrente: se novo evento surgir no meio da saída, reverte suavemente sem salto
  audio.setEagleMusicActive(true);
  assert.equal(audio.getMusicState(), 'BATTLE_TRANSITION_IN');
  const reversed = audio.getMusicMixSnapshot();
  assert.equal(reversed.battleTrackGain, midOut.battleTrackGain);

  // Termina o evento novamente e completa o retorno à música normal
  audio.setEagleMusicActive(false);
  for (let i = 0; i < 20; i++) {
    audio.update(0.1);
  }
  assert.equal(audio.getMusicState(), 'RACE_MUSIC');
  assert.equal(audio.getMusicMixSnapshot().runTrackGain, 1);
  assert.equal(audio.getMusicMixSnapshot().battleTrackGain, 0);
  assert.ok(audio.getMusicMixSnapshot().runSourceCount <= 1);
  assert.ok(audio.getMusicMixSnapshot().battleSourceCount <= 1);
});

test('CrazyGames official loading logo & intro video assets exist and startup sequence runs once per session', () => {
  const logoDiskPath = path.resolve(
    process.cwd(),
    'public',
    CRAZYGAMES_LOGO_WHITE_URL.replace(/^\.?\//, ''),
  );
  const videoDiskPath = path.resolve(
    process.cwd(),
    'public',
    CRAZYGAMES_INTRO_VIDEO_URL.replace(/^\.?\//, ''),
  );
  assert.equal(fs.existsSync(logoDiskPath), true, 'CrazyGames white stacked logo PNG must exist');
  assert.equal(fs.existsSync(videoDiskPath), true, 'CrazyGames HD intro MP4 video must exist');
  assert.ok(fs.statSync(logoDiskPath).size > 10_000);
  assert.ok(fs.statSync(videoDiskPath).size > 500_000);

  // Sequência normal: LOADING (carregando) -> LOADING (até ready) -> INTRO_VIDEO (1x) -> COMPLETE
  assert.equal(
    resolveNextStartupPhase({
      currentPhase: 'LOADING',
      assetsReady: false,
      autostart: false,
      introAlreadyPlayed: false,
    }),
    'LOADING',
  );
  assert.equal(
    resolveNextStartupPhase({
      currentPhase: 'LOADING',
      assetsReady: true,
      autostart: false,
      introAlreadyPlayed: false,
    }),
    'INTRO_VIDEO',
  );
  assert.equal(
    resolveNextStartupPhase({
      currentPhase: 'LOADING',
      assetsReady: true,
      autostart: false,
      introAlreadyPlayed: true,
    }),
    'COMPLETE',
  );
  assert.equal(
    resolveNextStartupPhase({
      currentPhase: 'LOADING',
      assetsReady: false,
      autostart: true,
      introAlreadyPlayed: false,
    }),
    'COMPLETE',
  );

  // Persistência de sessão (1 vez por sessão)
  const mem = new Map<string, string>();
  const mockStore = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mem.set(k, v);
    },
  };
  assert.equal(hasPlayedIntroInSession(mockStore), false);
  markIntroPlayedInSession(mockStore);
  assert.equal(hasPlayedIntroInSession(mockStore), true);
});

test('Frontal adversary blocks lateral entry under elevated platforms/structures, avoids pillars, and ascends valid ramps smoothly', () => {
  // 1. Plataforma parcial apenas na faixa LEFT (deck em y = 2.35m, localS 8.5..32.5)
  const partialLeftPlatform: PlatformSegmentSpec = {
    styleId: 'STONE_BRIDGE',
    startLocalS: PLATFORM_BALANCE.deckStartLocalS,
    endLocalS: PLATFORM_BALANCE.deckEndLocalS,
    rampLength: PLATFORM_BALANCE.rampLengthMeters,
    deckHeight: PLATFORM_BALANCE.deckHeightMeters,
    supportedLanes: [LaneIndex.LEFT],
    hasEntryRamp: true,
    hasExitRamp: true,
  };
  const segPartial = buildSegment(0, 100, { platform: partialLeftPlatform });
  const segsPartial = [segPartial];

  // Verifica diretamente a geometria estrutural: no chão (y=0) tentando entrar em LEFT na altura do deck (s=120) -> BLOQUEADO
  const underDeckSample = samplePlatformStructureAt(
    segsPartial,
    120,
    getLaneX(LaneIndex.LEFT),
    0,
    0.72,
  );
  assert.equal(
    underDeckSample.blockedByStructureWallOrUnderside,
    true,
    'Ground entity must be blocked from entering under/through elevated deck structure',
  );

  // Inimigo está em CENTER (chão) ao lado do deck em LEFT (s=126), jogador está em LEFT ->
  // tentativa lateral para LEFT deve ser CANCELADA (nunca entra sob a construção!)
  const famSide = new FrontalAdversaryManager();
  famSide.spawnEncounter(80, LaneIndex.LEFT, {
    type: 'IRON_RAM',
    initialLane: LaneIndex.CENTER,
    distanceAhead: 46, // adversaryS = 126 (ao lado do deck em localS = 26)
    segments: segsPartial,
  });

  assert.equal(
    famSide.canTransitionLaterally(
      getLaneX(LaneIndex.CENTER),
      getLaneX(LaneIndex.LEFT),
      126,
      0,
      segsPartial,
      [],
    ),
    false,
    'Lateral move into adjacent elevated platform lane must be rejected',
  );

  for (let i = 0; i < 20; i++) {
    famSide.update(0.05, 80 + i * 0.8, LaneIndex.LEFT, 0, 16, [], false, false, segsPartial);
    if (!famSide.isActive()) break;
    // Jamais pode invadir o espaço horizontal sob a plataforma na faixa LEFT enquanto no chão
    if (famSide.getDistanceS() >= 108.5 && famSide.getDistanceS() <= 132.5 && famSide.getCurrentY() < 1.5) {
      assert.ok(
        famSide.getLaneX() > getLaneX(LaneIndex.LEFT) + 1.32,
        `Adversary clipped laterally into elevated platform wall/underside at x=${famSide.getLaneX().toFixed(2)}`,
      );
    }
  }

  // 2. Plataforma SEM rampa de saída (parede vertical para quem vem em -S):
  // Inimigo no chão NUNCA pode subir verticalmente nem passar por baixo
  const sheerPlatform: PlatformSegmentSpec = {
    styleId: 'ANCIENT_VIADUCT',
    startLocalS: 8.5,
    endLocalS: 32.5,
    rampLength: 7.5,
    deckHeight: PLATFORM_BALANCE.deckHeightMeters,
    supportedLanes: [LaneIndex.CENTER],
    hasEntryRamp: true,
    hasExitRamp: false,
  };
  const segSheer = buildSegment(1, 200, { platform: sheerPlatform });
  const famSheer = new FrontalAdversaryManager();
  const evalSheer = famSheer.evaluateSpatialPosition(230, getLaneX(LaneIndex.CENTER), 0, [segSheer], []);
  assert.equal(evalSheer.valid, false, 'Sheer elevated deck without connecting ramp must block ground adversary');
  assert.equal(evalSheer.blockedReason, 'STRUCTURE_WALL_OR_UNDERSIDE');

  // 3. Rampa válida conectando o chão ao deck elevado (hasExitRamp = true na faixa CENTER):
  // Inimigo frontal vindo em -S acessa a rampa, sobe acompanhando altura/inclinação até o topo do deck!
  const rampPlatform: PlatformSegmentSpec = {
    styleId: 'WOOD_DECK',
    startLocalS: PLATFORM_BALANCE.deckStartLocalS,
    endLocalS: PLATFORM_BALANCE.deckEndLocalS,
    rampLength: PLATFORM_BALANCE.rampLengthMeters,
    deckHeight: PLATFORM_BALANCE.deckHeightMeters,
    supportedLanes: [LaneIndex.CENTER],
    hasEntryRamp: true,
    hasExitRamp: true,
  };
  const segRamp = buildSegment(2, 300, { platform: rampPlatform });
  const segsRamp = [segRamp];
  const famRamp = new FrontalAdversaryManager();
  famRamp.spawnEncounter(295, LaneIndex.CENTER, {
    type: 'VENOM_VIPER',
    initialLane: LaneIndex.CENTER,
    distanceAhead: 46, // adversaryS = 341 (logo antes da rampa de saída em 340 -> 332.5)
    segments: segsRamp,
  });

  let maxReachedY = 0;
  let sawRampSlope = false;
  let prevY = famRamp.getCurrentY();
  for (let i = 0; i < 65; i++) {
    famRamp.update(0.05, 295 + i * 0.4, LaneIndex.CENTER, 0, 12, [], false, false, segsRamp);
    if (!famRamp.isActive()) break;
    const curY = famRamp.getCurrentY();
    assert.ok(
      Math.abs(curY - prevY) <= 0.65,
      `Adversary must climb smoothly along ramp without vertical teleport (deltaY=${Math.abs(curY - prevY).toFixed(2)})`,
    );
    prevY = curY;
    if (curY > maxReachedY) maxReachedY = curY;
    if (Math.abs(famRamp.getSurfaceSlopeRad()) > 0.15) sawRampSlope = true;
  }
  assert.equal(sawRampSlope, true, 'Adversary must pitch along valid ramp slope while ascending');
  assert.ok(
    maxReachedY >= PLATFORM_BALANCE.deckHeightMeters - 0.2,
    `Adversary should ascend valid ramp onto platform deck (maxY=${maxReachedY.toFixed(2)})`,
  );

  // 4. Obstáculo sólido (pilar) na faixa lateral bloqueia troca de faixa lateral
  const pillarLeft = createObstacleInstance('pil_1', ObstacleType.MAGMA_PILLAR, LaneIndex.LEFT, -160);
  const famPillar = new FrontalAdversaryManager();
  assert.equal(
    famPillar.canTransitionLaterally(
      getLaneX(LaneIndex.CENTER),
      getLaneX(LaneIndex.LEFT),
      160,
      0,
      [],
      [pillarLeft],
    ),
    false,
    'Solid pillar in adjacent lane must cancel lateral lane switch',
  );
});
