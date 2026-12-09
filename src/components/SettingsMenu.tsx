import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  Check,
  ChevronDown,
  Globe2,
  Info,
  Minus,
  Palette,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Waves,
} from 'lucide-react'
import {
  applyAppearance,
  EFFECTS,
  getStoredEffects,
  getStoredTheme,
  saveAppearance,
  THEMES,
  type EffectsId,
  type ThemeId,
} from '@/lib/theme'
import { LOCALES, useI18n } from '@/i18n'
import { useLibrary } from '@/state/LibraryContext'
import { Equalizer } from '@/components/Equalizer'
import { getStoredRhythmEnabled, saveRhythmEnabled } from '@/lib/rhythm'

const EFFECT_ICONS: Record<EffectsId, typeof Minus> = {
  none: Minus,
  breath: Waves,
  rainbow: Sparkles,
}

export function SettingsMenu() {
  const { t, locale, setLocale } = useI18n()
  const { appInfo } = useLibrary()

  const [theme, setTheme] = useState<ThemeId>(getStoredTheme)
  const [effects, setEffects] = useState<EffectsId>(getStoredEffects)
  const [rhythmEnabled, setRhythmEnabled] = useState(getStoredRhythmEnabled)
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    applyAppearance(theme, effects)
    saveAppearance(theme, effects)
  }, [theme, effects])

  useEffect(() => {
    saveRhythmEnabled(rhythmEnabled)
    window.dispatchEvent(new CustomEvent('musiccheck-rhythm-change', { detail: rhythmEnabled }))
  }, [rhythmEnabled])

  useEffect(() => {
    if (!isOpen) return

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const currentTheme = THEMES.find((candidate) => candidate.id === theme) ?? THEMES[0]
  const currentEffects = EFFECTS.find((candidate) => candidate.id === effects) ?? EFFECTS[0]

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        data-testid="settings-menu-button"
        onClick={() => setIsOpen((previous) => !previous)}
        className={`toolbar-button gap-1.5 py-1 pl-2 pr-1.5 ${
          isOpen ? 'border-accent/45 bg-accent/10 text-accent' : ''
        }`}
        aria-haspopup="true"
        aria-expanded={isOpen}
        title={t('Ajustes del proyecto')}
      >
        <Settings2 className="size-3.5 text-accent" />
        <span className="hidden min-w-0 truncate lg:inline">{t('Ajustes')}</span>
        <ChevronDown className={`size-3 transition ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen ? (
        <div
          role="dialog"
          aria-label={t('Ajustes del proyecto')}
          className="animate-slide-up absolute right-0 top-full z-50 mt-2 max-h-[calc(100vh-76px)] w-80 overflow-y-auto rounded-xl border border-ink-600 bg-ink-850/95 p-3 shadow-2xl shadow-black/60 backdrop-blur-md"
        >
          <div className="flex items-center gap-2 border-b border-ink-700 pb-2.5">
            <span className="flex size-7 items-center justify-center rounded-lg border border-ink-600 bg-ink-800 text-accent">
              <Settings2 className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold text-mist-100">{t('Ajustes del proyecto')}</p>
              <p className="text-[9.5px] text-mist-600">{t('Apariencia e idioma')}</p>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <p className="panel-label flex items-center gap-1.5">
              <Palette className="size-3" />
              {t('Tema')}
            </p>
            <span className="rounded-full border border-ink-600 bg-ink-800 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-mist-500">
              {t(currentTheme.label)}
            </span>
          </div>

          <div className="mt-2 space-y-1">
            {THEMES.map((option) => {
              const active = option.id === theme
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setTheme(option.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg border px-2 py-1.5 text-left transition ${
                    active
                      ? 'border-accent/40 bg-accent/[0.07]'
                      : 'border-transparent hover:border-ink-600 hover:bg-ink-800'
                  }`}
                >
                  <span className="flex shrink-0 items-center -space-x-1">
                    {option.swatches.map((color) => (
                      <span
                        key={color}
                        className="size-3.5 rounded-full border border-black/25 ring-1 ring-white/10"
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-[11.5px] font-medium ${
                        active ? 'text-mist-100' : 'text-mist-300'
                      }`}
                    >
                      {t(option.label)}
                    </span>
                    <span className="block truncate text-[9.5px] text-mist-600">
                      {t(option.description)}
                    </span>
                  </span>
                  {active ? <Check className="size-3.5 shrink-0 text-accent" /> : null}
                </button>
              )
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-ink-700 pt-3">
            <p className="panel-label">{t('Efectos neón')}</p>
            <span className="text-[9.5px] text-mist-600">{t(currentEffects.hint)}</span>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-1">
            {EFFECTS.map((option) => {
              const active = option.id === effects
              const Icon = EFFECT_ICONS[option.id]
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setEffects(option.id)}
                  className={`flex flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[10px] transition ${
                    active
                      ? 'border-accent/45 bg-accent/10 text-accent'
                      : 'border-ink-600 bg-ink-900/60 text-mist-400 hover:border-ink-500 hover:text-mist-200'
                  }`}
                  title={t(option.hint)}
                  aria-pressed={active}
                >
                  <Icon className="size-3.5" />
                  {t(option.label)}
                </button>
              )
            })}
          </div>

          <p className="mt-2 text-[9px] leading-relaxed text-mist-600">
            {t(
              'La apariencia se guarda en este equipo. Con «Arcoíris» los paneles y diálogos obtienen un borde de neón animado y un resplandor que respira.',
            )}
          </p>

          {/* Ecualizador */}
          <div className="mt-3 border-t border-ink-700 pt-3">
            <div className="flex items-center justify-between">
              <p className="panel-label flex items-center gap-1.5">
                <SlidersHorizontal className="size-3" />
                {t('Ecualizador')}
              </p>
            </div>
            <Equalizer compact />
            <p className="mt-2 text-[9px] leading-relaxed text-mist-600">
              {t('Ajusta la respuesta en frecuencia. Los cambios se aplican en tiempo real y se guardan automáticamente.')}
            </p>
          </div>

          {/* Visualizador de ritmo */}
          <div className="mt-3 border-t border-ink-700 pt-3">
            <div className="flex items-center justify-between gap-3">
              <p className="panel-label flex items-center gap-1.5">
                <Activity className="size-3" />
                {t('Visualizador de ritmo')}
              </p>
              <button
                type="button"
                role="switch"
                aria-checked={rhythmEnabled}
                onClick={() => setRhythmEnabled((v) => !v)}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${rhythmEnabled ? 'border-accent/50 bg-accent/30' : 'border-ink-600 bg-ink-800'}`}
                title={rhythmEnabled ? t('Desactivar visualizador de ritmo') : t('Activar visualizador de ritmo')}
              >
                <span className={`inline-block size-3.5 rounded-full bg-white shadow transition-transform ${rhythmEnabled ? 'translate-x-4' : 'translate-x-0.5'}`} />
              </button>
            </div>
            <p className="mt-2 text-[9px] leading-relaxed text-mist-600">
              {t('Muestra l?neas del ritmo de la canci?n mientras se reproduce.')}
            </p>
          </div>

          <div className="mt-3 border-t border-ink-700 pt-3">
            <div className="flex items-center justify-between">
              <p className="panel-label flex items-center gap-1.5">
                <Globe2 className="size-3" />
                {t('Idioma')}
              </p>
              <span className="rounded-full border border-ink-600 bg-ink-800 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-mist-500">
                {LOCALES.find((candidate) => candidate.id === locale)?.short ?? 'ES'}
              </span>
            </div>

            <div className="mt-2 grid grid-cols-3 gap-1">
              {LOCALES.map((option) => {
                const active = option.id === locale
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setLocale(option.id)}
                    className={`flex flex-col items-center gap-0.5 rounded-lg border px-1 py-2 text-[10px] transition ${
                      active
                        ? 'border-accent/45 bg-accent/10 text-accent'
                        : 'border-ink-600 bg-ink-900/60 text-mist-400 hover:border-ink-500 hover:text-mist-200'
                    }`}
                    aria-pressed={active}
                    lang={option.intl}
                  >
                    <span className="text-[9px] font-semibold uppercase tracking-wider opacity-70">
                      {option.short}
                    </span>
                    {option.label}
                  </button>
                )
              })}
            </div>

            <p className="mt-2 text-[9px] leading-relaxed text-mist-600">
              {t('La interfaz cambia al instante y se recuerda en este equipo.')}
            </p>
          </div>

          <div className="mt-3 border-t border-ink-700 pt-3">
            <p className="panel-label flex items-center gap-1.5">
              <Info className="size-3" />
              {t('Acerca de')}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-ink-700/70 bg-ink-900/60 px-2 py-1.5">
                <p className="text-[9px] uppercase tracking-wider text-mist-600">{t('Versión')}</p>
                <p className="mt-0.5 text-[10.5px] text-mist-300">
                  MusicCheck {appInfo?.version ?? '1.0.0'}
                </p>
              </div>
              <div className="rounded-lg border border-ink-700/70 bg-ink-900/60 px-2 py-1.5">
                <p className="text-[9px] uppercase tracking-wider text-mist-600">{t('Sistema')}</p>
                <p className="mt-0.5 truncate text-[10.5px] uppercase tracking-wide text-mist-300">
                  {appInfo?.platform ?? 'desktop'}
                </p>
              </div>
            </div>
            <p className="mt-2 text-[9px] leading-relaxed text-mist-600">
              {t('Los datos y las carátulas se guardan en este equipo; el audio nunca sale del disco.')}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}
