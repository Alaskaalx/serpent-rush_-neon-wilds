import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';

export type PublicLegalDocId = 'terms' | 'privacy' | 'copyright' | 'credits';

export interface PublicLegalDocEntry {
  readonly id: PublicLegalDocId;
  readonly title: string;
  readonly shortTitle: string;
  readonly href: string;
  readonly version: string;
  readonly updatedAt: string;
  readonly summary: string;
}

export const PUBLIC_LEGAL_DOCS: readonly PublicLegalDocEntry[] = [
  {
    id: 'terms',
    title: 'Terms of Use',
    shortTitle: 'Terms',
    href: './legal/termos-de-uso.html',
    version: '1.0',
    updatedAt: '2026-11-19',
    summary: 'Game license, fair conduct, intellectual property, and responsibilities.',
  },
  {
    id: 'privacy',
    title: 'Privacy Policy',
    shortTitle: 'Privacy',
    href: './legal/politica-de-privacidade.html',
    version: '1.0',
    updatedAt: '2026-11-19',
    summary: 'Transparency on CrazyGames Data SDK, local storage, ads, and player data rights.',
  },
  {
    id: 'copyright',
    title: 'Copyright Notice',
    shortTitle: 'Copyright',
    href: './legal/aviso-de-direitos-autorais.html',
    version: '1.0',
    updatedAt: '2026-11-19',
    summary: 'Ownership of original code, 3D procedural art, licensed soundtrack, and open-source libraries.',
  },
  {
    id: 'credits',
    title: 'Credits & Licenses',
    shortTitle: 'Credits & Licenses',
    href: './legal/creditos-e-licencas.html',
    version: '1.0',
    updatedAt: '2026-11-19',
    summary: 'Creator, soundtrack composer, playtesters, and third-party library licenses.',
  },
];

interface LegalModalProps {
  initialDocId?: PublicLegalDocId;
  onOpenCredits?: () => void;
  onResetProgress?: () => void;
  onClose: () => void;
}

export function LegalModal({
  initialDocId = 'terms',
  onOpenCredits,
  onResetProgress,
  onClose,
}: LegalModalProps) {
  const { t } = useI18n();
  const [selectedId, setSelectedId] = useState<PublicLegalDocId>(initialDocId);
  const [resetArmed, setResetArmed] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  useEffect(() => {
    setSelectedId(initialDocId);
    setResetArmed(false);
    setResetDone(false);
  }, [initialDocId]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const activeDoc =
    PUBLIC_LEGAL_DOCS.find((doc) => doc.id === selectedId) ?? PUBLIC_LEGAL_DOCS[0];
  const activeTitle = t(`legal.doc.${activeDoc.id}.title`);
  const activeSummary = t(`legal.doc.${activeDoc.id}.summary`);

  const handleResetClick = () => {
    if (!onResetProgress) return;
    if (!resetArmed) {
      setResetArmed(true);
      setResetDone(false);
      return;
    }
    onResetProgress();
    setResetArmed(false);
    setResetDone(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      data-testid="legal-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 bg-[#060b0e]/88"
    >
      <div className="w-full max-w-4xl h-[88vh] flex flex-col rounded-2xl bg-[#0f191e] border border-slate-400/25 p-4 sm:p-5 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-400/15 shrink-0">
          <div>
            <h2
              id="legal-modal-title"
              className="font-display text-xl sm:text-2xl font-bold text-slate-50"
            >
              {t('legal.title')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {t('legal.publicDocsMeta', {
                version: activeDoc.version,
                date: activeDoc.updatedAt,
              })}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {onOpenCredits && (
              <button
                type="button"
                onClick={onOpenCredits}
                className="px-3 py-2 min-h-[38px] rounded-lg border border-cyan-400/35 bg-[#16242b] text-xs font-semibold text-cyan-200 hover:border-cyan-300 cursor-pointer"
              >
                {t('legal.viewCredits')}
              </button>
            )}
            <a
              href={activeDoc.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center px-3 py-2 min-h-[38px] rounded-lg border border-emerald-400/35 bg-[#16242b] text-xs font-semibold text-emerald-200 hover:border-emerald-300"
            >
              {t('legal.openNewTab')}
            </a>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 min-h-[38px] rounded-lg border border-slate-400/25 bg-[#16242b] text-xs font-semibold text-slate-200 hover:border-slate-300 cursor-pointer"
            >
              {t('common.close')}
            </button>
          </div>
        </div>

        {/* Public Document Tabs */}
        <div
          role="tablist"
          aria-label={t('legal.docsAria')}
          className="mt-3 flex flex-wrap gap-1.5 shrink-0"
        >
          {PUBLIC_LEGAL_DOCS.map((doc) => {
            const active = doc.id === activeDoc.id;
            return (
              <button
                key={doc.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`legal-tab-${doc.id}`}
                onClick={() => {
                  setSelectedId(doc.id);
                  setResetArmed(false);
                }}
                className={`px-3 py-2 min-h-[38px] rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                    : 'bg-[#0b1215] border-slate-400/20 text-slate-300 hover:border-slate-300/50 hover:text-slate-100'
                }`}
              >
                {t(`legal.doc.${doc.id}.short`)}
              </button>
            );
          })}
        </div>

        <p className="mt-2 text-xs text-slate-400 shrink-0">{activeSummary}</p>

        {/* Privacy & Data SDK Controls Summary */}
        {activeDoc.id === 'privacy' && (
          <div className="mt-2.5 rounded-xl bg-[#0b1215] border border-cyan-400/20 p-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="min-w-0 flex-1 space-y-1">
              <div className="text-xs font-bold text-cyan-200">{t('legal.privacyHeading')}</div>
              <p className="text-[11px] text-slate-300 leading-relaxed">{t('legal.privacyP1')}</p>
            </div>
            {onResetProgress && (
              <div className="flex flex-col items-end gap-1 shrink-0">
                <button
                  type="button"
                  data-testid="reset-save-data-btn"
                  onClick={handleResetClick}
                  className={`px-3 py-2 min-h-[36px] rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                    resetArmed
                      ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                      : 'bg-[#16242b] border-rose-400/35 text-rose-300 hover:border-rose-400'
                  }`}
                >
                  {resetArmed ? t('legal.resetDataConfirm') : t('legal.resetDataButton')}
                </button>
                {resetDone && (
                  <span className="text-[10px] font-semibold text-emerald-300">
                    {t('legal.resetDataDone')}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Document Reader */}
        <div className="mt-3 flex-1 min-h-0 rounded-xl overflow-hidden border border-slate-400/20 bg-[#081014]">
          <iframe
            key={activeDoc.id}
            src={activeDoc.href}
            title={activeTitle}
            className="w-full h-full border-0 bg-[#081014]"
          />
        </div>
      </div>
    </div>
  );
}
