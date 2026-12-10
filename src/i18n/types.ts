export type LocaleId = 'en' | 'pt-BR';

export const DEFAULT_LOCALE: LocaleId = 'en';

export const SUPPORTED_LOCALES: readonly LocaleId[] = ['en', 'pt-BR'] as const;

export const LOCALE_NATIVE_NAMES: Record<LocaleId, string> = {
  en: 'English',
  'pt-BR': 'Português (Brasil)',
};

export const LOCALE_INTL_TAGS: Record<LocaleId, string> = {
  en: 'en-US',
  'pt-BR': 'pt-BR',
};

export function isValidLocaleId(value: unknown): value is LocaleId {
  return value === 'en' || value === 'pt-BR';
}

export type TranslationParams = Record<string, string | number | undefined>;
