import { useState } from 'react';
import { AD_REWARD_BALANCE } from '../config/balanceConfig';
import type { RunCrystalBreakdown } from '../core/Game';
import { useI18n } from '../i18n';

interface GameOverModalProps {
  score: number;
  highScore: number;
  isNewRecord: boolean;
  captureGameOver: boolean;
  crystalBreakdown: RunCrystalBreakdown;
  runXpEarned?: number;
  walletCrystals: number;
  distanceMeters: number;
  completedMissions: number;
  level: number;
  reviveCount: number;
  rewardedReviveEligible: boolean;
  rewardedCrystalEligible: boolean;
  rewardedAdAvailable: boolean;
  rewardedCrystalCooldownSeconds: number;
  adInFlight: boolean;
  onRevive: () => void;
  onRewardedRevive: () => Promise<{ readonly ok: boolean }>;
  onRewardedCrystals: () => Promise<{ readonly ok: boolean; readonly awarded: number }>;
  onPlayAgain: () => void;
  onReturnToMenu: () => void;
}

export function GameOverModal({
  score,
  highScore,
  isNewRecord,
  captureGameOver,
  crystalBreakdown,
  runXpEarned = 0,
  walletCrystals,
  distanceMeters,
  completedMissions,
  level,
  reviveCount,
  rewardedReviveEligible,
  rewardedCrystalEligible,
  rewardedAdAvailable,
  rewardedCrystalCooldownSeconds,
  adInFlight,
  onRevive,
  onRewardedRevive,
  onRewardedCrystals,
  onPlayAgain,
  onReturnToMenu,
}: GameOverModalProps) {
  const { locale, t, formatNumber } = useI18n();
  const isPt = locale === 'pt-BR';
  const [adFeedback, setAdFeedback] = useState<string | null>(null);
  const showLowCrystalAdOption =
    rewardedAdAvailable && walletCrystals <= AD_REWARD_BALANCE.lowCrystalThreshold;

  const handleRewardedReviveClick = async () => {
    setAdFeedback(null);
    const res = await onRewardedRevive();
    if (!res.ok) {
      setAdFeedback(
        isPt
          ? 'Anúncio não concluído — continuação não concedida.'
          : 'Ad not completed — revive was not granted.',
      );
    }
  };

  const handleRewardedCrystalsClick = async () => {
    setAdFeedback(null);
    const res = await onRewardedCrystals();
    if (res.ok && res.awarded > 0) {
      setAdFeedback(t('notice.adRewardGranted', { amount: res.awarded }));
    } else {
      setAdFeedback(t('notice.adRewardFailed'));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
      className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-[#070c0e]/75"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#0f191e] border border-slate-400/25 p-6 shadow-2xl">
        <h2 id="gameover-title" className="font-display text-2xl font-bold text-slate-50 text-center">
          {captureGameOver ? t('gameover.causeChaser') : t('gameover.title')}
        </h2>
        {isNewRecord && (
          <p className="text-center text-xs font-semibold tracking-wider uppercase text-amber-300 mt-1">
            {t('gameover.newRecord')}
          </p>
        )}

        <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              {t('gameover.finalScore')}
            </div>
            <div className="font-display font-mono-num text-xl font-bold text-slate-50 mt-0.5">
              {formatNumber(score)}
            </div>
          </div>
          <div className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              {t('gameover.bestScore')}
            </div>
            <div className="font-display font-mono-num text-xl font-bold text-emerald-400 mt-0.5">
              {formatNumber(highScore)}
            </div>
          </div>
          <div className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">
              {t('gameover.distance')}
            </div>
            <div className="font-display font-mono-num text-xl font-bold text-slate-200 mt-0.5">
              {formatNumber(distanceMeters)} m
            </div>
          </div>
        </div>

        {/* Strict transparent crystal breakdown */}
        <div className="mt-3 rounded-xl bg-[#0b1215] border border-cyan-400/25 p-3.5 text-xs space-y-1.5">
          <div className="flex items-center justify-between border-b border-slate-400/15 pb-1.5">
            <span className="font-bold text-cyan-300 uppercase tracking-wider text-[11px]">
              {isPt ? 'Resumo da Economia' : 'Run Economy Summary'}
            </span>
            <span className="font-display font-mono-num text-base font-bold text-cyan-300">
              +{crystalBreakdown.total} {t('common.crystalShort')}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span>{t('gameover.crystalsCollected')}</span>
            <span className="font-mono-num font-semibold text-slate-100">
              +{crystalBreakdown.collected}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span>{isPt ? 'Cristais adicionados à carteira' : 'Crystals added to wallet'}</span>
            <span className="font-mono-num font-semibold text-cyan-300">
              +{crystalBreakdown.total}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span>{t('gameover.xpEarned')}</span>
            <span className="font-mono-num font-semibold text-emerald-300">
              +{Math.round(runXpEarned)} XP
            </span>
          </div>
          <div className="pt-1 text-[10px] text-slate-400">
            {t('shop.economyRule2')}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-300 px-1">
          <span>
            {t('shop.wallet')}:{' '}
            <strong className="font-mono-num text-cyan-300">{formatNumber(walletCrystals)}</strong>
          </span>
          <span>
            {t('common.level')} <strong className="font-mono-num text-amber-300">{level}</strong> ·{' '}
            {t('menu.missions')}{' '}
            <strong className="font-mono-num text-emerald-300">{completedMissions}</strong>
          </span>
        </div>

        {adFeedback && (
          <p className="mt-2 text-center text-xs font-semibold text-amber-300">{adFeedback}</p>
        )}

        <div className="mt-4 flex flex-col gap-2.5">
          {reviveCount > 0 && (
            <button
              type="button"
              disabled={adInFlight}
              onClick={(e) => {
                e.currentTarget.blur();
                onRevive();
              }}
              className="w-full py-3 px-4 min-h-[44px] rounded-xl bg-rose-500 text-white font-bold text-sm hover:bg-rose-400 transition-colors cursor-pointer"
            >
              {t('gameover.reviveItem', { count: reviveCount })}
            </button>
          )}

          {rewardedReviveEligible && (
            <button
              type="button"
              disabled={adInFlight}
              onClick={(e) => {
                e.currentTarget.blur();
                void handleRewardedReviveClick();
              }}
              className="w-full py-3 px-4 min-h-[44px] rounded-xl bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400 transition-colors cursor-pointer"
            >
              {adInFlight ? t('common.loading') : t('gameover.reviveAd')}
            </button>
          )}

          {showLowCrystalAdOption && (
            <button
              type="button"
              disabled={!rewardedCrystalEligible || adInFlight}
              onClick={(e) => {
                e.currentTarget.blur();
                void handleRewardedCrystalsClick();
              }}
              className={`w-full py-2.5 px-4 min-h-[40px] rounded-xl border text-xs font-bold transition-colors ${
                rewardedCrystalEligible && !adInFlight
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200 hover:bg-cyan-500/30 cursor-pointer'
                  : 'bg-slate-800/70 border-slate-700 text-slate-400 cursor-not-allowed'
              }`}
            >
              {rewardedCrystalCooldownSeconds > 0
                ? isPt
                  ? `Bônus +${AD_REWARD_BALANCE.rewardedCrystalsAmount} Cristais disponível em ${rewardedCrystalCooldownSeconds}s`
                  : `+${AD_REWARD_BALANCE.rewardedCrystalsAmount} Crystals bonus available in ${rewardedCrystalCooldownSeconds}s`
                : t('menu.watchAdCrystals', { amount: AD_REWARD_BALANCE.rewardedCrystalsAmount })}
            </button>
          )}

          <button
            type="button"
            data-start="true"
            disabled={adInFlight}
            onClick={(e) => {
              e.currentTarget.blur();
              onPlayAgain();
            }}
            className="w-full py-3 px-4 min-h-[44px] rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 transition-colors cursor-pointer"
          >
            {t('gameover.playAgain')}
          </button>

          <button
            type="button"
            disabled={adInFlight}
            onClick={(e) => {
              e.currentTarget.blur();
              onReturnToMenu();
            }}
            className="w-full py-3 px-4 min-h-[44px] rounded-xl bg-transparent border border-slate-400/20 text-slate-300 font-medium text-sm hover:text-white hover:border-slate-300/40 focus-visible:outline-2 focus-visible:outline-slate-300 transition-colors cursor-pointer"
          >
            {t('gameover.mainMenu')}
          </button>
        </div>
      </div>
    </div>
  );
}
