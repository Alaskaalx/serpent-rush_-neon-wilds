import { useEffect, useState } from 'react';
import type {
  PublicPlayerProfile,
  RankingMetricTab,
  RankingSnapshot,
} from '../ranking/RankingService';
import { useI18n } from '../i18n';
import { translateIntegrityReason, translateRarity } from '../i18n/catalogTranslations';
import type { SkinRarity } from '../config/economyConfig';

interface RankingModalProps {
  ranking: RankingSnapshot;
  publicProfile: PublicPlayerProfile;
  onChangeTab: (tab: RankingMetricTab) => void;
  onRefresh: () => void;
  onClose: () => void;
}

function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export function RankingModal({
  ranking,
  publicProfile,
  onChangeTab,
  onRefresh,
  onClose,
}: RankingModalProps) {
  const { t, locale, formatNumber, formatDateShort } = useI18n();
  const [viewMode, setViewMode] = useState<'board' | 'profile'>('board');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', handleKey);
    };
  }, [onClose]);

  const liveRemainingMs = Math.max(0, ranking.season.endsAtMs - nowMs);
  const isDistanceTab = ranking.activeTab === 'DISTANCE';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ranking-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060b0e]/85"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0f191e] border border-slate-400/25 p-5 sm:p-6 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-400/15">
          <div>
            <h2 id="ranking-modal-title" className="font-display text-xl sm:text-2xl font-bold text-slate-50">
              {t('ranking.title')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {t('ranking.subtitleWeekly')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setViewMode((v) => (v === 'board' ? 'profile' : 'board'))}
              className={`px-3.5 py-2 min-h-[38px] rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                viewMode === 'profile'
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'bg-[#16242b] border-slate-400/25 text-slate-200 hover:border-cyan-400/60'
              }`}
            >
              {viewMode === 'profile' ? t('ranking.backToBoard') : t('ranking.publicProfileBtn')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 min-h-[38px] rounded-lg border border-slate-400/25 bg-[#16242b] text-xs font-semibold text-slate-200 hover:border-slate-300 cursor-pointer"
            >
              {t('common.close')}
            </button>
          </div>
        </div>

        {/* Weekly Season vs All-Time Records Banner */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#0b1215] border border-emerald-400/35 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 whitespace-nowrap">
                {ranking.season.label}
              </span>
              <span className="font-mono-num text-[11px] font-semibold text-amber-300 whitespace-nowrap">
                {t('ranking.seasonEndsIn', { time: formatCountdown(liveRemainingMs) })}
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-[#16242b] px-3 py-2">
                <div className="text-[10px] text-slate-400 uppercase whitespace-nowrap">
                  {t('ranking.weeklyDistance')}
                </div>
                <div className="font-display font-mono-num text-base font-bold text-emerald-400">
                  {formatNumber(ranking.seasonalBestDistance)} m
                </div>
              </div>
              <div className="rounded-lg bg-[#16242b] px-3 py-2">
                <div className="text-[10px] text-slate-400 uppercase whitespace-nowrap">
                  {t('ranking.weeklyScore')}
                </div>
                <div className="font-display font-mono-num text-base font-bold text-cyan-300">
                  {formatNumber(ranking.seasonalBestScore)} pts
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-[#0b1215] border border-slate-400/20 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 whitespace-nowrap">
                {t('ranking.allTimeRecords')}
              </span>
              <span className="text-[10px] text-slate-400 font-semibold whitespace-nowrap">
                {t('ranking.allTimeTag')}
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-[#16242b] px-3 py-2">
                <div className="text-[10px] text-slate-400 uppercase whitespace-nowrap">
                  {t('menu.maxDistance')}
                </div>
                <div className="font-display font-mono-num text-base font-bold text-slate-100">
                  {formatNumber(ranking.allTimeBestDistance)} m
                </div>
              </div>
              <div className="rounded-lg bg-[#16242b] px-3 py-2">
                <div className="text-[10px] text-slate-400 uppercase whitespace-nowrap">
                  {t('menu.bestScore')}
                </div>
                <div className="font-display font-mono-num text-base font-bold text-slate-100">
                  {formatNumber(ranking.allTimeBestScore)} pts
                </div>
              </div>
            </div>
          </div>
        </div>

        {viewMode === 'board' ? (
          <div className="mt-4 space-y-3">
            {/* Tabs: Distance (primary) + Score */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div role="tablist" aria-label={t('ranking.criteriaAria')} className="flex items-center gap-2">
                <button
                  type="button"
                  role="tab"
                  aria-selected={isDistanceTab}
                  onClick={() => onChangeTab('DISTANCE')}
                  className={`px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    isDistanceTab
                      ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow'
                      : 'bg-[#0b1215] text-slate-200 border-slate-400/25 hover:border-emerald-400/50'
                  }`}
                >
                  {t('ranking.distanceTabBtn')}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={!isDistanceTab}
                  onClick={() => onChangeTab('SCORE')}
                  className={`px-4 py-2 min-h-[40px] rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    !isDistanceTab
                      ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow'
                      : 'bg-[#0b1215] text-slate-200 border-slate-400/25 hover:border-cyan-400/50'
                  }`}
                >
                  {t('ranking.scoreTabBtn')}
                </button>
              </div>

              <button
                type="button"
                onClick={onRefresh}
                className="px-3 py-1.5 min-h-[36px] rounded-lg bg-[#16242b] border border-slate-400/20 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 cursor-pointer"
              >
                {t('ranking.refresh')}
              </button>
            </div>

            {/* Honest connection/validation status + current rank */}
            <div className="rounded-xl bg-[#0b1215] border border-slate-400/15 px-3.5 py-2.5 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
              <span>{ranking.remoteStatusMessage}</span>
              {ranking.currentPlayerRank !== null && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 font-mono-num text-[11px] font-bold text-emerald-300">
                  {t('ranking.yourRank', { rank: ranking.currentPlayerRank })}
                </span>
              )}
              {ranking.lastSubmissionStatus === 'REJECTED_INTEGRITY' && ranking.lastRejectionReason && (
                <span className="text-amber-300 font-semibold">
                  {t('ranking.lastRunRejected', {
                    reason: translateIntegrityReason(ranking.lastRejectionReason, locale),
                  })}
                </span>
              )}
            </div>

            {/* Validated real entries list (ZERO fake bots) */}
            {ranking.entries.length === 0 ? (
              <div className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-6 text-center text-xs text-slate-400">
                {t('ranking.noEntries')}
              </div>
            ) : (
              <div className="rounded-xl bg-[#0b1215] border border-slate-400/20 overflow-hidden">
                <div className="grid grid-cols-12 gap-2 px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-400/15">
                  <span className="col-span-1">{t('ranking.rankCol')}</span>
                  <span className="col-span-4">{t('ranking.playerCol')}</span>
                  <span className="col-span-3 hidden sm:block">{t('ranking.snakeDateCol')}</span>
                  <span className="col-span-3 sm:col-span-2 text-right">{t('ranking.distanceCol')}</span>
                  <span className="col-span-4 sm:col-span-2 text-right">{t('ranking.scoreCol')}</span>
                </div>
                <div className="divide-y divide-slate-400/10 max-h-[300px] overflow-y-auto">
                  {ranking.entries.map((entry) => {
                    const formattedDate = formatDateShort(entry.timestampMs);
                    return (
                      <div
                        key={`${entry.rank}-${entry.playerId}`}
                        className={`grid grid-cols-12 gap-2 px-4 py-2.5 text-xs items-center ${
                          entry.isCurrentPlayer ? 'bg-emerald-500/10' : ''
                        }`}
                      >
                        <span className="col-span-1 font-display font-mono-num font-bold text-amber-300">
                          #{entry.rank}
                        </span>
                        <div className="col-span-4 flex items-center gap-2 min-w-0">
                          {entry.avatarUrl ? (
                            <img
                              src={entry.avatarUrl}
                              alt=""
                              className="w-6 h-6 rounded-md object-cover border border-slate-500/40 shrink-0"
                            />
                          ) : (
                            <span className="w-6 h-6 rounded-md bg-[#16242b] border border-slate-500/30 flex items-center justify-center text-[10px] font-bold text-cyan-300 shrink-0">
                              {entry.displayName.slice(0, 1).toUpperCase()}
                            </span>
                          )}
                          {entry.isCurrentPlayer ? (
                            <button
                              type="button"
                              onClick={() => setViewMode('profile')}
                              className="truncate font-semibold text-emerald-300 hover:underline cursor-pointer text-left"
                            >
                              {entry.displayName}
                            </button>
                          ) : (
                            <span className="truncate font-semibold text-slate-100">
                              {entry.displayName}
                            </span>
                          )}
                        </div>
                        <div className="col-span-3 hidden sm:block min-w-0">
                          <div className="truncate text-[11px] font-medium text-slate-200">
                            {entry.skinName}
                          </div>
                          <div className="text-[10px] font-mono-num text-slate-400">
                            {formattedDate}
                          </div>
                        </div>
                        <span
                          className={`col-span-3 sm:col-span-2 text-right font-mono-num font-bold ${
                            isDistanceTab ? 'text-emerald-300' : 'text-slate-200'
                          }`}
                        >
                          {formatNumber(entry.distanceMeters)} m
                        </span>
                        <span
                          className={`col-span-4 sm:col-span-2 text-right font-mono-num font-bold ${
                            !isDistanceTab ? 'text-cyan-300' : 'text-slate-300'
                          }`}
                        >
                          {formatNumber(entry.score)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* Sanitized Public Profile */}
            <div className="rounded-xl bg-[#0b1215] border border-cyan-400/25 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {publicProfile.avatarUrl ? (
                  <img
                    src={publicProfile.avatarUrl}
                    alt=""
                    className="w-11 h-11 rounded-xl object-cover border border-emerald-400/40 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center font-display font-bold text-emerald-300 text-lg shrink-0">
                    {publicProfile.displayName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-bold text-slate-50">
                      {publicProfile.displayName}
                    </h3>
                    <span className="px-2 py-0.5 rounded bg-[#16242b] border border-slate-400/20 text-[10px] font-semibold text-cyan-300">
                      {publicProfile.isPlatformAuthenticated
                        ? t('ranking.accountCrazyGames')
                        : t('ranking.accountLocal')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {t('ranking.profileMeta', {
                      snake: publicProfile.featuredSnakeName,
                      level: publicProfile.level,
                      runs: formatNumber(publicProfile.totalRuns),
                    })}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
              <div className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-3">
                <div className="text-[10px] uppercase text-slate-400">{t('ranking.profileMaxDistance')}</div>
                <div className="font-display font-mono-num text-base font-bold text-emerald-400 mt-0.5">
                  {formatNumber(publicProfile.allTimeBestDistance)} m
                </div>
              </div>
              <div className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-3">
                <div className="text-[10px] uppercase text-slate-400">{t('ranking.profileBestScore')}</div>
                <div className="font-display font-mono-num text-base font-bold text-cyan-300 mt-0.5">
                  {formatNumber(publicProfile.allTimeBestScore)}
                </div>
              </div>
              <div className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-3">
                <div className="text-[10px] uppercase text-slate-400">{t('missions.statChasesEscaped')}</div>
                <div className="font-display font-mono-num text-base font-bold text-amber-300 mt-0.5">
                  {formatNumber(publicProfile.totalChasesEscaped)}
                </div>
              </div>
              <div className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-3">
                <div className="text-[10px] uppercase text-slate-400">{t('missions.statFrontalDodged')}</div>
                <div className="font-display font-mono-num text-base font-bold text-slate-100 mt-0.5">
                  {formatNumber(publicProfile.totalFrontalDodged)}
                </div>
              </div>
            </div>

            {/* Public Collection: locked items stay as generic silhouettes without secret words or hints */}
            <div className="rounded-xl bg-[#0b1215] border border-slate-400/20 p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  {t('ranking.collectionTitle', {
                    unlocked: publicProfile.unlockedSnakesCount,
                    total: publicProfile.totalSnakesCount,
                  })}
                </h4>
                <span className="text-[10px] text-slate-400">
                  {t('ranking.collectionHiddenNote')}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {publicProfile.collection.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-lg border px-3 py-2 text-xs flex items-center gap-2 ${
                      item.unlocked
                        ? 'bg-[#16242b] border-slate-400/25 text-slate-100'
                        : 'bg-[#090f12] border-slate-700/50 text-slate-500'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-xs shrink-0 border border-slate-500/40"
                      style={{
                        backgroundColor: item.unlocked && item.accentColorHex ? item.accentColorHex : '#1e293b',
                      }}
                    />
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{item.displayName}</div>
                      <div className="text-[10px] uppercase tracking-wider opacity-75">
                        {translateRarity(item.rarity as SkinRarity, locale)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
