import { useState } from 'react';
import {
  type MissionCategory,
  type MissionCycle,
  type MissionDifficulty,
} from '../missions/MissionDefinitions';
import type { MissionSnapshotItem } from '../missions/MissionManager';
import type { PersistedLifetimeStats } from '../storage/LocalStorageAdapter';
import { useI18n } from '../i18n';
import {
  translateCompoundSubLabel,
  translateMission,
  translateMissionCategory,
  translateMissionCycle,
  translateMissionDifficulty,
} from '../i18n/catalogTranslations';

interface MissionsStatsModalProps {
  initialTab: 'missions' | 'stats';
  activeRunMissions: readonly MissionSnapshotItem[];
  missions: readonly MissionSnapshotItem[];
  stats: PersistedLifetimeStats;
  level: number;
  xp: number;
  nextLevelXp: number;
  onClose: () => void;
}

const DIFFICULTY_CLASSES: Record<MissionDifficulty, string> = {
  DIFICIL: 'text-cyan-300 border-cyan-400/30 bg-cyan-500/10',
  MUITO_DIFICIL: 'text-amber-300 border-amber-400/30 bg-amber-500/10',
  EXTREMA: 'text-rose-300 border-rose-400/35 bg-rose-500/10',
  LENDARIA: 'text-purple-300 border-purple-400/40 bg-purple-500/15',
  MITICA: 'text-amber-200 border-amber-300/60 bg-amber-500/20',
};

const ALL_CATEGORIES: readonly MissionCategory[] = [
  'MOVEMENT',
  'SURVIVAL',
  'EXPLORATION',
  'COLLECTION',
  'COMBAT_CHASE',
  'MASTERY',
  'SPECIAL_COMPOUND',
];

const ALL_CYCLES: readonly MissionCycle[] = ['PER_RUN', 'DAILY', 'WEEKLY', 'EVENT'];

export function MissionsStatsModal({
  initialTab,
  activeRunMissions,
  missions,
  stats,
  level,
  xp,
  nextLevelXp,
  onClose,
}: MissionsStatsModalProps) {
  const { t, locale, formatNumber, formatDurationClock } = useI18n();
  const [tab, setTab] = useState<'missions' | 'stats'>(initialTab);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | MissionCategory>('ALL');
  const [cycleFilter, setCycleFilter] = useState<'ALL' | MissionCycle>('ALL');

  const filteredMissions = missions.filter((m) => {
    if (categoryFilter !== 'ALL' && m.definition.category !== categoryFilter) return false;
    if (cycleFilter !== 'ALL' && m.definition.cycle !== cycleFilter) return false;
    return true;
  });

  const completedTotal = missions.filter((m) => m.completed).length;
  const xpPct = Math.min(100, Math.round((xp / Math.max(1, nextLevelXp)) * 100));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="missions-modal-title"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060b0e]/85"
    >
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0f191e] border border-slate-400/25 p-5 sm:p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-400/15">
          <div>
            <h2 id="missions-modal-title" className="font-display text-xl sm:text-2xl font-bold text-slate-50">
              {tab === 'missions' ? t('missions.title') : t('missions.statsHeaderTitle')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {t('missions.headerMeta', {
                level,
                completed: completedTotal,
                total: missions.length,
              })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('missions')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                tab === 'missions'
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                  : 'bg-[#0b1215] border-slate-400/20 text-slate-300'
              }`}
            >
              {t('menu.missions')} ({missions.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('stats')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                tab === 'stats'
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                  : 'bg-[#0b1215] border-slate-400/20 text-slate-300'
              }`}
            >
              {t('missions.tabStats')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 min-h-[36px] rounded-lg border border-slate-400/25 bg-[#16242b] text-xs font-semibold text-slate-200 hover:border-slate-300 cursor-pointer"
            >
              {t('common.close')}
            </button>
          </div>
        </div>

        {tab === 'missions' ? (
          <div className="mt-4 space-y-4">
            {/* Active 3 Run Missions */}
            <div className="rounded-xl bg-[#0b1215] border border-cyan-400/30 p-3.5">
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-300 mb-2">
                {t('missions.activeRunTitle', { count: activeRunMissions.length })}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {activeRunMissions.slice(0, 3).map((item) => {
                  const def = item.definition;
                  const localized = translateMission(def, locale);
                  const pct = Math.min(100, Math.round((item.progress / def.target) * 100));
                  return (
                    <div
                      key={def.id}
                      className="rounded-lg bg-[#112028] border border-slate-400/20 p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-slate-100 truncate">{localized.name}</span>
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 shrink-0">
                          {translateMissionCycle(def.cycle, locale)}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                        {localized.description}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] font-mono-num">
                        <span className="text-cyan-300">
                          {formatNumber(Math.floor(item.progress))}/{formatNumber(def.target)}
                          {def.unitLabel ?? ''}
                        </span>
                        <span className="text-emerald-300">+{formatNumber(def.rewardXp)} XP</span>
                      </div>
                      <div className="mt-1 w-full h-1 rounded bg-slate-800 overflow-hidden">
                        <div className="h-full bg-cyan-400" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Category and Cycle Filters */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCategoryFilter('ALL')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                    categoryFilter === 'ALL'
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                      : 'bg-[#0b1215] border-slate-400/15 text-slate-300 hover:border-slate-400/40'
                  }`}
                >
                  {t('missions.filterAll')}
                </button>
                {ALL_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                      categoryFilter === cat
                        ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                        : 'bg-[#0b1215] border-slate-400/15 text-slate-300 hover:border-slate-400/40'
                    }`}
                  >
                    {translateMissionCategory(cat, locale)}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCycleFilter('ALL')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                    cycleFilter === 'ALL'
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                      : 'bg-[#0b1215] border-slate-400/15 text-slate-400 hover:border-slate-400/40'
                  }`}
                >
                  {t('missions.filterAllCycles')}
                </button>
                {ALL_CYCLES.map((cyc) => (
                  <button
                    key={cyc}
                    type="button"
                    onClick={() => setCycleFilter(cyc)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                      cycleFilter === cyc
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        : 'bg-[#0b1215] border-slate-400/15 text-slate-400 hover:border-slate-400/40'
                    }`}
                  >
                    {translateMissionCycle(cyc, locale)}
                  </button>
                ))}
                <span className="ml-auto text-[11px] text-slate-400 font-mono-num">
                  {t('missions.showingCount', { count: filteredMissions.length })}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filteredMissions.map((item) => {
                const def = item.definition;
                const localized = translateMission(def, locale);
                const pct = Math.min(100, Math.round((item.progress / def.target) * 100));
                const unit = def.unitLabel ?? '';
                const diffCls = DIFFICULTY_CLASSES[def.difficulty];

                return (
                  <div
                    key={def.id}
                    className={`rounded-xl border p-3.5 ${
                      item.completed
                        ? 'bg-emerald-950/25 border-emerald-400/35'
                        : item.activeInRun
                          ? 'bg-[#112028] border-cyan-400/40'
                          : 'bg-[#0b1215] border-slate-400/15'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-bold text-slate-100">{localized.name}</h3>
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9px] font-semibold text-slate-300">
                            {translateMissionCycle(def.cycle, locale)}
                          </span>
                          {item.activeInRun && !item.completed && (
                            <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-[9px] font-bold uppercase text-cyan-200">
                              {t('common.active')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{localized.description}</p>
                        {item.subProgress && item.subProgress.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {item.subProgress.map((sub) => (
                              <span
                                key={sub.label}
                                className={`text-[10px] px-1.5 py-0.5 rounded border font-mono-num ${
                                  sub.done
                                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                                    : 'border-slate-600/50 bg-slate-900 text-slate-300'
                                }`}
                              >
                                {translateCompoundSubLabel(sub.label, locale)}: {formatNumber(sub.current)}/
                                {formatNumber(sub.target)}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold shrink-0 ${diffCls}`}
                      >
                        {translateMissionDifficulty(def.difficulty, locale)}
                      </span>
                    </div>

                    <div className="mt-2.5">
                      <div className="flex items-center justify-between text-[11px] mb-1">
                        <span className="font-mono-num text-slate-200">
                          {formatNumber(Math.floor(item.progress))}
                          {unit} / {formatNumber(def.target)}
                          {unit}
                        </span>
                        <span
                          className={`font-semibold ${
                            item.completed ? 'text-emerald-400' : 'text-cyan-300'
                          }`}
                        >
                          {item.completed
                            ? t('missions.tabCompleted')
                            : `+${formatNumber(def.rewardXp)} XP`}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full ${
                            item.completed ? 'bg-emerald-400' : 'bg-cyan-400'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-4">
              <div className="flex items-center justify-between text-sm font-bold">
                <span className="text-emerald-400">
                  {t('common.level')} {level}
                </span>
                <span className="font-mono-num text-cyan-300">
                  {formatNumber(xp)} / {formatNumber(nextLevelXp)} XP
                </span>
              </div>
              <div className="mt-2 w-full h-2.5 rounded bg-slate-800 overflow-hidden">
                <div className="h-full bg-emerald-400" style={{ width: `${xpPct}%` }} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {[
                [t('missions.statMaxDistance'), `${formatNumber(stats.bestDistance)} m`],
                [t('missions.statBestCrystalsRun'), formatNumber(stats.bestCrystalsInRun)],
                [t('missions.statBestNoCollision'), formatNumber(stats.bestNoCollisionStreak)],
                [t('missions.statObstaclesCleared'), formatNumber(stats.totalObstaclesCleared)],
                [t('missions.statChasesEscaped'), formatNumber(stats.totalChasesEscaped)],
                [t('missions.statFrontalDodged'), formatNumber(stats.totalFrontalDodged ?? 0)],
                [t('missions.statMissionsDone'), formatNumber(completedTotal)],
                [t('missions.statTotalRuns'), formatNumber(stats.totalRuns)],
                [t('missions.statTotalPlayTime'), formatDurationClock(stats.totalPlayTimeSeconds)],
              ].map(([label, val]) => (
                <div
                  key={label}
                  className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-3 text-center"
                >
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">{label}</div>
                  <div className="font-display font-mono-num text-xl font-bold text-slate-50 mt-1">
                    {val}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
