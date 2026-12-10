import { useState } from 'react';
import { AD_REWARD_BALANCE } from '../config/balanceConfig';
import {
  BODY_EFFECT_CATALOG,
  BODY_SKIN_CATALOG,
  HAT_CATALOG,
} from '../config/customizationConfig';
import { POWERUP_CATALOG, PowerUpType } from '../config/economyConfig';
import type { PurchaseResult } from '../economy/ShopManager';
import { useI18n } from '../i18n';
import { translatePowerUp } from '../i18n/catalogTranslations';

interface ShopInventoryModalProps {
  walletCrystals: number;
  inventory: Record<PowerUpType, number>;
  shieldEquipped: boolean;
  shieldConsumed: boolean;
  rewardedAdAvailable: boolean;
  rewardedCrystalCooldownSeconds: number;
  adInFlight: boolean;
  onRequestRewardedCrystals: () => Promise<{ readonly ok: boolean; readonly awarded: number }>;
  onBuyPowerUp: (type: PowerUpType) => PurchaseResult;
  onEquipShield: (equip: boolean) => boolean;
  onOpenAbilities: () => void;
  onOpenCustomization: () => void;
  onClose: () => void;
}

export function ShopInventoryModal({
  walletCrystals,
  inventory,
  shieldEquipped,
  shieldConsumed,
  rewardedAdAvailable,
  rewardedCrystalCooldownSeconds,
  adInFlight,
  onRequestRewardedCrystals,
  onBuyPowerUp,
  onEquipShield,
  onOpenAbilities,
  onOpenCustomization,
  onClose,
}: ShopInventoryModalProps) {
  const { locale, t, formatNumber } = useI18n();
  const isPt = locale === 'pt-BR';
  const [notice, setNotice] = useState<string | null>(null);

  const shieldSpec = POWERUP_CATALOG[PowerUpType.SHIELD];
  const shieldLoc = translatePowerUp(PowerUpType.SHIELD, locale);
  const shieldCount = inventory[PowerUpType.SHIELD] ?? 0;
  const canAffordShield = walletCrystals >= shieldSpec.price;
  const atMaxShield = shieldCount >= shieldSpec.maxStack;

  const reviveSpec = POWERUP_CATALOG[PowerUpType.REVIVE];
  const reviveLoc = translatePowerUp(PowerUpType.REVIVE, locale);
  const reviveCount = inventory[PowerUpType.REVIVE] ?? 0;
  const canAfford = walletCrystals >= reviveSpec.price;
  const atMax = reviveCount >= reviveSpec.maxStack;

  const showOptionalAdCrystals =
    rewardedAdAvailable && walletCrystals <= AD_REWARD_BALANCE.lowCrystalThreshold;
  const canWatchAdForCrystals =
    showOptionalAdCrystals && rewardedCrystalCooldownSeconds <= 0 && !adInFlight;

  const shieldStatusBadge = shieldEquipped
    ? {
        label: t('common.equipped'),
        cls: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
      }
    : shieldCount > 0
      ? {
          label: isPt ? 'Disponível' : 'Available',
          cls: 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200',
        }
      : shieldConsumed
        ? {
            label: isPt ? 'Consumido' : 'Consumed',
            cls: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
          }
        : {
            label: isPt ? 'Não adquirido' : 'Not owned',
            cls: 'bg-slate-800 border-slate-600/40 text-slate-300',
          };

  const handleBuyShield = () => {
    const res = onBuyPowerUp(PowerUpType.SHIELD);
    if (res.ok) {
      setNotice(
        isPt
          ? 'Escudo adicionado ao Inventário! Equipe quando quiser usar.'
          : 'Shield added to Inventory! Equip it whenever you want to use it.',
      );
    } else if (res.reason === 'INSUFFICIENT_FUNDS') {
      setNotice(t('shop.insufficientCrystals'));
    } else if (res.reason === 'STACK_FULL') {
      setNotice(t('shop.maxStockReached'));
    }
  };

  const handleToggleEquipShield = () => {
    const nextEquip = !shieldEquipped;
    if (onEquipShield(nextEquip)) {
      setNotice(
        nextEquip
          ? isPt
            ? 'Escudo equipado para a próxima corrida!'
            : 'Shield equipped for your next run!'
          : isPt
            ? 'Escudo desequipado.'
            : 'Shield unequipped.',
      );
    }
  };

  const handleBuyRevive = () => {
    const res = onBuyPowerUp(PowerUpType.REVIVE);
    if (res.ok) {
      setNotice(t('shop.purchaseSuccess', { item: reviveLoc.name }));
    } else if (res.reason === 'INSUFFICIENT_FUNDS') {
      setNotice(t('shop.insufficientCrystals'));
    } else if (res.reason === 'STACK_FULL') {
      setNotice(t('shop.maxStockReached'));
    }
  };

  const handleWatchRewardedCrystals = async () => {
    const outcome = await onRequestRewardedCrystals();
    if (outcome.ok && outcome.awarded > 0) {
      setNotice(t('notice.adRewardGranted', { amount: outcome.awarded }));
    } else {
      setNotice(t('notice.adRewardFailed'));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shop-modal-title"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060b0e]/85"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0f191e] border border-slate-400/25 p-5 sm:p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-400/15">
          <div>
            <h2 id="shop-modal-title" className="font-display text-xl sm:text-2xl font-bold text-slate-50">
              {t('shop.title')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{t('shop.subtitle')}</p>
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

        <div className="mt-4 flex items-center justify-between flex-wrap gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
            {t('shop.tabInventory')} & {t('shop.tabConsumables')}
          </span>
          {notice && <span className="text-xs font-semibold text-amber-300">{notice}</span>}
        </div>

        <div className="mt-3 space-y-4">
          {/* Shield Card */}
          <div className="rounded-xl bg-[#0b1215] border border-emerald-400/35 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1 min-w-[220px]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-3 h-3 rounded-xs bg-emerald-400" />
                <h3 className="font-display text-base font-bold text-slate-50">
                  {shieldLoc.name}
                </h3>
                <span
                  data-testid="shop-shield-count"
                  className="px-2 py-0.5 rounded bg-[#16242b] text-[11px] font-mono-num text-cyan-300"
                >
                  {t('shop.ownedCount', { count: shieldCount })}
                </span>
                <span
                  data-testid="shop-shield-status"
                  className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${shieldStatusBadge.cls}`}
                >
                  {shieldStatusBadge.label}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">
                {shieldLoc.description} {t('shop.shieldUnitUse')}.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={shieldCount <= 0}
                onClick={handleToggleEquipShield}
                data-testid="shop-equip-shield"
                className={`px-3.5 py-2.5 min-h-[40px] rounded-xl text-xs font-bold border transition-colors ${
                  shieldCount <= 0
                    ? 'bg-slate-800/80 text-slate-500 border-slate-700 cursor-not-allowed'
                    : shieldEquipped
                      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400 hover:bg-emerald-500/30 cursor-pointer'
                      : 'bg-cyan-500 text-slate-950 border-cyan-400 hover:bg-cyan-400 cursor-pointer'
                }`}
              >
                {shieldEquipped
                  ? isPt
                    ? 'Desequipar'
                    : 'Unequip'
                  : t('common.equip')}
              </button>
              <button
                type="button"
                disabled={!canAffordShield || atMaxShield}
                onClick={handleBuyShield}
                data-testid="shop-buy-shield"
                className={`px-4 py-2.5 min-h-[40px] rounded-xl text-xs font-bold transition-colors ${
                  canAffordShield && !atMaxShield
                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                    : 'bg-slate-800 text-slate-400 border border-slate-600/30 cursor-not-allowed'
                }`}
              >
                {atMaxShield ? t('common.max') : t('shop.buyFor', { price: shieldSpec.price })}
              </button>
            </div>
          </div>

          {/* Revive Card */}
          <div className="rounded-xl bg-[#0b1215] border border-rose-400/30 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex-1 min-w-[220px]">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-xs bg-rose-400" />
                <h3 className="font-display text-base font-bold text-slate-50">
                  {reviveLoc.name}
                </h3>
                <span
                  data-testid="shop-revive-count"
                  className="px-2 py-0.5 rounded bg-[#16242b] text-[11px] font-mono-num text-cyan-300"
                >
                  {t('shop.ownedCount', { count: reviveCount })}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1">{reviveLoc.description}</p>
            </div>
            <button
              type="button"
              disabled={!canAfford || atMax}
              onClick={handleBuyRevive}
              data-testid="shop-buy-revive"
              className={`px-4 py-2.5 min-h-[40px] rounded-xl text-xs font-bold transition-colors ${
                canAfford && !atMax
                  ? 'bg-rose-500 text-white hover:bg-rose-400 cursor-pointer'
                  : 'bg-slate-800 text-slate-400 border border-slate-600/30 cursor-not-allowed'
              }`}
            >
              {atMax ? t('common.max') : t('shop.buyFor', { price: reviveSpec.price })}
            </button>
          </div>

          {/* Optional Rewarded Ad Crystals */}
          {showOptionalAdCrystals && (
            <div className="rounded-xl bg-[#0b1215] border border-cyan-400/30 p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex-1 min-w-[220px]">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-xs bg-cyan-400" />
                  <h3 className="font-display text-base font-bold text-cyan-200">
                    {isPt
                      ? `Bônus Opcional · +${AD_REWARD_BALANCE.rewardedCrystalsAmount} Cristais`
                      : `Optional Bonus · +${AD_REWARD_BALANCE.rewardedCrystalsAmount} Crystals`}
                  </h3>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  {isPt
                    ? `Saldo baixo detectado. Assista a um anúncio opcional para receber ${AD_REWARD_BALANCE.rewardedCrystalsAmount} cristais (recarga de 3 min).`
                    : `Low balance detected. Watch an optional rewarded ad to receive ${AD_REWARD_BALANCE.rewardedCrystalsAmount} crystals (3 min cooldown).`}
                </p>
              </div>
              <button
                type="button"
                disabled={!canWatchAdForCrystals}
                onClick={() => {
                  void handleWatchRewardedCrystals();
                }}
                className={`px-4 py-2.5 min-h-[40px] rounded-xl text-xs font-bold transition-colors ${
                  canWatchAdForCrystals
                    ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400 cursor-pointer'
                    : 'bg-slate-800 text-slate-400 border border-slate-600/30 cursor-not-allowed'
                }`}
              >
                {adInFlight
                  ? t('common.loading')
                  : rewardedCrystalCooldownSeconds > 0
                    ? `${rewardedCrystalCooldownSeconds}s`
                    : t('menu.watchAdCrystals', { amount: AD_REWARD_BALANCE.rewardedCrystalsAmount })}
              </button>
            </div>
          )}

          {/* Direct Links to Abilities & Customization */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-4 flex flex-col justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-emerald-300">
                  {t('abilities.title')} (1–10)
                </h3>
                <p className="text-xs text-slate-400 mt-1">{t('abilities.subtitle')}</p>
              </div>
              <button
                type="button"
                onClick={onOpenAbilities}
                className="px-3.5 py-2 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30 cursor-pointer"
              >
                {t('menu.abilities')}
              </button>
            </div>

            <div className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-4 flex flex-col justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-cyan-300">
                  {t('custom.title')}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isPt
                    ? `${BODY_SKIN_CATALOG.length} skins, ${HAT_CATALOG.length - 1} chapéus e ${BODY_EFFECT_CATALOG.length - 1} adornos corporais para combinar em tempo real.`
                    : `${BODY_SKIN_CATALOG.length} skins, ${HAT_CATALOG.length - 1} headwear items, and ${BODY_EFFECT_CATALOG.length - 1} body effects to combine in real time.`}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCustomization}
                className="px-3.5 py-2 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-xs font-bold text-cyan-200 hover:bg-cyan-500/30 cursor-pointer"
              >
                {t('menu.workshop')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
