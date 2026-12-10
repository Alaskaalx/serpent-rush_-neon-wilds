import type { SkinRarity } from '../config/economyConfig';
import { useI18n } from '../i18n';
import { translateRarity, translateSecretCharacter } from '../i18n/catalogTranslations';
import type { WordProgressSnapshot } from '../progression/WordCollectionManager';

interface SecretWordsModalProps {
  wordProgress: readonly WordProgressSnapshot[];
  unlockedCharacters: readonly string[];
  selectedCharacterId: string | null;
  activeObjectiveSnakeId: string | null;
  onSelectCharacter: (characterId: string | null) => boolean;
  onSelectActiveObjective: (characterId: string) => boolean;
  onClose: () => void;
}

const RARITY_BADGE: Record<SkinRarity, string> = {
  COMUM: 'text-emerald-300 border-emerald-400/30 bg-emerald-500/10',
  INCOMUM: 'text-lime-300 border-lime-400/30 bg-lime-500/10',
  RARA: 'text-cyan-300 border-cyan-400/30 bg-cyan-500/10',
  EPICA: 'text-purple-300 border-purple-400/30 bg-purple-500/10',
  LENDARIA: 'text-amber-300 border-amber-400/40 bg-amber-500/15',
  MITICA: 'text-rose-300 border-rose-400/45 bg-rose-500/15',
  ESPECIAL: 'text-sky-300 border-sky-400/45 bg-sky-500/15',
  SECRETA: 'text-amber-200 border-amber-300/60 bg-amber-500/20',
};

export function SecretWordsModal({
  wordProgress,
  unlockedCharacters,
  selectedCharacterId,
  activeObjectiveSnakeId,
  onSelectCharacter,
  onSelectActiveObjective,
  onClose,
}: SecretWordsModalProps) {
  const { locale, t } = useI18n();
  const isPt = locale === 'pt-BR';
  const unlockedCount = unlockedCharacters.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="secret-words-title"
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060b0e]/88"
    >
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0f191e] border border-slate-400/25 p-5 sm:p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-400/15">
          <div>
            <h2
              id="secret-words-title"
              className="font-display text-xl sm:text-2xl font-bold text-slate-50"
            >
              {t('secrets.title')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {t('secrets.subtitle')} ({t('secrets.discoveredCount', { unlocked: unlockedCount, total: wordProgress.length })}). {t('secrets.secrecyNote')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 min-h-[38px] rounded-lg border border-slate-400/25 bg-[#16242b] text-xs font-semibold text-slate-200 hover:border-slate-300 cursor-pointer"
          >
            {t('common.close')}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          {wordProgress.map((item, index) => {
            const char = item.character;
            const isUnlocked = unlockedCharacters.includes(char.id) || item.completed;
            const isEquipped = selectedCharacterId === char.id;
            const isActiveTarget =
              !isUnlocked && (item.isActiveObjective || activeObjectiveSnakeId === char.id);
            const isHidden = !isUnlocked && item.isIdentityHidden;
            const loc = translateSecretCharacter(char, isUnlocked, locale);
            const swatch = `#${char.skinVisual.dorsalColor.toString(16).padStart(6, '0')}`;
            const crest = `#${char.skinVisual.crestColor.toString(16).padStart(6, '0')}`;

            return (
              <div
                key={char.id}
                data-active-objective={isActiveTarget ? 'true' : 'false'}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  isEquipped
                    ? 'bg-emerald-950/30 border-emerald-400/50'
                    : isActiveTarget
                      ? 'bg-cyan-950/25 border-cyan-400/55'
                      : isUnlocked
                        ? 'bg-[#122128] border-amber-400/35'
                        : 'bg-[#0b1215] border-slate-400/15'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {isHidden ? (
                        <span className="w-6 h-6 rounded-md border border-slate-500/40 bg-[#070d10] flex items-center justify-center font-display text-xs font-bold text-slate-400 shrink-0">
                          ?
                        </span>
                      ) : (
                        <span
                          className="w-6 h-6 rounded-md border border-white/25 shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${swatch} 50%, ${crest} 100%)`,
                          }}
                        />
                      )}
                      <div>
                        <h3 className="font-display text-sm font-bold text-slate-50">
                          {isHidden
                            ? t('secrets.unrevealedTitle', { index: index + 1 })
                            : loc.name}
                        </h3>
                        <p className="text-[11px] text-amber-300 font-medium">
                          {isHidden ? t('secrets.unrevealedStatus') : loc.title}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {isActiveTarget && (
                        <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded border text-cyan-200 border-cyan-400/50 bg-cyan-500/15">
                          {isPt ? 'Objetivo Ativo' : 'Active Target'}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded border ${RARITY_BADGE[char.rarity]}`}
                      >
                        {translateRarity(char.rarity, locale)}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    {isHidden ? t('secrets.unrevealedDesc') : loc.lore}
                  </p>

                  {/* Masked Rune Slots (zero spoilers before collection) */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {item.maskedSlots.map((revealedLetter, idx) => {
                      const found = revealedLetter !== null;
                      return (
                        <span
                          key={`${char.id}_l_${idx}`}
                          className={`w-7 h-8 rounded-md border flex items-center justify-center font-display font-bold text-xs ${
                            found
                              ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                              : 'bg-[#091014] border-slate-600/40 text-slate-500'
                          }`}
                        >
                          {revealedLetter ?? '?'}
                        </span>
                      );
                    })}
                    <span className="ml-auto font-mono-num text-[11px] text-slate-400">
                      {item.collectedCount}/{item.totalLetters}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-400/10 flex flex-wrap items-center justify-between gap-2">
                  {isUnlocked && item.revealedWord ? (
                    <span className="text-[11px] text-slate-400">
                      {isPt ? 'Código:' : 'Code:'}{' '}
                      <strong className="text-emerald-300 tracking-wider">{item.revealedWord}</strong>
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      {item.archiveCode} ·{' '}
                      <span className="text-amber-300/80">
                        {isPt ? 'Recompensa oculta' : 'Hidden reward'}
                      </span>
                    </span>
                  )}

                  {isUnlocked ? (
                    <button
                      type="button"
                      disabled={isEquipped}
                      onClick={() => onSelectCharacter(char.id)}
                      className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-bold transition-colors ${
                        isEquipped
                          ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 cursor-default'
                          : 'bg-amber-400 text-slate-950 hover:bg-amber-300 cursor-pointer'
                      }`}
                    >
                      {isEquipped ? t('secrets.equippedForm') : t('secrets.equipForm')}
                    </button>
                  ) : isActiveTarget ? (
                    <span className="px-2.5 py-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 text-[11px] font-bold text-cyan-200">
                      {isPt ? 'Rastreando na pista' : 'Tracking on track'}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectActiveObjective(char.id)}
                      className="px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-bold bg-[#162730] border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/20 hover:border-cyan-300 transition-colors cursor-pointer"
                    >
                      {isPt ? 'Definir Objetivo' : 'Set as Target'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
