import { EN, PT } from './messages'

export type Locale = 'es' | 'en' | 'pt'

export interface LocaleDefinition {
  id: Locale
  /** Nombre en su propio idioma. */
  label: string
  /** Código corto para la interfaz. */
  short: string
  /** Etiqueta BCP 47 para Intl. */
  intl: string
}

export const LOCALES: LocaleDefinition[] = [
  { id: 'es', label: 'Español', short: 'ES', intl: 'es-ES' },
  { id: 'en', label: 'English', short: 'EN', intl: 'en-US' },
  { id: 'pt', label: 'Português', short: 'PT', intl: 'pt-BR' },
]

const STORAGE_KEY = 'musiccheck.locale'
// El primer arranque comienza en inglés; el onboarding permite elegir otro
// idioma y lo persiste como idioma base del estudio.
const FALLBACK: Locale = 'en'

const MESSAGES: Record<Exclude<Locale, 'es'>, Record<string, string>> = { en: EN, pt: PT }

let currentLocale: Locale = FALLBACK

function isLocale(value: string | null): value is Locale {
  return LOCALES.some((locale) => locale.id === value)
}

export function getStoredLocale(): Locale {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return isLocale(stored) ? stored : FALLBACK
  } catch {
    return FALLBACK
  }
}

export function saveLocale(locale: Locale): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    // El idioma sigue aplicado en memoria aunque el almacenamiento no esté disponible.
  }
}

export function getLocale(): Locale {
  return currentLocale
}

export function setCurrentLocale(locale: Locale): void {
  currentLocale = locale
}

export function getIntlLocale(locale: Locale = currentLocale): string {
  return LOCALES.find((candidate) => candidate.id === locale)?.intl ?? LOCALES[0].intl
}

export function translate(
  locale: Locale,
  key: string,
  values?: Record<string, string | number>,
): string {
  const template = (locale !== 'es' ? MESSAGES[locale][key] : undefined) ?? key
  if (!values) return template

  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = values[name]
    return value === undefined ? match : String(value)
  })
}

/** Aplica el idioma guardado antes del primer render. */
export function initI18n(): void {
  const locale = getStoredLocale()
  currentLocale = locale
  document.documentElement.lang = getIntlLocale(locale)
}
