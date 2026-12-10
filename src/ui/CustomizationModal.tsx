import { useMemo, useState } from 'react';
import {
  BODY_EFFECT_CATALOG,
  BODY_SKIN_CATALOG,
  HAT_CATALOG,
  SECRET_CHARACTER_CATALOG,
  getBodyEffectById,
  getBodySkinById,
  getHatById,
  getSecretCharacterById,
  type BodySkinVisualSpec,
  type UnlockMethod,
} from '../config/customizationConfig';
import type { SkinRarity } from '../config/economyConfig';
import { useI18n } from '../i18n';
import {
  translateBodyEffect,
  translateBodySkin,
  translateHat,
  translateRarity,
  translateSecretCharacter,
  translateUnlockMethod,
  translateUnlockRequirement,
} from '../i18n/catalogTranslations';
import type { ActiveAppearanceLoadout } from '../progression/CustomizationManager';
import type { WordProgressSnapshot } from '../progression/WordCollectionManager';
import { SnakePreview3D } from './SnakePreview3D';

type CustomTab = 'skins' | 'hats' | 'effects' | 'characters';

interface CustomizationModalProps {
  walletCrystals: number;
  selectedSkinId: string;
  unlockedSkins: readonly string[];
  selectedHatId: string;
  unlockedHats: readonly string[];
  selectedEffectId: string;
  unlockedEffects: readonly string[];
  selectedCharacterId: string | null;
  unlockedCharacters: readonly string[];
  wordProgress: readonly WordProgressSnapshot[];
  onSelectSkin: (skinId: string) => boolean;
  onBuySkin: (skinId: string) => { ok: boolean; reason: string };
  onSelectHat: (hatId: string) => boolean;
  onBuyHat: (hatId: string) => { ok: boolean; reason: string };
  onSelectEffect: (effectId: string) => boolean;
  onBuyEffect: (effectId: string) => { ok: boolean; reason: string };
  onSelectSecretCharacter: (characterId: string | null) => boolean;
  onOpenSecretWords: () => void;
  onClose: () => void;
}

type SkinFilter = 'ALL' | 'NEON_LINE' | SkinRarity;

const RARITY_STYLES: Record<SkinRarity, string> = {
  COMUM: 'text-emerald-300 border-emerald-400/30 bg-emerald-500/10',
  INCOMUM: 'text-lime-300 border-lime-400/30 bg-lime-500/10',
  RARA: 'text-cyan-300 border-cyan-400/30 bg-cyan-500/10',
  EPICA: 'text-purple-300 border-purple-400/30 bg-purple-500/10',
  LENDARIA: 'text-amber-300 border-amber-400/40 bg-amber-500/15',
  MITICA: 'text-rose-300 border-rose-400/45 bg-rose-500/15',
  ESPECIAL: 'text-sky-300 border-sky-400/45 bg-sky-500/15',
  SECRETA: 'text-amber-200 border-amber-300/60 bg-amber-500/20',
};

const SKIN_FILTER_KEYS: readonly SkinFilter[] = [
  'ALL',
  'NEON_LINE',
  'COMUM',
  'INCOMUM',
  'RARA',
  'EPICA',
  'LENDARIA',
  'MITICA',
  'ESPECIAL',
  'SECRETA',
];

const MYSTERY_SILHOUETTE_VISUAL: BodySkinVisualSpec = {
  dorsalColor: 0x0f172a,
  dorsalEmissive: 0x0b1324,
  dorsalEmissiveIntensity: 0.25,
  scalePlateColor: 0x1e293b,
  bellyColor: 0x111827,
  crestColor: 0x475569,
  crestEmissiveIntensity: 0.3,
  eyeColor: 0x94a3b8,
  metalness: 0.4,
  roughness: 0.75,
  clearcoat: 0.1,
  opacity: 0.92,
};

export function CustomizationModal({
  walletCrystals,
  selectedSkinId,
  unlockedSkins,
  selectedHatId,
  unlockedHats,
  selectedEffectId,
  unlockedEffects,
  selectedCharacterId,
  unlockedCharacters,
  wordProgress,
  onSelectSkin,
  onBuySkin,
  onSelectHat,
  onBuyHat,
  onSelectEffect,
  onBuyEffect,
  onSelectSecretCharacter,
  onOpenSecretWords,
  onClose,
}: CustomizationModalProps) {
  const { locale, t, formatNumber } = useI18n();
  const isPt = locale === 'pt-BR';
  const [tab, setTab] = useState<CustomTab>('skins');
  const [skinFilter, setSkinFilter] = useState<SkinFilter>('ALL');
  const [inspectedSkinId, setInspectedSkinId] = useState(selectedSkinId);
  const [inspectedHatId, setInspectedHatId] = useState(selectedHatId);
  const [inspectedEffectId, setInspectedEffectId] = useState(selectedEffectId);
  const [inspectedCharId, setInspectedCharId] = useState<string | null>(selectedCharacterId);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredSkins = useMemo(() => {
    if (skinFilter === 'ALL') return BODY_SKIN_CATALOG;
    if (skinFilter === 'NEON_LINE') {
      return BODY_SKIN_CATALOG.filter((s) => s.visual.isNeonLine === true);
    }
    return BODY_SKIN_CATALOG.filter((s) => s.rarity === skinFilter);
  }, [skinFilter]);

  const previewLoadout: ActiveAppearanceLoadout = useMemo(() => {
    const inspectedSecretId =
      tab === 'characters' ? (inspectedCharId ?? SECRET_CHARACTER_CATALOG[0].id) : null;
    const isSecretUnlocked =
      inspectedSecretId !== null && unlockedCharacters.includes(inspectedSecretId);
    const activeSecret =
      tab === 'characters' && isSecretUnlocked ? getSecretCharacterById(inspectedSecretId) : null;
    const skinSpec = getBodySkinById(inspectedSkinId);

    // Locked secret characters render only an enigmatic silhouette without visual spoilers
    if (tab === 'characters' && inspectedSecretId !== null && !isSecretUnlocked) {
      return {
        skinId: 'mystery_silhouette',
        hatId: 'none',
        effectId: 'none',
        characterId: null,
        skinVisual: MYSTERY_SILHOUETTE_VISUAL,
        hat: getHatById('none'),
        effect: getBodyEffectById('none'),
        secretCharacter: null,
      };
    }

    const hatSpec = getHatById(
      tab === 'characters' && activeSecret ? activeSecret.defaultHatId : inspectedHatId,
    );
    const effectSpec = getBodyEffectById(
      tab === 'characters' && activeSecret ? activeSecret.defaultEffectId : inspectedEffectId,
    );

    return {
      skinId: skinSpec.id,
      hatId: hatSpec.id,
      effectId: effectSpec.id,
      characterId: activeSecret?.id ?? null,
      skinVisual: activeSecret ? activeSecret.skinVisual : skinSpec.visual,
      hat: hatSpec,
      effect: effectSpec,
      secretCharacter: activeSecret,
    };
  }, [tab, inspectedSkinId, inspectedHatId, inspectedEffectId, inspectedCharId, unlockedCharacters]);

  const activeDetails = useMemo(() => {
    if (tab === 'skins') {
      const s = getBodySkinById(inspectedSkinId);
      const loc = translateBodySkin(s, locale);
      return {
        name: loc.name,
        description: loc.description,
        rarity: s.rarity,
        price: s.price,
        unlockMethod: s.unlockMethod,
        unlockRequirementText: translateUnlockRequirement(s, locale),
        owned: unlockedSkins.includes(s.id),
        equipped: selectedSkinId === s.id && selectedCharacterId === null,
        wordOnly: false,
      };
    }
    if (tab === 'hats') {
      const h = getHatById(inspectedHatId);
      const loc = translateHat(h, locale);
      return {
        name: loc.name,
        description: loc.description,
        rarity: h.rarity,
        price: h.price,
        unlockMethod: h.unlockMethod,
        unlockRequirementText: translateUnlockRequirement(h, locale),
        owned: unlockedHats.includes(h.id),
        equipped: selectedHatId === h.id,
        wordOnly: false,
      };
    }
    if (tab === 'effects') {
      const e = getBodyEffectById(inspectedEffectId);
      const loc = translateBodyEffect(e, locale);
      return {
        name: loc.name,
        description: loc.description,
        rarity: e.rarity,
        price: e.price,
        unlockMethod: e.unlockMethod,
        unlockRequirementText: translateUnlockRequirement(e, locale),
        owned: unlockedEffects.includes(e.id),
        equipped: selectedEffectId === e.id,
        wordOnly: false,
      };
    }

    const targetChar = getSecretCharacterById(inspectedCharId ?? SECRET_CHARACTER_CATALOG[0].id)!;
    const isOwned = unlockedCharacters.includes(targetChar.id);
    const wp = wordProgress.find((w) => w.character.id === targetChar.id);
    const code = wp?.archiveCode ?? 'SIG-??';
    const loc = translateSecretCharacter(targetChar, isOwned, locale);
    return {
      name: isOwned
        ? `${loc.name} (${targetChar.word})`
        : isPt
          ? `Entidade Oculta ${code}`
          : `Hidden Entity ${code}`,
      description: isOwned
        ? `${loc.title} — ${loc.lore}`
        : isPt
          ? `Identidade, cores e forma 3D permanecem em sigilo até coletar todas as ${targetChar.word.length} runas douradas na pista.`
          : `Identity, colors, and 3D form remain sealed until all ${targetChar.word.length} golden runes are collected on the track.`,
      rarity: targetChar.rarity,
      price: 0,
      unlockMethod: 'SECRET_WORD' as UnlockMethod,
      unlockRequirementText: isPt
        ? `Descoberta secreta (${wp?.collectedCount ?? 0}/${targetChar.word.length} runas)`
        : `Secret discovery (${wp?.collectedCount ?? 0}/${targetChar.word.length} runes)`,
      owned: isOwned,
      equipped: selectedCharacterId === targetChar.id,
      wordOnly: true,
    };
  }, [
    tab,
    locale,
    isPt,
    inspectedSkinId,
    inspectedHatId,
    inspectedEffectId,
    inspectedCharId,
    unlockedSkins,
    selectedSkinId,
    selectedCharacterId,
    unlockedHats,
    selectedHatId,
    unlockedEffects,
    selectedEffectId,
    unlockedCharacters,
    wordProgress,
  ]);

  const handlePrimaryAction = () => {
    if (tab === 'skins') {
      if (unlockedSkins.includes(inspectedSkinId)) {
        onSelectSkin(inspectedSkinId);
        setFeedback(isPt ? 'Skin equipada e combinada!' : 'Skin equipped!');
      } else {
        const res = onBuySkin(inspectedSkinId);
        setFeedback(
          res.ok
            ? isPt
              ? 'Skin desbloqueada e equipada!'
              : 'Skin unlocked and equipped!'
            : res.reason === 'CHALLENGE_LOCKED'
              ? t('custom.unlockByPlaying')
              : t('shop.insufficientCrystals'),
        );
      }
      return;
    }

    if (tab === 'hats') {
      if (unlockedHats.includes(inspectedHatId)) {
        onSelectHat(inspectedHatId);
        setFeedback(isPt ? 'Chapéu equipado na cabeça da serpente!' : 'Headwear equipped!');
      } else {
        const res = onBuyHat(inspectedHatId);
        setFeedback(
          res.ok
            ? isPt
              ? 'Chapéu desbloqueado e equipado!'
              : 'Headwear unlocked and equipped!'
            : res.reason === 'CHALLENGE_LOCKED'
              ? t('custom.unlockByPlaying')
              : t('shop.insufficientCrystals'),
        );
      }
      return;
    }

    if (tab === 'effects') {
      if (unlockedEffects.includes(inspectedEffectId)) {
        onSelectEffect(inspectedEffectId);
        setFeedback(isPt ? 'Adorno corporal equipado!' : 'Body effect equipped!');
      } else {
        const res = onBuyEffect(inspectedEffectId);
        setFeedback(
          res.ok
            ? isPt
              ? 'Adorno desbloqueado e equipado!'
              : 'Body effect unlocked and equipped!'
            : res.reason === 'CHALLENGE_LOCKED'
              ? t('custom.unlockByPlaying')
              : t('shop.insufficientCrystals'),
        );
      }
      return;
    }

    const targetCharId = inspectedCharId ?? SECRET_CHARACTER_CATALOG[0].id;
    if (unlockedCharacters.includes(targetCharId)) {
      onSelectSecretCharacter(targetCharId);
      setFeedback(isPt ? 'Forma secreta equipada!' : 'Secret form equipped!');
    }
  };

  const canPurchaseDirectly =
    !activeDetails.wordOnly &&
    !activeDetails.owned &&
    activeDetails.unlockMethod === 'PURCHASE' &&
    activeDetails.price > 0;

  const filterLabel = (f: SkinFilter): string => {
    if (f === 'ALL') return t('custom.filterAll');
    if (f === 'NEON_LINE') return t('custom.filterNeon');
    return translateRarity(f, locale);
  };

  const inspectedSkinLoc = translateBodySkin(getBodySkinById(inspectedSkinId), locale);
  const inspectedHatLoc = translateHat(getHatById(inspectedHatId), locale);
  const inspectedEffectLoc = translateBodyEffect(getBodyEffectById(inspectedEffectId), locale);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="skins-modal-title"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060b0e]/88"
    >
      <div className="w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl bg-[#0f191e] border border-slate-400/25 p-5 sm:p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-400/15">
          <div>
            <h2
              id="skins-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-slate-50"
            >
              {t('custom.title')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{t('custom.subtitle')}</p>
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

        {/* Category Tabs */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {(
            [
              ['skins', `${t('custom.tabSkins')} (${BODY_SKIN_CATALOG.length})`],
              ['hats', `${t('custom.tabHats')} (${HAT_CATALOG.length - 1})`],
              ['effects', `${t('custom.tabEffects')} (${BODY_EFFECT_CATALOG.length - 1})`],
              ['characters', `${t('custom.tabSecrets')} (${SECRET_CHARACTER_CATALOG.length})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              data-testid={`custom-tab-${key}`}
              onClick={() => {
                setTab(key);
                setFeedback(null);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                tab === key
                  ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                  : 'bg-[#0b1215] border-slate-400/15 text-slate-300 hover:border-slate-400/40'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'skins' && (
          <div
            className="mt-2.5 flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label={t('custom.rarityFilter')}
          >
            {SKIN_FILTER_KEYS.map((filterKey) => (
              <button
                key={filterKey}
                type="button"
                onClick={() => setSkinFilter(filterKey)}
                aria-pressed={skinFilter === filterKey}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer transition-colors ${
                  skinFilter === filterKey
                    ? filterKey === 'NEON_LINE'
                      ? 'bg-sky-500/25 border-sky-400/75 text-sky-200'
                      : 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-[#0b1215] border-slate-400/15 text-slate-400 hover:border-slate-400/40 hover:text-slate-200'
                }`}
              >
                {filterLabel(filterKey)}
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* 3D Preview + Details */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <SnakePreview3D loadout={previewLoadout} />

            <div className="rounded-xl bg-[#0b1215] border border-slate-400/15 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base sm:text-lg font-bold text-slate-50">
                  {activeDetails.name}
                </h3>
                <span
                  className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded border ${RARITY_STYLES[activeDetails.rarity]}`}
                >
                  {translateRarity(activeDetails.rarity, locale)}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                {activeDetails.description}
              </p>

              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="px-2 py-0.5 rounded bg-slate-800/80 border border-slate-600/40 text-slate-300">
                  {translateUnlockMethod(activeDetails.unlockMethod, locale)}
                </span>
                {!activeDetails.owned && (
                  <span className="text-amber-300 font-medium">
                    {activeDetails.unlockRequirementText}
                  </span>
                )}
              </div>

              {tab !== 'characters' && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                  <span>
                    {t('custom.tabSkins')}:{' '}
                    <strong className="text-slate-200">{inspectedSkinLoc.name}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    {t('custom.tabHats')}:{' '}
                    <strong className="text-slate-200">{inspectedHatLoc.name}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    {t('custom.tabEffects')}:{' '}
                    <strong className="text-slate-200">{inspectedEffectLoc.name}</strong>
                  </span>
                </div>
              )}

              {feedback && <p className="mt-2 text-xs font-semibold text-amber-300">{feedback}</p>}

              <div className="mt-3 flex flex-col gap-2">
                {activeDetails.wordOnly && !activeDetails.owned ? (
                  <button
                    type="button"
                    onClick={() => onOpenSecretWords()}
                    className="w-full py-2.5 px-4 min-h-[42px] rounded-xl font-bold text-xs bg-amber-400/20 border border-amber-400/50 text-amber-200 hover:bg-amber-400/30 cursor-pointer"
                  >
                    {isPt
                      ? 'Desbloqueável Apenas por Descoberta Secreta · Ver Runas'
                      : 'Unlocked Only via Secret Discovery · View Runes'}
                  </button>
                ) : !activeDetails.owned && !canPurchaseDirectly ? (
                  <div className="w-full py-2.5 px-4 min-h-[42px] rounded-xl font-semibold text-xs bg-[#122027] border border-cyan-400/35 text-cyan-200 flex items-center justify-center text-center">
                    {t('custom.unlockRequirement')}: {activeDetails.unlockRequirementText}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={
                      activeDetails.equipped ||
                      (canPurchaseDirectly && walletCrystals < activeDetails.price)
                    }
                    onClick={handlePrimaryAction}
                    className={`w-full py-2.5 px-4 min-h-[42px] rounded-xl font-bold text-sm transition-colors ${
                      activeDetails.equipped
                        ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 cursor-default'
                        : activeDetails.owned
                          ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 cursor-pointer'
                          : walletCrystals >= activeDetails.price
                            ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300 cursor-pointer'
                            : 'bg-slate-800 border border-slate-600/40 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {activeDetails.equipped
                      ? t('common.equipped')
                      : activeDetails.owned
                        ? t('common.equip')
                        : t('custom.buySkin', { price: formatNumber(activeDetails.price) })}
                  </button>
                )}

                {selectedCharacterId !== null && tab === 'characters' && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSecretCharacter(null);
                      setFeedback(
                        isPt
                          ? 'Voltou para sua combinação personalizada!'
                          : 'Returned to your custom serpent!',
                      );
                    }}
                    className="w-full py-2 px-3 rounded-lg text-xs font-semibold border border-slate-400/25 text-slate-300 hover:text-white cursor-pointer"
                  >
                    {t('custom.deactivateSecret')}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Grid List */}
          <div className="lg:col-span-7 max-h-[56vh] overflow-y-auto pr-1 grid grid-cols-2 sm:grid-cols-3 gap-2 content-start">
            {tab === 'skins' &&
              filteredSkins.map((skin) => {
                const owned = unlockedSkins.includes(skin.id);
                const equipped = selectedSkinId === skin.id && selectedCharacterId === null;
                const selected = inspectedSkinId === skin.id;
                const loc = translateBodySkin(skin, locale);
                const swatch = `#${skin.visual.dorsalColor.toString(16).padStart(6, '0')}`;
                const crest = `#${skin.visual.crestColor.toString(16).padStart(6, '0')}`;

                return (
                  <button
                    key={skin.id}
                    type="button"
                    onClick={() => {
                      setInspectedSkinId(skin.id);
                      setFeedback(null);
                    }}
                    className={`text-left rounded-xl p-2.5 border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#162830] border-cyan-400/75'
                        : 'bg-[#0b1215] border-slate-400/15 hover:border-slate-400/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-sm border border-white/25 shrink-0"
                        style={{ background: `linear-gradient(135deg, ${swatch} 55%, ${crest} 100%)` }}
                      />
                      <span className="text-xs font-bold text-slate-100 truncate">{loc.name}</span>
                      {skin.visual.isNeonLine && (
                        <span className="ml-auto px-1 py-0.2 rounded bg-sky-500/20 border border-sky-400/50 text-[9px] font-bold text-sky-200 shrink-0">
                          NEON
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[10px]">
                      <span className="text-slate-400">{translateRarity(skin.rarity, locale)}</span>
                      {equipped ? (
                        <span className="font-semibold text-emerald-400">{t('common.equipped')}</span>
                      ) : owned ? (
                        <span className="text-slate-300">{t('common.owned')}</span>
                      ) : skin.unlockMethod === 'PURCHASE' ? (
                        <span className="font-mono-num font-bold text-cyan-300">{skin.price}</span>
                      ) : (
                        <span className="text-amber-300 font-semibold">
                          {isPt ? 'Desafio' : 'Challenge'}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}

            {tab === 'hats' &&
              HAT_CATALOG.map((hat) => {
                const owned = unlockedHats.includes(hat.id);
                const equipped = selectedHatId === hat.id;
                const selected = inspectedHatId === hat.id;
                const loc = translateHat(hat, locale);
                const c1 = `#${hat.primaryColor.toString(16).padStart(6, '0')}`;
                const c2 = `#${hat.accentColor.toString(16).padStart(6, '0')}`;

                return (
                  <button
                    key={hat.id}
                    type="button"
                    onClick={() => {
                      setInspectedHatId(hat.id);
                      setFeedback(null);
                    }}
                    className={`text-left rounded-xl p-2.5 border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#162830] border-cyan-400/75'
                        : 'bg-[#0b1215] border-slate-400/15 hover:border-slate-400/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-4 h-4 rounded-full border border-white/25 shrink-0"
                        style={{ background: `linear-gradient(135deg, ${c1} 50%, ${c2} 100%)` }}
                      />
                      <span className="text-xs font-bold text-slate-100 truncate">{loc.name}</span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[10px]">
                      <span className="text-slate-400">{translateRarity(hat.rarity, locale)}</span>
                      {equipped ? (
                        <span className="font-semibold text-emerald-400">{t('common.equipped')}</span>
                      ) : owned ? (
                        <span className="text-slate-300">{t('common.owned')}</span>
                      ) : hat.unlockMethod === 'PURCHASE' ? (
                        <span className="font-mono-num font-bold text-cyan-300">{hat.price}</span>
                      ) : (
                        <span className="text-amber-300 font-semibold">
                          {isPt ? 'Desafio' : 'Challenge'}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}

            {tab === 'effects' &&
              BODY_EFFECT_CATALOG.map((eff) => {
                const owned = unlockedEffects.includes(eff.id);
                const equipped = selectedEffectId === eff.id;
                const selected = inspectedEffectId === eff.id;
                const loc = translateBodyEffect(eff, locale);
                const hex = `#${eff.colorNum.toString(16).padStart(6, '0')}`;

                return (
                  <button
                    key={eff.id}
                    type="button"
                    onClick={() => {
                      setInspectedEffectId(eff.id);
                      setFeedback(null);
                    }}
                    className={`text-left rounded-xl p-2.5 border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#162830] border-cyan-400/75'
                        : 'bg-[#0b1215] border-slate-400/15 hover:border-slate-400/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3.5 h-3.5 rounded-xs border border-white/25 shrink-0"
                        style={{ backgroundColor: hex }}
                      />
                      <span className="text-xs font-bold text-slate-100 truncate">{loc.name}</span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[10px]">
                      <span className="text-slate-400">{translateRarity(eff.rarity, locale)}</span>
                      {equipped ? (
                        <span className="font-semibold text-emerald-400">{t('common.equipped')}</span>
                      ) : owned ? (
                        <span className="text-slate-300">{t('common.owned')}</span>
                      ) : eff.unlockMethod === 'PURCHASE' ? (
                        <span className="font-mono-num font-bold text-cyan-300">{eff.price}</span>
                      ) : (
                        <span className="text-amber-300 font-semibold">
                          {isPt ? 'Desafio' : 'Challenge'}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}

            {tab === 'characters' &&
              SECRET_CHARACTER_CATALOG.map((char, idx) => {
                const owned = unlockedCharacters.includes(char.id);
                const equipped = selectedCharacterId === char.id;
                const selected = (inspectedCharId ?? SECRET_CHARACTER_CATALOG[0].id) === char.id;
                const loc = translateSecretCharacter(char, owned, locale);
                const swatch = `#${char.skinVisual.dorsalColor.toString(16).padStart(6, '0')}`;
                const code = `SIG-${String(idx + 1).padStart(2, '0')}`;

                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => {
                      setInspectedCharId(char.id);
                      setFeedback(null);
                    }}
                    className={`text-left rounded-xl p-2.5 border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#162830] border-amber-400/75'
                        : 'bg-[#0b1215] border-slate-400/15 hover:border-slate-400/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {owned ? (
                        <span
                          className="w-4 h-4 rounded-sm border border-white/25 shrink-0"
                          style={{ backgroundColor: swatch }}
                        />
                      ) : (
                        <span className="w-4 h-4 rounded-sm border border-slate-600/60 bg-[#070d10] flex items-center justify-center text-[9px] font-bold text-slate-400 shrink-0">
                          ?
                        </span>
                      )}
                      <span className="text-xs font-bold text-slate-100 truncate">
                        {owned ? loc.name : isPt ? `Oculto ${code}` : `Hidden ${code}`}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[10px]">
                      <span className="text-amber-300 font-semibold tracking-wider">
                        {owned
                          ? char.word
                          : isPt
                            ? `${char.word.length} runas`
                            : `${char.word.length} runes`}
                      </span>
                      {equipped ? (
                        <span className="font-semibold text-emerald-400">{t('common.equipped')}</span>
                      ) : owned ? (
                        <span className="text-emerald-300">{t('common.unlocked')}</span>
                      ) : (
                        <span className="text-slate-400">{t('secrets.unrevealedStatus')}</span>
                      )}
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      </div>
    </div>
  );
}
