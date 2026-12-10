import { useState } from 'react';
import type { ActiveStorageBackend } from '../storage/SaveManager';
import type { AudioStatusState } from '../audio/AudioManager';
import { ABILITY_CATALOG, AbilityId } from '../config/abilityConfig';
import { QualityLevel, QUALITY_PRESETS } from '../config/graphicsConfig';
import type { ShieldAvailabilityState } from '../game/AbilityManager';
import { LOCALE_NATIVE_NAMES, SUPPORTED_LOCALES, useI18n, type LocaleId } from '../i18n';
import type { PlatformDeviceType } from '../platform/PlatformAdapter';
import { useDeviceProfile } from '../utils/deviceDetection';
import { AudioControlPopover } from './AudioControlPopover';

interface TitleScreenProps {
  highScore: number;
  walletCrystals: number;
  level: number;
  equippedAbilityId: AbilityId;
  equippedAbilityLevel: number;
  shieldCount: number;
  shieldStatus: ShieldAvailabilityState;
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
  saveBackend: ActiveStorageBackend;
  platformUsername?: string | null;
  platformDeviceType?: PlatformDeviceType;
  onStart: () => void;
  onOpenAbilities: () => void;
  onOpenSkins: () => void;
  onOpenSecretWords: () => void;
  onOpenShop: () => void;
  onOpenMissions: () => void;
  onOpenStats: () => void;
  onOpenRanking: () => void;
  onOpenCredits: () => void;
  onOpenLegal: () => void;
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

export function TitleScreen({
  highScore,
  walletCrystals,
  level,
  equippedAbilityId,
  equippedAbilityLevel,
  shieldCount,
  shieldStatus,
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
  saveBackend,
  platformUsername = null,
  platformDeviceType = null,
  onStart,
  onOpenAbilities,
  onOpenSkins,
  onOpenSecretWords,
  onOpenShop,
  onOpenMissions,
  onOpenStats,
  onOpenRanking,
  onOpenCredits,
  onOpenLegal,
  onChangeDoubleTapWindow,
  onToggleMute,
  onToggleMusic,
  onChangeVolume,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onRestoreDefaultVolumes,
  onSelectQuality,
  onSelectLanguage,
}: TitleScreenProps) {
  const { locale, t, formatNumber } = useI18n();
  const isPt = locale === 'pt-BR';
  const deviceProfile = useDeviceProfile(platformDeviceType);
  const [activePanel, setActivePanel] = useState<'none' | 'instructions' | 'settings'>('none');
  const abilitySpec = ABILITY_CATALOG[equippedAbilityId];
  const shieldEquippedOrActive = shieldStatus === 'EQUIPPED' || shieldStatus === 'ACTIVE';

  const shieldLabel = shieldEquippedOrActive
    ? isPt
      ? `Escudo Equipado (x${shieldCount}) · Nv.${equippedAbilityLevel}`
      : `Shield Equipped (x${shieldCount}) · Lv.${equippedAbilityLevel}`
    : shieldCount > 0
      ? isPt
        ? `Escudo no Inv. (x${shieldCount}) · Equipar`
        : `Shield in Inv. (x${shieldCount}) · Equip`
      : shieldStatus === 'CONSUMED'
        ? isPt
          ? 'Escudo Consumido · Comprar na Loja'
          : 'Shield Consumed · Buy in Shop'
        : isPt
          ? 'Sem Escudo · Comprar na Loja'
          : 'No Shield · Buy in Shop';

  const qualityLabel = (lvl: QualityLevel): string => {
    if (lvl === QualityLevel.LOW) return t('menu.qualityLow');
    if (lvl === QualityLevel.MEDIUM) return t('menu.qualityMedium');
    return t('menu.qualityHigh');
  };

  return (
    <div
      data-device-category={deviceProfile.category}
      className="fixed inset-0 z-10 flex flex-col justify-between safe-area-frame sm:p-8 [@media(max-height:500px)]:p-2.5 [@media(max-height:500px)]:overflow-y-auto pointer-events-none"
    >
      {/* Top Row: Record, Crystal Wallet, Level & Utility Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 rounded-lg bg-[#060d10]/88 border border-slate-400/20 px-3 py-1.5 text-xs sm:text-sm font-medium text-slate-300 tracking-wide whitespace-nowrap">
          <span>
            {t('menu.bestScore')}{' '}
            <strong className="font-mono-num text-emerald-400">
              {formatNumber(highScore)}
            </strong>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span>
            {t('menu.crystalsWallet')}{' '}
            <strong className="font-mono-num text-cyan-300">
              {formatNumber(walletCrystals)}
            </strong>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="font-mono-num text-amber-300 font-semibold">
            {t('menu.levelBadge', { level })}
          </span>
          {platformUsername && (
            <>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-xs font-semibold text-cyan-200">{platformUsername}</span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 pointer-events-auto">
          <AudioControlPopover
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
            variant="popover"
          />

          <button
            type="button"
            data-testid="open-settings-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              setActivePanel((p) => (p === 'settings' ? 'none' : 'settings'));
            }}
            aria-expanded={activePanel === 'settings'}
            className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 min-h-[38px] text-xs sm:text-sm font-medium rounded-lg border border-slate-400/25 bg-[#0f191e]/92 text-slate-100 hover:border-emerald-400/60 focus-visible:outline-2 focus-visible:outline-emerald-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t('menu.settings')}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setActivePanel((p) => (p === 'instructions' ? 'none' : 'instructions'));
            }}
            aria-expanded={activePanel === 'instructions'}
            className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 min-h-[38px] text-xs sm:text-sm font-medium rounded-lg border border-slate-400/25 bg-[#0f191e]/92 text-slate-100 hover:border-cyan-400/60 focus-visible:outline-2 focus-visible:outline-cyan-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isPt ? 'Instruções' : 'Controls'}
          </button>
        </div>
      </div>

      {/* Upper Title Lockup & Main Menu */}
      <div className="mt-2 sm:mt-4 [@media(max-height:500px)]:mt-1 mb-auto flex flex-col items-center text-center max-w-3xl mx-auto pointer-events-auto">
        <svg viewBox="0 0 88 48" className="w-20 h-11 mb-1.5 drop-shadow [@media(max-height:500px)]:hidden" aria-hidden="true">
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

        <h1 className="font-display text-4xl sm:text-6xl [@media(max-height:500px)]:text-3xl font-bold tracking-tight text-slate-50 hud-num-shadow leading-none">
          SERPENT RUSH
        </h1>
        <p className="font-display text-lg sm:text-2xl [@media(max-height:500px)]:text-sm font-semibold tracking-widest text-emerald-400 mt-1 [@media(max-height:500px)]:mt-0.5 hud-num-shadow">
          NEON WILDS
        </p>

        <div className="mt-4 [@media(max-height:500px)]:mt-2 flex flex-col items-center gap-3 [@media(max-height:500px)]:gap-2 w-full">
          <div className="flex flex-wrap items-center justify-center gap-3 [@media(max-height:500px)]:gap-2">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="px-10 py-3.5 [@media(max-height:500px)]:px-7 [@media(max-height:500px)]:py-2 min-h-[48px] [@media(max-height:500px)]:min-h-[40px] text-base font-bold tracking-wide rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 transition-[background-color,transform] shadow-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t('menu.play')}
            </button>

            <button
              type="button"
              onClick={() => (shieldEquippedOrActive ? onOpenAbilities() : onOpenShop())}
              className={`px-4 py-3 [@media(max-height:500px)]:py-2 min-h-[48px] [@media(max-height:500px)]:min-h-[40px] rounded-xl bg-[#0f191e]/95 border text-xs sm:text-sm font-semibold text-slate-100 transition-colors cursor-pointer flex items-center gap-2 ${
                shieldEquippedOrActive
                  ? 'border-emerald-400/55 hover:border-emerald-300'
                  : shieldCount > 0
                    ? 'border-cyan-400/50 hover:border-cyan-300'
                    : 'border-slate-400/30 hover:border-amber-400/60'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{
                  backgroundColor: shieldEquippedOrActive
                    ? abilitySpec.accentHex
                    : shieldCount > 0
                      ? '#22d3ee'
                      : '#94a3b8',
                }}
              />
              <span>{shieldLabel}</span>
            </button>
          </div>

          <nav aria-label={isPt ? 'Menu principal' : 'Main menu'} className="flex flex-wrap items-center justify-center gap-2 [@media(max-height:500px)]:gap-1.5">
            <button
              type="button"
              onClick={() => onOpenAbilities()}
              className="px-3.5 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 min-h-[40px] [@media(max-height:500px)]:min-h-[34px] rounded-xl bg-[#0f191e]/94 border border-slate-400/25 text-xs sm:text-sm font-semibold text-slate-100 hover:border-emerald-400/70 transition-colors cursor-pointer"
            >
              {t('menu.abilities')}
            </button>
            <button
              type="button"
              onClick={() => onOpenSkins()}
              className="px-3.5 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 min-h-[40px] [@media(max-height:500px)]:min-h-[34px] rounded-xl bg-[#0f191e]/94 border border-slate-400/25 text-xs sm:text-sm font-semibold text-slate-100 hover:border-cyan-400/70 transition-colors cursor-pointer"
            >
              {t('menu.workshop')}
            </button>
            <button
              type="button"
              onClick={() => onOpenSecretWords()}
              className="px-3.5 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 min-h-[40px] [@media(max-height:500px)]:min-h-[34px] rounded-xl bg-[#0f191e]/94 border border-slate-400/25 text-xs sm:text-sm font-semibold text-slate-100 hover:border-amber-400/70 transition-colors cursor-pointer"
            >
              {t('menu.secrets')}
            </button>
            <button
              type="button"
              onClick={() => onOpenShop()}
              className="px-3.5 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 min-h-[40px] [@media(max-height:500px)]:min-h-[34px] rounded-xl bg-[#0f191e]/94 border border-slate-400/25 text-xs sm:text-sm font-semibold text-slate-100 hover:border-rose-400/70 transition-colors cursor-pointer"
            >
              {t('menu.shop')}
            </button>
            <button
              type="button"
              onClick={() => onOpenMissions()}
              className="px-3.5 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 min-h-[40px] [@media(max-height:500px)]:min-h-[34px] rounded-xl bg-[#0f191e]/94 border border-slate-400/25 text-xs sm:text-sm font-semibold text-slate-100 hover:border-amber-400/70 transition-colors cursor-pointer"
            >
              {t('menu.missions')}
            </button>
            <button
              type="button"
              onClick={() => onOpenStats()}
              className="px-3.5 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 min-h-[40px] [@media(max-height:500px)]:min-h-[34px] rounded-xl bg-[#0f191e]/94 border border-slate-400/25 text-xs sm:text-sm font-semibold text-slate-100 hover:border-purple-400/70 transition-colors cursor-pointer"
            >
              {t('missions.tabStats')}
            </button>
            <button
              type="button"
              onClick={() => onOpenRanking()}
              className="px-3.5 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 min-h-[40px] [@media(max-height:500px)]:min-h-[34px] rounded-xl bg-[#0f191e]/94 border border-emerald-400/40 text-xs sm:text-sm font-semibold text-emerald-200 hover:border-emerald-300 transition-colors cursor-pointer"
            >
              {t('menu.rankings')}
            </button>
            <button
              type="button"
              onClick={() => onOpenCredits()}
              className="px-3.5 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 min-h-[40px] [@media(max-height:500px)]:min-h-[34px] rounded-xl bg-[#0f191e]/94 border border-slate-400/25 text-xs sm:text-sm font-semibold text-slate-100 hover:border-cyan-400/70 transition-colors cursor-pointer"
            >
              {t('menu.credits')}
            </button>
            <button
              type="button"
              data-testid="open-legal-btn"
              onClick={() => onOpenLegal()}
              className="px-3.5 py-2 [@media(max-height:500px)]:px-2.5 [@media(max-height:500px)]:py-1.5 min-h-[40px] [@media(max-height:500px)]:min-h-[34px] rounded-xl bg-[#0f191e]/94 border border-slate-400/25 text-xs sm:text-sm font-semibold text-slate-200 hover:border-emerald-400/70 transition-colors cursor-pointer"
            >
              {t('menu.legalPrivacy')}
            </button>
          </nav>
        </div>

        {/* Instructions Panel */}
        {activePanel === 'instructions' && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isPt ? 'Instruções de jogo' : 'Game controls'}
            onClick={(e) => {
              if (e.target === e.currentTarget) setActivePanel('none');
            }}
            className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-[#060b0e]/75 pointer-events-auto"
          >
            <section className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-xl bg-[#0b1215] border border-slate-400/25 p-5 text-left text-sm text-slate-200 shadow-2xl">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="font-display text-base font-bold text-emerald-400">
                  {isPt ? 'Controles e Mecânicas' : 'Controls & Mechanics'}
                </h2>
                <button
                  type="button"
                  onClick={() => setActivePanel('none')}
                  className="px-3 py-1.5 min-h-[34px] rounded-lg border border-slate-400/25 bg-[#16242b] text-xs font-semibold text-slate-200 hover:border-slate-300 cursor-pointer"
                >
                  {t('common.close')}
                </button>
              </div>
              <p className="text-slate-300 leading-relaxed mb-3">
                {isPt
                  ? 'Atravesse 20 biomas interligados com curvas contínuas e 6 estágios internos, colete poderes na pista e runas raras, evite ser capturado pelo perseguidor e evolua o Escudo (Tecla 1 / Duplo Toque) e suas melhorias.'
                  : 'Race through 20 interconnected biomes with continuous curves and 6 internal stages, pick up track powers and rare runes, outrun pursuers, and upgrade your Bioluminescent Shield (Key 1 / Double-Tap).'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-300">
                <span>{isPt ? 'A / Seta Esquerda: Pista esquerda' : 'A / Left Arrow: Move left'}</span>
                <span>{isPt ? 'D / Seta Direita: Pista direita' : 'D / Right Arrow: Move right'}</span>
                <span>{isPt ? 'Espaço / Seta Cima: Saltar' : 'Space / Up Arrow: Jump'}</span>
                <span>{isPt ? 'S / Seta Baixo: Deslizar sob portões' : 'S / Down Arrow: Slide under gates'}</span>
                <span>{isPt ? 'Tecla 1 ou Duplo Toque: Ativar Escudo' : 'Key 1 or Double-Tap: Activate Shield'}</span>
                <span>{isPt ? 'Esc / P: Pausar · M: Silenciar' : 'Esc / P: Pause · M: Mute'}</span>
              </div>
              <p className="mt-3 pt-2.5 border-t border-slate-400/15 text-[11px] text-slate-400">
                {t('menu.controlsTouchSummary')}
              </p>
            </section>
          </div>
        )}

        {/* Settings Panel */}
        {activePanel === 'settings' && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('menu.settings')}
            onClick={(e) => {
              if (e.target === e.currentTarget) setActivePanel('none');
            }}
            className="fixed inset-0 z-20 flex items-center justify-center p-4 bg-[#060b0e]/75 pointer-events-auto"
          >
            <section className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-xl bg-[#0b1215] border border-slate-400/25 p-5 text-left text-sm text-slate-200 shadow-2xl space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-emerald-400">
                  {t('menu.settings')}
                </h2>
                <button
                  type="button"
                  onClick={() => setActivePanel('none')}
                  className="px-3 py-1.5 min-h-[34px] rounded-lg border border-slate-400/25 bg-[#16242b] text-xs font-semibold text-slate-200 hover:border-slate-300 cursor-pointer"
                >
                  {t('common.close')}
                </button>
              </div>

              {/* Language / Idioma Selector */}
              <div className="rounded-xl bg-[#0f191e] border border-slate-400/20 p-3 space-y-2">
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
                  data-testid="language-selector-title"
                  className="grid grid-cols-2 gap-2"
                >
                  {SUPPORTED_LOCALES.map((loc) => {
                    const active = language === loc;
                    return (
                      <button
                        key={loc}
                        type="button"
                        data-testid={`lang-btn-${loc}`}
                        aria-pressed={active}
                        onClick={() => onSelectLanguage(loc)}
                        className={`px-3 py-2 min-h-[40px] rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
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
                <p className="text-[11px] text-slate-400">{t('settings.languageHint')}</p>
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
                <label htmlFor="title-doubletap" className="text-xs font-medium text-slate-300">
                  {t('menu.doubleTapWindow')} ({doubleTapWindowMs} ms)
                </label>
                <input
                  id="title-doubletap"
                  type="range"
                  min={160}
                  max={500}
                  step={20}
                  value={doubleTapWindowMs}
                  onChange={(e) => onChangeDoubleTapWindow(Number(e.target.value))}
                  className="w-36 accent-cyan-400 cursor-pointer shrink-0"
                />
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-300">
                  {t('menu.graphicsQuality')}
                </span>
                <div
                  role="group"
                  aria-label={t('menu.graphicsQuality')}
                  className="flex items-center gap-1"
                >
                  {(Object.keys(QUALITY_PRESETS) as QualityLevel[]).map((lvl) => {
                    const active = quality === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => onSelectQuality(lvl)}
                        aria-pressed={active}
                        className={`px-3 py-1.5 min-h-[36px] text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'text-slate-300 hover:text-white border border-transparent'
                        }`}
                      >
                        {qualityLabel(lvl)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-400/15 flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-400">{t('menu.saveSyncLabel')}</span>
                <span
                  data-testid="save-backend-badge"
                  className="font-semibold text-cyan-300"
                >
                  {saveBackend === 'crazygames_data'
                    ? t('menu.saveSyncCloud')
                    : t('menu.saveSyncLocal')}
                </span>
              </div>

              <div className="pt-2 border-t border-slate-400/15 flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-300">
                  {t('menu.credits')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActivePanel('none');
                    onOpenCredits();
                  }}
                  className="px-3.5 py-1.5 min-h-[36px] rounded-lg bg-[#16242b] border border-cyan-400/35 text-xs font-semibold text-cyan-200 hover:border-cyan-300 cursor-pointer"
                >
                  {isPt ? 'Abrir Créditos' : 'Open Credits'}
                </button>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Bottom Safe Margin */}
      <div className="flex justify-center shrink-0 [@media(max-height:460px)]:hidden">
        <div
          data-testid="controls-summary"
          className="rounded-lg bg-[#060d10]/88 border border-slate-400/20 px-3.5 py-1.5 text-center text-[11px] sm:text-sm text-slate-200 tracking-wide shadow"
        >
          {deviceProfile.isTouchPrimary
            ? isPt
              ? 'Deslize para mover, pular e deslizar · Toque duplo para Escudo'
              : 'Swipe to steer, jump, and slide · Double-tap for Shield'
            : t('menu.controlsSummary')}
        </div>
      </div>
    </div>
  );
}
