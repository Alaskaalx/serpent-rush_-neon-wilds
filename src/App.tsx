import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { PowerUpType } from './config/economyConfig';
import { Game, type GameSnapshot } from './core/Game';
import { GamePhase } from './core/GameState';
import { useI18n } from './i18n';
import { AppErrorBoundary } from './ui/AppErrorBoundary';
import { HUD } from './ui/HUD';
import type { PublicLegalDocId } from './ui/LegalModal';
import { PauseModal } from './ui/PauseModal';
import {
  hasPlayedIntroInSession,
  resolveNextStartupPhase,
  StartupSequence,
  type StartupPhase,
} from './ui/StartupSequence';
import { TitleScreen } from './ui/TitleScreen';

const AbilitiesModal = lazy(() =>
  import('./ui/AbilitiesModal').then((m) => ({ default: m.AbilitiesModal })),
);
const CreditsModal = lazy(() =>
  import('./ui/CreditsModal').then((m) => ({ default: m.CreditsModal })),
);
const CustomizationModal = lazy(() =>
  import('./ui/CustomizationModal').then((m) => ({ default: m.CustomizationModal })),
);
const GameOverModal = lazy(() =>
  import('./ui/GameOverModal').then((m) => ({ default: m.GameOverModal })),
);
const LegalModal = lazy(() =>
  import('./ui/LegalModal').then((m) => ({ default: m.LegalModal })),
);
const MissionsStatsModal = lazy(() =>
  import('./ui/MissionsStatsModal').then((m) => ({ default: m.MissionsStatsModal })),
);
const RankingModal = lazy(() =>
  import('./ui/RankingModal').then((m) => ({ default: m.RankingModal })),
);
const SecretWordsModal = lazy(() =>
  import('./ui/SecretWordsModal').then((m) => ({ default: m.SecretWordsModal })),
);
const ShopInventoryModal = lazy(() =>
  import('./ui/ShopInventoryModal').then((m) => ({ default: m.ShopInventoryModal })),
);

type MenuModal =
  | 'none'
  | 'abilities'
  | 'skins'
  | 'words'
  | 'shop'
  | 'missions'
  | 'stats'
  | 'ranking'
  | 'credits'
  | 'legal';

export default function App() {
  const { locale, t } = useI18n();
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const [snapshot, setSnapshot] = useState<GameSnapshot | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [menuModal, setMenuModal] = useState<MenuModal>('none');
  const [legalDocId, setLegalDocId] = useState<PublicLegalDocId>('terms');
  const [autostartMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });
  const [startupPhase, setStartupPhase] = useState<StartupPhase>(() =>
    autostartMode ? 'COMPLETE' : 'LOADING',
  );

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    let game: Game | null = null;
    let unsubscribe: (() => void) | null = null;

    try {
      game = new Game();
      gameRef.current = game;

      unsubscribe = game.subscribe((next) => {
        setSnapshot(next);
      });

      const params = new URLSearchParams(window.location.search);
      const autostart = params.get('autostart') === '1';
      game.mount(mountEl, autostart);

      if (import.meta.env.DEV && (params.get('debug') === '1' || params.get('perf') === '1')) {
        game.toggleDiagnostics();
      }
      setBootError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message || err.name : typeof err === 'string' ? err : 'Initialization error';
      console.error('[App] Failed to initialize 3D game engine:', err);
      setBootError(message);
      setStartupPhase('COMPLETE');
    }

    return () => {
      unsubscribe?.();
      try {
        game?.dispose();
      } catch (err) {
        console.warn('[App] Error during game disposal:', err);
      }
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!snapshot) return;
    setStartupPhase((prev) =>
      resolveNextStartupPhase({
        currentPhase: prev,
        assetsReady: snapshot.assetsReady,
        autostart: autostartMode,
        introAlreadyPlayed: hasPlayedIntroInSession(),
      }),
    );
  }, [snapshot?.assetsReady, autostartMode]);

  useEffect(() => {
    gameRef.current?.setStartupPresentationActive(startupPhase !== 'COMPLETE');
  }, [startupPhase]);

  const handleHudPause = useCallback(() => gameRef.current?.pauseGame(), []);
  const handleHudToggleMute = useCallback(() => gameRef.current?.toggleMute(), []);
  const handleHudToggleMusic = useCallback(() => gameRef.current?.toggleMusic(), []);
  const handleHudMasterVol = useCallback((v: number) => gameRef.current?.setVolume(v), []);
  const handleHudMusicVol = useCallback((v: number) => gameRef.current?.setMusicVolume(v), []);
  const handleHudSfxVol = useCallback((v: number) => gameRef.current?.setSfxVolume(v), []);
  const handleHudRestoreVol = useCallback(() => gameRef.current?.restoreDefaultVolumes(), []);
  const handleHudActivateAbility = useCallback(() => gameRef.current?.activateEquippedAbility(), []);

  const game = gameRef.current;
  const isReady =
    startupPhase === 'COMPLETE' && snapshot && snapshot.phase === GamePhase.READY;
  const activeLocale = snapshot?.language ?? locale;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0b1215]" data-locale={activeLocale}>
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-container"
        className="absolute inset-0 w-full h-full"
      />

      {bootError && (
        <div
          role="alert"
          data-testid="boot-error-fallback"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#081014]/95 p-6 text-center"
        >
          <div className="w-full max-w-md rounded-2xl border border-amber-400/35 bg-[#0f191e] p-6 shadow-2xl space-y-4">
            <h2 className="font-display text-xl font-bold text-amber-300">
              {locale === 'pt-BR' ? 'Erro ao Iniciar o Jogo' : 'Unable to Start 3D Engine'}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {locale === 'pt-BR'
                ? 'Não foi possível inicializar o contexto gráfico WebGL2 neste navegador ou iframe.'
                : 'The 3D WebGL2 graphics context could not be initialized in this browser or iframe.'}
            </p>
            <pre className="rounded-lg bg-[#081014] border border-slate-700/60 p-3 text-left text-xs text-rose-300 whitespace-pre-wrap break-words max-h-36 overflow-auto">
              {bootError}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-emerald-500 text-slate-950 font-bold text-sm hover:bg-emerald-400 cursor-pointer"
            >
              {locale === 'pt-BR' ? 'Recarregar Jogo' : 'Reload Game'}
            </button>
          </div>
        </div>
      )}

      {!bootError && startupPhase !== 'COMPLETE' && (
        <StartupSequence
          phase={startupPhase}
          progress={snapshot?.loadingProgress ?? 0.08}
          stageLabel={snapshot?.loadingStageLabel ?? t('startup.initializingEngine')}
          muted={Boolean(snapshot?.platformMuted || snapshot?.audioMuted)}
          onIntroComplete={() => setStartupPhase('COMPLETE')}
        />
      )}

      {snapshot?.webglLost && (
        <div
          role="alert"
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#0b1215]/95 p-6 text-center"
        >
          <div className="max-w-sm rounded-2xl border border-amber-400/30 bg-[#0f191e] p-6">
            <h2 className="font-display text-xl font-bold text-amber-300">
              {locale === 'pt-BR' ? 'Contexto Gráfico Suspenso' : 'Graphics Context Suspended'}
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {locale === 'pt-BR'
                ? 'O navegador suspendeu temporariamente o contexto WebGL. Aguardando restauração automática.'
                : 'The browser temporarily suspended the WebGL context. Waiting for automatic recovery.'}
            </p>
          </div>
        </div>
      )}

      {isReady && (
        <TitleScreen
          highScore={snapshot.highScore}
          walletCrystals={snapshot.walletCrystals}
          level={snapshot.level}
          equippedAbilityId={snapshot.equippedAbilityId}
          equippedAbilityLevel={snapshot.ability.level}
          shieldCount={snapshot.ability.shieldCount}
          shieldStatus={snapshot.ability.shieldStatus}
          doubleTapWindowMs={snapshot.doubleTapWindowMs}
          audioMuted={snapshot.audioMuted}
          platformMuted={snapshot.platformMuted}
          musicEnabled={snapshot.musicEnabled}
          masterVolume={snapshot.masterVolume}
          musicVolume={snapshot.musicVolume}
          sfxVolume={snapshot.sfxVolume}
          audioStatus={snapshot.audioStatus}
          quality={snapshot.quality}
          language={snapshot.language}
          saveBackend={snapshot.saveBackend}
          platformUsername={snapshot.platformUser?.username ?? null}
          platformDeviceType={snapshot.platformDeviceType}
          onStart={() => {
            setMenuModal('none');
            game?.startGame(true);
          }}
          onOpenAbilities={() => setMenuModal('abilities')}
          onOpenSkins={() => setMenuModal('skins')}
          onOpenSecretWords={() => setMenuModal('words')}
          onOpenShop={() => setMenuModal('shop')}
          onOpenMissions={() => setMenuModal('missions')}
          onOpenStats={() => setMenuModal('stats')}
          onOpenRanking={() => {
            setMenuModal('ranking');
            game?.refreshRanking();
          }}
          onOpenCredits={() => setMenuModal('credits')}
          onOpenLegal={() => {
            setLegalDocId('terms');
            setMenuModal('legal');
          }}
          onChangeDoubleTapWindow={(ms) => game?.setDoubleTapWindowMs(ms)}
          onToggleMute={() => game?.toggleMute()}
          onToggleMusic={() => game?.toggleMusic()}
          onChangeVolume={(v) => game?.setVolume(v)}
          onChangeMusicVolume={(v) => game?.setMusicVolume(v)}
          onChangeSfxVolume={(v) => game?.setSfxVolume(v)}
          onRestoreDefaultVolumes={() => game?.restoreDefaultVolumes()}
          onSelectQuality={(level) => game?.setQuality(level)}
          onSelectLanguage={(loc) => game?.setLanguage(loc)}
        />
      )}

      <AppErrorBoundary scopeLabel="menu-modal" onReset={() => setMenuModal('none')}>
        <Suspense fallback={null}>
        {isReady && menuModal === 'abilities' && game && (
          <AbilitiesModal
            walletCrystals={snapshot.walletCrystals}
            abilitiesRecord={snapshot.abilitiesRecord}
            shieldCount={snapshot.ability.shieldCount}
            shieldEquipped={snapshot.ability.shieldEquipped}
            shieldConsumed={snapshot.ability.shieldConsumed}
            onEquipShield={(equip) => game.equipShield(equip)}
            onOpenShop={() => setMenuModal('shop')}
            onUpgradeAbility={(id) => game.upgradeAbility(id)}
            onClose={() => setMenuModal('none')}
          />
        )}

        {isReady && menuModal === 'skins' && game && (
          <CustomizationModal
            walletCrystals={snapshot.walletCrystals}
            selectedSkinId={snapshot.selectedSkinId}
            unlockedSkins={snapshot.unlockedSkins}
            selectedHatId={snapshot.selectedHatId}
            unlockedHats={snapshot.unlockedHats}
            selectedEffectId={snapshot.selectedEffectId}
            unlockedEffects={snapshot.unlockedEffects}
            selectedCharacterId={snapshot.selectedCharacterId}
            unlockedCharacters={snapshot.unlockedCharacters}
            wordProgress={snapshot.wordProgress}
            onSelectSkin={(id) => game.selectBodySkin(id)}
            onBuySkin={(id) => game.buyBodySkin(id)}
            onSelectHat={(id) => game.selectHat(id)}
            onBuyHat={(id) => game.buyHat(id)}
            onSelectEffect={(id) => game.selectBodyEffect(id)}
            onBuyEffect={(id) => game.buyBodyEffect(id)}
            onSelectSecretCharacter={(id) => game.selectSecretCharacter(id)}
            onOpenSecretWords={() => setMenuModal('words')}
            onClose={() => setMenuModal('none')}
          />
        )}

        {isReady && menuModal === 'words' && game && (
          <SecretWordsModal
            wordProgress={snapshot.wordProgress}
            unlockedCharacters={snapshot.unlockedCharacters}
            selectedCharacterId={snapshot.selectedCharacterId}
            activeObjectiveSnakeId={snapshot.activeObjectiveSnakeId}
            onSelectCharacter={(id) => game.selectSecretCharacter(id)}
            onSelectActiveObjective={(id) => game.selectActiveSecretObjective(id)}
            onClose={() => setMenuModal('none')}
          />
        )}

        {isReady && menuModal === 'shop' && game && (
          <ShopInventoryModal
            walletCrystals={snapshot.walletCrystals}
            inventory={snapshot.inventory}
            shieldEquipped={snapshot.ability.shieldEquipped}
            shieldConsumed={snapshot.ability.shieldConsumed}
            rewardedAdAvailable={snapshot.rewardedAdAvailable}
            rewardedCrystalCooldownSeconds={snapshot.rewardedCrystalCooldownSeconds}
            adInFlight={snapshot.adInFlight}
            onRequestRewardedCrystals={() => game.requestRewardedCrystals()}
            onBuyPowerUp={(type) => game.buyPowerUp(type)}
            onEquipShield={(equip) => game.equipShield(equip)}
            onOpenAbilities={() => setMenuModal('abilities')}
            onOpenCustomization={() => setMenuModal('skins')}
            onClose={() => setMenuModal('none')}
          />
        )}

        {isReady && (menuModal === 'missions' || menuModal === 'stats') && (
          <MissionsStatsModal
            initialTab={menuModal === 'stats' ? 'stats' : 'missions'}
            activeRunMissions={snapshot.activeRunMissions}
            missions={snapshot.missions}
            stats={snapshot.stats}
            level={snapshot.level}
            xp={snapshot.xp}
            nextLevelXp={snapshot.nextLevelXp}
            onClose={() => setMenuModal('none')}
          />
        )}

        {isReady && menuModal === 'ranking' && game && (
          <RankingModal
            ranking={snapshot.ranking}
            publicProfile={snapshot.publicProfile}
            onChangeTab={(tab) => game.setRankingMetricTab(tab)}
            onRefresh={() => game.refreshRanking()}
            onClose={() => setMenuModal('none')}
          />
        )}

        {isReady && menuModal === 'credits' && (
          <CreditsModal
            onOpenLegalDoc={(docId) => {
              setLegalDocId(docId);
              setMenuModal('legal');
            }}
            onClose={() => setMenuModal('none')}
          />
        )}

        {isReady && menuModal === 'legal' && (
          <LegalModal
            initialDocId={legalDocId}
            onOpenCredits={() => setMenuModal('credits')}
            onResetProgress={() => game?.resetLocalProgress()}
            onClose={() => setMenuModal('none')}
          />
        )}
        </Suspense>
      </AppErrorBoundary>

      {snapshot && snapshot.phase === GamePhase.PLAYING && (
        <HUD
          snapshot={snapshot}
          onPause={handleHudPause}
          onToggleMute={handleHudToggleMute}
          onToggleMusic={handleHudToggleMusic}
          onChangeMasterVolume={handleHudMasterVol}
          onChangeMusicVolume={handleHudMusicVol}
          onChangeSfxVolume={handleHudSfxVol}
          onRestoreDefaultVolumes={handleHudRestoreVol}
          onActivateAbility={handleHudActivateAbility}
        />
      )}

      {snapshot && snapshot.phase === GamePhase.PAUSED && (
        <PauseModal
          activeRunMissions={snapshot.activeRunMissions}
          biomeName={snapshot.biomeName}
          biomeStageName={snapshot.biomeStageName}
          doubleTapWindowMs={snapshot.doubleTapWindowMs}
          audioMuted={snapshot.audioMuted}
          platformMuted={snapshot.platformMuted}
          musicEnabled={snapshot.musicEnabled}
          masterVolume={snapshot.masterVolume}
          musicVolume={snapshot.musicVolume}
          sfxVolume={snapshot.sfxVolume}
          audioStatus={snapshot.audioStatus}
          quality={snapshot.quality}
          language={snapshot.language}
          onResume={() => game?.resumeGame()}
          onRestart={() => game?.restartGame()}
          onReturnToMenu={() => game?.returnToMenu()}
          onChangeDoubleTapWindow={(ms) => game?.setDoubleTapWindowMs(ms)}
          onToggleMute={() => game?.toggleMute()}
          onToggleMusic={() => game?.toggleMusic()}
          onChangeVolume={(v) => game?.setVolume(v)}
          onChangeMusicVolume={(v) => game?.setMusicVolume(v)}
          onChangeSfxVolume={(v) => game?.setSfxVolume(v)}
          onRestoreDefaultVolumes={() => game?.restoreDefaultVolumes()}
          onSelectQuality={(level) => game?.setQuality(level)}
          onSelectLanguage={(loc) => game?.setLanguage(loc)}
        />
      )}

      <AppErrorBoundary scopeLabel="gameover-modal" onReset={() => game?.returnToMenu()}>
        <Suspense fallback={null}>
        {snapshot && snapshot.phase === GamePhase.GAME_OVER && (
          <GameOverModal
            score={snapshot.score}
            highScore={snapshot.highScore}
            isNewRecord={snapshot.isNewRecord}
            captureGameOver={snapshot.captureGameOver}
            crystalBreakdown={snapshot.runCrystalBreakdown}
            runXpEarned={snapshot.runXpEarned}
            walletCrystals={snapshot.walletCrystals}
            distanceMeters={snapshot.distanceMeters}
            completedMissions={snapshot.completedMissions}
            level={snapshot.level}
            reviveCount={snapshot.inventory[PowerUpType.REVIVE] ?? 0}
            rewardedReviveEligible={snapshot.rewardedReviveEligible}
            rewardedCrystalEligible={snapshot.rewardedCrystalEligible}
            rewardedAdAvailable={snapshot.rewardedAdAvailable}
            rewardedCrystalCooldownSeconds={snapshot.rewardedCrystalCooldownSeconds}
            adInFlight={snapshot.adInFlight}
            onRevive={() => game?.reviveFromGameOver()}
            onRewardedRevive={() =>
              game ? game.requestRewardedRevive() : Promise.resolve({ ok: false })
            }
            onRewardedCrystals={() =>
              game
                ? game.requestRewardedCrystals()
                : Promise.resolve({ ok: false, awarded: 0 })
            }
            onPlayAgain={() => game?.restartGame()}
            onReturnToMenu={() => game?.returnToMenu()}
          />
        )}
        </Suspense>
      </AppErrorBoundary>
    </main>
  );
}
