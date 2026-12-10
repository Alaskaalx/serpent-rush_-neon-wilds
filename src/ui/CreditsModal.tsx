import { useEffect } from 'react';
import { PUBLIC_LEGAL_DOCS, type PublicLegalDocId } from './LegalModal';
import { useI18n } from '../i18n';

interface CreditsModalProps {
  onOpenLegalDoc?: (docId: PublicLegalDocId) => void;
  onClose: () => void;
}

const TESTERS: readonly string[] = [
  'Paloma <3',
  'Piruleta',
  'Darking',
  'Diego E',
  'Geminis',
  'Leonardo Leal',
  'Beda Beda',
  'Molina',
  'Manu',
];

export function CreditsModal({ onOpenLegalDoc, onClose }: CreditsModalProps) {
  const { t } = useI18n();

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="credits-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#060b0e]/85"
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0f191e] border border-slate-400/25 p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-400/15">
          <div>
            <h2 id="credits-modal-title" className="font-display text-xl sm:text-2xl font-bold text-slate-50">
              {t('credits.title')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Serpent Rush: Neon Wilds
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

        <div className="mt-5 space-y-5">
          {/* Playtesters */}
          <section className="rounded-xl bg-[#0b1215] border border-emerald-400/25 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              {t('credits.testersHeading')}
            </h3>
            <ul className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
              {TESTERS.map((name) => (
                <li
                  key={name}
                  className="rounded-lg bg-[#16242b] border border-slate-400/15 px-3 py-2 text-xs font-semibold text-slate-100 text-center"
                >
                  {name}
                </li>
              ))}
            </ul>
          </section>

          {/* Soundtrack Composer */}
          <section className="rounded-xl bg-[#0b1215] border border-amber-400/25 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                {t('credits.composerHeading')}
              </h3>
              <p className="mt-1 font-display text-base font-bold text-slate-50">
                Beda Beda
              </p>
            </div>
            <a
              href="https://soundcloud.com/beda-beda1"
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('credits.soundCloudAria')}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#16242b] border border-amber-400/40 text-xs font-semibold text-amber-200 hover:bg-amber-500/15 hover:border-amber-300 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current shrink-0" aria-hidden="true">
                <path d="M11.56 8.87V17h8.76c1.5 0 2.68-1.15 2.68-2.62 0-1.41-1.08-2.56-2.46-2.61A4.37 4.37 0 0 0 16.2 8a4.32 4.32 0 0 0-4.64.87ZM9.74 9.5V17h1V9.22a5.5 5.5 0 0 0-1 .28ZM7.93 11.18V17h1v-6.24a3.8 3.8 0 0 0-1 .42ZM6.12 11.42V17h1v-5.73a3.1 3.1 0 0 0-1 .15ZM4.3 12.16V17h1v-5.11a2.8 2.8 0 0 0-1 .27ZM2.5 13.78v2.66c0 .31.25.56.56.56h.44v-3.78c-.56.08-1 .31-1 .56ZM1 14.8v.8c0 .5.4.9.9.9h.1v-2.6c-.56.11-1 .48-1 .9Z" />
              </svg>
              <span>SoundCloud · Beda Beda</span>
            </a>
          </section>

          {/* Developer */}
          <section className="rounded-xl bg-[#0b1215] border border-cyan-400/25 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                {t('credits.developerHeading')}
              </h3>
              <p className="mt-1 font-display text-base font-bold text-slate-50">
                AlaskaLx
              </p>
            </div>
            <a
              href="https://github.com/Alaskaalx"
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('credits.gitHubAria')}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-xl bg-[#16242b] border border-cyan-400/40 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/15 hover:border-cyan-300 transition-colors"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current shrink-0" aria-hidden="true">
                <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.18-3.37-1.18-.45-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03a9.58 9.58 0 0 1 5 0c1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.85-2.34 4.7-4.57 4.95.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
              </svg>
              <span>GitHub · AlaskaLx</span>
            </a>
          </section>

          {/* Legal & Rights */}
          <section className="rounded-xl bg-[#0b1215] border border-slate-400/25 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                {t('credits.legalHeading')}
              </h3>
              <span className="text-[11px] text-slate-400">v1.0 · 2026</span>
            </div>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PUBLIC_LEGAL_DOCS.map((doc) => {
                const docTitle = t(`legal.doc.${doc.id}.title`);
                return onOpenLegalDoc ? (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => onOpenLegalDoc(doc.id)}
                    className="rounded-lg bg-[#16242b] border border-slate-400/20 px-3 py-2.5 min-h-[40px] text-left text-xs font-semibold text-slate-100 hover:border-emerald-400/60 hover:text-emerald-200 transition-colors cursor-pointer"
                  >
                    {docTitle}
                  </button>
                ) : (
                  <a
                    key={doc.id}
                    href={doc.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-[#16242b] border border-slate-400/20 px-3 py-2.5 min-h-[40px] text-left text-xs font-semibold text-slate-100 hover:border-emerald-400/60 hover:text-emerald-200 transition-colors"
                  >
                    {docTitle}
                  </a>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
