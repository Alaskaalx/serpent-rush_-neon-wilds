import { RANKING_CONFIG } from '../config/balanceConfig';
import {
  BODY_SKIN_CATALOG,
  SECRET_CHARACTER_CATALOG,
} from '../config/customizationConfig';
import type { SkinRarity } from '../config/economyConfig';
import {
  translateBodySkin,
  translateSecretCharacter,
} from '../i18n/catalogTranslations';
import { i18n } from '../i18n';
import type { PlatformUserProfile } from '../platform/PlatformAdapter';
import type {
  PersistedLifetimeStats,
  PersistedRankingEntry,
  PersistedRankingState,
} from '../storage/LocalStorageAdapter';
import { OnlineServiceClient } from '../services/OnlineServiceClient';
import {
  RunIntegrityValidator,
  type RunIntegrityReport,
  type RunTelemetryPayload,
} from './RunIntegrityValidator';

export type RankingMetricTab = 'DISTANCE' | 'SCORE';

export interface WeeklySeasonInfo {
  readonly seasonKey: string;
  readonly label: string;
  readonly startsAtMs: number;
  readonly endsAtMs: number;
  readonly remainingMs: number;
}

export interface RankingBoardEntry {
  readonly rank: number;
  readonly playerId: string;
  readonly displayName: string;
  readonly avatarUrl?: string;
  readonly distanceMeters: number;
  readonly score: number;
  readonly timestampMs: number;
  readonly skinId: string;
  readonly skinName: string;
  readonly isCurrentPlayer: boolean;
  readonly integrityStatus: 'VALID' | 'SUSPECT';
}

export interface PublicSnakeCollectionItem {
  readonly id: string;
  /** Nome oculto como silhueta enquanto bloqueada para jamais vazar pistas/palavras secretas */
  readonly displayName: string;
  readonly rarity: SkinRarity;
  readonly isSecret: boolean;
  readonly unlocked: boolean;
  readonly accentColorHex: string | null;
}

export interface PublicPlayerProfile {
  readonly displayName: string;
  readonly avatarUrl?: string;
  readonly isPlatformAuthenticated: boolean;
  readonly featuredSnakeName: string;
  readonly level: number;
  readonly seasonalBestDistance: number;
  readonly seasonalBestScore: number;
  readonly allTimeBestDistance: number;
  readonly allTimeBestScore: number;
  readonly totalRuns: number;
  readonly totalChasesEscaped: number;
  readonly totalFrontalDodged: number;
  readonly unlockedSnakesCount: number;
  readonly totalSnakesCount: number;
  readonly collection: readonly PublicSnakeCollectionItem[];
}

export interface RankingSnapshot {
  readonly season: WeeklySeasonInfo;
  readonly activeTab: RankingMetricTab;
  readonly playerDisplayName: string;
  readonly currentPlayerRank: number | null;
  readonly seasonalBestDistance: number;
  readonly seasonalBestScore: number;
  readonly allTimeBestDistance: number;
  readonly allTimeBestScore: number;
  readonly entries: readonly RankingBoardEntry[];
  readonly remoteConfigured: boolean;
  readonly remoteStatusMessage: string;
  readonly lastSubmissionStatus: 'IDLE' | 'ACCEPTED' | 'REJECTED_INTEGRITY' | 'OFFLINE_LOCAL';
  readonly lastRejectionReason: string | null;
}

export function getWeeklySeasonInfo(nowMs: number = Date.now()): WeeklySeasonInfo {
  const date = new Date(nowMs);
  // UTC ISO week calculation (Monday 00:00 UTC to next Monday 00:00 UTC)
  const utcMidnightToday = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  );
  const dayOfWeek = date.getUTCDay(); // 0 = Sun..6 = Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const mondayMs = utcMidnightToday + diffToMonday * 86_400_000;
  const nextMondayMs = mondayMs + RANKING_CONFIG.seasonDurationDays * 86_400_000;

  // ISO week number
  const d = new Date(mondayMs);
  const thursday = new Date(mondayMs + 3 * 86_400_000);
  const isoYear = thursday.getUTCFullYear();
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4Day = jan4.getUTCDay() === 0 ? 7 : jan4.getUTCDay();
  const week1MondayMs = Date.UTC(isoYear, 0, 4) - (jan4Day - 1) * 86_400_000;
  const weekNumber = Math.max(1, Math.round((d.getTime() - week1MondayMs) / (7 * 86_400_000)) + 1);
  const weekStr = String(weekNumber).padStart(2, '0');
  const seasonKey = `${isoYear}-W${weekStr}`;

  return {
    seasonKey,
    label: i18n.t('ranking.seasonLabel', { season: `#${weekStr} · ${isoYear}` }),
    startsAtMs: mondayMs,
    endsAtMs: nextMondayMs,
    remainingMs: Math.max(0, nextMondayMs - nowMs),
  };
}

function toHexColor(num: number): string {
  return `#${(num >>> 0).toString(16).padStart(6, '0').slice(-6)}`;
}

export function resolvePublicSnakeName(skinId: string): string {
  const skin = BODY_SKIN_CATALOG.find((s) => s.id === skinId);
  if (skin) return translateBodySkin(skin).name;
  const secret = SECRET_CHARACTER_CATALOG.find((c) => c.id === skinId);
  if (secret) return translateSecretCharacter(secret, true).name;
  return translateBodySkin(BODY_SKIN_CATALOG[0]).name;
}

/**
 * Monta o perfil público estritamente sanitizado:
 * - Jamais expõe palavras secretas (`word`), dicas (`hint`), métodos ou gatilhos de desbloqueio
 * - Itens não desbloqueados aparecem apenas como silhuetas genéricas
 */
export function buildPublicPlayerProfile(params: {
  readonly displayName: string;
  readonly avatarUrl?: string;
  readonly isPlatformAuthenticated: boolean;
  readonly selectedSkinId?: string;
  readonly level: number;
  readonly rankingState: PersistedRankingState;
  readonly stats: PersistedLifetimeStats;
  readonly unlockedSkinIds: readonly string[];
  readonly unlockedCharacterIds: readonly string[];
}): PublicPlayerProfile {
  const unlockedSkins = new Set(params.unlockedSkinIds);
  const unlockedChars = new Set(params.unlockedCharacterIds);
  const lockedSkinLabel = i18n.getLocale() === 'pt-BR' ? 'Silhueta Bloqueada' : 'Locked Silhouette';
  const lockedSecretLabel = i18n.t('ranking.profileSecretSilhouette');

  const skinItems: PublicSnakeCollectionItem[] = BODY_SKIN_CATALOG.map((skin, idx) => {
    const unlocked = unlockedSkins.has(skin.id);
    return {
      id: `skin_slot_${idx + 1}`,
      displayName: unlocked ? translateBodySkin(skin).name : lockedSkinLabel,
      rarity: skin.rarity,
      isSecret: false,
      unlocked,
      accentColorHex: unlocked ? toHexColor(skin.visual.crestColor) : null,
    };
  });

  // Personagens secretos: quando bloqueados ficam como silhueta sem nome/palavra/dica;
  // ID opaco (secret_slot_N) impede vazamento da palavra secreta embutida em char.id.
  const secretItems: PublicSnakeCollectionItem[] = SECRET_CHARACTER_CATALOG.map((char, idx) => {
    const unlocked = unlockedChars.has(char.id);
    return {
      id: `secret_slot_${idx + 1}`,
      displayName: unlocked ? translateSecretCharacter(char, true).name : lockedSecretLabel,
      rarity: char.rarity,
      isSecret: true,
      unlocked,
      accentColorHex: unlocked ? toHexColor(char.skinVisual.crestColor) : null,
    };
  });

  const collection = [...skinItems, ...secretItems];
  const unlockedSnakesCount = collection.filter((item) => item.unlocked).length;

  let bestRunSkinId = params.selectedSkinId ?? 'emerald';
  if (params.rankingState.recentValidRuns.length > 0) {
    const bestRun = params.rankingState.recentValidRuns.reduce((best, cur) =>
      cur.distanceMeters > best.distanceMeters ? cur : best,
    );
    bestRunSkinId = bestRun.skinId;
  }

  return {
    displayName: params.displayName.trim() || i18n.t('ranking.defaultPlayerExplorer'),
    avatarUrl: params.avatarUrl,
    isPlatformAuthenticated: params.isPlatformAuthenticated,
    featuredSnakeName: resolvePublicSnakeName(bestRunSkinId),
    level: Math.max(1, params.level),
    seasonalBestDistance: params.rankingState.seasonalBestDistance,
    seasonalBestScore: params.rankingState.seasonalBestScore,
    allTimeBestDistance: params.rankingState.allTimeBestDistance,
    allTimeBestScore: params.rankingState.allTimeBestScore,
    totalRuns: params.stats.totalRuns,
    totalChasesEscaped: params.stats.totalChasesEscaped,
    totalFrontalDodged: params.stats.totalFrontalDodged ?? 0,
    unlockedSnakesCount,
    totalSnakesCount: collection.length,
    collection,
  };
}

export class RankingService {
  private readonly validator: RunIntegrityValidator;
  private readonly onlineClient: OnlineServiceClient;
  private state: PersistedRankingState;
  private remoteEntries: RankingBoardEntry[] = [];
  private lastSubmissionStatus: RankingSnapshot['lastSubmissionStatus'] = 'IDLE';
  private lastRejectionReason: string | null = null;

  constructor(
    initialState: PersistedRankingState,
    nowMs: number = Date.now(),
    onlineClient?: OnlineServiceClient,
  ) {
    const currentSeason = getWeeklySeasonInfo(nowMs);
    this.validator = new RunIntegrityValidator(initialState.recentValidRuns.map((r) => r.runId));
    this.onlineClient = onlineClient ?? new OnlineServiceClient();
    this.state = this.alignSeason(initialState, currentSeason.seasonKey);
  }

  private alignSeason(state: PersistedRankingState, currentSeasonKey: string): PersistedRankingState {
    if (state.seasonKey === currentSeasonKey) {
      return state;
    }
    return {
      ...state,
      seasonKey: currentSeasonKey,
      seasonalBestDistance: 0,
      seasonalBestScore: 0,
    };
  }

  getState(): PersistedRankingState {
    return this.state;
  }

  getRemoteApiUrl(): string | null {
    return this.onlineClient.getBaseUrl();
  }

  getOnlineClient(): OnlineServiceClient {
    return this.onlineClient;
  }

  async flushPendingSubmissions(): Promise<{ readonly flushed: number; readonly remaining: number }> {
    return this.onlineClient.flushPendingSubmissions();
  }

  async refreshRemoteLeaderboard(
    metric: RankingMetricTab = 'DISTANCE',
    nowMs: number = Date.now(),
  ): Promise<void> {
    if (!this.onlineClient.isConfigured()) {
      this.remoteEntries = [];
      return;
    }
    const season = getWeeklySeasonInfo(nowMs);
    const result = await this.onlineClient.fetchLeaderboard(season.seasonKey, metric);
    if (!result.ok || !result.data) {
      // Sem fallback artificial: preserva estado honesto offline/erro de rede
      return;
    }
    this.remoteEntries = result.data.map((row, idx) => ({
      rank: idx + 1,
      playerId: row.playerId,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      distanceMeters: row.distanceMeters,
      score: row.score,
      timestampMs: row.timestampMs,
      skinId: row.skinId,
      skinName: resolvePublicSnakeName(row.skinId),
      isCurrentPlayer: false,
      integrityStatus: row.integrityStatus,
    }));
  }

  recordRun(
    payload: RunTelemetryPayload & {
      readonly playerName: string;
      readonly skinId: string;
    },
    nowMs: number = Date.now(),
  ): {
    readonly state: PersistedRankingState;
    readonly integrity: RunIntegrityReport;
    readonly accepted: boolean;
  } {
    const season = getWeeklySeasonInfo(nowMs);
    this.state = this.alignSeason(this.state, season.seasonKey);

    const integrity = this.validator.validate(payload, true);
    if (!integrity.valid) {
      this.lastSubmissionStatus = 'REJECTED_INTEGRITY';
      this.lastRejectionReason = integrity.reasons[0] ?? 'Corrida marcada como suspeita.';
      return {
        state: this.state,
        integrity,
        accepted: false,
      };
    }

    const roundedDist = Math.max(0, Math.round(payload.distanceMeters));
    const roundedScore = Math.max(0, Math.round(payload.score));
    if (roundedDist <= 0 && roundedScore <= 0) {
      return {
        state: this.state,
        integrity,
        accepted: false,
      };
    }

    const nextEntry: PersistedRankingEntry = {
      runId: payload.runId,
      seasonKey: season.seasonKey,
      playerName: payload.playerName.trim().slice(0, 32) || i18n.t('ranking.defaultPlayerExplorer'),
      distanceMeters: roundedDist,
      score: roundedScore,
      timestampMs: nowMs,
      skinId: payload.skinId,
      integrityStatus: 'VALID',
      gameVersion: integrity.gameVersion,
    };

    const nextHistory = [nextEntry, ...this.state.recentValidRuns].slice(
      0,
      RANKING_CONFIG.maxLocalHistoryEntries,
    );

    this.state = {
      seasonKey: season.seasonKey,
      seasonalBestDistance: Math.max(this.state.seasonalBestDistance, roundedDist),
      seasonalBestScore: Math.max(this.state.seasonalBestScore, roundedScore),
      allTimeBestDistance: Math.max(this.state.allTimeBestDistance, roundedDist),
      allTimeBestScore: Math.max(this.state.allTimeBestScore, roundedScore),
      recentValidRuns: nextHistory,
    };

    this.lastSubmissionStatus = this.onlineClient.isConfigured() ? 'ACCEPTED' : 'OFFLINE_LOCAL';
    this.lastRejectionReason = null;

    if (this.onlineClient.isConfigured()) {
      void this.onlineClient.submitRunScore({
        runId: nextEntry.runId,
        seasonKey: nextEntry.seasonKey,
        playerName: nextEntry.playerName,
        distanceMeters: nextEntry.distanceMeters,
        score: nextEntry.score,
        durationSeconds: Math.round(payload.durationSeconds * 100) / 100,
        timestampMs: nextEntry.timestampMs,
        skinId: nextEntry.skinId,
        integrityStatus: 'VALID',
        gameVersion: nextEntry.gameVersion,
      });
    }

    return {
      state: this.state,
      integrity,
      accepted: true,
    };
  }

  getSnapshot(
    activeTab: RankingMetricTab,
    platformUser: PlatformUserProfile | null,
    crazyGamesLeaderboardActive: boolean,
    nowMs: number = Date.now(),
  ): RankingSnapshot {
    const season = getWeeklySeasonInfo(nowMs);
    this.state = this.alignSeason(this.state, season.seasonKey);
    const playerDisplayName = platformUser?.username ?? i18n.t('ranking.defaultPlayerLocal');
    const remoteConfigured = this.getRemoteApiUrl() !== null;

    const seasonRuns = this.state.recentValidRuns.filter(
      (r) => r.seasonKey === season.seasonKey && r.integrityStatus === 'VALID',
    );

    // Sem bots ou usuários falsos: exibe registros remotos reais (se houver) + corridas locais válidas
    const combined: RankingBoardEntry[] = [
      ...this.remoteEntries,
      ...seasonRuns.map((r, idx) => ({
        rank: idx + 1,
        playerId: r.runId,
        displayName: platformUser?.username ?? r.playerName,
        avatarUrl: platformUser?.profilePictureUrl,
        distanceMeters: r.distanceMeters,
        score: r.score,
        timestampMs: r.timestampMs,
        skinId: r.skinId,
        skinName: resolvePublicSnakeName(r.skinId),
        isCurrentPlayer: true,
        integrityStatus: r.integrityStatus,
      })),
    ];

    combined.sort((a, b) =>
      activeTab === 'DISTANCE'
        ? b.distanceMeters - a.distanceMeters || b.score - a.score
        : b.score - a.score || b.distanceMeters - a.distanceMeters,
    );

    const rankedEntries = combined.map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));
    const playerEntry = rankedEntries.find((e) => e.isCurrentPlayer);

    const remoteStatusMessage = remoteConfigured
      ? i18n.t('ranking.remoteConnected')
      : crazyGamesLeaderboardActive
        ? i18n.getLocale() === 'pt-BR'
          ? 'SDK CrazyGames ativo: sua melhor distância semanal é sincronizada com a plataforma; abaixo estão seus registros validados.'
          : 'CrazyGames SDK active: your weekly best distance syncs with the platform; your validated runs are listed below.'
        : i18n.t('ranking.localOnlyNotice');

    return {
      season,
      activeTab,
      playerDisplayName,
      currentPlayerRank: playerEntry?.rank ?? null,
      seasonalBestDistance: this.state.seasonalBestDistance,
      seasonalBestScore: this.state.seasonalBestScore,
      allTimeBestDistance: this.state.allTimeBestDistance,
      allTimeBestScore: this.state.allTimeBestScore,
      entries: rankedEntries,
      remoteConfigured,
      remoteStatusMessage,
      lastSubmissionStatus: this.lastSubmissionStatus,
      lastRejectionReason: this.lastRejectionReason,
    };
  }
}
