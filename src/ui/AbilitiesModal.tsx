import { useState } from 'react';
import {
  ABILITY_CATALOG,
  ABILITY_MAX_LEVEL,
  AbilityId,
  TRACK_PICKUP_ABILITY_IDS,
  getAbilityStatsAtLevel,
} from '../config/abilityConfig';
import type { PersistedAbilitiesRecord } from '../game/AbilityManager';
import { useI18n } from '../i18n';
import { translateAbility } from '../i18n/catalogTranslations';

interface AbilitiesModalProps {
  walletCrystals: number;
  abilitiesRecord: PersistedAbilitiesRecord;
  shieldCount: number;
  shieldEquipped: boolean;
  shieldConsumed: boolean;
  onEquipShield: (equip: boolean) => boolean;
  onOpenShop: () => void;
  onUpgradeAbility: (id: AbilityId) => { ok: boolean; reason: string; newLevel: number };
  onClose: () => void;
}

export function AbilitiesModal({
  walletCrystals,
  abilitiesRecord,
  shieldCount,
  shieldEquipped,
  shieldConsumed,
  onEquipShield,
  onOpenShop,
  onUpgradeAbility,
  onClose,
}: AbilitiesModalProps) {
  const { locale, t, formatNumber } = useI18n();
  const isPt = locale === 'pt-BR';
  const [inspectedId, setInspectedId] = useState<AbilityId>(AbilityId.SHIELD);
  const [feedback, setFeedback] = useState<string | null>(null);

  const def = ABILITY_CATALOG[inspectedId];
  const loc = translateAbility(inspectedId, locale);
  const entry = abilitiesRecord[inspectedId];
  const stats = getAbilityStatsAtLevel(inspectedId, entry.level);
  const nextStats =
    entry.level < ABILITY_MAX_LEVEL ? getAbilityStatsAtLevel(inspectedId, entry.level + 1) : null;
  const isFixedShield = inspectedId === AbilityId.SHIELD;

  const shieldDef = ABILITY_CATALOG[AbilityId.SHIELD];
  const shieldLoc = translateAbility(AbilityId.SHIELD, locale);
  const shieldEntry = abilitiesRecord[AbilityId.SHIELD];
  const shieldBadgeText = shieldEquipped
    ? isPt
      ? `Equipado (x${shieldCount}) · Tecla 1 / 2x`
      : `Equipped (x${shieldCount}) · Key 1 / 2x`
    : shieldCount > 0
      ? isPt
        ? `No Inventário (x${shieldCount})`
        : `In Inventory (x${shieldCount})`
      : shieldConsumed
        ? isPt
          ? 'Consumido · Comprar na Loja'
          : 'Consumed · Buy in Shop'
        : isPt
          ? 'Não adquirido · Loja (105)'
          : 'Not owned · Shop (105)';

  const handleUpgrade = () => {
    const res = onUpgradeAbility(inspectedId);
    if (res.ok) {
      setFeedback(t('abilities.upgradeSuccess', { name: loc.shortName, level: res.newLevel }));
    } else if (res.reason === 'INSUFFICIENT_FUNDS') {
      setFeedback(t('shop.insufficientCrystals'));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="abilities-modal-title"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060b0e]/88"
    >
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0f191e] border border-slate-400/25 p-5 sm:p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-400/15">
          <div>
            <h2
              id="abilities-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-slate-50"
            >
              {t('abilities.title')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{t('abilities.subtitle')}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-[#0b1215] border border-cyan-400/30 px-3 py-1.5 text-xs font-mono-num text-cyan-300 font-bold">
              {formatNumber(walletCrystals)} {t('common.crystals')}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 min-h-[38px] rounded-lg border border-slate-400/25 bg-[#16242b] text-xs font-semibold text-slate-200 hover:border-slate-300 cursor-pointer"
            >
              {t('common.close')}
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Fixed Shield + Track Pickups */}
          <div className="lg:col-span-7 space-y-4">
            <div>
              <div className="text-[11px] uppercase tracking-wider font-bold text-emerald-300 mb-2">
                {t('abilities.fixedEquipped')} ({isPt ? 'Compra na Loja · Ativação Manual' : 'Shop Item · Manual Trigger'})
              </div>
              <button
                type="button"
                onClick={() => {
                  setInspectedId(AbilityId.SHIELD);
                  setFeedback(null);
                }}
                className={`w-full text-left rounded-xl p-3.5 border transition-colors cursor-pointer ${
                  inspectedId === AbilityId.SHIELD
                    ? 'bg-[#132925] border-emerald-400/80'
                    : 'bg-[#0b1215] border-emerald-500/35 hover:border-emerald-400/65'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-xs shrink-0"
                      style={{ backgroundColor: shieldDef.accentHex }}
                    />
                    <span className="text-sm font-bold text-slate-50">{shieldLoc.name}</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                      shieldEquipped
                        ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-300'
                        : shieldCount > 0
                          ? 'bg-cyan-500/20 border-cyan-400/45 text-cyan-200'
                          : 'bg-slate-800 border-slate-600/40 text-slate-300'
                    }`}
                  >
                    {shieldBadgeText}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="font-mono-num text-amber-300 font-semibold">
                    {t('abilities.levelLabel', { level: shieldEntry.level, max: ABILITY_MAX_LEVEL })}
                  </span>
                  <span className="text-slate-300">{t('shop.shieldUnitUse')}</span>
                </div>
              </button>
            </div>

            <div>
              <div className="text-[11px] uppercase tracking-wider font-bold text-cyan-300 mb-2">
                {t('abilities.trackPickup')} ({isPt ? 'Melhorias Permanentes' : 'Permanent Upgrades'})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {TRACK_PICKUP_ABILITY_IDS.map((id) => {
                  const itemDef = ABILITY_CATALOG[id];
                  const itemLoc = translateAbility(id, locale);
                  const itemEntry = abilitiesRecord[id];
                  const selected = inspectedId === id;

                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setInspectedId(id);
                        setFeedback(null);
                      }}
                      className={`text-left rounded-xl p-3 border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#162830] border-cyan-400/75'
                          : 'bg-[#0b1215] border-slate-400/15 hover:border-slate-400/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: itemDef.accentHex }}
                          />
                          <span className="text-xs sm:text-sm font-bold text-slate-100 truncate">
                            {itemLoc.name}
                          </span>
                        </div>
                      </div>

                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        <span className="font-mono-num text-amber-300 font-semibold">
                          {t('abilities.levelLabel', { level: itemEntry.level, max: ABILITY_MAX_LEVEL })}
                        </span>
                        <span className="text-[10px] font-medium text-cyan-300">
                          {t('abilities.trackPickup')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Inspector & Upgrade 1..10 */}
          <div className="lg:col-span-5 rounded-xl bg-[#0b1215] border border-slate-400/20 p-4 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-slate-50">{loc.name}</h3>
                <span
                  className="px-2 py-0.5 rounded text-[11px] font-mono-num font-bold border"
                  style={{
                    color: def.accentHex,
                    borderColor: `${def.accentHex}55`,
                    backgroundColor: `${def.accentHex}15`,
                  }}
                >
                  {t('abilities.levelLabel', { level: entry.level, max: ABILITY_MAX_LEVEL })}
                </span>
              </div>

              <div className="mt-1.5">
                <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800/80 border border-slate-600/35 text-slate-200">
                  {isFixedShield
                    ? isPt
                      ? 'Ativação Manual · Fixa na Serpente'
                      : 'Manual Trigger · Equipped Gear'
                    : isPt
                      ? 'Spawn na Pista · Efeito Independente'
                      : 'Track Spawn · Independent Effect'}
                </span>
              </div>

              <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">{loc.description}</p>

              <div className="mt-4 space-y-2 rounded-lg bg-[#0f191e] border border-slate-400/15 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{t('abilities.duration')}</span>
                  <span className="font-mono-num font-semibold text-emerald-300">
                    {stats.durationSeconds === null
                      ? t('abilities.untilImpact')
                      : `${stats.durationSeconds}s${
                          nextStats?.durationSeconds && nextStats.durationSeconds !== stats.durationSeconds
                            ? ` → ${nextStats.durationSeconds}s`
                            : ''
                        }`}
                  </span>
                </div>

                {isFixedShield && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{t('abilities.cooldown')}</span>
                    <span className="font-mono-num font-semibold text-cyan-300">
                      {stats.cooldownSeconds}s
                      {nextStats && nextStats.cooldownSeconds < stats.cooldownSeconds
                        ? ` → ${nextStats.cooldownSeconds}s`
                        : ''}
                    </span>
                  </div>
                )}

                {inspectedId === AbilityId.MAGNET && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{t('abilities.magnetRange')}</span>
                    <span className="font-mono-num font-semibold text-slate-100">
                      {stats.magnetRangeMeters.toFixed(1)} m
                      {nextStats ? ` → ${nextStats.magnetRangeMeters.toFixed(1)} m` : ''}
                    </span>
                  </div>
                )}

                {inspectedId === AbilityId.OBSTACLE_GUARD && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{t('abilities.guardHits')}</span>
                    <span className="font-mono-num font-semibold text-rose-300">
                      {stats.guardHits}
                      {nextStats && nextStats.guardHits !== stats.guardHits
                        ? ` → ${nextStats.guardHits}`
                        : ''}
                    </span>
                  </div>
                )}

                {(inspectedId === AbilityId.SPEED_BOOST ||
                  inspectedId === AbilityId.TIME_SLOW ||
                  inspectedId === AbilityId.PHASE_DASH) && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{t('abilities.speedBoost')}</span>
                    <span className="font-mono-num font-semibold text-amber-300">
                      {Math.round(stats.speedMultiplier * 100)}%
                      {nextStats ? ` → ${Math.round(nextStats.speedMultiplier * 100)}%` : ''}
                    </span>
                  </div>
                )}

                {inspectedId === AbilityId.HIGH_JUMP && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{t('abilities.jumpBoost')}</span>
                    <span className="font-mono-num font-semibold text-emerald-300">
                      {Math.round(stats.jumpMultiplier * 100)}%
                      {nextStats ? ` → ${Math.round(nextStats.jumpMultiplier * 100)}%` : ''}
                    </span>
                  </div>
                )}

                {inspectedId === AbilityId.WIDE_COLLECT && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{t('abilities.collectRadius')}</span>
                    <span className="font-mono-num font-semibold text-purple-300">
                      +{stats.collectRadiusBonus.toFixed(2)} m
                      {nextStats ? ` → +${nextStats.collectRadiusBonus.toFixed(2)} m` : ''}
                    </span>
                  </div>
                )}

                {stats.crystalMultiplier > 1 && (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{t('abilities.scoreMultiplier')}</span>
                    <span className="font-mono-num font-semibold text-purple-300">
                      x{stats.crystalMultiplier}
                      {nextStats && nextStats.crystalMultiplier !== stats.crystalMultiplier
                        ? ` → x${nextStats.crystalMultiplier}`
                        : ''}
                    </span>
                  </div>
                )}
              </div>

              {feedback && (
                <p className="mt-3 text-xs font-semibold text-amber-300">{feedback}</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="rounded-lg bg-[#0f191e] border border-slate-500/20 px-3 py-2 text-[11px] text-slate-300">
                {isFixedShield
                  ? shieldEquipped
                    ? isPt
                      ? `Status: Equipado (${shieldCount} no inventário). Ative com [1] ou 2x Toque.`
                      : `Status: Equipped (${shieldCount} in inventory). Trigger with [1] or Double-Tap.`
                    : shieldCount > 0
                      ? isPt
                        ? `Status: ${shieldCount} unidade(s) no inventário. Equipe para usar na corrida.`
                        : `Status: ${shieldCount} unit(s) in inventory. Equip to use during runs.`
                      : shieldConsumed
                        ? isPt
                          ? 'Status: Consumido. Compre outro Escudo na Loja (105 Cristais).'
                          : 'Status: Consumed. Buy another Shield in the Shop (105 Crystals).'
                        : isPt
                          ? 'Status: Sem unidades. Adquira na Loja por 105 Cristais.'
                          : 'Status: None owned. Purchase in the Shop for 105 Crystals.'
                  : isPt
                    ? 'Status: Ativado automaticamente ao coletar o ícone 3D na pista.'
                    : 'Status: Automatically activated when picked up on the track.'}
              </div>

              {isFixedShield && (
                <div className="flex gap-2">
                  {shieldCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        const next = !shieldEquipped;
                        if (onEquipShield(next)) {
                          setFeedback(
                            next
                              ? isPt
                                ? 'Escudo equipado!'
                                : 'Shield equipped!'
                              : isPt
                                ? 'Escudo desequipado.'
                                : 'Shield unequipped.',
                          );
                        }
                      }}
                      className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        shieldEquipped
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 hover:bg-emerald-500/30'
                          : 'bg-cyan-500 text-slate-950 border-cyan-400 hover:bg-cyan-400'
                      }`}
                    >
                      {shieldEquipped
                        ? isPt
                          ? 'Desequipar Escudo'
                          : 'Unequip Shield'
                        : t('shop.equipShield')}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenShop}
                      className="flex-1 py-2 px-3 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors cursor-pointer"
                    >
                      {isPt ? 'Comprar Escudo na Loja' : 'Buy Shield in Shop'}
                    </button>
                  )}
                </div>
              )}

              <button
                type="button"
                disabled={
                  entry.level >= ABILITY_MAX_LEVEL ||
                  stats.upgradeCostToNext === null ||
                  walletCrystals < stats.upgradeCostToNext
                }
                onClick={handleUpgrade}
                className={`w-full py-2.5 px-4 min-h-[42px] rounded-xl text-xs font-bold transition-colors ${
                  entry.level >= ABILITY_MAX_LEVEL
                    ? 'bg-amber-500/15 border border-amber-400/30 text-amber-300 cursor-default'
                    : stats.upgradeCostToNext !== null && walletCrystals >= stats.upgradeCostToNext
                      ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
                      : 'bg-slate-800 border border-slate-600/30 text-slate-400 cursor-not-allowed'
                }`}
              >
                {entry.level >= ABILITY_MAX_LEVEL
                  ? `${t('abilities.maxLevel')} (10/10)`
                  : t('abilities.upgrade', { cost: stats.upgradeCostToNext ?? 0 })}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
