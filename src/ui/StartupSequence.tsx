import { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';

export const CRAZYGAMES_LOGO_WHITE_URL =
  './assets/aistudio/CrazyGames_Logo_Stacked_White_7752beec.png';
export const CRAZYGAMES_INTRO_VIDEO_URL =
  './assets/aistudio/CrazyGames_LogoAnim_OnGreen_HD_3e6d5427.mp4';
export const INTRO_SESSION_STORAGE_KEY = 'serpent_rush_cg_intro_played_v1';

export type StartupPhase = 'LOADING' | 'INTRO_VIDEO' | 'COMPLETE';

export function hasPlayedIntroInSession(storage?: Pick<Storage, 'getItem'> | null): boolean {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.sessionStorage : null);
    return store?.getItem(INTRO_SESSION_STORAGE_KEY) === '1';
  } catch (err) {
    console.warn('[StartupSequence] sessionStorage read unavailable in current iframe context.', err);
    return false;
  }
}

export function markIntroPlayedInSession(storage?: Pick<Storage, 'setItem'> | null): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.sessionStorage : null);
    store?.setItem(INTRO_SESSION_STORAGE_KEY, '1');
  } catch (err) {
    console.warn('[StartupSequence] sessionStorage write unavailable in current iframe context.', err);
  }
}

export function resolveNextStartupPhase(params: {
  readonly currentPhase: StartupPhase;
  readonly assetsReady: boolean;
  readonly autostart: boolean;
  readonly introAlreadyPlayed: boolean;
}): StartupPhase {
  if (params.autostart) return 'COMPLETE';
  if (params.currentPhase === 'LOADING') {
    if (!params.assetsReady) return 'LOADING';
    return params.introAlreadyPlayed ? 'COMPLETE' : 'INTRO_VIDEO';
  }
  return params.currentPhase;
}

interface StartupSequenceProps {
  readonly phase: Exclude<StartupPhase, 'COMPLETE'>;
  readonly progress: number;
  readonly stageLabel: string;
  readonly muted?: boolean;
  readonly onIntroComplete: () => void;
}

export function StartupSequence({
  phase,
  progress,
  stageLabel,
  muted = false,
  onIntroComplete,
}: StartupSequenceProps) {
  const { locale, t } = useI18n();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const mutedRef = useRef(Boolean(muted));
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  useEffect(() => {
    mutedRef.current = Boolean(muted);
    if (videoRef.current && muted) {
      videoRef.current.muted = true;
    }
  }, [muted]);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    markIntroPlayedInSession();
    onIntroComplete();
  }, [onIntroComplete]);

  useEffect(() => {
    if (phase !== 'INTRO_VIDEO') return;
    completedRef.current = false;
    setAutoplayBlocked(false);

    const video = videoRef.current;
    if (!video) {
      finishIntro();
      return;
    }

    let cancelled = false;
    let playbackStarted = false;

    const onPlaying = () => {
      playbackStarted = true;
      setAutoplayBlocked(false);
    };
    video.addEventListener('playing', onPlaying);

    const watchdog = window.setTimeout(() => {
      if (!cancelled && !playbackStarted && !completedRef.current) {
        setAutoplayBlocked(true);
      }
    }, 3500);

    const maxDurationGuard = window.setTimeout(() => {
      if (!cancelled && !completedRef.current) {
        finishIntro();
      }
    }, 11000);

    const tryPlay = async () => {
      try {
        video.currentTime = 0;
        if (mutedRef.current) {
          video.muted = true;
          await video.play();
          return;
        }
        video.muted = false;
        await video.play();
      } catch (unmutedErr) {
        if (cancelled) return;
        console.warn('[StartupSequence] Intro autoplay blocked; retrying muted.', unmutedErr);
        try {
          video.muted = true;
          await video.play();
        } catch (mutedErr) {
          console.warn('[StartupSequence] Muted intro autoplay blocked; showing manual controls.', mutedErr);
          if (!cancelled) {
            setAutoplayBlocked(true);
          }
        }
      }
    };

    void tryPlay();

    return () => {
      cancelled = true;
      video.removeEventListener('playing', onPlaying);
      window.clearTimeout(watchdog);
      window.clearTimeout(maxDurationGuard);
    };
  }, [phase, finishIntro]);

  const handleManualPlay = () => {
    const video = videoRef.current;
    if (!video) {
      finishIntro();
      return;
    }
    video.muted = Boolean(mutedRef.current);
    void video.play().catch(() => {
      video.muted = true;
      void video.play().catch(() => {
        finishIntro();
      });
    });
  };

  if (phase === 'LOADING') {
    const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));

    return (
      <section
        aria-label={
          locale === 'pt-BR'
            ? 'Carregando Serpent Rush: Neon Wilds'
            : 'Loading Serpent Rush: Neon Wilds'
        }
        data-testid="startup-loading-screen"
        className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-[#081014] px-6 py-8 sm:py-12 select-none overflow-hidden"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center p-8 sm:p-14"
        >
          <img
            src={CRAZYGAMES_LOGO_WHITE_URL}
            alt=""
            className="max-w-[78vw] max-h-[54vh] sm:max-w-[440px] sm:max-h-[420px] w-auto h-auto object-contain opacity-[0.14]"
          />
        </div>

        <div className="relative z-10 flex items-center justify-center">
          <img
            src={CRAZYGAMES_LOGO_WHITE_URL}
            alt="CrazyGames"
            className="h-14 sm:h-16 w-auto object-contain"
          />
        </div>

        <div className="relative z-10 flex flex-col items-center text-center max-w-lg w-full my-auto">
          <svg viewBox="0 0 88 48" className="w-20 h-11 mb-3" aria-hidden="true">
            <path
              d="M12 36 C16 18, 28 12, 42 16 C54 19, 60 28, 74 20"
              fill="none"
              stroke="#10B981"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <polygon points="74,10 84,20 74,30 64,20" fill="#06B6D4" />
            <circle cx="71" cy="18" r="2.2" fill="#F59E0B" />
          </svg>

          <h1 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-slate-50 leading-none">
            SERPENT RUSH
          </h1>
          <p className="font-display text-base sm:text-xl font-semibold tracking-widest text-emerald-400 mt-1.5">
            NEON WILDS
          </p>
        </div>

        <div className="relative z-10 w-full max-w-md flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs sm:text-sm font-medium">
            <span className="text-slate-300 truncate pr-3">{stageLabel}</span>
            <span
              data-testid="loading-percentage"
              className="font-mono-num font-bold text-emerald-400 shrink-0"
            >
              {pct}%
            </span>
          </div>

          <div
            role="progressbar"
            aria-label={locale === 'pt-BR' ? 'Progresso de carregamento' : 'Loading progress'}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
            className="w-full h-2.5 rounded-full bg-[#132229] border border-emerald-400/25 overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-emerald-400 transition-[width] duration-150 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>

          <p className="text-[11px] text-slate-400 text-center tracking-wide mt-1">
            {t('startup.loadingSubtitle')}
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={t('startup.presentedOn')}
      data-testid="startup-intro-video"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#c7ff5c] overflow-hidden select-none"
    >
      <video
        ref={videoRef}
        src={CRAZYGAMES_INTRO_VIDEO_URL}
        muted={Boolean(muted)}
        playsInline
        preload="auto"
        loop={false}
        controls={false}
        onEnded={finishIntro}
        onError={finishIntro}
        className="w-full h-full object-contain"
      />

      {autoplayBlocked && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#081014]/80 p-6">
          <div className="w-full max-w-sm rounded-2xl border border-emerald-400/35 bg-[#0d171c] p-6 text-center shadow-2xl space-y-4">
            <img
              src={CRAZYGAMES_LOGO_WHITE_URL}
              alt="CrazyGames"
              className="h-14 w-auto mx-auto object-contain"
            />
            <p className="text-sm text-slate-200">
              {locale === 'pt-BR'
                ? 'O navegador bloqueou a reprodução automática da apresentação.'
                : 'Your browser blocked automatic playback of the presentation.'}
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
              <button
                type="button"
                onClick={handleManualPlay}
                className="px-4 py-2.5 min-h-[44px] rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 cursor-pointer"
              >
                {locale === 'pt-BR' ? 'Reproduzir vídeo' : 'Play Video'}
              </button>
              <button
                type="button"
                onClick={finishIntro}
                className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#16242b] border border-slate-400/30 text-slate-100 font-semibold text-sm hover:border-emerald-400/60 cursor-pointer"
              >
                {locale === 'pt-BR' ? 'Continuar' : 'Continue'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
