import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  getIntlLocale,
  getStoredLocale,
  LOCALES,
  saveLocale,
  setCurrentLocale,
  translate,
  type Locale,
} from './core'

export {
  getIntlLocale,
  getLocale,
  getStoredLocale,
  initI18n,
  LOCALES,
  translate,
  type Locale,
  type LocaleDefinition,
} from './core'

export type Translate = (key: string, values?: Record<string, string | number>) => string

interface I18nContextValue {
  locale: Locale
  setLocale: (locale: Locale) => void
  t: Translate
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(getStoredLocale)

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next)
    setCurrentLocale(next)
    saveLocale(next)
    // Notifica al Main Process para actualizar el menú de la bandeja.
    window.musiccheck.setLocale(next).catch(() => {
      // La bandeja es opcional; un fallo no debe afectar a la UI.
    })
  }, [])

  useEffect(() => {
    setCurrentLocale(locale)
    document.documentElement.lang = getIntlLocale(locale)
  }, [locale])

  useEffect(() => {
    return window.musiccheck.onLocaleChanged((next) => {
      setLocaleState(next)
      setCurrentLocale(next)
      saveLocale(next)
    })
  }, [])

  const t = useCallback<Translate>(
    (key, values) => translate(locale, key, values),
    [locale],
  )

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext)
  if (!context) throw new Error('useI18n debe usarse dentro de I18nProvider')
  return context
}

export { LOCALES as SUPPORTED_LOCALES }
