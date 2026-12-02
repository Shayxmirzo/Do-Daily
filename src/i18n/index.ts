import { ar } from './locales/ar'
import { ja, ko, zh } from './locales/cjk'
import { en } from './locales/en'
import { de, es, fr, pt } from './locales/european'
import { ru } from './locales/ru'
import { uz } from './locales/uz'
import {
  SUPPORTED_LANGUAGES,
  type AppLanguage,
  type LanguageOption,
  type TranslationSchema,
} from './types'

export { SUPPORTED_LANGUAGES }
export type { AppLanguage, LanguageOption, TranslationSchema }

export const TRANSLATIONS: Record<AppLanguage, TranslationSchema> = {
  ru,
  en,
  uz,
  ar,
  fr,
  de,
  es,
  pt,
  zh,
  ja,
  ko,
}

export function isAppLanguage(value: unknown): value is AppLanguage {
  return typeof value === 'string' && value in TRANSLATIONS
}

export function getLanguageOption(lang: AppLanguage): LanguageOption {
  return (
    SUPPORTED_LANGUAGES.find((item) => item.code === lang) ??
    SUPPORTED_LANGUAGES[0]
  )
}

export function formatTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  )
}

/**
 * Formats a localized day count (e.g. "5 дней", "5 days", "5 kun", "5 日").
 */
export function formatLocalizedDaysCount(
  count: number,
  lang: AppLanguage,
): string {
  const abs = Math.abs(count)
  if (lang === 'ru') {
    const mod10 = abs % 10
    const mod100 = abs % 100
    if (mod10 === 1 && mod100 !== 11) return `${count} день`
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
      return `${count} дня`
    }
    return `${count} дней`
  }

  switch (lang) {
    case 'en':
      return abs === 1 ? `${count} day` : `${count} days`
    case 'uz':
      return `${count} kun`
    case 'ar':
      if (abs === 1) return 'يوم واحد'
      if (abs === 2) return 'يومان'
      if (abs >= 3 && abs <= 10) return `${count} أيام`
      return `${count} يوماً`
    case 'fr':
      return abs <= 1 ? `${count} jour` : `${count} jours`
    case 'de':
      return abs === 1 ? `${count} Tag` : `${count} Tage`
    case 'es':
      return abs === 1 ? `${count} día` : `${count} días`
    case 'pt':
      return abs === 1 ? `${count} dia` : `${count} dias`
    case 'zh':
      return `${count} 天`
    case 'ja':
      return `${count} 日`
    case 'ko':
      return `${count}일`
  }
}

