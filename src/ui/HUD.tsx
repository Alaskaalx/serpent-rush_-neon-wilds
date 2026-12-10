import { memo } from 'react';
import { ABILITY_CATALOG } from '../config/abilityConfig';
import { ChaserType } from '../config/economyConfig';
import type { GameSnapshot } from '../core/Game';
import { useI18n } from '../i18n';
import {
  translateAbility,
  translateChaserName,
  translateChaserStatus,
  translateFrontalAdversaryName,
  translateMission,
} from '../i18n/catalogTranslations';
import { useDeviceProfile } from '../utils/deviceDetection';
import { AudioControlPopover } from './AudioControlPopover';

interface HUDProps {
  snapshot: GameSnapshot;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onChangeMasterVolume: (vol: number) => void;
  onChangeMusicVolume: (vol: number) => void;
  onChangeSfxVolume: (vol: number) => void;
  onRestoreDefaultVolumes: () => void;
  onActivateAbility: () => void;
}

export const HUD = memo(function HUD({
  snapshot,
  onPause,
  onToggleMute,
  onToggleMusic,
  onChangeMasterVolume,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onRestoreDefaultVolumes,
  onActivateAbility,
}: HUDProps) {
  const { locale, t, formatNumber } = useI18n();
  const isPt = locale === 'pt-BR';
  const deviceProfile = useDeviceProfile(snapshot.platformDeviceType);
  const abilitySnap = snapshot.ability;
  const abilityDef = ABILITY_CATALOG[abilitySnap.equippedId];
  const abilityLoc = translateAbility(abilitySnap.equippedId, locale);
  const isCriticalDanger =
    snapshot.chaser.active &&
    (snapshot.chaser.dangerLevel === 'CRITICAL' || snapshot.chaser.distanceState === 'PERIGO');
  const wordTarget = snapshot.activeTargetWord;
  const activeNotice = snapshot.activeNotice;
  const crystalBatch = snapshot.crystalBatchNotice;
  const frontal = snapshot.frontalAdversary;
  const showFrontalAlert =
    frontal.active &&
    (frontal.phase === 'DECIDING_HESITATION' || frontal.phase === 'CHARGING');

  const chaserDisplayName = snapshot.chaser.type
    ? translateChaserName(snapshot.chaser.type, locale)
    : snapshot.chaser.name;

  const chaserStatusBadge = translateChaserStatus(snapshot.chaser, locale);

  const frontalDisplayName = frontal.type
    ? translateFrontalAdversaryName(frontal.type, locale)
    : frontal.name;

  let abilityStatusText = isPt
    ? `Pronto (x${abilitySnap.shieldCount}) · [1] / 2x`
    : `Ready (x${abilitySnap.shieldCount}) · [1] / 2x`;
  let mobileAbilityStatusText = isPt
    ? `Pronto x${abilitySnap.shieldCount} · [1]`
    : `Ready x${abilitySnap.shieldCount} · [1]`;
  if (abilitySnap.shieldStatus === 'ACTIVE' || abilitySnap.active) {
    abilityStatusText = isPt
      ? `Ativo (x${abilitySnap.shieldCount}) · Até impacto`
      : `Active (x${abilitySnap.shieldCount}) · Until impact`;
    mobileAbilityStatusText = isPt
      ? `Ativo x${abilitySnap.shieldCount}`
      : `Active x${abilitySnap.shieldCount}`;
  } else if (abilitySnap.shieldStatus === 'EQUIPPED') {
    abilityStatusText =
      abilitySnap.cooldownRemainingSeconds > 0
        ? isPt
          ? `Recarga · ${Math.ceil(abilitySnap.cooldownRemainingSeconds)}s (x${abilitySnap.shieldCount})`
          : `Cooldown · ${Math.ceil(abilitySnap.cooldownRemainingSeconds)}s (x${abilitySnap.shieldCount})`
        : isPt
          ? `Pronto (x${abilitySnap.shieldCount}) · [1] / 2x`
          : `Ready (x${abilitySnap.shieldCount}) · [1] / 2x`;
    mobileAbilityStatusText =
      abilitySnap.cooldownRemainingSeconds > 0
        ? isPt
          ? `Recarga ${Math.ceil(abilitySnap.cooldownRemainingSeconds)}s`
          : `CD ${Math.ceil(abilitySnap.cooldownRemainingSeconds)}s`
        : isPt
          ? `Pronto x${abilitySnap.shieldCount}`
          : `Ready x${abilitySnap.shieldCount}`;
  } else if (abilitySnap.shieldStatus === 'AVAILABLE') {
    abilityStatusText = isPt
      ? `Não equipado (x${abilitySnap.shieldCount})`
      : `Unequipped (x${abilitySnap.shieldCount})`;
    mobileAbilityStatusText = isPt
      ? `Inventário (x${abilitySnap.shieldCount})`
      : `Inventory (x${abilitySnap.shieldCount})`;
  } else if (abilitySnap.shieldStatus === 'CONSUMED') {
    abilityStatusText = isPt ? 'Consumido · Compre na Loja' : 'Consumed · Buy in Shop';
    mobileAbilityStatusText = isPt ? 'Consumido · Loja' : 'Consumed · Shop';
  } else {
    abilityStatusText = isPt ? 'Sem Escudo · Compre na Loja' : 'No Shield · Buy in Shop';
    mobileAbilityStatusText = isPt ? 'Sem Escudo · Loja' : 'No Shield · Shop';
  }

  const noticePriorityClass =
    activeNotice?.priority === 'HIGH'
      ? 'bg-[#121f26]/95 border-amber-400/75 text-amber-200'
      : activeNotice?.priority === 'MEDIUM'
        ? 'bg-[#0b1215]/94 border-cyan-400/50 text-cyan-200'
        : 'bg-[#0b1215]/90 border-slate-400/30 text-slate-200';

  const frontalDirLabel =
    frontal.warningSide === 'LEFT'
      ? isPt
        ? '← Esquerda'
        : '← Left'
      : frontal.warningSide === 'RIGHT'
        ? isPt
          ? 'Direita →'
          : 'Right →'
        : isPt
          ? '▲ Centro'
          : '▲ Center';

  return (
    <div
      data-device-category={deviceProfile.category}
      className="fixed inset-0 z-10 pointer-events-none"
    >
      {isCriticalDanger && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none border-4 border-rose-500/70 animate-pulse"
        />
      )}

      {/* TOP STACK (Mobile occupies upper half max; bottom >=45% clear) */}
      <div className="safe-area-top-x sm:p-5 flex flex-col gap-2">
        {/* Row 1: Primary Telemetry + Quick Actions */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-4 rounded-xl bg-[#0b1215]/92 border border-slate-400/20 px-3 sm:px-4 py-1.5 sm:py-2 shadow-lg">
            <div>
              <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                {t('hud.distance')}
              </div>
              <div className="font-display font-mono-num text-base sm:text-2xl font-bold text-emerald-400 leading-tight">
                {formatNumber(snapshot.distanceMeters)} m
              </div>
            </div>

            <div className="h-5 sm:h-6 w-px bg-slate-400/20" aria-hidden="true" />

            <div className="flex items-center gap-1.5">
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true">
                <polygon
                  points="12,2 20,10 12,22 4,10"
                  fill="#06B6D4"
                  stroke="#0B1215"
                  strokeWidth="1.5"
                />
                <polygon points="12,2 16,10 12,18 8,10" fill="#67E8F9" opacity="0.65" />
              </svg>
              <div>
                <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  {t('hud.crystals')}
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display font-mono-num text-base sm:text-2xl font-bold text-cyan-300 leading-tight">
                    {formatNumber(snapshot.crystals)}
                  </span>
                  {crystalBatch && (
                    <span className="font-mono-num text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/35 px-1.5 rounded">
                      +{crystalBatch.gainedCount}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="h-6 w-px bg-slate-400/20 hidden sm:block" aria-hidden="true" />

            <div className="hidden sm:block">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                {t('hud.speed')}
              </div>
              <div className="font-display font-mono-num text-lg font-bold text-slate-200 leading-tight">
                {snapshot.speed} u/s
              </div>
            </div>

            <div className="h-6 w-px bg-slate-400/20 hidden md:block" aria-hidden="true" />

            <div className="hidden md:block">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                {t('hud.score')} (x{snapshot.multiplier})
              </div>
              <div className="font-display font-mono-num text-lg font-bold text-slate-100 leading-tight">
                {formatNumber(snapshot.score)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
            <AudioControlPopover
              variant="popover"
              compact
              audioMuted={snapshot.audioMuted}
              platformMuted={snapshot.platformMuted}
              musicEnabled={snapshot.musicEnabled}
              masterVolume={snapshot.masterVolume}
              musicVolume={snapshot.musicVolume}
              sfxVolume={snapshot.sfxVolume}
              audioStatus={snapshot.audioStatus}
              onChangeMasterVolume={onChangeMasterVolume}
              onChangeMusicVolume={onChangeMusicVolume}
              onChangeSfxVolume={onChangeSfxVolume}
              onToggleMute={onToggleMute}
              onToggleMusic={onToggleMusic}
              onRestoreDefaultVolumes={onRestoreDefaultVolumes}
            />

            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-pause-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label={isPt ? 'Pausar jogo (Esc ou P)' : 'Pause game (Esc or P)'}
              className="w-9 h-9 sm:w-11 sm:h-11 flex items-center justify-center rounded-xl bg-[#0b1215]/92 border border-slate-400/25 text-slate-100 hover:border-amber-400/60 transition-colors cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>
        </div>

        {/* Row 2: Compact Missions + Pursuer + Active Pickups + Mobile Shield */}
        <div className="flex items-start justify-between gap-2">
          {/* Upper Left (Mobile): Biome + 3 Compact Missions + Runes */}
          <div
            data-hud-zone="upper"
            className="md:hidden rounded-xl bg-[#0b1215]/88 border border-slate-400/20 px-2.5 py-2 text-[11px] text-slate-200 shadow-lg w-[178px] space-y-1"
          >
            <div className="flex items-center justify-between gap-1 text-[10px]">
              <span className="font-semibold text-emerald-400 truncate">{snapshot.biomeName}</span>
              <span className="font-medium text-amber-300 shrink-0">{snapshot.biomeStageName}</span>
            </div>

            <div className="space-y-1 pt-0.5 border-t border-slate-400/15">
              {snapshot.activeRunMissions.slice(0, 3).map((item) => {
                const def = item.definition;
                const loc = translateMission(def, locale);
                const pct = Math.min(100, Math.round((item.progress / def.target) * 100));
                return (
                  <div key={def.id} className="space-y-0.5">
                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <span className="truncate text-slate-200">{loc.name}</span>
                      <span
                        className={`font-mono-num font-semibold shrink-0 ${
                          item.completed ? 'text-emerald-400' : 'text-cyan-300'
                        }`}
                      >
                        {item.completed ? 'OK' : `${Math.floor(item.progress)}/${def.target}`}
                      </span>
                    </div>
                    <div className="w-full h-1 rounded bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full ${item.completed ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {wordTarget && (
              <div className="pt-0.5 border-t border-slate-400/15 flex items-center justify-between gap-1 text-[10px]">
                <span className="text-slate-400 truncate">
                  {wordTarget.archiveCode} {wordTarget.collectedCount}/{wordTarget.totalLetters}
                </span>
                <span className="font-display font-bold tracking-wider text-amber-300 shrink-0">
                  {wordTarget.maskedSlots.map((ch) => ch ?? '_').join(' ')}
                </span>
              </div>
            )}
          </div>

          {/* Upper Right: Frontal Threat, Rear Chaser, Active Pickups, Mobile Shield */}
          <div className="flex flex-col items-end gap-1.5 ml-auto">
            {snapshot.chaser.active && (
              <div
                data-testid="chaser-hud-card"
                className={`rounded-xl px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs shadow-lg min-w-[168px] sm:min-w-[224px] border ${
                  isCriticalDanger
                    ? 'bg-[#2a090e]/95 border-rose-400 text-rose-100'
                    : 'bg-[#1a0b0e]/92 border-rose-500/50 text-rose-200'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 font-bold">
                  <span className="truncate max-w-[96px] sm:max-w-none">{chaserDisplayName}</span>
                  <span className="text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 shrink-0">
                    {chaserStatusBadge}
                  </span>
                </div>
                {snapshot.chaser.type === ChaserType.PREDATOR_EAGLE ? (
                  <div className="mt-0.5 flex items-center justify-between text-[10px] sm:text-[11px] text-amber-200/90">
                    <span>{t('hud.eagleApproaching')}</span>
                    <span className="font-mono-num">{snapshot.chaser.distanceBehindMeters.toFixed(1)}m</span>
                  </div>
                ) : (
                  <>
                    <div className="mt-0.5 flex items-center justify-between text-[10px] sm:text-[11px] font-mono-num text-rose-200/90">
                      <span>{snapshot.chaser.distanceBehindMeters.toFixed(1)}m</span>
                      <span>{snapshot.chaser.remainingSeconds}s</span>
                    </div>
                    <div className="mt-1 w-full h-1.5 rounded bg-rose-950 overflow-hidden">
                      <div
                        className={`h-full ${isCriticalDanger ? 'bg-rose-400' : 'bg-rose-500'}`}
                        style={{ width: `${snapshot.chaser.proximityPercent}%` }}
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {showFrontalAlert && (
              <div className="rounded-xl bg-[#26160a]/95 border border-amber-400/75 px-2.5 sm:px-3 py-1.5 text-[11px] text-amber-100 shadow-lg min-w-[168px] sm:min-w-[224px]">
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span className="truncate">{frontalDisplayName}</span>
                  <span className="text-amber-300 font-mono-num shrink-0">
                    {frontal.distanceAheadMeters}m
                  </span>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[10px] text-amber-200">
                  <span>
                    {frontal.phase === 'CHARGING'
                      ? isPt
                        ? 'INVESTIDA!'
                        : 'CHARGING!'
                      : isPt
                        ? 'Preparando ataque'
                        : 'Preparing strike'}
                  </span>
                  <strong className="text-white">{frontalDirLabel}</strong>
                </div>
              </div>
            )}

            {/* Mobile Active Pickup Chips */}
            {abilitySnap.activePickups.length > 0 && (
              <div className="flex flex-wrap justify-end gap-1 max-w-[180px] sm:max-w-xs md:hidden">
                {abilitySnap.activePickups.map((pickup) => {
                  const pDef = ABILITY_CATALOG[pickup.abilityId];
                  const pLoc = translateAbility(pickup.abilityId, locale);
                  return (
                    <div
                      key={pickup.abilityId}
                      className="rounded-lg bg-[#0b1215]/92 border px-2 py-0.5 text-[10px] flex items-center gap-1 shadow"
                      style={{ borderColor: `${pDef.accentHex}70` }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-xs shrink-0"
                        style={{ backgroundColor: pDef.accentHex }}
                      />
                      <span className="font-bold text-slate-100">{pLoc.shortName}</span>
                      <span className="font-mono-num text-cyan-300">
                        {pickup.remainingSeconds.toFixed(1)}s
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Compact Mobile Shield Button */}
            <button
              type="button"
              tabIndex={-1}
              disabled={!abilitySnap.readyToActivate}
              onClick={(e) => {
                e.currentTarget.blur();
                onActivateAbility();
              }}
              aria-label={
                isPt
                  ? `Ativar ${abilityLoc.name} (Tecla 1 ou Duplo Toque)`
                  : `Activate ${abilityLoc.name} (Key 1 or Double-Tap)`
              }
              className={`md:hidden pointer-events-auto px-2.5 py-2 rounded-xl border text-left transition-colors shadow-lg flex items-center gap-2 ${
                abilitySnap.active
                  ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100'
                  : abilitySnap.readyToActivate
                    ? 'bg-[#0b1215]/95 border-cyan-400/70 text-slate-50 cursor-pointer'
                    : 'bg-[#0b1215]/80 border-slate-600/40 text-slate-400 cursor-not-allowed'
              }`}
            >
              <span
                className="w-6 h-6 shrink-0 rounded-md flex items-center justify-center font-display font-bold text-xs border"
                style={{
                  borderColor: `${abilityDef.accentHex}80`,
                  backgroundColor: `${abilityDef.accentHex}22`,
                  color: abilityDef.accentHex,
                }}
              >
                1
              </span>
              <div className="leading-snug min-w-0">
                <div className="text-[11px] font-bold whitespace-nowrap">
                  {abilityLoc.shortName} {t('common.levelShort')}{abilitySnap.level}
                </div>
                <div className="text-[10px] font-mono-num text-cyan-300 whitespace-nowrap">
                  {mobileAbilityStatusText}
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Single Prioritized Notice */}
        {activeNotice && (
          <div className="flex justify-center md:fixed md:top-5 md:left-1/2 md:-translate-x-1/2">
            <div
              className={`rounded-xl border px-3.5 py-1.5 text-center shadow-lg max-w-[92vw] sm:max-w-md ${noticePriorityClass}`}
            >
              <div className="text-xs font-bold leading-tight">{activeNotice.title}</div>
              {activeNotice.subtitle && (
                <div className="text-[10px] text-slate-300 mt-0.5 leading-tight">
                  {activeNotice.subtitle}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* DESKTOP BOTTOM PERIMETER */}
      <div className="hidden md:flex fixed safe-area-bottom-x items-end justify-between gap-4">
        {/* Bottom-Left Desktop: Biome + 3 Active Run Missions + Runes */}
        <div className="rounded-xl bg-[#0b1215]/90 border border-slate-400/20 px-3.5 py-2.5 text-xs text-slate-200 shadow-lg min-w-[290px] max-w-sm space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-emerald-400">{snapshot.biomeName}</span>
            <span className="text-[11px] font-medium text-amber-300">
              {snapshot.biomeStageName}
            </span>
          </div>

          <div className="space-y-1 pt-1 border-t border-slate-400/15">
            {snapshot.activeRunMissions.slice(0, 3).map((item) => {
              const def = item.definition;
              const loc = translateMission(def, locale);
              const pct = Math.min(100, Math.round((item.progress / def.target) * 100));
              return (
                <div key={def.id} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate text-slate-200">{loc.name}</span>
                    <span
                      className={`font-mono-num font-semibold shrink-0 ${
                        item.completed ? 'text-emerald-400' : 'text-cyan-300'
                      }`}
                    >
                      {item.completed
                        ? 'OK'
                        : `${Math.floor(item.progress)}/${def.target}${def.unitLabel ?? ''} · +${def.rewardXp} XP`}
                    </span>
                  </div>
                  <div className="w-full h-1 rounded bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full ${item.completed ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {wordTarget && (
            <div className="pt-1 border-t border-slate-400/15 flex items-center justify-between gap-2 text-[10px]">
              <span className="text-slate-400 truncate">
                {t('hud.secretRunes')} · {wordTarget.archiveCode} ({wordTarget.collectedCount}/{wordTarget.totalLetters}):
              </span>
              <span className="font-display font-bold tracking-widest text-amber-300 shrink-0">
                {wordTarget.maskedSlots.map((ch) => ch ?? '_').join(' ')}
              </span>
            </div>
          )}
        </div>

        {/* Bottom-Right Desktop: Active Pickups + Shield Button */}
        <div className="flex flex-col items-end gap-2 pointer-events-auto ml-auto">
          {abilitySnap.activePickups.length > 0 && (
            <div className="flex flex-wrap justify-end gap-1.5">
              {abilitySnap.activePickups.map((pickup) => {
                const pDef = ABILITY_CATALOG[pickup.abilityId];
                const pLoc = translateAbility(pickup.abilityId, locale);
                return (
                  <div
                    key={pickup.abilityId}
                    className="rounded-lg bg-[#0b1215]/92 border px-2.5 py-1 text-[11px] flex items-center gap-1.5 shadow"
                    style={{ borderColor: `${pDef.accentHex}70` }}
                  >
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: pDef.accentHex }}
                    />
                    <span className="font-bold text-slate-100">{pLoc.shortName}</span>
                    <span className="font-mono-num text-[10px] text-amber-300">
                      {t('common.levelShort')}{pickup.level}
                    </span>
                    <span className="font-mono-num text-cyan-300">
                      {pickup.remainingSeconds.toFixed(1)}s
                    </span>
                    {pickup.guardHitsRemaining > 0 && (
                      <span className="font-mono-num text-rose-300">
                        ({pickup.guardHitsRemaining}x)
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            tabIndex={-1}
            disabled={!abilitySnap.readyToActivate}
            onClick={(e) => {
              e.currentTarget.blur();
              onActivateAbility();
            }}
            aria-label={
              isPt
                ? `Ativar ${abilityLoc.name} (Tecla 1 ou Duplo Toque)`
                : `Activate ${abilityLoc.name} (Key 1 or Double-Tap)`
            }
            className={`px-4 py-2.5 rounded-xl border text-left transition-colors shadow-lg flex items-center gap-3 ${
              abilitySnap.active
                ? 'bg-emerald-950/95 border-emerald-400 text-emerald-100'
                : abilitySnap.readyToActivate
                  ? 'bg-[#0b1215]/95 border-cyan-400/70 text-slate-50 hover:border-emerald-400 cursor-pointer'
                  : 'bg-[#0b1215]/80 border-slate-600/40 text-slate-400 cursor-not-allowed'
            }`}
          >
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center font-display font-bold text-sm border"
              style={{
                borderColor: `${abilityDef.accentHex}80`,
                backgroundColor: `${abilityDef.accentHex}22`,
                color: abilityDef.accentHex,
              }}
            >
              1
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <span>{abilityLoc.shortName}</span>
                <span className="font-mono-num text-[10px] text-amber-300">
                  {t('common.levelShort')}{abilitySnap.level}
                </span>
              </div>
              <div className="text-[11px] font-mono-num text-cyan-300">{abilityStatusText}</div>
            </div>
          </button>
        </div>

        {import.meta.env.DEV && snapshot.diagnosticsVisible && (
          <aside
            aria-label="Diagnostics"
            data-testid="dev-diagnostics-panel"
            className="rounded-lg bg-[#0b1215]/94 border border-amber-400/40 px-3.5 py-2.5 text-[11px] font-mono-num text-slate-200 space-y-0.5 leading-snug max-w-md pointer-events-auto"
          >
            <div className="text-amber-300 font-bold">
              Performance &amp; Systems (DEV · F9) · {snapshot.quality}
            </div>
            <div>
              FPS: {snapshot.diagnostics.fps} (avg {snapshot.diagnostics.rollingFps}) · Frame:{' '}
              {snapshot.diagnostics.avgFrameTimeMs.toFixed(1)} ms · Spike:{' '}
              {snapshot.diagnostics.worstFrameTimeMs.toFixed(1)} ms
            </div>
            <div>
              CPU tick: {snapshot.diagnostics.updateTimeMs.toFixed(2)} ms · Draw calls:{' '}
              {snapshot.rendererDiagnostics.drawCalls} · Tris:{' '}
              {snapshot.rendererDiagnostics.triangles}
            </div>
            <div>
              Obj: {snapshot.rendererDiagnostics.activeObjects} (vis meshes:{' '}
              {snapshot.rendererDiagnostics.activeMeshes}) · Seg: {snapshot.activeSegments} · Obst:{' '}
              {snapshot.activeObstacles} · Part: {snapshot.activeParticles}
            </div>
            <div>
              Enemies: {snapshot.activeEnemiesCount} · Col checks/frame:{' '}
              {snapshot.collisionChecksPerFrame} · Heap:{' '}
              {snapshot.jsHeapMB !== null ? `${snapshot.jsHeapMB.toFixed(1)} MB` : 'N/A'}
            </div>
            <div>
              Geo: {snapshot.rendererDiagnostics.geometries} · Tex:{' '}
              {snapshot.rendererDiagnostics.textures} · SDK: {snapshot.sdkMode} (
              {snapshot.sdkEnvironment})
            </div>
            <div>
              Save: {snapshot.saveDiagnostics.backend} · {snapshot.saveDiagnostics.status} ·{' '}
              {(snapshot.saveDiagnostics.byteLength / 1024).toFixed(1)} KB (writes:{' '}
              {snapshot.saveDiagnostics.writeCount})
            </div>
            {snapshot.secretWordDiagnostics && (
              <div className="pt-1 mt-1 border-t border-amber-400/25 max-h-36 overflow-y-auto text-[10px] space-y-0.5">
                <div className="text-amber-200 font-semibold">
                  Secret Words ({snapshot.unlockedCharacters.length}/
                  {snapshot.secretWordDiagnostics.length} unlocked) · Active:{' '}
                  {snapshot.activeObjectiveSnakeId ?? 'NONE'}
                </div>
                {snapshot.secretWordDiagnostics.map((entry) => {
                  const missingSummary = Object.entries(entry.missingCounts)
                    .map(([ch, n]) => (n > 1 ? `${ch}x${n}` : ch))
                    .join(',');
                  return (
                    <div
                      key={entry.characterId}
                      className="flex items-center justify-between gap-2 text-slate-300"
                    >
                      <span className={entry.unlocked ? 'text-emerald-300' : 'text-slate-200'}>
                        {entry.word} ({entry.totalCollected}/{entry.totalRequired})
                      </span>
                      <span className="truncate text-slate-400">
                        {entry.unlocked
                          ? 'UNLOCKED'
                          : `miss:[${missingSummary}] ${entry.incompleteReason ?? ''}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  );
});
