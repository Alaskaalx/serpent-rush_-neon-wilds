import { useSyncExternalStore } from 'react';
import { EN_MESSAGES, type TranslationDictionary, type TranslationKey } from './locales/en';
import { PT_BR_MESSAGES } from './locales/pt-BR';
import {
  DEFAULT_LOCALE,
  isValidLocaleId,
  LOCALE_INTL_TAGS,
  LOCALE_NATIVE_NAMES,
  SUPPORTED_LOCALES,
  type LocaleId,
  type TranslationParams,
} from './types';

export * from './types';
export type { TranslationDictionary, TranslationKey };

const DICTIONARIES: Record<LocaleId, Record<string, string>> = {
  en: EN_MESSAGES,
  'pt-BR': PT_BR_MESSAGES,
};

function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, token: string) => {
    const value = params[token];
    return value === undefined || value === null ? match : String(value);
  });
}

function humanizeFallbackKey(key: string): string {
  const leaf = key.split('.').pop() ?? key;
  const spaced = leaf
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim();
  if (!spaced) return 'Text';
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

type LocaleListener = (locale: LocaleId) => void;

export class I18nManager {
  private locale: LocaleId = DEFAULT_LOCALE;
  private readonly listeners = new Set<LocaleListener>();

  constructor(initialLocale: LocaleId = DEFAULT_LOCALE) {
    this.locale = isValidLocaleId(initialLocale) ? initialLocale : DEFAULT_LOCALE;
    this.syncDocumentLang();
  }

  getLocale(): LocaleId {
    return this.locale;
  }

  setLocale(next: string | null | undefined): LocaleId {
    const resolved: LocaleId = isValidLocaleId(next) ? next : DEFAULT_LOCALE;
    if (resolved === this.locale) {
      this.syncDocumentLang();
      return this.locale;
    }
    this.locale = resolved;
    this.syncDocumentLang();
    for (const listener of this.listeners) {
      try {
        listener(this.locale);
      } catch (err) {
        console.warn('[i18n] Locale subscriber callback failed.', err);
      }
    }
    return this.locale;
  }

  subscribe(listener: LocaleListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  hasKey(locale: LocaleId, key: string): boolean {
    const dict = DICTIONARIES[locale];
    return Boolean(dict && Object.prototype.hasOwnProperty.call(dict, key) && dict[key].length > 0);
  }

  t(key: TranslationKey | string, params?: TranslationParams, explicitLocale?: LocaleId): string {
    const targetLocale = explicitLocale && isValidLocaleId(explicitLocale) ? explicitLocale : this.locale;
    const primaryDict = DICTIONARIES[targetLocale];
    const fallbackDict = DICTIONARIES[DEFAULT_LOCALE];

    const raw =
      (primaryDict && Object.prototype.hasOwnProperty.call(primaryDict, key) ? primaryDict[key] : undefined) ??
      (fallbackDict && Object.prototype.hasOwnProperty.call(fallbackDict, key) ? fallbackDict[key] : undefined);

    if (typeof raw === 'string' && raw.length > 0) {
      return interpolate(raw, params);
    }

    return humanizeFallbackKey(key);
  }

  formatNumber(value: number, explicitLocale?: LocaleId): string {
    const loc = explicitLocale ?? this.locale;
    const safe = Number.isFinite(value) ? value : 0;
    try {
      return new Intl.NumberFormat(LOCALE_INTL_TAGS[loc]).format(safe);
    } catch (err) {
      console.warn('[i18n] Intl.NumberFormat fallback triggered.', err);
      return String(safe);
    }
  }

  formatDateShort(timestampMs: number, explicitLocale?: LocaleId): string {
    const loc = explicitLocale ?? this.locale;
    const safe = Number.isFinite(timestampMs) && timestampMs > 0 ? timestampMs : Date.now();
    try {
      return new Intl.DateTimeFormat(LOCALE_INTL_TAGS[loc], {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit',
      }).format(new Date(safe));
    } catch (err) {
      console.warn('[i18n] Intl.DateTimeFormat fallback triggered.', err);
      return new Date(safe).toISOString().slice(0, 10);
    }
  }

  formatDurationClock(totalSeconds: number): string {
    const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
    const hours = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    if (hours > 0) {
      return `${hours}h ${String(mins).padStart(2, '0')}m`;
    }
    return `${mins}m ${String(secs).padStart(2, '0')}s`;
  }

  getKeyCount(locale: LocaleId = DEFAULT_LOCALE): number {
    return Object.keys(DICTIONARIES[locale]).length;
  }

  getMissingKeys(locale: LocaleId): string[] {
    const baseKeys = Object.keys(DICTIONARIES[DEFAULT_LOCALE]);
    const target = DICTIONARIES[locale];
    return baseKeys.filter((k) => !target || typeof target[k] !== 'string' || target[k].trim().length === 0);
  }

  private syncDocumentLang(): void {
    try {
      if (typeof document !== 'undefined' && document.documentElement) {
        document.documentElement.lang = this.locale;
      }
    } catch (err) {
      console.warn('[i18n] Failed to update documentElement.lang.', err);
    }
  }
}

export const i18n = new I18nManager(DEFAULT_LOCALE);

export function useI18n() {
  const locale = useSyncExternalStore(
    (onStoreChange) => i18n.subscribe(() => onStoreChange()),
    () => i18n.getLocale(),
    () => DEFAULT_LOCALE,
  );

  return {
    locale,
    supportedLocales: SUPPORTED_LOCALES,
    localeNativeNames: LOCALE_NATIVE_NAMES,
    t: (key: TranslationKey | string, params?: TranslationParams) => i18n.t(key, params, locale),
    formatNumber: (value: number) => i18n.formatNumber(value, locale),
    formatDateShort: (timestampMs: number) => i18n.formatDateShort(timestampMs, locale),
    formatDurationClock: (seconds: number) => i18n.formatDurationClock(seconds),
  };
}
