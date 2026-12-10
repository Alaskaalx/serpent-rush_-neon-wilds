import { useEffect, useRef, useState } from 'react';
import type { AudioStatusState } from '../audio/AudioManager';
import { useI18n } from '../i18n';
import type { LocaleId } from '../i18n/types';

export interface AudioControlProps {
  audioMuted: boolean;
  platformMuted?: boolean;
  musicEnabled: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  audioStatus: AudioStatusState;
  onChangeMasterVolume: (vol: number) => void;
  onChangeMusicVolume: (vol: number) => void;
  onChangeSfxVolume: (vol: number) => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onRestoreDefaultVolumes: () => void;
  variant?: 'popover' | 'inline';
  compact?: boolean;
  align?: 'left' | 'right';
}

function getStatusMeta(
  status: AudioStatusState,
  platformMuted: boolean,
  locale: LocaleId,
): {
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
} {
  const isPt = locale === 'pt-BR';
  if (platformMuted) {
    return {
      label: isPt ? 'Silenciado (Plataforma)' : 'Platform Muted',
      shortLabel: isPt ? 'Mudo' : 'Muted',
      badgeClass: 'bg-rose-500/25 border-rose-400/60 text-rose-100',
      dotClass: 'bg-rose-400',
    };
  }
  if (status === 'MUTED') {
    return {
      label: isPt ? 'Som desligado' : 'Sound Off',
      shortLabel: isPt ? 'Desligado' : 'Off',
      badgeClass: 'bg-rose-500/20 border-rose-400/50 text-rose-200',
      dotClass: 'bg-rose-400',
    };
  }
  if (status === 'REDUCED') {
    return {
      label: isPt ? 'Som reduzido' : 'Sound Low',
      shortLabel: isPt ? 'Reduzido' : 'Low',
      badgeClass: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
      dotClass: 'bg-amber-400',
    };
  }
  return {
    label: isPt ? 'Som ativado' : 'Sound On',
    shortLabel: isPt ? 'Ativado' : 'On',
    badgeClass: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
    dotClass: 'bg-emerald-400',
  };
}

function SpeakerGlyph({ muted }: { muted: boolean }) {
  if (muted) {
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M11 5L6 9H2v6h4l5 4V5z" />
        <line x1="23" y1="9" x2="17" y2="15" />
        <line x1="17" y1="9" x2="23" y2="15" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M11 5L6 9H2v6h4l5 4V5z" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

function AudioPanelBody({
  audioMuted,
  platformMuted = false,
  musicEnabled,
  masterVolume,
  musicVolume,
  sfxVolume,
  audioStatus,
  onChangeMasterVolume,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onToggleMute,
  onToggleMusic,
  onRestoreDefaultVolumes,
}: AudioControlProps) {
  const { locale, t } = useI18n();
  const isPt = locale === 'pt-BR';
  const statusMeta = getStatusMeta(audioStatus, platformMuted, locale);
  const effectiveMusicPct = !musicEnabled ? 0 : Math.round(musicVolume * 100);
  const effectiveSfxPct = Math.round(sfxVolume * 100);
  const masterPct = Math.round(masterVolume * 100);

  return (
    <div className="space-y-3 text-xs text-slate-200">
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-400/15">
        <span className="font-display font-bold text-slate-100">{t('menu.audioSettings')}</span>
        <span
          data-testid="audio-status-badge"
          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${statusMeta.badgeClass}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
          {statusMeta.label}
        </span>
      </div>

      {platformMuted && (
        <div
          role="status"
          data-testid="platform-mute-banner"
          className="rounded-lg border border-rose-400/50 bg-rose-500/15 px-2.5 py-2 text-[11px] text-rose-100 space-y-0.5"
        >
          <p className="font-bold">{t('audio.platformMutedBanner')}</p>
          <p className="text-rose-200/85">{t('audio.platformMutedHint')}</p>
        </div>
      )}

      {/* Music Volume */}
      <div className={`space-y-1 ${platformMuted ? 'opacity-50' : ''}`}>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="audio-music-slider" className="font-medium text-slate-300">
            {t('audio.music')}
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={platformMuted}
              onClick={() => onToggleMusic()}
              className={`px-2 py-0.5 rounded bg-[#16242b] border border-slate-400/25 text-[10px] font-semibold text-slate-200 ${
                platformMuted
                  ? 'cursor-not-allowed'
                  : 'hover:border-cyan-400/60 cursor-pointer'
              }`}
            >
              {t('audio.music')} {musicEnabled ? t('common.on') : t('common.off')}
            </button>
            <span className="font-mono-num text-cyan-300 w-9 text-right">{effectiveMusicPct}%</span>
          </div>
        </div>
        <input
          id="audio-music-slider"
          type="range"
          min={0}
          max={100}
          disabled={platformMuted}
          value={Math.round(musicVolume * 100)}
          onChange={(e) => onChangeMusicVolume(Number(e.target.value) / 100)}
          className={`w-full accent-cyan-400 ${platformMuted ? 'cursor-not-allowed' : 'cursor-pointer'}`}
        />
      </div>

      {/* SFX Volume */}
      <div className={`space-y-1 ${platformMuted ? 'opacity-50' : ''}`}>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="audio-sfx-slider" className="font-medium text-slate-300">
            {t('audio.sfx')}
          </label>
          <span className="font-mono-num text-emerald-300 w-9 text-right">{effectiveSfxPct}%</span>
        </div>
        <input
          id="audio-sfx-slider"
          type="range"
          min={0}
          max={100}
          disabled={platformMuted}
          value={Math.round(sfxVolume * 100)}
          onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
          className={`w-full accent-emerald-400 ${platformMuted ? 'cursor-not-allowed' : 'cursor-pointer'}`}
        />
      </div>

      {/* Master Volume */}
      <div className={`space-y-1 ${platformMuted ? 'opacity-50' : ''}`}>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="audio-master-slider" className="font-medium text-slate-300">
            {t('audio.master')}
          </label>
          <span className="font-mono-num text-amber-300 w-9 text-right">{masterPct}%</span>
        </div>
        <input
          id="audio-master-slider"
          type="range"
          min={0}
          max={100}
          disabled={platformMuted}
          value={masterPct}
          onChange={(e) => onChangeMasterVolume(Number(e.target.value) / 100)}
          className={`w-full accent-amber-400 ${platformMuted ? 'cursor-not-allowed' : 'cursor-pointer'}`}
        />
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={() => onToggleMute()}
          disabled={platformMuted}
          className={`py-2 px-2.5 min-h-[36px] rounded-lg border text-[11px] font-bold transition-colors ${
            platformMuted
              ? 'bg-slate-800/70 border-slate-500/30 text-slate-400 cursor-not-allowed'
              : audioMuted
                ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30 cursor-pointer'
                : 'bg-rose-500/15 border-rose-400/40 text-rose-200 hover:bg-rose-500/25 cursor-pointer'
          }`}
        >
          {platformMuted
            ? t('audio.muted')
            : audioMuted
              ? t('audio.unmute')
              : t('audio.mute')}
        </button>

        <button
          type="button"
          disabled={platformMuted}
          onClick={() => onRestoreDefaultVolumes()}
          className={`py-2 px-2.5 min-h-[36px] rounded-lg border text-[11px] font-semibold transition-colors ${
            platformMuted
              ? 'bg-slate-800/70 border-slate-500/30 text-slate-400 cursor-not-allowed'
              : 'bg-[#16242b] border-slate-400/25 text-slate-100 hover:border-cyan-400/60 cursor-pointer'
          }`}
        >
          {isPt ? 'Restaurar Padrão' : 'Reset Volumes'}
        </button>
      </div>
    </div>
  );
}

export function AudioControlPopover(props: AudioControlProps) {
  const {
    variant = 'popover',
    compact = false,
    align = 'right',
    audioMuted,
    platformMuted = false,
    audioStatus,
  } = props;
  const { locale, t } = useI18n();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const statusMeta = getStatusMeta(audioStatus, platformMuted, locale);

  useEffect(() => {
    if (!open || variant !== 'popover') return;
    const handleOutside = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open, variant]);

  if (variant === 'inline') {
    return (
      <div className="rounded-xl bg-[#0b1215] border border-slate-400/20 p-3.5">
        <AudioPanelBody {...props} />
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative pointer-events-auto">
      <button
        type="button"
        tabIndex={compact ? -1 : undefined}
        aria-expanded={open}
        aria-label={`${t('audio.title')}: ${statusMeta.label}`}
        data-testid="audio-popover-trigger"
        onClick={(e) => {
          e.currentTarget.blur();
          setOpen((v) => !v);
        }}
        className={`flex items-center gap-1.5 rounded-xl border transition-colors cursor-pointer whitespace-nowrap ${
          compact
            ? 'h-9 sm:h-11 px-2.5 sm:px-3 bg-[#0b1215]/94 border-slate-400/25 text-slate-100 hover:border-emerald-400/60 text-xs font-semibold'
            : 'px-2.5 sm:px-3.5 py-1.5 sm:py-2 min-h-[38px] bg-[#0f191e]/94 border-slate-400/25 text-slate-100 hover:border-emerald-400/60 text-xs sm:text-sm font-medium'
        }`}
      >
        <SpeakerGlyph muted={platformMuted || audioMuted || audioStatus === 'MUTED'} />
        <span className="hidden sm:inline">{statusMeta.label}</span>
        <span className="sm:hidden">{statusMeta.shortLabel}</span>
      </button>

      {open && (
        <div
          role="region"
          aria-label={t('menu.audioSettings')}
          className={`absolute top-full mt-2 z-40 w-[280px] sm:w-[310px] rounded-xl bg-[#0f191e] border border-slate-400/30 p-3.5 shadow-2xl ${
            align === 'left' ? 'left-0' : 'right-0'
          }`}
        >
          <AudioPanelBody {...props} />
        </div>
      )}
    </div>
  );
}
