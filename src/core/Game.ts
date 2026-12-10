import { AudioManager, type AudioStatusState } from '../audio/AudioManager';
import {
  ABILITY_CATALOG,
  ALL_ABILITY_IDS,
  AbilityId,
} from '../config/abilityConfig';
import {
  AD_REWARD_BALANCE,
  EAGLE_EVENT_BALANCE,
  PERFORMANCE_BALANCE,
  PROGRESSION_BALANCE,
  RANKING_CONFIG,
  TUNNEL_STYLE_CATALOG,
} from '../config/balanceConfig';
import {
  BODY_EFFECT_CATALOG,
  BODY_SKIN_CATALOG,
  HAT_CATALOG,
  SECRET_CHARACTER_CATALOG,
} from '../config/customizationConfig';
import {
  CHASER_CATALOG,
  ChaserType,
  POWERUP_CATALOG,
  PowerUpType,
} from '../config/economyConfig';
import { LaneIndex } from '../config/gameConfig';
import { QualityLevel } from '../config/graphicsConfig';
import { WORLD_CONFIG } from '../config/worldConfig';
import { CurrencyManager } from '../economy/CurrencyManager';
import { InventoryManager } from '../economy/InventoryManager';
import { ShopManager, type PurchaseResult } from '../economy/ShopManager';
import { EnvironmentRegistry } from '../environments/EnvironmentRegistry';
import {
  ALL_ENVIRONMENTS,
  type EnvironmentThemeId,
} from '../environments/themes/environmentCatalog';
import {
  AbilityManager,
  type AbilityRuntimeSnapshot,
  type PersistedAbilitiesRecord,
} from '../game/AbilityManager';
import { ChaserManager, type ChaserSnapshot } from '../game/ChaserManager';
import { CollectibleType } from '../game/Collectible';
import { CollectibleManager } from '../game/CollectibleManager';
import { CollisionSystem, type MutableCollisionResolution } from '../game/CollisionSystem';
import { DifficultyManager } from '../game/DifficultyManager';
import {
  FRONTAL_ADVERSARY_CATALOG,
  FrontalAdversaryManager,
  type FrontalAdversarySnapshot,
} from '../game/FrontalAdversaryManager';
import { ObstacleType } from '../game/Obstacle';
import { ObstacleManager } from '../game/ObstacleManager';
import { PlayerSnake } from '../game/PlayerSnake';
import { ScoreSystem, type MissionProgress } from '../game/ScoreSystem';
import { SnakeController } from '../game/SnakeController';
import { TrackGenerator } from '../game/TrackGenerator';
import {
  sampleTrackPathWorldPoseInto,
  sampleTrackSurfaceStateInto,
  sampleTunnelConstraintsInto,
  type MutableTrackSurfaceSample,
  type MutableTunnelConstraintSample,
  type MutableWorldPose,
} from '../game/TrackPath';
import type { ActiveTrackSegment } from '../game/TrackSegment';
import { QualityManager } from '../graphics/QualityManager';
import {
  SceneManager,
  type RendererDiagnostics,
  type SceneVisualState,
} from '../graphics/SceneManager';
import { InputManager } from '../input/InputManager';
import { MissionManager, type MissionSnapshotItem } from '../missions/MissionManager';
import { CrazyGamesAdapter } from '../platform/CrazyGamesAdapter';
import type {
  AdRequestResult,
  PlatformAdapter,
  PlatformDeviceType,
  PlatformUserProfile,
} from '../platform/PlatformAdapter';
import {
  buildPublicPlayerProfile,
  RankingService,
  type PublicPlayerProfile,
  type RankingMetricTab,
  type RankingSnapshot,
} from '../ranking/RankingService';
import {
  CustomizationManager,
  type ActiveAppearanceLoadout,
} from '../progression/CustomizationManager';
import { ProgressionManager } from '../progression/ProgressionManager';
import { SkinManager } from '../progression/SkinManager';
import {
  WordCollectionManager,
  type WordProgressSnapshot,
} from '../progression/WordCollectionManager';
import type { SecretWordDiagnosticEntry } from '../progression/SecretWordValidator';
import {
  LocalStorageAdapter,
  type PersistedLifetimeStats,
  type PersistedPlayerData,
  type PurchaseRecord,
} from '../storage/LocalStorageAdapter';
import {
  SaveManager,
  type ActiveStorageBackend,
  type SaveDiagnosticsSnapshot,
} from '../storage/SaveManager';
import { GameLoop, type LoopDiagnostics } from './GameLoop';
import { GamePhase, GameStateMachine } from './GameState';
import { clamp } from '../utils/math';
import { CRAZYGAMES_LOGO_WHITE_URL } from '../ui/StartupSequence';
import {
  NotificationManager,
  type ActiveNotice,
  type CrystalBatchNotice,
  type NoticePriority,
} from './NotificationManager';
import { DEFAULT_LOCALE, i18n, isValidLocaleId, type LocaleId } from '../i18n';
import {
  translateAbility,
  translateBiomeName,
  translateBiomeStage,
  translateBodyEffect,
  translateBodySkin,
  translateChaserName,
  translateFrontalAdversaryName,
  translateHat,
  translatePowerUp,
  translateSecretCharacter,
  translateTunnelStyle,
} from '../i18n/catalogTranslations';
import { MISSION_DEFINITIONS } from '../missions/MissionDefinitions';
import { translateMission } from '../i18n/catalogTranslations';

export interface GameSnapshot {
  readonly phase: GamePhase;
  readonly score: number;
  readonly highScore: number;
  readonly isNewRecord: boolean;
  readonly distanceMeters: number;
  readonly crystals: number;
  readonly walletCrystals: number;
  readonly speed: number;
  readonly multiplier: number;
  readonly completedMissions: number;
  readonly activeMission: MissionProgress;
  readonly hudMission: MissionSnapshotItem;
  readonly activeRunMissions: readonly MissionSnapshotItem[];
  readonly missions: readonly MissionSnapshotItem[];
  readonly biomeName: string;
  readonly biomeStageName: string;
  readonly level: number;
  readonly xp: number;
  readonly nextLevelXp: number;

  // Modular Customization & Secret Words
  readonly appearance: ActiveAppearanceLoadout;
  readonly selectedSkinId: string;
  readonly unlockedSkins: readonly string[];
  readonly selectedHatId: string;
  readonly unlockedHats: readonly string[];
  readonly selectedEffectId: string;
  readonly unlockedEffects: readonly string[];
  readonly selectedCharacterId: string | null;
  readonly unlockedCharacters: readonly string[];
  readonly wordProgress: readonly WordProgressSnapshot[];
  readonly activeTargetWord: WordProgressSnapshot | null;
  readonly activeObjectiveSnakeId: string | null;
  readonly activeObjectiveId: string | null;

  // Single Equipped Ability (1..10)
  readonly ability: AbilityRuntimeSnapshot;
  readonly abilitiesRecord: PersistedAbilitiesRecord;
  readonly equippedAbilityId: AbilityId;
  readonly shieldActive: boolean;

  // Economy & Inventory
  readonly runCrystalBreakdown: RunCrystalBreakdown;
  readonly runXpEarned: number;
  readonly inventory: Record<PowerUpType, number>;
  readonly purchaseHistory: readonly PurchaseRecord[];
  readonly chaser: ChaserSnapshot;
  readonly frontalAdversary: FrontalAdversarySnapshot;
  readonly stats: PersistedLifetimeStats;
  readonly recentNotice: string | null;
  readonly activeNotice: ActiveNotice | null;
  readonly crystalBatchNotice: CrystalBatchNotice | null;
  readonly captureGameOver: boolean;

  // Controls & Audio & Graphics & Language
  readonly language: LocaleId;
  readonly platformMuted: boolean;
  readonly saveBackend: ActiveStorageBackend;
  readonly doubleTapWindowMs: number;
  readonly audioMuted: boolean;
  readonly musicEnabled: boolean;
  readonly masterVolume: number;
  readonly musicVolume: number;
  readonly sfxVolume: number;
  readonly audioStatus: AudioStatusState;
  readonly quality: QualityLevel;
  readonly webglLost: boolean;
  readonly diagnosticsVisible: boolean;
  readonly diagnostics: LoopDiagnostics;
  readonly rendererDiagnostics: RendererDiagnostics;
  readonly jsHeapMB: number | null;
  readonly activeObjects: number;
  readonly activeSegments: number;
  readonly activeObstacles: number;
  readonly activeParticles: number;
  readonly activeEnemiesCount: number;
  readonly collisionChecksPerFrame: number;
  readonly registeredEnvironments: number;
  readonly sdkMode: 'BASIC_LAUNCH' | 'FULL';
  readonly sdkEnvironment: string;
  readonly saveDiagnostics: SaveDiagnosticsSnapshot;
  readonly secretWordDiagnostics: readonly SecretWordDiagnosticEntry[] | null;

  // Platform Ads, User, Ranking & Public Profile
  readonly platformUser: PlatformUserProfile | null;
  readonly platformDeviceType: PlatformDeviceType;
  readonly crazyGamesAvailable: boolean;
  readonly rewardedAdAvailable: boolean;
  readonly rewardedCrystalEligible: boolean;
  readonly rewardedCrystalCooldownSeconds: number;
  readonly rewardedReviveEligible: boolean;
  readonly adInFlight: boolean;
  readonly midgameShownThisDeath: boolean;
  readonly ranking: RankingSnapshot;
  readonly publicProfile: PublicPlayerProfile;

  // Startup Loading Progress (real asset & subsystem initialization)
  readonly loadingProgress: number;
  readonly loadingStageLabel: string;
  readonly assetsReady: boolean;
}

export interface RunCrystalBreakdown {
  readonly collected: number;
  readonly missions: number;
  readonly special: number;
  readonly total: number;
}

export type GameSnapshotListener = (snapshot: GameSnapshot) => void;

export class Game {
  readonly stateMachine = new GameStateMachine();
  readonly environmentRegistry = new EnvironmentRegistry();
  readonly storage = new LocalStorageAdapter();
  readonly saveManager = new SaveManager(this.storage);
  readonly platform: PlatformAdapter;
  readonly qualityManager: QualityManager;
  readonly audioManager: AudioManager;

  currencyManager: CurrencyManager;
  inventoryManager: InventoryManager;
  skinManager: SkinManager;
  customizationManager: CustomizationManager;
  wordCollectionManager: WordCollectionManager;
  abilityManager: AbilityManager;
  shopManager: ShopManager;
  missionManager: MissionManager;
  progressionManager: ProgressionManager;
  rankingService: RankingService;
  readonly chaserManager = new ChaserManager();
  readonly frontalAdversaryManager = new FrontalAdversaryManager();
  readonly notificationManager = new NotificationManager();

  readonly snake = new PlayerSnake();
  readonly difficultyManager = new DifficultyManager();
  readonly scoreSystem = new ScoreSystem();
  readonly collisionSystem = new CollisionSystem();
  readonly obstacleManager = new ObstacleManager();
  readonly collectibleManager = new CollectibleManager();
  readonly inputManager: InputManager;
  readonly snakeController: SnakeController;
  trackGenerator: TrackGenerator;

  private sceneManager: SceneManager | null = null;
  private loop: GameLoop | null = null;
  private listeners = new Set<GameSnapshotListener>();
  private unsubscribeInput: (() => void) | null = null;
  private unsubscribePlatformAuth: (() => void) | null = null;
  private unsubscribePlatformSettings: (() => void) | null = null;

  private activeSegments: ActiveTrackSegment[] = [];
  private persisted: PersistedPlayerData;
  private isNewRecord = false;
  private webglLost = false;
  private diagnosticsVisible = false;
  private uiPublishTimer = 0;
  private speedStreakTimer = 0;
  private crashDelayTimer = 0;
  private pendingGameOver = false;
  private captureGameOver = false;

  // Platform, Ad Rewards & Ranking state
  private platformUser: PlatformUserProfile | null = null;
  private platformDeviceType: PlatformDeviceType = null;
  private rankingTab: RankingMetricTab = 'DISTANCE';
  private currentRunId = '';
  private rewardedRevivesUsedInRun = 0;
  private lastRewardedAdTimestampMs = 0;
  private processedRewardTxIds: string[] = [];
  private adInFlight = false;
  private midgameShownThisDeath = false;
  private gameOverCounter = 0;
  private lastCollectionMilestone = 0;

  // Real startup asset bootstrap state
  private loadingProgress = 0;
  private loadingStageLabel = i18n.t('startup.initializingEngine');
  private assetsReady = false;
  private startupPresentationActive = false;
  private platformSessionReady = false;
  private disposed = false;

  // Run telemetry for accurate mission tracking
  private runTimeSeconds = 0;
  private prevAirTimeSeconds = 0;
  private prevLaneSwitchCount = 0;
  private laneSwitchesStreak = 0;
  private obstaclesClearedStreak = 0;
  private maxObstaclesStreakInRun = 0;
  private obstaclesClearedInRun = 0;
  private centerLaneDistRun = 0;
  private noHitDistRun = 0;
  private tookHitInRun = false;
  private chasesEscapedInRun = 0;
  private eaglesEscapedInRun = 0;
  private frontalDodgedInRun = 0;
  private runCollectedCrystals = 0;
  private runMissionCrystals = 0;
  private runSpecialCrystals = 0;
  private runCrystalsDeposited = 0;
  private runXpEarned = 0;
  private eagleAmbientCheckTimer = 0;
  private eagleStaggerTimer = 0;
  private lastTunnelWarnedStyle: string | null = null;
  private spawnedAnyLetterInRun = false;
  private lastBiomeId = 'ancient_forest';
  private crossedTransitionUids = new Set<string>();

  // Meta snapshot cache to avoid rebuilding heavy menu/ranking/40-mission arrays at 15Hz during PLAYING
  private metaCacheVersion = 1;
  private cachedMetaVersion = -1;
  private cachedRanking: RankingSnapshot | null = null;
  private cachedPublicProfile: PublicPlayerProfile | null = null;
  private cachedAllMissions: readonly MissionSnapshotItem[] | null = null;
  private cachedWordProgress: readonly WordProgressSnapshot[] | null = null;
  private cachedAppearance: ActiveAppearanceLoadout | null = null;
  private cachedPurchaseHistory: readonly PurchaseRecord[] | null = null;
  private cachedStats: PersistedLifetimeStats | null = null;
  private cachedAbilitiesRecord: PersistedAbilitiesRecord | null = null;
  private cachedInventory: Record<PowerUpType, number> | null = null;
  private cachedUnlockedSkins: readonly string[] | null = null;
  private cachedUnlockedHats: readonly string[] | null = null;
  private cachedUnlockedEffects: readonly string[] | null = null;
  private cachedUnlockedCharacters: readonly string[] | null = null;
  private readonly burstPoseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly streakPoseScratch: MutableWorldPose = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly surfaceScratch: MutableTrackSurfaceSample = {
    floorY: 0,
    surfaceSlopeRad: 0,
    onPlatform: false,
    onRamp: false,
    supportedAtLaneX: true,
    supportedLanes: [LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT],
    platformStyleId: null,
  };
  private readonly tunnelScratch: MutableTunnelConstraintSample = {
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
  private readonly collisionScratch: MutableCollisionResolution = {
    hitObstacle: null,
    collectedItems: [],
    dodgedObstacles: [],
  };
  private readonly visualStateScratch: { -readonly [K in keyof SceneVisualState]: SceneVisualState[K] } = {
    shieldActive: false,
    abilityBoostActive: false,
    abilityColorHex: undefined,
    chaserActive: false,
    chaserPhase: 'INACTIVE',
    chaserType: ChaserType.PREDATOR_EAGLE,
    chaserEagleState: undefined,
    chaserAltitudeMeters: 0,
    chaserShadowOffsetMeters: 0,
    chaserVisualForwardOffsetMeters: 0,
    chaserLateralOffsetX: 0,
    chaserBankAngleRad: 0,
    chaserPitchAngleRad: 0,
    chaserCarryingDebris: null,
    chaserCarryingDebrisSize: undefined,
    chaserDropHazards: undefined,
    chaserDistanceBehind: 0,
    chaserProximityPercent: 0,
    inTunnel: false,
    floorY: 0,
    tunnelStructuralRoofY: Infinity,
    tunnelAllowedLanes: [LaneIndex.LEFT, LaneIndex.CENTER, LaneIndex.RIGHT],
    metersToTunnelEntrance: Infinity,
    frontalActive: false,
    frontalPhase: 'INACTIVE',
    frontalType: 'CHARGER_BEAST',
    frontalDistanceS: 0,
    frontalLaneX: 0,
    frontalFloorY: 0,
    frontalSlopeRad: 0,
    frontalHesitationProgress: 0,
    frontalBehaviorState: undefined,
    frontalRetreatProgress: 0,
  };
  private lastPurchaseKey = '';
  private lastPurchaseAtMs = 0;

  private isPurchaseDebounced(key: string): boolean {
    const now = Date.now();
    if (this.lastPurchaseKey === key && now - this.lastPurchaseAtMs < 220) {
      return true;
    }
    this.lastPurchaseKey = key;
    this.lastPurchaseAtMs = now;
    return false;
  }

  private reconcileCompletedSecretWords(): boolean {
    const completedIds = this.wordCollectionManager.getCompletedCharacterIds();
    let unlockedAny = false;
    for (const charId of completedIds) {
      if (this.customizationManager.unlockSecretCharacterFromWord(charId)) {
        unlockedAny = true;
      }
    }
    return unlockedAny;
  }

  constructor(platformAdapter: PlatformAdapter = new CrazyGamesAdapter()) {
    this.platform = platformAdapter;
    this.saveManager.attachPlatform(this.platform);
    this.persisted = this.saveManager.load();
    i18n.setLocale(this.persisted.language ?? DEFAULT_LOCALE);
    this.loadingStageLabel = i18n.t('startup.initializingEngine');
    this.qualityManager = new QualityManager(this.persisted.quality);
    this.audioManager = new AudioManager(
      this.persisted.audioMuted,
      this.persisted.musicEnabled,
      this.persisted.masterVolume,
      this.persisted.musicVolume,
      this.persisted.sfxVolume,
    );
    const initialSettings = this.platform.getGameSettings?.();
    if (initialSettings) {
      this.audioManager.setPlatformMuted(initialSettings.muteAudio);
    }
    this.inputManager = new InputManager(130, this.persisted.doubleTapWindowMs);

    this.currencyManager = new CurrencyManager(
      this.persisted.walletCrystals,
      this.persisted.totalCrystals,
      this.persisted.purchaseHistory,
    );
    this.inventoryManager = new InventoryManager(this.persisted.inventory);
    this.skinManager = new SkinManager(
      this.persisted.unlockedSkins,
      this.persisted.selectedSkinId,
    );
    this.customizationManager = new CustomizationManager({
      unlockedSkins: this.persisted.unlockedSkins,
      selectedSkinId: this.persisted.selectedSkinId,
      unlockedHats: this.persisted.unlockedHats,
      selectedHatId: this.persisted.selectedHatId,
      unlockedEffects: this.persisted.unlockedEffects,
      selectedEffectId: this.persisted.selectedEffectId,
      unlockedCharacters: this.persisted.unlockedCharacters,
      selectedCharacterId: this.persisted.selectedCharacterId,
    });
    this.wordCollectionManager = new WordCollectionManager(
      this.persisted.collectedLettersByWord,
      {
        runsSinceLastLetter: this.persisted.runsSinceLastLetter,
        lastSpawnedWordId: this.persisted.lastSpawnedWordId,
        lastSpawnedLetter: this.persisted.lastSpawnedLetter,
        lastLetterTimestampMs: this.persisted.lastLetterTimestampMs,
        activeObjectiveSnakeId: this.persisted.activeObjectiveSnakeId,
        recentSpawnedWordIds: this.persisted.recentSpawnedWordIds,
        recentSpawnedLetters: this.persisted.recentSpawnedLetters,
        letterSpawnCounts: this.persisted.letterSpawnCounts,
        wordSpawnCounts: this.persisted.wordSpawnCounts,
      },
    );
    this.reconcileCompletedSecretWords();
    this.abilityManager = new AbilityManager(
      this.persisted.abilities,
      this.persisted.equippedAbilityId,
      this.inventoryManager,
      this.persisted.shieldEquipped,
      this.persisted.shieldConsumedNotice,
    );
    this.shopManager = new ShopManager(
      this.currencyManager,
      this.inventoryManager,
      this.skinManager,
    );
    this.missionManager = new MissionManager(
      this.persisted.missions,
      this.persisted.activeRunMissionIds,
      {
        recentMissionIds: this.persisted.recentMissionIds,
        dailyCycleKey: this.persisted.dailyCycleKey,
        weeklyCycleKey: this.persisted.weeklyCycleKey,
        playerLevel: this.persisted.level,
      },
    );
    this.progressionManager = new ProgressionManager(
      this.persisted.xp,
      this.persisted.level,
      this.persisted.stats,
    );
    this.lastRewardedAdTimestampMs = this.persisted.lastRewardedAdTimestampMs ?? 0;
    this.processedRewardTxIds = [...(this.persisted.processedRewardTxIds ?? [])];
    this.rankingService = new RankingService(
      this.persisted.rankingState ?? {
        seasonKey: '',
        seasonalBestDistance: 0,
        seasonalBestScore: 0,
        allTimeBestDistance: 0,
        allTimeBestScore: 0,
        recentValidRuns: [],
      },
    );

    for (const env of ALL_ENVIRONMENTS) {
      this.environmentRegistry.register(env);
    }

    this.trackGenerator = new TrackGenerator(
      this.environmentRegistry,
      WORLD_CONFIG.defaultSeed,
      this.wordCollectionManager,
    );
    this.snakeController = new SnakeController(this.snake, this.audioManager);
  }

  private hydrateFromPersisted(data: PersistedPlayerData): void {
    this.metaCacheVersion += 1;
    this.persisted = data;
    i18n.setLocale(data.language ?? DEFAULT_LOCALE);
    this.processedRewardTxIds = [...(data.processedRewardTxIds ?? [])];
    this.lastRewardedAdTimestampMs = data.lastRewardedAdTimestampMs ?? 0;
    this.qualityManager.setLevel(data.quality);
    this.inputManager.setDoubleTapWindowMs(data.doubleTapWindowMs);
    this.audioManager.setMasterVolume(data.masterVolume);
    this.audioManager.setMusicVolume(data.musicVolume);
    this.audioManager.setSfxVolume(data.sfxVolume);
    if (this.audioManager.isMuted() !== data.audioMuted) {
      this.audioManager.toggleMuted();
    }
    if (this.audioManager.isMusicEnabled() !== data.musicEnabled) {
      this.audioManager.toggleMusic();
    }

    // Rehidrata os managers de meta-progressão com segurança (nunca interrompe corrida ativa)
    const isPlaying = this.stateMachine.getPhase() === GamePhase.PLAYING;
    if (!isPlaying) {
      this.currencyManager = new CurrencyManager(
        data.walletCrystals,
        data.totalCrystals,
        data.purchaseHistory,
      );
      this.inventoryManager = new InventoryManager(data.inventory);
      this.skinManager = new SkinManager(data.unlockedSkins, data.selectedSkinId);
      this.customizationManager = new CustomizationManager({
        unlockedSkins: data.unlockedSkins,
        selectedSkinId: data.selectedSkinId,
        unlockedHats: data.unlockedHats,
        selectedHatId: data.selectedHatId,
        unlockedEffects: data.unlockedEffects,
        selectedEffectId: data.selectedEffectId,
        unlockedCharacters: data.unlockedCharacters,
        selectedCharacterId: data.selectedCharacterId,
      });
      this.wordCollectionManager = new WordCollectionManager(data.collectedLettersByWord, {
        runsSinceLastLetter: data.runsSinceLastLetter,
        lastSpawnedWordId: data.lastSpawnedWordId,
        lastSpawnedLetter: data.lastSpawnedLetter,
        lastLetterTimestampMs: data.lastLetterTimestampMs,
        activeObjectiveSnakeId: data.activeObjectiveSnakeId,
        recentSpawnedWordIds: data.recentSpawnedWordIds,
        recentSpawnedLetters: data.recentSpawnedLetters,
        letterSpawnCounts: data.letterSpawnCounts,
        wordSpawnCounts: data.wordSpawnCounts,
      });
      this.trackGenerator.setWordCollectionManager(this.wordCollectionManager);
      this.reconcileCompletedSecretWords();
      this.abilityManager = new AbilityManager(
        data.abilities,
        data.equippedAbilityId,
        this.inventoryManager,
        data.shieldEquipped,
        data.shieldConsumedNotice,
      );
      this.shopManager = new ShopManager(
        this.currencyManager,
        this.inventoryManager,
        this.skinManager,
      );
      this.missionManager = new MissionManager(data.missions, data.activeRunMissionIds, {
        recentMissionIds: data.recentMissionIds,
        dailyCycleKey: data.dailyCycleKey,
        weeklyCycleKey: data.weeklyCycleKey,
        playerLevel: data.level,
      });
      this.progressionManager = new ProgressionManager(data.xp, data.level, data.stats);
      this.rankingService = new RankingService(
        data.rankingState ?? {
          seasonKey: '',
          seasonalBestDistance: 0,
          seasonalBestScore: 0,
          allTimeBestDistance: 0,
          allTimeBestScore: 0,
          recentValidRuns: [],
        },
      );
      this.trackGenerator = new TrackGenerator(
        this.environmentRegistry,
        WORLD_CONFIG.defaultSeed,
        this.wordCollectionManager,
      );
      this.sceneManager?.setAppearance(this.customizationManager.resolveAppearance());
      this.sceneManager?.applyQualitySettings();
    }
  }

  private nextDynamicSeed(): number {
    return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || WORLD_CONFIG.defaultSeed;
  }

  setStartupPresentationActive(active: boolean): void {
    this.startupPresentationActive = active;
  }

  private setLoadingStatus(progress: number, stageLabel: string): void {
    this.loadingProgress = clamp(progress, 0, 1);
    this.loadingStageLabel = stageLabel;
    this.emitSnapshot();
  }

  private preloadImageAsset(url: string): Promise<void> {
    if (typeof Image === 'undefined') return Promise.resolve();
    return new Promise((resolve) => {
      const img = new Image();
      const done = () => resolve();
      img.onload = done;
      img.onerror = done;
      img.src = url;
      window.setTimeout(done, 1500);
    });
  }

  private syncPlatformCollectionCompletion(triggerMilestoneHappytime = false): void {
    const result = this.platform.syncCollectionCompletion?.(
      this.customizationManager.getUnlockedSkins(),
      this.customizationManager.getUnlockedCharacters(),
    );
    if (!result) return;
    const pct = result.completionPercentage;
    const milestone = pct >= 100 ? 100 : pct >= 75 ? 75 : pct >= 50 ? 50 : pct >= 25 ? 25 : 0;
    if (triggerMilestoneHappytime && result.reportedToSdk && milestone > this.lastCollectionMilestone) {
      this.lastCollectionMilestone = milestone;
      this.platform.happyTime();
    } else if (milestone > this.lastCollectionMilestone) {
      this.lastCollectionMilestone = milestone;
    }
  }

  private async initializePlatformSession(): Promise<void> {
    try {
      const initRes = await this.platform.init();
      if (this.disposed) return;

      // Aplica muteAudio da plataforma (CrazyGames SDK v3 settings + query flag local)
      const currentSettings = this.platform.getGameSettings?.();
      if (currentSettings) {
        this.audioManager.setPlatformMuted(currentSettings.muteAudio);
      }
      this.unsubscribePlatformSettings?.();
      this.unsubscribePlatformSettings =
        this.platform.subscribeSettingsChanges?.((nextSettings) => {
          if (this.disposed) return;
          this.audioManager.setPlatformMuted(nextSettings.muteAudio);
          this.emitSnapshot();
        }) ?? null;

      if (initRes.available) {
        this.platformDeviceType = this.platform.getDeviceType?.() ?? null;
        if (this.platform.isDataStorageAvailable?.()) {
          const synced = this.saveManager.syncFromPlatform();
          this.hydrateFromPersisted(synced);
        }
        // Basic Launch: guest-first play without automatic SDK.user auth calls or prompts
        if (!this.platform.isBasicLaunchMode?.()) {
          if (this.platform.getUser) {
            this.platformUser = await this.platform.getUser();
          }
          this.unsubscribePlatformAuth?.();
          this.unsubscribePlatformAuth =
            this.platform.subscribeAuthChanges?.((nextUser) => {
              if (this.disposed) return;
              this.platformUser = nextUser;
              if (this.platform.isDataStorageAvailable?.()) {
                const synced = this.saveManager.syncFromPlatform();
                this.hydrateFromPersisted(synced);
              }
              this.syncPlatformCollectionCompletion(false);
              this.emitSnapshot();
            }) ?? null;
        }
        this.syncPlatformCollectionCompletion(false);
      }
      this.emitSnapshot();
    } catch (err) {
      console.warn('[Game] Platform session initialization failed; continuing in local standalone mode.', err);
    } finally {
      this.platformSessionReady = true;
    }
  }

  private async runRealAssetBootstrap(autostart: boolean, explicitSeed?: number): Promise<void> {
    try {
      this.setLoadingStatus(0.12, i18n.t('startup.initializingEngine'));
      await this.initializePlatformSession();
      if (this.disposed) return;

      // SDK v3 oficial: loadingStart deve ser chamado somente após await SDK.init()
      this.platform.loadingStart?.();
      this.setLoadingStatus(0.26, i18n.t('startup.loadingBiomes'));

      // Aguarda um frame para a tela de carregamento pintar antes do preload de mídia leve
      await new Promise<void>((r) => window.setTimeout(r, 16));
      if (this.disposed) return;

      this.setLoadingStatus(0.55, i18n.t('startup.preparingSerpent'));
      await this.preloadImageAsset(CRAZYGAMES_LOGO_WHITE_URL);
      if (this.disposed) return;

      // Música de corrida e música da águia carregam sob demanda (nunca na inicialização)
      this.setLoadingStatus(0.86, i18n.t('startup.calibratingSystems'));
      await new Promise<void>((r) => window.setTimeout(r, 16));
      if (this.disposed) return;
    } catch (err) {
      console.error('[Game] Non-fatal error during startup bootstrap; recovering to menu:', err);
      if (this.disposed) return;
    }

    this.assetsReady = true;
    this.setLoadingStatus(1.0, i18n.t('startup.ready'));
    this.platform.loadingStop?.();
    this.stateMachine.transition(GamePhase.READY);

    if (autostart) {
      this.startGame(false, explicitSeed);
    } else {
      this.emitSnapshot();
    }

    // Sincronização opcional de ranking ocorre em segundo plano, sem bloquear loadingStop()
    void this.rankingService
      .flushPendingSubmissions()
      .then(() => this.rankingService.refreshRemoteLeaderboard(this.rankingTab))
      .then(() => {
        if (!this.disposed) {
          this.metaCacheVersion += 1;
          this.emitSnapshot();
        }
      })
      .catch((err) => {
        console.warn('[Game] Optional background leaderboard sync skipped:', err);
      });
  }

  mount(container: HTMLElement, autostart = false, explicitSeed?: number): void {
    if (this.sceneManager) return;
    this.disposed = false;
    this.assetsReady = false;
    this.loadingProgress = 0.06;
    this.loadingStageLabel = i18n.t('startup.initializingEngine');
    this.startupPresentationActive = !autostart;

    this.sceneManager = new SceneManager(
      container,
      this.qualityManager,
      this.customizationManager.resolveAppearance(),
      (lost) => {
        this.webglLost = lost;
        if (lost) {
          if (this.stateMachine.getPhase() === GamePhase.PLAYING) {
            this.pauseGame();
          }
        } else {
          this.sceneManager?.handleResize();
          this.sceneManager?.applyQualitySettings();
        }
        this.emitSnapshot();
      },
    );

    this.inputManager.attach(container);
    this.unsubscribeInput = this.inputManager.onSystemAction((action) => {
      if (this.startupPresentationActive) return;
      const phase = this.stateMachine.getPhase();
      if (action === 'START' && phase === GamePhase.READY) {
        this.startGame(true);
      } else if (action === 'PAUSE') {
        if (phase === GamePhase.PLAYING) this.pauseGame();
        else if (phase === GamePhase.PAUSED) this.resumeGame();
      } else if (action === 'MUTE') {
        this.toggleMute();
      } else if (action === 'DIAGNOSTICS') {
        this.toggleDiagnostics();
      } else if (action === 'ACTIVATE_ABILITY' && phase === GamePhase.PLAYING) {
        this.activateEquippedAbility();
      }
    });

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.handleAudioUnlockGesture, { passive: true });
      window.addEventListener('keydown', this.handleAudioUnlockGesture, { passive: true });
      window.addEventListener('online', this.handleNetworkOnline);
      window.addEventListener('pagehide', this.handlePageHide);
      window.addEventListener('pageshow', this.handleAudioRecovery);
      window.addEventListener('focus', this.handleAudioRecovery);
    }

    this.resetWorld(explicitSeed ?? WORLD_CONFIG.defaultSeed);

    const scheduleAfterDraw = this.qualityManager.isSoftwareGl
      ? this.sceneManager.scheduleAfterDraw
      : undefined;

    this.loop = new GameLoop((dt, elapsed) => this.tick(dt, elapsed), scheduleAfterDraw);
    this.loop.start();

    if (autostart) {
      this.assetsReady = true;
      this.loadingProgress = 1;
      this.loadingStageLabel = i18n.t('startup.ready');
      this.stateMachine.transition(GamePhase.READY);
      this.startGame(false, explicitSeed);
      void this.initializePlatformSession().then(async () => {
        if (this.disposed) return;
        if (this.stateMachine.getPhase() === GamePhase.PLAYING) {
          this.platform.gameplayStart();
        }
        await this.rankingService.flushPendingSubmissions();
        await this.rankingService.refreshRemoteLeaderboard(this.rankingTab);
        this.emitSnapshot();
      });
    } else {
      this.emitSnapshot();
      void this.runRealAssetBootstrap(false, explicitSeed);
    }
  }

  private handleAudioUnlockGesture = (): void => {
    this.audioManager.unlockFromUserGesture();
  };

  private handleAudioRecovery = (): void => {
    if (this.disposed) return;
    this.audioManager.recoverFromInterruption();
  };

  private handleNetworkOnline = (): void => {
    if (this.disposed) return;
    void this.rankingService.flushPendingSubmissions().then(() => {
      if (!this.disposed) {
        void this.rankingService.refreshRemoteLeaderboard(this.rankingTab).then(() => {
          if (!this.disposed) this.emitSnapshot();
        });
      }
    });
  };

  private handlePageHide = (): void => {
    this.saveManager.flushPendingSave();
    if (this.platformSessionReady) {
      this.persistAll();
    }
    if (this.stateMachine.getPhase() === GamePhase.PLAYING) {
      this.pauseGame();
    }
  };

  private handleVisibilityChange = (): void => {
    if (typeof document !== 'undefined' && document.hidden) {
      this.inputManager.clearBuffer();
      this.saveManager.flushPendingSave();
      if (this.platformSessionReady) {
        this.persistAll();
      }
      // Regra CrazyGames: alternar aba do navegador NÃO é pausa do jogo e NÃO deve disparar gameplayStop().
      // O GameLoop já suspende frames em aba oculta; aqui apenas silenciamos o Web Audio temporariamente.
      this.audioManager.setVisibilitySuspended(true);
    } else {
      this.audioManager.setVisibilitySuspended(false);
      this.audioManager.recoverFromInterruption();
    }
  };

  startGame(withSound = true, explicitSeed?: number): void {
    const phase = this.stateMachine.getPhase();
    if (phase === GamePhase.READY || phase === GamePhase.GAME_OVER) {
      this.resetWorld(explicitSeed ?? this.nextDynamicSeed());
      if (this.stateMachine.transition(GamePhase.PLAYING)) {
        if (withSound) {
          this.audioManager.unlockFromUserGesture();
          this.audioManager.playUiConfirm();
          this.audioManager.startMusic();
        }
        this.platform.gameplayStart();
        // Progressive loading: defer adversary 3D models & future biome materials until after gameplayStart
        void this.sceneManager?.preloadDeferredRunVisuals();
        this.persistAll();
        this.emitSnapshot();
      }
    }
  }

  pauseGame(): void {
    if (this.stateMachine.getPhase() === GamePhase.PLAYING) {
      this.inputManager.clearBuffer();
      if (this.stateMachine.transition(GamePhase.PAUSED)) {
        this.audioManager.pauseMusic();
        this.platform.gameplayStop();
        this.emitSnapshot();
      }
    }
  }

  resumeGame(): void {
    if (this.stateMachine.getPhase() === GamePhase.PAUSED) {
      this.inputManager.clearBuffer();
      if (this.stateMachine.transition(GamePhase.PLAYING)) {
        this.audioManager.unlockFromUserGesture();
        this.audioManager.playUiConfirm();
        this.audioManager.resumeMusic();
        this.platform.gameplayStart();
        void this.sceneManager?.preloadDeferredRunVisuals();
        this.emitSnapshot();
      }
    }
  }

  restartGame(explicitSeed?: number): void {
    this.resetWorld(explicitSeed ?? this.nextDynamicSeed());
    const phase = this.stateMachine.getPhase();
    if (phase === GamePhase.PAUSED || phase === GamePhase.GAME_OVER) {
      if (this.stateMachine.transition(GamePhase.PLAYING)) {
        this.audioManager.playUiConfirm();
        this.audioManager.startMusic();
        this.platform.gameplayStart();
        void this.sceneManager?.preloadDeferredRunVisuals();
        this.persistAll();
        this.emitSnapshot();
      }
    } else if (phase === GamePhase.PLAYING) {
      this.audioManager.playUiConfirm();
      this.persistAll();
      this.emitSnapshot();
    }
  }

  returnToMenu(): void {
    this.resetWorld(WORLD_CONFIG.defaultSeed);
    this.audioManager.stopMusic();
    if (this.stateMachine.getPhase() !== GamePhase.READY) {
      if (this.stateMachine.transition(GamePhase.READY)) {
        this.platform.gameplayStop();
        this.emitSnapshot();
      }
    }
  }

  // --- Shop Shield Equip + Independent Pickup Upgrades ---

  equipShield(equip: boolean): boolean {
    if (this.stateMachine.getPhase() === GamePhase.PLAYING) return false;
    if (!this.abilityManager.equipShield(equip)) return false;
    this.audioManager.playUiConfirm();
    this.setNotice(
      equip ? i18n.t('shop.shieldEquippedHint') : i18n.t('shop.shieldUnequippedHint'),
    );
    this.persistAll();
    this.emitSnapshot();
    return true;
  }

  equipAbility(id: AbilityId): boolean {
    if (id !== AbilityId.SHIELD) return false;
    return this.equipShield(true);
  }

  unlockAbility(id: AbilityId): { ok: boolean; reason: string } {
    if (this.isPurchaseDebounced(`unlock_ability_${id}`)) {
      return { ok: false, reason: 'DEBOUNCED' };
    }
    const res = this.abilityManager.unlockAbility(id, this.currencyManager);
    if (res.ok) {
      this.audioManager.playLevelUp();
      this.missionManager.selectRunMissions(this.abilityManager.getEquippedId(), false);
      this.setNotice(i18n.t('custom.purchasedNotice', { name: translateAbility(id).name }));
      this.persistAll();
      this.emitSnapshot();
    }
    return res;
  }

  upgradeAbility(id: AbilityId): { ok: boolean; reason: string; newLevel: number } {
    if (this.isPurchaseDebounced(`upgrade_ability_${id}`)) {
      return { ok: false, reason: 'DEBOUNCED', newLevel: this.abilityManager.getLevel(id) };
    }
    const res = this.abilityManager.upgradeAbility(id, this.currencyManager);
    if (res.ok) {
      this.audioManager.playLevelUp();
      this.setNotice(
        i18n.t('abilities.upgradeSuccess', {
          name: translateAbility(id).shortName,
          level: res.newLevel,
        }),
      );
      this.persistAll();
      this.emitSnapshot();
    }
    return res;
  }

  activateEquippedAbility(): boolean {
    if (this.stateMachine.getPhase() !== GamePhase.PLAYING) return false;
    if (!this.abilityManager.activateEquipped(true)) return false;

    const equippedId = this.abilityManager.getEquippedId();
    const spec = ABILITY_CATALOG[equippedId];
    const loc = translateAbility(equippedId);
    const stats = this.abilityManager.getStats(equippedId);
    this.audioManager.playPowerUpActivate();
    this.setNotice(
      stats.durationSeconds === null
        ? i18n.t('notice.shieldActivated')
        : `${loc.shortName} ${i18n.t('common.levelShort')}${stats.level} (${stats.durationSeconds}s)`,
    );

    const p = this.snake.getPosition();
    const world = sampleTrackPathWorldPoseInto(
      this.activeSegments,
      this.snake.getDistanceTraveled(),
      p.x,
      p.y + 0.6,
      this.burstPoseScratch,
    );
    this.sceneManager?.effectsManager.emitBurst(world.x, world.y, world.z, spec.colorNum, 12, 4.4);
    this.emitSnapshot();
    return true;
  }

  // --- Modular Customization (Skins + Hats + Effects + Secret Word Characters) ---

  buyBodySkin(skinId: string): { ok: boolean; reason: string } {
    if (this.isPurchaseDebounced(`skin_${skinId}`)) {
      return { ok: false, reason: 'DEBOUNCED' };
    }
    const res = this.customizationManager.buySkin(skinId, this.currencyManager);
    if (res.ok) {
      this.audioManager.playLevelUp();
      const spec = BODY_SKIN_CATALOG.find((s) => s.id === skinId);
      const name = spec ? translateBodySkin(spec).name : skinId;
      this.sceneManager?.setAppearance(this.customizationManager.resolveAppearance());
      this.setNotice(i18n.t('notice.skinUnlocked', { name }));
      this.persistAll();
      this.syncPlatformCollectionCompletion(true);
      if (
        spec &&
        (spec.rarity === 'LENDARIA' ||
          spec.rarity === 'MITICA' ||
          spec.rarity === 'ESPECIAL' ||
          spec.rarity === 'SECRETA')
      ) {
        this.platform.happyTime();
      }
      this.emitSnapshot();
    }
    return res;
  }

  selectBodySkin(skinId: string): boolean {
    if (!this.customizationManager.selectSkin(skinId)) return false;
    this.audioManager.playUiConfirm();
    this.sceneManager?.setAppearance(this.customizationManager.resolveAppearance());
    this.persistAll();
    this.emitSnapshot();
    return true;
  }

  buyHat(hatId: string): { ok: boolean; reason: string } {
    if (this.isPurchaseDebounced(`hat_${hatId}`)) {
      return { ok: false, reason: 'DEBOUNCED' };
    }
    const res = this.customizationManager.buyHat(hatId, this.currencyManager);
    if (res.ok) {
      this.audioManager.playLevelUp();
      const spec = HAT_CATALOG.find((h) => h.id === hatId);
      const name = spec ? translateHat(spec).name : hatId;
      this.sceneManager?.setAppearance(this.customizationManager.resolveAppearance());
      this.setNotice(i18n.t('notice.hatUnlocked', { name }));
      this.persistAll();
      this.emitSnapshot();
    }
    return res;
  }

  selectHat(hatId: string): boolean {
    if (!this.customizationManager.selectHat(hatId)) return false;
    this.audioManager.playUiConfirm();
    this.sceneManager?.setAppearance(this.customizationManager.resolveAppearance());
    this.persistAll();
    this.emitSnapshot();
    return true;
  }

  buyBodyEffect(effectId: string): { ok: boolean; reason: string } {
    if (this.isPurchaseDebounced(`effect_${effectId}`)) {
      return { ok: false, reason: 'DEBOUNCED' };
    }
    const res = this.customizationManager.buyEffect(effectId, this.currencyManager);
    if (res.ok) {
      this.audioManager.playLevelUp();
      const spec = BODY_EFFECT_CATALOG.find((e) => e.id === effectId);
      const name = spec ? translateBodyEffect(spec).name : effectId;
      this.sceneManager?.setAppearance(this.customizationManager.resolveAppearance());
      this.setNotice(i18n.t('notice.effectUnlocked', { name }));
      this.persistAll();
      this.emitSnapshot();
    }
    return res;
  }

  selectBodyEffect(effectId: string): boolean {
    if (!this.customizationManager.selectEffect(effectId)) return false;
    this.audioManager.playUiConfirm();
    this.sceneManager?.setAppearance(this.customizationManager.resolveAppearance());
    this.persistAll();
    this.emitSnapshot();
    return true;
  }

  selectSecretCharacter(characterId: string | null): boolean {
    if (!this.customizationManager.selectSecretCharacter(characterId)) return false;
    this.audioManager.playUiConfirm();
    this.sceneManager?.setAppearance(this.customizationManager.resolveAppearance());
    if (characterId) {
      const char = SECRET_CHARACTER_CATALOG.find((c) => c.id === characterId);
      if (char) {
        this.setNotice(
          `${translateSecretCharacter(char, true).name} — ${i18n.t('secrets.equippedForm')}`,
        );
      }
    }
    this.persistAll();
    this.emitSnapshot();
    return true;
  }

  /**
   * Switches the active secret snake unlock objective by its real catalog ID.
   * Invalidates any stale uncollected secret letters currently on active track segments
   * without touching any snake's saved progress.
   */
  selectActiveSecretObjective(characterId: string): boolean {
    const res = this.wordCollectionManager.setActiveObjective(characterId);
    if (!res.changed) return false;
    this.invalidateStaleTrackSecretLetters();
    this.audioManager.playUiConfirm();
    this.persistAll();
    this.emitSnapshot();
    return true;
  }

  private invalidateStaleTrackSecretLetters(): void {
    const activeObjectiveId = this.wordCollectionManager.getActiveObjectiveId();
    const activeSnakeId = this.wordCollectionManager.getActiveObjectiveSnakeId();
    for (let i = 0; i < this.activeSegments.length; i++) {
      const cols = this.activeSegments[i].collectibles;
      for (let j = 0; j < cols.length; j++) {
        const col = cols[j];
        if (col.type !== CollectibleType.SECRET_LETTER || col.collected || !col.active) continue;
        const ld = col.letterData;
        if (
          !ld ||
          !activeObjectiveId ||
          !activeSnakeId ||
          ld.objectiveId !== activeObjectiveId ||
          (ld.snakeId || ld.characterId) !== activeSnakeId
        ) {
          col.active = false;
        }
      }
    }
  }

  // --- Economy / Revive Shop ---

  buyPowerUp(type: PowerUpType): PurchaseResult {
    if (this.isPurchaseDebounced(`powerup_${type}`)) {
      return { ok: false, reason: 'DUPLICATE_TX', newBalance: this.currencyManager.getBalance() };
    }
    const res = this.shopManager.buyPowerUp(type);
    if (res.ok) {
      if (type === PowerUpType.SHIELD) {
        this.abilityManager.onShieldPurchased();
        this.setNotice(i18n.t('shop.purchaseSuccess', { item: translatePowerUp(type).name }));
      } else {
        this.setNotice(i18n.t('shop.purchaseSuccess', { item: translatePowerUp(type).name }));
      }
      this.audioManager.playUiConfirm();
      this.persistAll();
      this.emitSnapshot();
    }
    return res;
  }

  private performSafeRevive(noticeTitle: string): boolean {
    this.abilityManager.grantReviveInvulnerability(2.6);
    if (this.chaserManager.isActive()) {
      this.chaserManager.onShieldUsed(true);
    }
    const tunnelConstraint = sampleTunnelConstraintsInto(
      this.activeSegments,
      this.snake.getDistanceTraveled(),
      this.tunnelScratch,
    );
    const safeLane = tunnelConstraint.inTunnel ? tunnelConstraint.allowedLanes[0] : undefined;
    this.snake.reviveSafe(safeLane);
    this.pendingGameOver = false;
    this.captureGameOver = false;
    this.crashDelayTimer = 0;

    // Desativa obstáculos imediatamente à frente para ressuscitar com segurança
    const snakeZ = this.snake.getPosition().z;
    for (const obs of this.obstacleManager.getActiveObstacles()) {
      if (obs.z <= snakeZ + 4 && obs.z >= snakeZ - 18) {
        obs.active = false;
      }
    }

    if (this.stateMachine.transition(GamePhase.PLAYING)) {
      this.audioManager.playLevelUp();
      this.audioManager.startMusic();
      this.platform.gameplayStart();
      this.setNotice(noticeTitle);
      this.persistAll();
      this.emitSnapshot();
      return true;
    }
    return false;
  }

  reviveFromGameOver(): boolean {
    if (this.stateMachine.getPhase() !== GamePhase.GAME_OVER) return false;
    if (!this.inventoryManager.consumeItem(PowerUpType.REVIVE, 1)) return false;
    return this.performSafeRevive(i18n.t('notice.reviveUsed'));
  }

  private async runWithAdOverlayPause(
    adFn: () => Promise<AdRequestResult>,
  ): Promise<AdRequestResult> {
    if (this.adInFlight || this.platform.isAdInFlight?.()) {
      return { ok: false, reason: 'IN_FLIGHT' };
    }
    // Regra CrazyGames: nunca exibir anúncios durante uma corrida ativa
    if (this.stateMachine.getPhase() === GamePhase.PLAYING) {
      return { ok: false, reason: 'AD_ERROR' };
    }
    this.adInFlight = true;
    this.inputManager.setControlsLocked(true);
    this.emitSnapshot();

    try {
      // Áudio é silenciado somente quando o callback adStarted disparar efetivamente
      return await adFn();
    } finally {
      this.adInFlight = false;
      this.audioManager.setAdMuted(false);
      this.inputManager.setControlsLocked(false);
      this.emitSnapshot();
    }
  }

  getRewardedCrystalCooldownSeconds(nowMs: number = Date.now()): number {
    const elapsed = Math.max(0, nowMs - this.lastRewardedAdTimestampMs);
    if (elapsed >= AD_REWARD_BALANCE.cooldownMs) return 0;
    return Math.ceil((AD_REWARD_BALANCE.cooldownMs - elapsed) / 1000);
  }

  isRewardedCrystalsEligible(nowMs: number = Date.now()): boolean {
    if (this.adInFlight) return false;
    if (!this.platform.isRewardedAdAvailable?.()) return false;
    if (this.currencyManager.getBalance() > AD_REWARD_BALANCE.lowCrystalThreshold) return false;
    return nowMs - this.lastRewardedAdTimestampMs >= AD_REWARD_BALANCE.cooldownMs;
  }

  isRewardedReviveEligible(nowMs: number = Date.now()): boolean {
    if (this.stateMachine.getPhase() !== GamePhase.GAME_OVER) return false;
    if (this.adInFlight || this.midgameShownThisDeath) return false;
    if (this.rewardedRevivesUsedInRun >= AD_REWARD_BALANCE.maxRewardedRevivesPerRun) return false;
    if (!this.platform.isRewardedAdAvailable?.()) return false;
    return nowMs - this.lastRewardedAdTimestampMs >= AD_REWARD_BALANCE.cooldownMs;
  }

  async requestRewardedCrystals(
    txId?: string,
    nowMs: number = Date.now(),
  ): Promise<{ readonly ok: boolean; readonly reason: string; readonly awarded: number }> {
    if (!this.platform.isRewardedAdAvailable?.() || !this.platform.requestAd) {
      return { ok: false, reason: 'SDK_UNAVAILABLE', awarded: 0 };
    }
    if (this.currencyManager.getBalance() > AD_REWARD_BALANCE.lowCrystalThreshold) {
      return { ok: false, reason: 'BALANCE_NOT_LOW', awarded: 0 };
    }
    if (nowMs - this.lastRewardedAdTimestampMs < AD_REWARD_BALANCE.cooldownMs) {
      return { ok: false, reason: 'COOLDOWN', awarded: 0 };
    }
    const resolvedTxId =
      txId ?? `rc_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
    if (this.processedRewardTxIds.includes(resolvedTxId)) {
      return { ok: false, reason: 'DUPLICATE_TX', awarded: 0 };
    }

    const res = await this.runWithAdOverlayPause(() =>
      this.platform.requestAd!('rewarded', {
        onAdStarted: () => {
          this.audioManager.setAdMuted(true);
          this.inputManager.setControlsLocked(true);
        },
      }),
    );

    if (!res.ok) {
      this.setNotice(i18n.t('notice.adRewardFailed'));
      this.emitSnapshot();
      return { ok: false, reason: res.reason, awarded: 0 };
    }

    if (this.processedRewardTxIds.includes(resolvedTxId)) {
      return { ok: false, reason: 'DUPLICATE_TX', awarded: 0 };
    }

    const reward = AD_REWARD_BALANCE.rewardedCrystalsAmount;
    this.processedRewardTxIds = [...this.processedRewardTxIds.slice(-39), resolvedTxId];
    this.lastRewardedAdTimestampMs = Date.now();
    this.currencyManager.earn(reward);
    this.audioManager.playCrystalCollect(0, true);
    this.pushNotice(
      'HIGH',
      i18n.t('notice.adRewardGranted', { amount: reward }),
      undefined,
      '#22d3ee',
      resolvedTxId,
    );
    this.persistAll();
    this.emitSnapshot();
    return { ok: true, reason: 'FINISHED', awarded: reward };
  }

  async requestRewardedRevive(
    txId?: string,
    nowMs: number = Date.now(),
  ): Promise<{ readonly ok: boolean; readonly reason: string }> {
    if (this.stateMachine.getPhase() !== GamePhase.GAME_OVER) {
      return { ok: false, reason: 'INVALID_PHASE' };
    }
    if (this.midgameShownThisDeath) {
      return { ok: false, reason: 'MIDGAME_ALREADY_SHOWN' };
    }
    if (this.rewardedRevivesUsedInRun >= AD_REWARD_BALANCE.maxRewardedRevivesPerRun) {
      return { ok: false, reason: 'RUN_LIMIT_REACHED' };
    }
    if (nowMs - this.lastRewardedAdTimestampMs < AD_REWARD_BALANCE.cooldownMs) {
      return { ok: false, reason: 'COOLDOWN' };
    }
    if (!this.platform.isRewardedAdAvailable?.() || !this.platform.requestAd) {
      return { ok: false, reason: 'SDK_UNAVAILABLE' };
    }
    const resolvedTxId =
      txId ?? `rv_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
    if (this.processedRewardTxIds.includes(resolvedTxId)) {
      return { ok: false, reason: 'DUPLICATE_TX' };
    }

    const res = await this.runWithAdOverlayPause(() =>
      this.platform.requestAd!('rewarded', {
        onAdStarted: () => {
          this.audioManager.setAdMuted(true);
          this.inputManager.setControlsLocked(true);
        },
      }),
    );

    if (!res.ok) {
      this.setNotice(i18n.t('notice.adRewardFailed'));
      this.emitSnapshot();
      return { ok: false, reason: res.reason };
    }

    this.processedRewardTxIds = [...this.processedRewardTxIds.slice(-39), resolvedTxId];
    this.lastRewardedAdTimestampMs = Date.now();
    this.rewardedRevivesUsedInRun += 1;
    const revived = this.performSafeRevive(i18n.t('notice.reviveUsed'));
    return { ok: revived, reason: revived ? 'FINISHED' : 'TRANSITION_FAILED' };
  }

  setRankingMetricTab(tab: RankingMetricTab): void {
    this.rankingTab = tab;
    this.metaCacheVersion += 1;
    this.emitSnapshot();
    void this.rankingService.refreshRemoteLeaderboard(tab).then(() => {
      this.metaCacheVersion += 1;
      this.emitSnapshot();
    });
  }

  refreshRanking(): void {
    void this.rankingService.refreshRemoteLeaderboard(this.rankingTab).then(() => {
      this.metaCacheVersion += 1;
      this.emitSnapshot();
    });
  }

  // --- Settings & Controls ---

  setLanguage(locale: LocaleId): void {
    const resolved: LocaleId = isValidLocaleId(locale) ? locale : DEFAULT_LOCALE;
    i18n.setLocale(resolved);
    this.metaCacheVersion += 1;
    this.persisted = this.saveManager.save({
      language: resolved,
      languageExplicitlySet: true,
    });
    if (this.assetsReady) {
      this.loadingStageLabel = i18n.t('startup.ready');
    }
    this.emitSnapshot();
  }

  resetLocalProgress(): void {
    const cleared = this.saveManager.reset();
    this.lastCollectionMilestone = 0;
    this.hydrateFromPersisted(cleared);
    this.syncPlatformCollectionCompletion(false);
    this.setNotice(i18n.t('legal.resetDataDone'));
    this.emitSnapshot();
  }

  setDoubleTapWindowMs(ms: number): void {
    this.inputManager.setDoubleTapWindowMs(ms);
    this.persisted = this.saveManager.saveDeferred({
      doubleTapWindowMs: this.inputManager.getDoubleTapWindowMs(),
    });
    this.emitSnapshot();
  }

  setQuality(level: QualityLevel): void {
    this.qualityManager.setLevel(level, undefined, true);
    this.sceneManager?.applyQualitySettings();
    this.persisted = this.saveManager.save({ quality: level });
    this.emitSnapshot();
  }

  toggleMute(): void {
    if (this.audioManager.isPlatformMuted()) {
      // Silenciamento imposto pela plataforma tem prioridade absoluta
      this.emitSnapshot();
      return;
    }
    this.audioManager.unlockFromUserGesture();
    const muted = this.audioManager.toggleMuted();
    this.persisted = this.saveManager.save({ audioMuted: muted });
    if (!muted) {
      this.audioManager.playUiConfirm();
      if (this.stateMachine.getPhase() === GamePhase.PLAYING) {
        this.audioManager.resumeMusic();
      }
    }
    this.emitSnapshot();
  }

  toggleMusic(): void {
    this.audioManager.unlockFromUserGesture();
    const enabled = this.audioManager.toggleMusic();
    this.persisted = this.saveManager.save({ musicEnabled: enabled });
    if (
      enabled &&
      !this.audioManager.isPlatformMuted() &&
      this.stateMachine.getPhase() === GamePhase.PLAYING
    ) {
      this.audioManager.resumeMusic();
    }
    this.emitSnapshot();
  }

  setVolume(volume: number): void {
    this.audioManager.unlockFromUserGesture();
    this.audioManager.setMasterVolume(volume);
    this.persisted = this.saveManager.saveDeferred({
      masterVolume: this.audioManager.getMasterVolume(),
      audioMuted: this.audioManager.isMuted(),
    });
    this.emitSnapshot();
  }

  setMusicVolume(volume: number): void {
    this.audioManager.unlockFromUserGesture();
    this.audioManager.setMusicVolume(volume);
    this.persisted = this.saveManager.saveDeferred({
      musicVolume: this.audioManager.getMusicVolume(),
      musicEnabled: this.audioManager.isMusicEnabled(),
    });
    if (
      this.stateMachine.getPhase() === GamePhase.PLAYING &&
      this.audioManager.isMusicEnabled() &&
      !this.audioManager.isMuted() &&
      !this.audioManager.isPlatformMuted()
    ) {
      this.audioManager.resumeMusic();
    }
    this.emitSnapshot();
  }

  setSfxVolume(volume: number): void {
    this.audioManager.unlockFromUserGesture();
    this.audioManager.setSfxVolume(volume);
    this.persisted = this.saveManager.saveDeferred({ sfxVolume: this.audioManager.getSfxVolume() });
    this.emitSnapshot();
  }

  restoreDefaultVolumes(): void {
    this.audioManager.unlockFromUserGesture();
    this.audioManager.restoreDefaultVolumes();
    if (!this.audioManager.isPlatformMuted()) {
      this.audioManager.playUiConfirm();
    }
    this.persisted = this.saveManager.save({
      audioMuted: this.audioManager.isMuted(),
      musicEnabled: this.audioManager.isMusicEnabled(),
      masterVolume: this.audioManager.getMasterVolume(),
      musicVolume: this.audioManager.getMusicVolume(),
      sfxVolume: this.audioManager.getSfxVolume(),
    });
    this.emitSnapshot();
  }

  unlockAudio(): void {
    this.audioManager.unlockFromUserGesture();
  }

  toggleDiagnostics(): void {
    if (!import.meta.env.DEV) return;
    this.diagnosticsVisible = !this.diagnosticsVisible;
    this.sceneManager?.setDiagnosticsVisible(this.diagnosticsVisible);
    this.emitSnapshot();
  }

  subscribe(listener: GameSnapshotListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private readJsHeapMB(): number | null {
    if (typeof performance === 'undefined') return null;
    const perfWithMem = performance as unknown as { memory?: { usedJSHeapSize?: number } };
    const usedBytes = perfWithMem.memory?.usedJSHeapSize;
    if (typeof usedBytes !== 'number' || !Number.isFinite(usedBytes)) return null;
    return Math.round((usedBytes / (1024 * 1024)) * 10) / 10;
  }

  getSnapshot(): GameSnapshot {
    const phase = this.stateMachine.getPhase();
    const currentThemeId =
      this.sceneManager?.environmentManager.getCurrentThemeId() ?? 'ancient_forest';
    const currentStage =
      this.sceneManager?.environmentManager.getCurrentStage() ?? 'ENTRADA';
    const biomeName = translateBiomeName(currentThemeId);
    const biomeStageName = translateBiomeStage(currentStage);
    const activeRunMissions = this.missionManager.getActiveRunMissions();
    const activeTargetWord = this.wordCollectionManager.getActiveTargetWord();

    const shouldRefreshMeta =
      phase !== GamePhase.PLAYING ||
      this.cachedMetaVersion !== this.metaCacheVersion ||
      !this.cachedRanking ||
      !this.cachedPublicProfile ||
      !this.cachedAllMissions ||
      !this.cachedWordProgress ||
      !this.cachedAppearance ||
      !this.cachedPurchaseHistory ||
      !this.cachedStats ||
      !this.cachedAbilitiesRecord ||
      !this.cachedInventory ||
      !this.cachedUnlockedSkins ||
      !this.cachedUnlockedHats ||
      !this.cachedUnlockedEffects ||
      !this.cachedUnlockedCharacters;

    if (shouldRefreshMeta) {
      this.cachedMetaVersion = this.metaCacheVersion;
      this.cachedAllMissions = this.missionManager.getAllMissions();
      this.cachedWordProgress = this.wordCollectionManager.getAllWordProgress();
      this.cachedAppearance = this.customizationManager.resolveAppearance();
      this.cachedPurchaseHistory = this.currencyManager.getPurchaseHistory();
      this.cachedStats = this.progressionManager.getStats();
      this.cachedAbilitiesRecord = this.abilityManager.getAllEntries();
      this.cachedInventory = this.inventoryManager.getAllCounts();
      this.cachedUnlockedSkins = this.customizationManager.getUnlockedSkins();
      this.cachedUnlockedHats = this.customizationManager.getUnlockedHats();
      this.cachedUnlockedEffects = this.customizationManager.getUnlockedEffects();
      this.cachedUnlockedCharacters = this.customizationManager.getUnlockedCharacters();
      this.cachedRanking = this.rankingService.getSnapshot(
        this.rankingTab,
        this.platformUser,
        Boolean(this.platform.isLeaderboardConfigured?.()),
      );
      this.cachedPublicProfile = buildPublicPlayerProfile({
        displayName: this.platformUser?.username ?? i18n.t('ranking.defaultPlayerLocal'),
        avatarUrl: this.platformUser?.profilePictureUrl,
        isPlatformAuthenticated: Boolean(this.platformUser),
        selectedSkinId:
          this.customizationManager.getSelectedCharacterId() ??
          this.customizationManager.getSelectedSkinId(),
        level: this.progressionManager.getLevel(),
        rankingState: this.rankingService.getState(),
        stats: this.cachedStats,
        unlockedSkinIds: this.cachedUnlockedSkins,
        unlockedCharacterIds: this.cachedUnlockedCharacters,
      });
    }

    const rendererDiagnostics: RendererDiagnostics =
      this.sceneManager?.getRendererDiagnostics() ?? {
        drawCalls: 0,
        triangles: 0,
        geometries: 0,
        textures: 0,
        activeObjects: 0,
        activeMeshes: 0,
      };

    return {
      phase,
      score: this.scoreSystem.getScore(),
      highScore: this.persisted.highScore,
      isNewRecord: this.isNewRecord,
      distanceMeters: this.scoreSystem.getDistanceMeters(),
      crystals: this.scoreSystem.getCrystals(),
      walletCrystals: this.currencyManager.getBalance(),
      speed: Math.round(this.snake.getSpeed()),
      multiplier: this.scoreSystem.getMultiplier(),
      completedMissions: this.missionManager.getCompletedCount(),
      activeMission: this.scoreSystem.getActiveMission(),
      hudMission: this.missionManager.getPrimaryHudMission(),
      activeRunMissions,
      missions: this.cachedAllMissions!,
      biomeName,
      biomeStageName,
      level: this.progressionManager.getLevel(),
      xp: this.progressionManager.getXp(),
      nextLevelXp: this.progressionManager.getXpForNextLevel(),

      appearance: this.cachedAppearance!,
      selectedSkinId: this.customizationManager.getSelectedSkinId(),
      unlockedSkins: this.cachedUnlockedSkins!,
      selectedHatId: this.customizationManager.getSelectedHatId(),
      unlockedHats: this.cachedUnlockedHats!,
      selectedEffectId: this.customizationManager.getSelectedEffectId(),
      unlockedEffects: this.cachedUnlockedEffects!,
      selectedCharacterId: this.customizationManager.getSelectedCharacterId(),
      unlockedCharacters: this.cachedUnlockedCharacters!,
      wordProgress: this.cachedWordProgress!,
      activeTargetWord,
      activeObjectiveSnakeId: this.wordCollectionManager.getActiveObjectiveSnakeId(),
      activeObjectiveId: this.wordCollectionManager.getActiveObjectiveId(),

      ability: this.abilityManager.getRuntimeSnapshot(),
      abilitiesRecord: this.cachedAbilitiesRecord!,
      equippedAbilityId: this.abilityManager.getEquippedId(),
      shieldActive: this.abilityManager.isShieldActive(),

      runCrystalBreakdown: {
        collected: this.runCollectedCrystals,
        missions: this.runMissionCrystals,
        special: this.runSpecialCrystals,
        total: this.runCrystalsDeposited,
      },
      runXpEarned: Math.round(this.runXpEarned),
      inventory: this.cachedInventory!,
      purchaseHistory: this.cachedPurchaseHistory!,
      chaser: this.chaserManager.getSnapshot(),
      frontalAdversary: this.frontalAdversaryManager.getSnapshot(this.snake.getDistanceTraveled()),
      stats: this.cachedStats!,
      recentNotice: this.notificationManager.getActiveText(),
      activeNotice: this.notificationManager.getActiveNotice(),
      crystalBatchNotice: this.notificationManager.getCrystalBatchNotice(),
      captureGameOver: this.captureGameOver,

      language: i18n.getLocale(),
      platformMuted: this.audioManager.isPlatformMuted(),
      saveBackend: this.saveManager.getActiveBackend(),
      doubleTapWindowMs: this.inputManager.getDoubleTapWindowMs(),
      audioMuted: this.audioManager.isMuted(),
      musicEnabled: this.audioManager.isMusicEnabled(),
      masterVolume: this.audioManager.getMasterVolume(),
      musicVolume: this.audioManager.getMusicVolume(),
      sfxVolume: this.audioManager.getSfxVolume(),
      audioStatus: this.audioManager.getAudioStatus(),
      quality: this.qualityManager.getLevel(),
      webglLost: this.webglLost,
      diagnosticsVisible: this.diagnosticsVisible,
      diagnostics: this.loop?.getDiagnostics() ?? {
        fps: 60,
        rollingFps: 60,
        avgFrameTimeMs: 16.6,
        worstFrameTimeMs: 16.6,
        deltaMs: 16.6,
        updateTimeMs: 0,
      },
      rendererDiagnostics,
      jsHeapMB: this.diagnosticsVisible ? this.readJsHeapMB() : null,
      activeObjects: rendererDiagnostics.activeObjects,
      activeSegments: this.activeSegments.length,
      activeObstacles: this.obstacleManager.getActiveObstacles().length,
      activeParticles: this.sceneManager?.effectsManager.getActiveCount() ?? 0,
      activeEnemiesCount:
        (this.chaserManager.isActive() ? 1 : 0) + (this.frontalAdversaryManager.isActive() ? 1 : 0),
      collisionChecksPerFrame: this.collisionSystem.getLastCheckCount(),
      registeredEnvironments: this.environmentRegistry.getAll().length,
      sdkMode: this.platform.isBasicLaunchMode?.() ? 'BASIC_LAUNCH' : 'FULL',
      sdkEnvironment: this.platform.getEnvironment?.() ?? 'disabled',
      saveDiagnostics: this.saveManager.getDiagnostics(),
      secretWordDiagnostics:
        Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV) && this.diagnosticsVisible
          ? this.wordCollectionManager.getDiagnostics(
              this.customizationManager.getUnlockedCharacters(),
            )
          : null,

      platformUser: this.platformUser,
      platformDeviceType: this.platformDeviceType,
      crazyGamesAvailable: this.platform.isSdkAvailable(),
      rewardedAdAvailable: Boolean(this.platform.isRewardedAdAvailable?.()),
      rewardedCrystalEligible: this.isRewardedCrystalsEligible(),
      rewardedCrystalCooldownSeconds: this.getRewardedCrystalCooldownSeconds(),
      rewardedReviveEligible: this.isRewardedReviveEligible(),
      adInFlight: this.adInFlight,
      midgameShownThisDeath: this.midgameShownThisDeath,
      ranking: this.cachedRanking!,
      publicProfile: this.cachedPublicProfile!,
      loadingProgress: this.loadingProgress,
      loadingStageLabel: this.loadingStageLabel,
      assetsReady: this.assetsReady,
    };
  }

  private pushNotice(
    priority: NoticePriority,
    title: string,
    subtitle?: string,
    accentHex?: string,
    dedupeKey?: string,
  ): void {
    this.notificationManager.enqueue({
      priority,
      title,
      subtitle,
      accentHex,
      dedupeKey,
    });
  }

  private setNotice(text: string): void {
    this.pushNotice('MEDIUM', text);
  }

  private evaluateCosmeticUnlocks(): void {
    const lifetime = this.progressionManager.getStats();
    const awarded = this.customizationManager.evaluateProgressionUnlocks({
      level: this.progressionManager.getLevel(),
      currentBiomeId: this.lastBiomeId as EnvironmentThemeId,
      maxDistanceMeters: Math.max(
        lifetime.bestDistance,
        Math.round(this.scoreSystem.getDistanceMeters()),
      ),
      completedMissionsCount: this.missionManager.getCompletedCount(),
      totalChasesEscaped: lifetime.totalChasesEscaped + this.chasesEscapedInRun,
      totalEagleEscaped: (lifetime.totalEagleEscaped ?? 0) + this.eaglesEscapedInRun,
      totalFrontalDodged: (lifetime.totalFrontalDodged ?? 0) + this.frontalDodgedInRun,
      unlockedSecretCharactersCount: this.customizationManager.getUnlockedCharacters().length,
    });

    if (awarded.length > 0) {
      this.audioManager.playRareUnlock();
      const first = awarded[0];
      const skinSpec = first.kind === 'SKIN' ? BODY_SKIN_CATALOG.find((s) => s.id === first.id) : null;
      const hatSpec = first.kind === 'HAT' ? HAT_CATALOG.find((h) => h.id === first.id) : null;
      const fxSpec = first.kind === 'EFFECT' ? BODY_EFFECT_CATALOG.find((e) => e.id === first.id) : null;
      const localizedName = skinSpec
        ? translateBodySkin(skinSpec).name
        : hatSpec
          ? translateHat(hatSpec).name
          : fxSpec
            ? translateBodyEffect(fxSpec).name
            : first.name;
      const title =
        first.kind === 'SKIN'
          ? i18n.t('notice.skinUnlocked', { name: localizedName })
          : first.kind === 'HAT'
            ? i18n.t('notice.hatUnlocked', { name: localizedName })
            : i18n.t('notice.effectUnlocked', { name: localizedName });
      this.pushNotice(
        'HIGH',
        title,
        awarded.length > 1 ? `+${awarded.length - 1}` : undefined,
        '#fbbf24',
        `unlock_${first.id}`,
      );
      this.persistAll();
      if (awarded.some((a) => a.kind === 'SKIN')) {
        this.syncPlatformCollectionCompletion(true);
      }
    }
  }

  private persistAll(): void {
    this.metaCacheVersion += 1;
    this.persisted = this.saveManager.save({
      highScore: Math.max(this.persisted.highScore, this.scoreSystem.getScore()),
      totalCrystals: this.currencyManager.getLifetimeEarned(),
      walletCrystals: this.currencyManager.getBalance(),
      xp: this.progressionManager.getXp(),
      level: this.progressionManager.getLevel(),
      selectedSkinId: this.customizationManager.getSelectedSkinId(),
      unlockedSkins: this.customizationManager.getUnlockedSkins(),
      selectedHatId: this.customizationManager.getSelectedHatId(),
      unlockedHats: this.customizationManager.getUnlockedHats(),
      selectedEffectId: this.customizationManager.getSelectedEffectId(),
      unlockedEffects: this.customizationManager.getUnlockedEffects(),
      selectedCharacterId: this.customizationManager.getSelectedCharacterId(),
      unlockedCharacters: this.customizationManager.getUnlockedCharacters(),
      collectedLettersByWord: this.wordCollectionManager.serialize(),
      ...this.wordCollectionManager.serializeCrossRunState(),
      abilities: this.abilityManager.getAllEntries(),
      equippedAbilityId: this.abilityManager.getEquippedId(),
      inventory: this.inventoryManager.getAllCounts(),
      purchaseHistory: [...this.currencyManager.getPurchaseHistory()],
      missions: this.missionManager.serialize(),
      activeRunMissionIds: [...this.missionManager.getActiveRunMissionIds()],
      recentMissionIds: [...this.missionManager.getRecentMissionIds()],
      dailyCycleKey: this.missionManager.getDailyCycleKey(),
      weeklyCycleKey: this.missionManager.getWeeklyCycleKey(),
      stats: this.progressionManager.getStats(),
      doubleTapWindowMs: this.inputManager.getDoubleTapWindowMs(),
      audioMuted: this.audioManager.isMuted(),
      musicEnabled: this.audioManager.isMusicEnabled(),
      masterVolume: this.audioManager.getMasterVolume(),
      musicVolume: this.audioManager.getMusicVolume(),
      sfxVolume: this.audioManager.getSfxVolume(),
      shieldEquipped: this.abilityManager.isShieldEquipped(),
      shieldConsumedNotice: this.abilityManager.isShieldConsumedNotice(),
      lastRewardedAdTimestampMs: this.lastRewardedAdTimestampMs,
      processedRewardTxIds: this.processedRewardTxIds,
      rankingState: this.rankingService.getState(),
    });
  }

  private awardRunCrystals(source: 'collected' | 'missions' | 'special', amount: number): void {
    const safe = Math.max(0, Math.floor(amount));
    if (safe <= 0) return;
    this.currencyManager.earn(safe);
    this.runCrystalsDeposited += safe;
    if (source === 'collected') this.runCollectedCrystals += safe;
    else if (source === 'missions') this.runMissionCrystals += safe;
    else this.runSpecialCrystals += safe;
  }

  private awardRunXp(amount: number, playLevelSound = true): void {
    const safe = Math.max(0, Math.round(amount));
    if (safe <= 0) return;
    this.runXpEarned += safe;
    const lvlRes = this.progressionManager.addXp(safe);
    if (lvlRes.leveledUp) {
      this.skinManager.unlockByLevel(lvlRes.newLevel);
      this.missionManager.setPlayerLevel(lvlRes.newLevel);
      if (playLevelSound) {
        this.audioManager.playLevelUp();
      }
      this.evaluateCosmeticUnlocks();
    }
  }

  private processMissionRewards(rewards: ReturnType<MissionManager['addProgress']>): void {
    if (rewards.length === 0) return;
    for (const r of rewards) {
      if (r.rewardCrystals > 0) {
        this.awardRunCrystals('missions', r.rewardCrystals);
      }
      const prevLevel = this.progressionManager.getLevel();
      this.awardRunXp(r.rewardXp, false);
      if (this.progressionManager.getLevel() > prevLevel) {
        this.audioManager.playLevelUp();
      } else {
        this.audioManager.playMissionComplete();
      }
      const missionDef = MISSION_DEFINITIONS.find((m) => m.id === r.missionId);
      const missionName = missionDef ? translateMission(missionDef).name : r.missionName;
      this.pushNotice(
        'HIGH',
        i18n.t('notice.missionCompleted', { name: missionName }),
        r.rewardCrystals > 0
          ? i18n.t('missions.rewardLabel', { crystals: r.rewardCrystals, xp: r.rewardXp })
          : `+${r.rewardXp} XP`,
        '#10b981',
      );
    }
    this.evaluateCosmeticUnlocks();
    this.persistAll();
  }

  private handleHazardImpact(
    shieldMessage: string,
    guardMessage: string,
    crashTitle?: string,
  ): boolean {
    const outcome = this.abilityManager.consumeOnObstacleCollision();
    const curDist = this.snake.getDistanceTraveled();
    const p = this.snake.getPosition();

    if (outcome === 'INVULNERABLE') {
      this.emitWorldBurst(curDist, p.x, p.y + 0.5, 0xf59e0b, 12, 5.2);
      return false;
    }

    if (outcome === 'SHIELD_BROKEN' || outcome === 'GUARD_BLOCKED') {
      this.tookHitInRun = true;
      this.laneSwitchesStreak = 0;
      this.obstaclesClearedStreak = 0;
      this.missionManager.resetSingleRunMetric('laneSwitchesNoCollision');
      this.missionManager.resetSingleRunMetric('consecutiveObstaclesCleared');
      this.missionManager.resetSingleRunMetric('noHitDistance');

      if (outcome === 'SHIELD_BROKEN') {
        this.chaserManager.onShieldUsed(false);
        this.processMissionRewards(this.missionManager.addProgress('shieldBlocks', 1));
        this.setNotice(
          this.abilityManager.getShieldCount() <= 0
            ? `${shieldMessage} (${i18n.t('notice.shieldNoCharges')})`
            : shieldMessage,
        );
        this.persistAll();
        this.emitSnapshot();
      } else {
        this.setNotice(guardMessage);
      }

      this.audioManager.playShieldBreak();
      this.sceneManager?.cameraController.addTrauma(0.45);
      this.emitWorldBurst(curDist, p.x, p.y + 0.6, 0x10b981, 16, 5.8);
      return false;
    }

    this.captureGameOver = false;
    this.snake.crash();
    this.pendingGameOver = true;
    this.crashDelayTimer = 0;
    this.audioManager.playCollision();
    this.audioManager.stopMusic();
    this.sceneManager?.cameraController.addTrauma(0.85);
    this.emitWorldBurst(curDist, p.x, p.y + 0.6, 0xef4444, 18, 6.2);
    if (crashTitle) {
      this.pushNotice('HIGH', crashTitle, undefined, '#f43f5e');
    }
    return true;
  }

  private resetWorld(seed: number): void {
    this.snake.reset();
    this.difficultyManager.reset();
    this.scoreSystem.reset();
    this.abilityManager.resetRunState();
    this.chaserManager.reset();
    this.frontalAdversaryManager.reset();
    this.notificationManager.reset();
    this.missionManager.setPlayerLevel(this.progressionManager.getLevel());
    this.missionManager.startNewRun(this.abilityManager.getEquippedId());
    this.wordCollectionManager.onRunStarted(seed, this.spawnedAnyLetterInRun);
    this.spawnedAnyLetterInRun = false;
    this.trackGenerator.reset(seed);
    this.inputManager.clearBuffer();
    this.activeSegments = [];
    this.isNewRecord = false;
    this.pendingGameOver = false;
    this.captureGameOver = false;
    this.crashDelayTimer = 0;
    this.uiPublishTimer = 0;
    this.speedStreakTimer = 0;
    this.currentRunId = `run_${seed}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    this.rewardedRevivesUsedInRun = 0;
    this.midgameShownThisDeath = false;

    this.runTimeSeconds = 0;
    this.prevAirTimeSeconds = 0;
    this.prevLaneSwitchCount = 0;
    this.laneSwitchesStreak = 0;
    this.obstaclesClearedStreak = 0;
    this.maxObstaclesStreakInRun = 0;
    this.obstaclesClearedInRun = 0;
    this.centerLaneDistRun = 0;
    this.noHitDistRun = 0;
    this.tookHitInRun = false;
    this.chasesEscapedInRun = 0;
    this.eaglesEscapedInRun = 0;
    this.frontalDodgedInRun = 0;
    this.runCollectedCrystals = 0;
    this.runMissionCrystals = 0;
    this.runSpecialCrystals = 0;
    this.runCrystalsDeposited = 0;
    this.runXpEarned = 0;
    this.eagleAmbientCheckTimer = 0;
    this.eagleStaggerTimer = 0;
    this.lastTunnelWarnedStyle = null;
    this.lastBiomeId = 'ancient_forest';
    this.crossedTransitionUids.clear();

    const initialProfile = this.difficultyManager.getProfile(0);
    for (let i = 0; i < WORLD_CONFIG.activeSegmentsAhead; i++) {
      const seg = this.trackGenerator.generateNextSegment(initialProfile, this.obstaclesClearedStreak);
      if (seg.collectibles.some((c) => c.type === CollectibleType.SECRET_LETTER)) {
        this.spawnedAnyLetterInRun = true;
      }
      this.activeSegments.push(seg);
    }
    this.syncManagersFromSegments();
    this.sceneManager?.resetVisuals(
      this.snake,
      this.customizationManager.resolveAppearance(),
      this.activeSegments,
    );
  }

  private syncManagersFromSegments(): void {
    this.obstacleManager.syncFromSegments(this.activeSegments);
    this.collectibleManager.syncFromSegments(this.activeSegments);
  }

  private emitWorldBurst(
    distanceS: number,
    laneX: number,
    y: number,
    colorHex: number,
    count: number,
    speed: number,
  ): void {
    if (!this.sceneManager) return;
    const pose = sampleTrackPathWorldPoseInto(
      this.activeSegments,
      distanceS,
      laneX,
      y,
      this.burstPoseScratch,
    );
    this.sceneManager.effectsManager.emitBurst(pose.x, pose.y, pose.z, colorHex, count, speed);
  }

  private tick(dt: number, elapsedSeconds: number): void {
    const noticeChanged = this.notificationManager.update(dt);
    if (noticeChanged) {
      this.emitSnapshot();
    }

    const phase = this.stateMachine.getPhase();

    if (phase === GamePhase.PLAYING) {
      const diag = this.loop?.getDiagnostics();
      if (
        diag &&
        this.qualityManager.recordPerformanceSample(diag.rollingFps, dt, diag.avgFrameTimeMs)
      ) {
        this.sceneManager?.applyQualitySettings();
      }
      if (this.pendingGameOver) {
        this.snake.update(dt);
        this.crashDelayTimer += dt;
        if (this.crashDelayTimer >= 0.48) {
          this.finalizeGameOver();
        }
      } else {
        // Sub-step slow frames (>22.5ms) into 2 equal physics steps for consistent 60/120/144/165Hz feel
        const steps = dt > 0.0225 ? 2 : 1;
        const subDt = dt / steps;
        for (let s = 0; s < steps; s++) {
          this.stepGameplay(subDt);
          if (this.pendingGameOver || this.stateMachine.getPhase() !== GamePhase.PLAYING) {
            break;
          }
        }
      }
    }

    const chaserSnap = this.chaserManager.getSnapshot();
    const eagleEncounter =
      phase === GamePhase.PLAYING &&
      !this.pendingGameOver &&
      chaserSnap.active &&
      chaserSnap.type === ChaserType.PREDATOR_EAGLE;
    this.audioManager.setEagleMusicActive(eagleEncounter);
    this.audioManager.update(dt);

    const frontalSnap = this.frontalAdversaryManager.getSnapshot(this.snake.getDistanceTraveled());
    const abilitySnap = this.abilityManager.getRuntimeSnapshot();
    const activePickup = abilitySnap.activePickups[0];
    const abilityColor = activePickup
      ? ABILITY_CATALOG[activePickup.abilityId]?.colorNum
      : ABILITY_CATALOG[AbilityId.SHIELD].colorNum;
    const abilityBoostActive = abilitySnap.activePickups.length > 0;
    const currentTunnelState = sampleTunnelConstraintsInto(
      this.activeSegments,
      this.snake.getDistanceTraveled(),
      this.tunnelScratch,
    );

    const vs = this.visualStateScratch;
    vs.shieldActive = this.abilityManager.isShieldActive();
    vs.abilityBoostActive = abilityBoostActive;
    vs.abilityColorHex = abilityColor;
    vs.chaserActive = chaserSnap.active;
    vs.chaserPhase = chaserSnap.phase;
    vs.chaserType = chaserSnap.type;
    vs.chaserEagleState = chaserSnap.eagleState;
    vs.chaserAltitudeMeters = chaserSnap.altitudeMeters;
    vs.chaserShadowOffsetMeters = chaserSnap.shadowForwardOffsetMeters;
    vs.chaserVisualForwardOffsetMeters = chaserSnap.visualForwardOffsetMeters;
    vs.chaserLateralOffsetX = chaserSnap.lateralOffsetX;
    vs.chaserBankAngleRad = chaserSnap.bankAngleRad;
    vs.chaserPitchAngleRad = chaserSnap.pitchAngleRad;
    vs.chaserCarryingDebris = chaserSnap.carryingDebrisType;
    vs.chaserCarryingDebrisSize = chaserSnap.carryingDebrisSize;
    vs.chaserDropHazards = this.chaserManager.getActiveDropHazards();
    vs.chaserDistanceBehind = chaserSnap.distanceBehindMeters;
    vs.chaserProximityPercent = chaserSnap.proximityPercent;
    vs.inTunnel = currentTunnelState.inTunnel;
    vs.floorY = this.snake.getCurrentFloorY();
    vs.tunnelStructuralRoofY = currentTunnelState.structuralCeilingY;
    vs.tunnelAllowedLanes = currentTunnelState.allowedLanes;
    vs.metersToTunnelEntrance = currentTunnelState.metersToEntrance;
    vs.frontalActive = frontalSnap.active;
    vs.frontalPhase = frontalSnap.phase;
    vs.frontalType = frontalSnap.type;
    vs.frontalDistanceS = this.frontalAdversaryManager.getDistanceS();
    vs.frontalLaneX = frontalSnap.laneX;
    vs.frontalFloorY = frontalSnap.currentY;
    vs.frontalSlopeRad = frontalSnap.surfaceSlopeRad;
    vs.frontalHesitationProgress = frontalSnap.hesitationProgress;
    vs.frontalBehaviorState = frontalSnap.behaviorState;
    vs.frontalRetreatProgress = frontalSnap.retreatProgress;

    this.sceneManager?.update(
      dt,
      elapsedSeconds,
      phase,
      this.snake,
      this.activeSegments,
      this.obstacleManager.getActiveObstacles(),
      vs,
    );
  }

  private stepGameplay(dt: number): void {
    this.runTimeSeconds += dt;
    this.abilityManager.update(dt);

    const actions = this.inputManager.consumeGameplayActions();
    const prevGrounded = this.snake.isGrounded();
    const prevSliding = this.snake.isSliding();

    this.snakeController.applyActions(actions);

    const posBefore = this.snake.getPosition();
    const distBefore = this.snake.getDistanceTraveled();
    const surfaceBefore = sampleTrackSurfaceStateInto(
      this.activeSegments,
      distBefore,
      posBefore.x,
      posBefore.y,
      this.surfaceScratch,
    );
    const tunnelState = sampleTunnelConstraintsInto(
      this.activeSegments,
      distBefore,
      this.tunnelScratch,
    );

    if (
      tunnelState.warningActive &&
      tunnelState.upcomingStyleId &&
      tunnelState.upcomingStyleId !== this.lastTunnelWarnedStyle
    ) {
      this.lastTunnelWarnedStyle = tunnelState.upcomingStyleId;
      const tLabel = translateTunnelStyle(tunnelState.upcomingStyleId);
      this.pushNotice(
        'HIGH',
        i18n.t('hud.tunnelAhead', {
          style: tLabel,
          distance: Math.round(tunnelState.metersToEntrance),
        }),
        undefined,
        '#38bdf8',
        `tunnel_warn_${tunnelState.upcomingStyleId}`,
      );
    } else if (!tunnelState.warningActive && !tunnelState.inTunnel) {
      this.lastTunnelWarnedStyle = null;
    }

    if (prevGrounded && !this.snake.isGrounded()) {
      this.emitWorldBurst(distBefore, posBefore.x, surfaceBefore.floorY + 0.25, 0x34d399, 6, 3.2);
    } else if (!prevSliding && this.snake.isSliding() && this.snake.isGrounded()) {
      this.emitWorldBurst(distBefore, posBefore.x, surfaceBefore.floorY + 0.2, 0xf59e0b, 4, 2.5);
    }

    this.eagleStaggerTimer = Math.max(0, this.eagleStaggerTimer - dt);
    this.difficultyManager.update(dt);
    const profile = this.difficultyManager.getProfile(this.snake.getDistanceTraveled());
    const staggerMult =
      this.eagleStaggerTimer > 0 ? EAGLE_EVENT_BALANCE.dropHitStaggerSpeedMultiplier : 1.0;
    this.snake.setSpeed(profile.speed * this.abilityManager.getSpeedMultiplier() * staggerMult);
    this.snake.setJumpPowerMultiplier(this.abilityManager.getJumpMultiplier());

    const prevDist = this.snake.getDistanceTraveled();
    const wasAirborne = !this.snake.isGrounded();
    const stepResult = this.snake.update(dt, {
      floorY: surfaceBefore.floorY,
      ceilingY: tunnelState.ceilingY,
      allowedLanes: tunnelState.allowedLanes,
      onPlatform: surfaceBefore.onPlatform,
      surfaceSlopeRad: surfaceBefore.surfaceSlopeRad,
    });
    const curDist = this.snake.getDistanceTraveled();
    const deltaDist = curDist - prevDist;
    this.scoreSystem.addDistance(deltaDist);

    if (stepResult.hitTunnelCeiling) {
      if (
        this.handleHazardImpact(
          i18n.t('notice.shieldAbsorbed'),
          i18n.t('notice.guardAbsorbed'),
          i18n.t('gameover.causeTunnel'),
        )
      ) {
        return;
      }
    }
    if (stepResult.hitTunnelWall) {
      if (
        this.handleHazardImpact(
          i18n.t('notice.shieldAbsorbed'),
          i18n.t('notice.guardAbsorbed'),
          i18n.t('gameover.causeTunnel'),
        )
      ) {
        return;
      }
    }

    // Missões contínuas (apenas 3 ativas na partida)
    const curAir = this.snake.getAirTimeSeconds();
    if (curAir > this.prevAirTimeSeconds) {
      this.processMissionRewards(
        this.missionManager.addProgress('airTimeSeconds', curAir - this.prevAirTimeSeconds),
      );
      this.prevAirTimeSeconds = curAir;
    }

    const curSwitches = this.snake.laneSystem.getSwitchCount();
    if (curSwitches > this.prevLaneSwitchCount) {
      this.laneSwitchesStreak += curSwitches - this.prevLaneSwitchCount;
      this.prevLaneSwitchCount = curSwitches;
      this.chaserManager.onLaneManeuverDodge();
      this.processMissionRewards(
        this.missionManager.setRunMax('laneSwitchesNoCollision', this.laneSwitchesStreak),
      );
    }

    this.processMissionRewards(
      this.missionManager.setRunMax('survivalTimeInRunSeconds', this.runTimeSeconds),
    );
    if (!this.abilityManager.hasUsedAbilityThisRun()) {
      this.processMissionRewards(
        this.missionManager.setRunMax('distanceWithoutAbility', curDist),
      );
    }
    if (this.snake.getSpeed() >= 26) {
      this.processMissionRewards(
        this.missionManager.addProgress('highSpeedSurvivalSeconds', dt),
      );
    }
    if (this.snake.getLane() === LaneIndex.CENTER) {
      this.centerLaneDistRun += deltaDist;
      this.processMissionRewards(
        this.missionManager.setRunMax('centerLaneDistance', this.centerLaneDistRun),
      );
    } else {
      this.centerLaneDistRun = 0;
      this.missionManager.resetSingleRunMetric('centerLaneDistance');
    }

    if (!this.tookHitInRun) {
      this.noHitDistRun += deltaDist;
      this.processMissionRewards(
        this.missionManager.setRunMax('noHitDistance', this.noHitDistRun),
      );
    }

    // Travessia de portais entre biomas e adaptação sonora/visual
    for (const seg of this.activeSegments) {
      if (
        seg.isTransitionGateway &&
        curDist >= seg.path.entryDistanceS &&
        !this.crossedTransitionUids.has(seg.uid)
      ) {
        this.crossedTransitionUids.add(seg.uid);
        this.processMissionRewards(this.missionManager.addProgress('biomeTransitionsCrossed', 1));
      }
    }

    this.processMissionRewards(
      this.missionManager.setRunMax('distanceInRunMeters', curDist),
    );

    const currentBiome =
      this.sceneManager?.environmentManager.getCurrentThemeId() ?? 'ancient_forest';
    if (currentBiome !== this.lastBiomeId) {
      this.lastBiomeId = currentBiome;
      const rootHz = this.sceneManager?.environmentManager.getCurrentMusicRootHz() ?? 110;
      this.audioManager.setMusicRootHz(rootHz);
      this.pushNotice(
        'MEDIUM',
        translateBiomeName(currentBiome),
        i18n.t('notice.biomeEntered', { biome: translateBiomeName(currentBiome) }),
        '#34d399',
        `biome_${currentBiome}`,
      );
      this.evaluateCosmeticUnlocks();
    }
    if (
      currentBiome === 'active_volcano' ||
      currentBiome === 'dragon_valley' ||
      currentBiome === 'magma_caverns'
    ) {
      this.processMissionRewards(
        this.missionManager.addProgress('volcanicOrDragonDistance', deltaDist),
      );
    }
    if (
      currentBiome === 'frozen_mountains' ||
      currentBiome === 'glacial_kingdom' ||
      currentBiome === 'crystal_city' ||
      currentBiome === 'crystalline_abyss'
    ) {
      this.processMissionRewards(
        this.missionManager.addProgress('glacialOrCrystalDistance', deltaDist),
      );
    }
    if (
      currentBiome === 'shadow_realm' ||
      currentBiome === 'crystalline_abyss' ||
      currentBiome === 'spectral_swamp'
    ) {
      this.processMissionRewards(
        this.missionManager.addProgress('shadowOrAbyssDistance', deltaDist),
      );
    }

    // Perseguidor dinâmico (Águia Predadora aleatória/contextual com lançamento de obstáculos)
    this.eagleAmbientCheckTimer += dt;
    if (this.eagleAmbientCheckTimer >= EAGLE_EVENT_BALANCE.ambientCheckIntervalSeconds) {
      this.eagleAmbientCheckTimer = 0;
      const ambientTriggered = this.chaserManager.evaluateContextualEagleTrigger(
        curDist,
        currentBiome,
        tunnelState.inTunnel,
      );
      if (ambientTriggered) {
        this.audioManager.playEagleWingbeat(0.35);
        this.pushNotice(
          'MEDIUM',
          i18n.t('hud.eagleApproaching'),
          i18n.t('notice.eagleSpottedSky', { name: translateChaserName(ChaserType.PREDATOR_EAGLE) }),
          '#fbbf24',
          'eagle_ambient_cue',
        );
      }
    }

    const difficultyNorm = clamp((profile.speed - 18) / 22, 0, 1);
    const chaseEvents = this.chaserManager.update(
      dt,
      curDist,
      this.obstacleManager.getActiveObstacles(),
      this.snake.getLane(),
      tunnelState.inTunnel,
      this.activeSegments,
      currentBiome,
      this.snake.getSpeed(),
      difficultyNorm,
    );
    if (chaseEvents.clueStarted) {
      const chaserLabel = translateChaserName(chaseEvents.clueStarted);
      if (chaseEvents.clueStarted === ChaserType.PREDATOR_EAGLE) {
        this.audioManager.playEagleWingbeat(0.35);
        this.pushNotice(
          'MEDIUM',
          i18n.t('hud.eagleApproaching'),
          i18n.t('notice.eagleSpottedSky', { name: chaserLabel }),
          '#fbbf24',
          `chaser_clue_${chaseEvents.clueStarted}`,
        );
      } else {
        this.audioManager.playChaserClue();
        this.pushNotice(
          'MEDIUM',
          i18n.t('chaser.intro.CLUE'),
          i18n.t('notice.chaserSpotted', {
            name: chaserLabel,
            distance: Math.round(this.chaserManager.getDistanceBehind()),
          }),
          '#fb7185',
          `chaser_clue_${chaseEvents.clueStarted}`,
        );
      }
    } else if (chaseEvents.introStarted) {
      this.audioManager.playChaserApproach();
    }
    if (chaseEvents.stageChanged === 'EMERGING') {
      if (this.chaserManager.getSnapshot().type === ChaserType.PREDATOR_EAGLE) {
        this.audioManager.playEagleScreech(false);
      } else {
        this.audioManager.playChaserApproach();
      }
    }
    if (chaseEvents.started) {
      const chaserLabel = translateChaserName(chaseEvents.started);
      if (chaseEvents.started === ChaserType.PREDATOR_EAGLE) {
        this.audioManager.playEagleScreech(false);
        this.pushNotice(
          'HIGH',
          i18n.t('notice.eaglePursuitStart', { name: chaserLabel }),
          i18n.t('notice.eagleDiveWarning'),
          '#f43f5e',
          `chaser_start_${chaseEvents.started}`,
        );
      } else {
        this.audioManager.playChaserAlert();
        this.pushNotice(
          'HIGH',
          i18n.t('notice.chaserPursuitStart', { name: chaserLabel }),
          undefined,
          '#f43f5e',
          `chaser_start_${chaseEvents.started}`,
        );
      }
    }
    if (chaseEvents.wingbeatDue) {
      this.audioManager.playEagleWingbeat(this.chaserManager.getSnapshot().proximityPercent / 100);
    }
    if (chaseEvents.diveStarted) {
      this.audioManager.playEagleScreech(true);
      this.pushNotice(
        'HIGH',
        i18n.t('chaser.eagle.DIVE_ATTACK'),
        i18n.t('notice.eagleDiveWarning'),
        '#f43f5e',
        'eagle_dive',
      );
    }
    if (chaseEvents.dropSpawned) {
      this.audioManager.playEagleScreech(true);
      this.pushNotice(
        'HIGH',
        i18n.t('chaser.eagleBoss.DROP_OBJECT'),
        i18n.t('notice.eagleDropWarning'),
        '#f59e0b',
        `drop_${chaseEvents.dropSpawned.id}`,
      );
    }
    if (chaseEvents.dropsDodgedCount > 0) {
      this.awardRunXp(chaseEvents.dropsDodgedCount * PROGRESSION_BALANCE.xpPerEagleDropDodged, false);
      this.chaserManager.onCleanObstacleDodge();
    }
    if (chaseEvents.stepSoundDue) {
      this.audioManager.playChaserStep(this.chaserManager.getSnapshot().proximityPercent / 100);
    }
    if (chaseEvents.roarDue) {
      if (this.chaserManager.getSnapshot().type === ChaserType.PREDATOR_EAGLE) {
        this.audioManager.playEagleScreech(false);
      } else {
        this.audioManager.playChaserRoar();
      }
    }
    if (this.chaserManager.isActive()) {
      this.processMissionRewards(this.missionManager.addProgress('chaseSurvivalSeconds', dt));
    }
    if (chaseEvents.caughtPlayer) {
      if (this.abilityManager.consumeShieldOnChaserCapture()) {
        this.chaserManager.onShieldUsed(true);
        this.audioManager.playShieldBreak();
        this.sceneManager?.cameraController.addTrauma(0.5);
        const p = this.snake.getPosition();
        this.emitWorldBurst(curDist, p.x, p.y + 0.6, 0x10b981, 18, 6.0);
        this.pushNotice(
          'HIGH',
          i18n.t('notice.shieldAbsorbed'),
          this.abilityManager.getShieldCount() <= 0
            ? i18n.t('notice.shieldNoCharges')
            : undefined,
          '#10b981',
        );
        this.processMissionRewards(this.missionManager.addProgress('shieldBlocks', 1));
        this.persistAll();
        this.emitSnapshot();
      } else {
        this.captureGameOver = true;
        this.snake.crash();
        this.pendingGameOver = true;
        this.crashDelayTimer = 0;
        this.audioManager.playCollision();
        this.audioManager.stopMusic();
        this.sceneManager?.cameraController.addTrauma(0.92);
        const p = this.snake.getPosition();
        this.emitWorldBurst(curDist, p.x, p.y + 0.6, 0xf43f5e, 20, 6.4);
        this.pushNotice('HIGH', i18n.t('gameover.causeChaser'), undefined, '#f43f5e');
        return;
      }
    }
    if (chaseEvents.escaped) {
      this.chasesEscapedInRun += 1;
      if (chaseEvents.escaped.type === ChaserType.PREDATOR_EAGLE) {
        this.eaglesEscapedInRun += 1;
      }
      if (chaseEvents.escaped.rewardCrystals > 0) {
        this.awardRunCrystals('special', chaseEvents.escaped.rewardCrystals);
      }
      this.awardRunXp(PROGRESSION_BALANCE.xpPerChaseEscaped, false);
      this.audioManager.playLevelUp();
      this.pushNotice(
        'HIGH',
        i18n.t('notice.chaserEscaped', {
          name: translateChaserName(chaseEvents.escaped.type),
          crystals: chaseEvents.escaped.rewardCrystals,
        }),
        `+${PROGRESSION_BALANCE.xpPerChaseEscaped} XP`,
        '#10b981',
      );
      this.processMissionRewards(this.missionManager.addProgress('chaseEscapedCount', 1));
      if (!chaseEvents.escaped.usedShield) {
        this.processMissionRewards(this.missionManager.addProgress('chaseEscapedNoShield', 1));
      }
      this.evaluateCosmeticUnlocks();
      this.persistAll();
    }

    // Adversário Frontal Inteligente (avistamento -> hesitação -> investida -> recuperação -> recuo)
    const snakePosNow = this.snake.getPosition();
    const frontalEvents = this.frontalAdversaryManager.update(
      dt,
      curDist,
      this.snake.getLane(),
      snakePosNow.y,
      this.snake.getSpeed(),
      this.obstacleManager.getActiveObstacles(),
      this.abilityManager.isInvulnerable(),
      this.abilityManager.isActive(AbilityId.HIGH_JUMP),
      this.activeSegments,
      {
        playerHitbox: this.snake.getWorldHitbox(),
        playerX: snakePosNow.x,
      },
    );
    if (frontalEvents.spawned) {
      this.audioManager.playFrontalSight();
      this.pushNotice(
        'MEDIUM',
        i18n.t('notice.frontalThreat', {
          name: translateFrontalAdversaryName(frontalEvents.spawned),
        }),
        i18n.t('hud.frontalLaneHint'),
        '#f59e0b',
        `frontal_sight_${frontalEvents.spawned}`,
      );
    }
    if (frontalEvents.hesitationStarted) {
      this.audioManager.playFrontalHesitate();
    }
    if (frontalEvents.chargeStarted) {
      this.audioManager.playFrontalCharge();
    }
    if (frontalEvents.dodgedCleanly) {
      this.frontalDodgedInRun += 1;
      if (frontalEvents.dodgedCleanly.rewardCrystals > 0) {
        this.awardRunCrystals('special', frontalEvents.dodgedCleanly.rewardCrystals);
      }
      this.awardRunXp(PROGRESSION_BALANCE.xpPerFrontalDodged, false);
      this.audioManager.playFrontalDodged();
      this.chaserManager.onCleanObstacleDodge();
      this.pushNotice(
        'MEDIUM',
        i18n.t('notice.frontalDodged', {
          name: translateFrontalAdversaryName(this.frontalAdversaryManager.getSnapshot(curDist).type),
        }),
        `+${PROGRESSION_BALANCE.xpPerFrontalDodged} XP`,
        '#22d3ee',
      );
      if (frontalEvents.dodgedCleanly.wasLastMomentDodge) {
        const eagleTriggered = this.chaserManager.evaluateLateFrontalDodgeTrigger(
          curDist,
          Math.random(),
          undefined,
          tunnelState.inTunnel,
        );
        if (eagleTriggered) {
          this.audioManager.playEagleWingbeat(0.35);
          this.pushNotice(
            'MEDIUM',
            i18n.t('hud.eagleApproaching'),
            i18n.t('notice.eagleSpottedSky', { name: translateChaserName(ChaserType.PREDATOR_EAGLE) }),
            '#fbbf24',
            'eagle_shadow_cue',
          );
        }
      }
      this.processMissionRewards(
        this.missionManager.addProgress('frontalAdversariesDodged', 1),
      );
      this.evaluateCosmeticUnlocks();
      this.persistAll();
    }
    if (frontalEvents.hitPlayer) {
      const outcome = this.abilityManager.consumeOnObstacleCollision();
      const p = this.snake.getPosition();
      if (outcome === 'INVULNERABLE') {
        this.frontalAdversaryManager.onShieldBlocked();
        this.emitWorldBurst(curDist, p.x, p.y + 0.5, 0xf59e0b, 14, 5.4);
      } else if (outcome === 'SHIELD_BROKEN' || outcome === 'GUARD_BLOCKED') {
        this.frontalAdversaryManager.onShieldBlocked();
        this.tookHitInRun = true;
        this.laneSwitchesStreak = 0;
        this.obstaclesClearedStreak = 0;
        this.missionManager.resetSingleRunMetric('laneSwitchesNoCollision');
        this.missionManager.resetSingleRunMetric('consecutiveObstaclesCleared');
        this.missionManager.resetSingleRunMetric('noHitDistance');
        if (outcome === 'SHIELD_BROKEN') {
          this.chaserManager.onShieldUsed(false);
          this.processMissionRewards(this.missionManager.addProgress('shieldBlocks', 1));
          this.pushNotice(
            'HIGH',
            i18n.t('notice.shieldAbsorbed'),
            this.abilityManager.getShieldCount() <= 0
              ? i18n.t('notice.shieldNoCharges')
              : undefined,
            '#10b981',
          );
          this.persistAll();
          this.emitSnapshot();
        } else {
          this.pushNotice('MEDIUM', i18n.t('notice.guardAbsorbed'), undefined, '#34d399');
        }
        this.audioManager.playShieldBreak();
        this.sceneManager?.cameraController.addTrauma(0.5);
        this.emitWorldBurst(curDist, p.x, p.y + 0.6, 0x10b981, 18, 6.0);
      } else {
        this.captureGameOver = false;
        this.snake.crash();
        this.pendingGameOver = true;
        this.crashDelayTimer = 0;
        this.audioManager.playCollision();
        this.audioManager.stopMusic();
        this.sceneManager?.cameraController.addTrauma(0.88);
        this.emitWorldBurst(curDist, p.x, p.y + 0.6, 0xf43f5e, 20, 6.4);
        return;
      }
    }

    // Landing puff
    if (wasAirborne && this.snake.isGrounded()) {
      const p = this.snake.getPosition();
      this.emitWorldBurst(curDist, p.x, this.snake.getCurrentFloorY() + 0.12, 0x94a3b8, 5, 2.8);
    }

    // Segment streaming
    const snakeZ = this.snake.getPosition().z;
    let segmentsChanged = false;

    while (
      this.activeSegments.length === 0 ||
      this.activeSegments[this.activeSegments.length - 1].spec.exitZ > snakeZ - 165
    ) {
      const nextSeg = this.trackGenerator.generateNextSegment(profile, this.obstaclesClearedStreak);
      if (nextSeg.collectibles.some((c) => c.type === CollectibleType.SECRET_LETTER)) {
        this.spawnedAnyLetterInRun = true;
      }
      this.activeSegments.push(nextSeg);
      segmentsChanged = true;
    }

    while (
      this.activeSegments.length > 0 &&
      this.activeSegments[0].spec.exitZ > snakeZ + WORLD_CONFIG.segmentRecycleMarginZ
    ) {
      const recycled = this.activeSegments.shift();
      if (recycled) {
        this.wordCollectionManager.releaseSegmentLetters(recycled.collectibles);
      }
      segmentsChanged = true;
    }

    if (segmentsChanged) {
      this.syncManagersFromSegments();
    }

    // Atração do Ímã / Coleta Ampliada (respeitando obstáculos sólidos)
    this.abilityManager.applyMagnetAttraction(
      dt,
      this.snake.getPosition(),
      this.collectibleManager.getActiveCollectibles(),
      this.obstacleManager.getActiveObstacles(),
    );

    // Colisão com obstáculos soltos pela águia (penalidade justa não-letal + aproxima águia)
    const hitDrop = this.chaserManager.checkDropHazardCollision(this.snake.getWorldHitbox());
    if (hitDrop) {
      const outcome = this.abilityManager.consumeOnObstacleCollision();
      const p = this.snake.getPosition();
      if (outcome === 'INVULNERABLE') {
        this.emitWorldBurst(curDist, p.x, p.y + 0.5, 0xf59e0b, 12, 5.2);
      } else if (outcome === 'SHIELD_BROKEN' || outcome === 'GUARD_BLOCKED') {
        this.tookHitInRun = true;
        this.laneSwitchesStreak = 0;
        this.obstaclesClearedStreak = 0;
        this.missionManager.resetSingleRunMetric('laneSwitchesNoCollision');
        this.missionManager.resetSingleRunMetric('consecutiveObstaclesCleared');
        this.missionManager.resetSingleRunMetric('noHitDistance');
        if (outcome === 'SHIELD_BROKEN') {
          this.chaserManager.onShieldUsed(false);
          this.processMissionRewards(this.missionManager.addProgress('shieldBlocks', 1));
          this.setNotice(
            this.abilityManager.getShieldCount() <= 0
              ? `${i18n.t('notice.shieldAbsorbed')} (${i18n.t('notice.shieldNoCharges')})`
              : i18n.t('notice.shieldAbsorbed'),
          );
          this.persistAll();
          this.emitSnapshot();
        } else {
          this.setNotice(i18n.t('notice.guardAbsorbed'));
        }
        this.audioManager.playShieldBreak();
        this.sceneManager?.cameraController.addTrauma(0.45);
        this.emitWorldBurst(curDist, p.x, p.y + 0.6, 0x10b981, 16, 5.8);
      } else {
        this.tookHitInRun = true;
        this.laneSwitchesStreak = 0;
        this.obstaclesClearedStreak = 0;
        this.missionManager.resetSingleRunMetric('laneSwitchesNoCollision');
        this.missionManager.resetSingleRunMetric('consecutiveObstaclesCleared');
        this.missionManager.resetSingleRunMetric('noHitDistance');
        this.scoreSystem.applyPenalty(EAGLE_EVENT_BALANCE.dropHitScorePenalty);
        this.abilityManager.interruptSpeedBoost();
        this.abilityManager.grantReviveInvulnerability(0.65);
        this.eagleStaggerTimer = EAGLE_EVENT_BALANCE.dropHitStaggerSeconds;
        this.audioManager.playCollision();
        this.sceneManager?.cameraController.addTrauma(0.62);
        this.emitWorldBurst(curDist, p.x, p.y + 0.6, 0xf59e0b, 14, 5.4);
        const capturedByPenalty = this.chaserManager.onStumblePenalty(
          hitDrop.sizeTier === 'LARGE' ? 7.0 : EAGLE_EVENT_BALANCE.dropHitPushCloserMeters,
        );
        if (capturedByPenalty) {
          this.captureGameOver = true;
          this.snake.crash();
          this.pendingGameOver = true;
          this.crashDelayTimer = 0;
          this.audioManager.stopMusic();
          this.pushNotice('HIGH', i18n.t('gameover.causeEagle'), undefined, '#f43f5e');
          return;
        }
        this.pushNotice(
          'HIGH',
          i18n.t('gameover.causeCollision'),
          `-${EAGLE_EVENT_BALANCE.dropHitScorePenalty} ${i18n.t('common.points')}`,
          '#f59e0b',
        );
        this.emitSnapshot();
      }
    }

    // Collision resolution (zero-allocation swept-Z CCD using posBefore.z)
    const resolution = this.collisionSystem.resolveInto(
      this.snake.getWorldHitbox(),
      snakeZ,
      this.obstacleManager.getActiveObstacles(),
      this.collectibleManager.getActiveCollectibles(),
      this.collisionScratch,
      this.abilityManager.getCollectRadiusBonus(),
      posBefore.z,
    );

    if (resolution.hitObstacle) {
      resolution.hitObstacle.active = false;
      if (
        this.handleHazardImpact(
          i18n.t('notice.shieldAbsorbed'),
          i18n.t('notice.guardAbsorbed'),
        )
      ) {
        return;
      }
    }

    if (resolution.collectedItems.length > 0) {
      const crystalMult = this.abilityManager.getCrystalMultiplier();
      for (const item of resolution.collectedItems) {
        const itemS = Math.abs(item.z);
        if (item.type === CollectibleType.ABILITY_PICKUP && item.abilityId) {
          const activated = this.abilityManager.collectTrackPickup(item.abilityId);
          this.chaserManager.onAbilityPickupBoost(item.abilityId);
          this.audioManager.playPowerUpActivate();
          const spec = ABILITY_CATALOG[item.abilityId];
          const loc = translateAbility(item.abilityId);
          this.emitWorldBurst(itemS, item.x, item.y + 0.3, spec.colorNum, 12, 4.6);
          this.pushNotice(
            'MEDIUM',
            activated
              ? `${loc.shortName} ${i18n.t('common.levelShort')}${activated.level}`
              : i18n.t('notice.abilityCollected', { name: loc.shortName }),
            activated ? `${activated.totalSeconds}s` : undefined,
            spec.accentHex,
            `pickup_${item.abilityId}`,
          );
          this.processMissionRewards(
            this.missionManager.addProgress('totalPickupsCollected', 1),
          );
        } else if (item.type === CollectibleType.SECRET_LETTER && item.letterData) {
          const outcome = this.wordCollectionManager.collectLetterMetadata(
            item.letterData,
            item.id,
          );
          if (
            outcome.objectiveMismatch ||
            outcome.invalidWordOrLetter ||
            outcome.wasDuplicate ||
            !outcome.progressChanged
          ) {
            continue;
          }
          if (outcome.rewardCrystals > 0) {
            this.awardRunCrystals('special', outcome.rewardCrystals);
          }
          this.awardRunXp(PROGRESSION_BALANCE.xpPerSecretLetter, false);
          this.chaserManager.onCrystalCollected();
          this.audioManager.playCrystalCollect(this.scoreSystem.getComboCount(), true);
          this.emitWorldBurst(itemS, item.x, item.y, 0xfbbf24, 14, 5.0);

          const shouldUnlockSecret =
            outcome.wordCompletedNow ||
            (outcome.wordCompleted &&
              !this.customizationManager.getUnlockedCharacters().includes(outcome.characterId));

          if (shouldUnlockSecret) {
            this.invalidateStaleTrackSecretLetters();
            this.customizationManager.unlockSecretCharacterFromWord(outcome.characterId);
            const char = SECRET_CHARACTER_CATALOG.find((c) => c.id === outcome.characterId);
            const charName = char
              ? translateSecretCharacter(char, true).name
              : i18n.t('common.unlocked');
            this.audioManager.playRareUnlock();
            this.platform.happyTime();
            this.pushNotice(
              'HIGH',
              i18n.t('notice.secretFormAwakened'),
              `${charName} (+${PROGRESSION_BALANCE.xpPerSecretLetter} XP)`,
              '#fbbf24',
            );
            this.evaluateCosmeticUnlocks();
            this.syncPlatformCollectionCompletion(true);
          } else {
            this.pushNotice(
              'HIGH',
              `${i18n.t('notice.secretRuneCollected')} (${outcome.letter})`,
              `+${PROGRESSION_BALANCE.xpPerSecretLetter} XP`,
              '#fbbf24',
            );
          }
          this.processMissionRewards(this.missionManager.addProgress('secretLettersCollected', 1));
          this.metaCacheVersion += 1;
          this.persistAll();
        } else {
          const beforeCrystals = this.scoreSystem.getCrystals();
          this.scoreSystem.addCrystal(item.type, crystalMult);
          const gainedCrystals = this.scoreSystem.getCrystals() - beforeCrystals;
          this.awardRunCrystals('collected', gainedCrystals);
          this.notificationManager.recordCrystalCollected(gainedCrystals);
          this.chaserManager.onCrystalCollected();

          const isRare = item.type === CollectibleType.RARE_CRYSTAL;
          this.audioManager.playCrystalCollect(this.scoreSystem.getComboCount(), isRare);
          this.emitWorldBurst(
            itemS,
            item.x,
            item.y,
            isRare ? 0xf59e0b : 0x06b6d4,
            isRare ? 12 : 7,
            4.5,
          );

          if (!this.snake.isGrounded()) {
            this.processMissionRewards(
              this.missionManager.addProgress('airborneCrystals', gainedCrystals),
            );
          }
          if (currentBiome === 'ancient_forest' || currentBiome === 'bioluminescent_forest') {
            this.processMissionRewards(
              this.missionManager.addProgress('forestCrystals', gainedCrystals),
            );
          }
        }
      }

      this.processMissionRewards(
        this.missionManager.setRunMax('crystalsInSingleRun', this.scoreSystem.getCrystals()),
      );
      this.snake.applyCrystalGrowth(this.scoreSystem.getCrystals());
      this.emitSnapshot();
    }

    if (resolution.dodgedObstacles.length > 0) {
      for (const obs of resolution.dodgedObstacles) {
        const airborne = !this.snake.isGrounded();
        const sliding = this.snake.isSliding();
        this.scoreSystem.addDodgeBonus(airborne);
        this.audioManager.playDodgeBonus();
        this.chaserManager.onCleanObstacleDodge();

        this.obstaclesClearedInRun += 1;
        this.obstaclesClearedStreak += 1;
        if (this.obstaclesClearedStreak % 5 === 0) {
          this.chaserManager.onObstacleStreakBonus();
        }
        this.maxObstaclesStreakInRun = Math.max(
          this.maxObstaclesStreakInRun,
          this.obstaclesClearedStreak,
        );
        this.processMissionRewards(
          this.missionManager.setRunMax('consecutiveObstaclesCleared', this.obstaclesClearedStreak),
        );

        if (airborne) {
          this.processMissionRewards(this.missionManager.addProgress('obstaclesJumpedInRun', 1));
          this.processMissionRewards(this.missionManager.addProgress('perfectDodges', 1));
        } else if (
          sliding &&
          (obs.type === ObstacleType.HIGH_GATE || obs.type === ObstacleType.TECH_LASER)
        ) {
          this.processMissionRewards(this.missionManager.addProgress('obstaclesSlidUnder', 1));
          this.processMissionRewards(this.missionManager.addProgress('perfectDodges', 1));
        }
      }
    }

    // Speed streak particles along curved TrackPath
    this.speedStreakTimer += dt;
    const streakInterval = Math.max(0.05, 0.16 - (profile.speed - 15) * 0.004);
    if (this.speedStreakTimer >= streakInterval) {
      this.speedStreakTimer = 0;
      const p = this.snake.getPosition();
      const pose = sampleTrackPathWorldPoseInto(
        this.activeSegments,
        curDist,
        p.x,
        p.y,
        this.streakPoseScratch,
      );
      this.sceneManager?.effectsManager.emitSpeedStreak(pose.x, pose.y, pose.z, profile.speed);
    }

    this.uiPublishTimer += dt;
    if (this.uiPublishTimer >= PERFORMANCE_BALANCE.hudSnapshotIntervalSeconds) {
      this.uiPublishTimer = 0;
      this.emitSnapshot();
    }
  }

  private finalizeGameOver(): void {
    this.pendingGameOver = false;
    this.gameOverCounter += 1;
    const finalScore = this.scoreSystem.getScore();
    if (finalScore > this.persisted.highScore) {
      this.isNewRecord = true;
      this.platform.happyTime();
    }

    const dist = this.scoreSystem.getDistanceMeters();
    const endRunXp = Math.round(
      dist * PROGRESSION_BALANCE.xpPerMeter +
        this.runCrystalsDeposited * PROGRESSION_BALANCE.xpPerCrystal +
        this.obstaclesClearedInRun * PROGRESSION_BALANCE.xpPerObstacleCleared,
    );
    this.runXpEarned += endRunXp;

    const lvlRes = this.progressionManager.recordRunEnd({
      distanceMeters: dist,
      crystalsEarned: this.runCrystalsDeposited,
      maxNoCollisionStreak: this.maxObstaclesStreakInRun,
      obstaclesCleared: this.obstaclesClearedInRun,
      missionsCompletedCount: this.missionManager.getCompletedCount(),
      playTimeSeconds: this.runTimeSeconds,
      chasesEscaped: this.chasesEscapedInRun,
      eagleEscaped: this.eaglesEscapedInRun,
      frontalDodged: this.frontalDodgedInRun,
    });
    if (lvlRes.leveledUp) {
      this.skinManager.unlockByLevel(lvlRes.newLevel);
      this.missionManager.setPlayerLevel(lvlRes.newLevel);
    }
    this.evaluateCosmeticUnlocks();

    const integritySubmission = this.rankingService.recordRun({
      runId: this.currentRunId || `run_fallback_${Date.now()}`,
      distanceMeters: dist,
      score: finalScore,
      durationSeconds: this.runTimeSeconds,
      collectedCrystals: this.runCollectedCrystals,
      gameVersion: RANKING_CONFIG.gameVersion,
      playerName: this.platformUser?.username ?? i18n.t('ranking.defaultPlayerLocal'),
      skinId: this.customizationManager.getSelectedSkinId(),
    });
    if (integritySubmission.accepted && this.platform.isLeaderboardConfigured?.()) {
      void this.platform.submitDistanceLeaderboard?.(dist, this.currentRunId);
    }

    // Basic Launch: anúncios ficam desativados até habilitação explícita na plataforma (`isMidgameAdAvailable`).
    const canShowMidgame =
      this.platform.isSdkAvailable() &&
      Boolean(this.platform.isMidgameAdAvailable?.()) &&
      Boolean(this.platform.requestAd) &&
      this.gameOverCounter >= 2 &&
      this.gameOverCounter % 2 === 0 &&
      dist >= 90;
    this.midgameShownThisDeath = false;

    this.saveManager.flushPendingSave();
    this.persistAll();

    if (this.stateMachine.transition(GamePhase.GAME_OVER)) {
      this.audioManager.playGameOver();
      this.platform.gameplayStop();
      this.emitSnapshot();
      if (canShowMidgame) {
        this.midgameShownThisDeath = true;
        this.emitSnapshot();
        void this.runWithAdOverlayPause(() =>
          this.platform.requestAd!('midgame', {
            onAdStarted: () => {
              this.audioManager.setAdMuted(true);
              this.inputManager.setControlsLocked(true);
            },
          }),
        );
      }
    }
  }

  private emitSnapshot(): void {
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.saveManager.flushPendingSave();
    if (this.platformSessionReady) {
      this.persistAll();
    }
    if (this.stateMachine.getPhase() === GamePhase.PLAYING) {
      this.platform.gameplayStop();
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.handleAudioUnlockGesture);
      window.removeEventListener('keydown', this.handleAudioUnlockGesture);
      window.removeEventListener('online', this.handleNetworkOnline);
      window.removeEventListener('pagehide', this.handlePageHide);
      window.removeEventListener('pageshow', this.handleAudioRecovery);
      window.removeEventListener('focus', this.handleAudioRecovery);
    }
    this.unsubscribePlatformAuth?.();
    this.unsubscribePlatformAuth = null;
    this.unsubscribePlatformSettings?.();
    this.unsubscribePlatformSettings = null;
    this.unsubscribeInput?.();
    this.unsubscribeInput = null;
    this.inputManager.detach();
    this.loop?.stop();
    this.loop = null;
    this.sceneManager?.dispose();
    this.sceneManager = null;
    this.audioManager.dispose();
    this.listeners.clear();
  }
}

export { ALL_ABILITY_IDS };
