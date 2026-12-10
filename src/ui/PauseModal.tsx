import type { AudioStatusState } from '../audio/AudioManager';
import { QUALITY_PRESETS, QualityLevel } from '../config/graphicsConfig';
import { LOCALE_NATIVE_NAMES, SUPPORTED_LOCALES, useI18n, type LocaleId } from '../i18n';
import { translateCompoundSubLabel, translateMission } from '../i18n/catalogTranslations';
import type { MissionSnapshotItem } from '../missions/MissionManager';
import { AudioControlPopover } from './AudioControlPopover';

interface PauseModalProps {
  activeRunMissions: readonly MissionSnapshotItem[];
  biomeName: string;
  biomeStageName: string;
  doubleTapWindowMs: number;
  audioMuted: boolean;
  platformMuted?: boolean;
  musicEnabled: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  audioStatus: AudioStatusState;
  quality: QualityLevel;
  language: LocaleId;
  onResume: () => void;
  onRestart: () => void;
  onReturnToMenu: () => void;
  onChangeDoubleTapWindow: (ms: number) => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onChangeVolume: (vol: number) => void;
  onChangeMusicVolume: (vol: number) => void;
  onChangeSfxVolume: (vol: number) => void;
  onRestoreDefaultVolumes: () => void;
  onSelectQuality: (level: QualityLevel) => void;
  onSelectLanguage: (locale: LocaleId) => void;
}

export function PauseModal({
  activeRunMissions,
  biomeName,
  biomeStageName,
  doubleTapWindowMs,
  audioMuted,
  platformMuted = false,
  musicEnabled,
  masterVolume,
  musicVolume,
  sfxVolume,
  audioStatus,
  quality,
  language,
  onResume,
  onRestart,
  onReturnToMenu,
  onChangeDoubleTapWindow,
  onToggleMute,
  onToggleMusic,
  onChangeVolume,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onRestoreDefaultVolumes,
  onSelectQuality,
  onSelectLanguage,
}: PauseModalProps) {
  const { locale, t } = useI18n();
  const isPt = locale === 'pt-BR';

  const qualityLabel = (lvl: QualityLevel): string => {
    if (lvl === QualityLevel.LOW) return t('menu.qualityLow');
    if (lvl === QualityLevel.MEDIUM) return t('menu.qualityMedium');
    return t('menu.qualityHigh');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-[#070c0e]/75"
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-[#0f191e] border border-slate-400/25 p-4 sm:p-5 shadow-2xl">
        <div className="text-center">
          <h2 id="pause-title" className="font-display text-2xl font-bold text-slate-50">
            {t('pause.title')}
          </h2>
          <p className="text-xs text-emerald-400 mt-0.5">
            {biomeName} · <span className="text-amber-300">{biomeStageName}</span>
          </p>
        </div>

        <div className="mt-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="w-full py-2.5 px-4 min-h-[42px] rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 transition-colors cursor-pointer"
          >
            {t('pause.resume')}
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="py-2 px-3 min-h-[40px] rounded-xl bg-[#16242b] border border-slate-400/25 text-slate-100 font-semibold text-xs sm:text-sm hover:border-cyan-400/60 focus-visible:outline-2 focus-visible:outline-cyan-400 transition-colors cursor-pointer"
            >
              {t('pause.restart')}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnToMenu();
              }}
              className="py-2 px-3 min-h-[40px] rounded-xl bg-transparent border border-slate-400/20 text-slate-300 font-medium text-xs sm:text-sm hover:text-white hover:border-slate-300/40 focus-visible:outline-2 focus-visible:outline-slate-300 transition-colors cursor-pointer"
            >
              {t('pause.mainMenu')}
            </button>
          </div>
        </div>

        {/* Active Run Missions */}
        {activeRunMissions.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-400/15 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              {isPt ? 'Missões da Corrida' : 'Run Missions'} ({activeRunMissions.length})
            </div>
            {activeRunMissions.slice(0, 3).map((item) => {
              const def = item.definition;
              const loc = translateMission(def, locale);
              const pct = Math.min(100, Math.round((item.progress / def.target) * 100));
              return (
                <div
                  key={def.id}
                  className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-100">{loc.name}</span>
                    <span
                      className={`font-mono-num text-[11px] font-semibold ${
                        item.completed ? 'text-emerald-400' : 'text-cyan-300'
                      }`}
                    >
                      {item.completed
                        ? isPt
                          ? 'Concluída'
                          : 'Done'
                        : `${Math.floor(item.progress)}/${def.target}${def.unitLabel ?? ''}`}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{loc.description}</p>
                  {item.subProgress && item.subProgress.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {item.subProgress.map((sub) => (
                        <span
                          key={sub.label}
                          className={`text-[10px] px-1.5 py-0.5 rounded border font-mono-num ${
                            sub.done
                              ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                              : 'border-slate-600/50 bg-slate-900 text-slate-300'
                          }`}
                        >
                          {translateCompoundSubLabel(sub.label, locale)}: {sub.current}/{sub.target}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-1 w-full h-1 rounded bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full ${item.completed ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-3 pt-3 border-t border-slate-400/15 space-y-2.5">
          {/* Language / Idioma Selector */}
          <div className="rounded-xl bg-[#0b1215] border border-slate-400/20 p-2.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-100">
                {t('settings.languageTitle')}
              </span>
              <span className="text-[10px] font-mono-num text-emerald-300 uppercase">
                {language}
              </span>
            </div>
            <div
              role="group"
              aria-label={t('settings.languageTitle')}
              data-testid="language-selector-pause"
              className="grid grid-cols-2 gap-1.5"
            >
              {SUPPORTED_LOCALES.map((loc) => {
                const active = language === loc;
                return (
                  <button
                    key={loc}
                    type="button"
                    data-testid={`pause-lang-btn-${loc}`}
                    aria-pressed={active}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectLanguage(loc);
                    }}
                    className={`px-2.5 py-1.5 min-h-[36px] rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-[#132129] border-slate-400/25 text-slate-300 hover:border-cyan-400/60 hover:text-white'
                    }`}
                  >
                    {LOCALE_NATIVE_NAMES[loc]}
                  </button>
                );
              })}
            </div>
          </div>

          <AudioControlPopover
            variant="inline"
            audioMuted={audioMuted}
            platformMuted={platformMuted}
            musicEnabled={musicEnabled}
            masterVolume={masterVolume}
            musicVolume={musicVolume}
            sfxVolume={sfxVolume}
            audioStatus={audioStatus}
            onChangeMasterVolume={onChangeVolume}
            onChangeMusicVolume={onChangeMusicVolume}
            onChangeSfxVolume={onChangeSfxVolume}
            onToggleMute={onToggleMute}
            onToggleMusic={onToggleMusic}
            onRestoreDefaultVolumes={onRestoreDefaultVolumes}
          />

          <div className="flex items-center justify-between gap-3">
            <label htmlFor="pause-doubletap" className="text-xs font-medium text-slate-300">
              {t('menu.doubleTapWindow')} ({doubleTapWindowMs} ms)
            </label>
            <input
              id="pause-doubletap"
              type="range"
              min={160}
              max={500}
              step={20}
              value={doubleTapWindowMs}
              onChange={(e) => onChangeDoubleTapWindow(Number(e.target.value))}
              className="w-32 accent-cyan-400 cursor-pointer shrink-0"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-300">{t('menu.graphicsQuality')}</span>
            <div className="flex items-center gap-1">
              {(Object.keys(QUALITY_PRESETS) as QualityLevel[]).map((level) => {
                const active = quality === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectQuality(level);
                    }}
                    aria-pressed={active}
                    className={`px-2.5 py-1 min-h-[34px] text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'text-slate-300 hover:text-white border border-transparent'
                    }`}
                  >
                    {qualityLabel(level)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
