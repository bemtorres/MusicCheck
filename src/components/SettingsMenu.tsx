import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  Check,
  ChevronDown,
  Download,
  Globe2,
  Code2,
  Info,
  Minus,
  Palette,
  Settings2,
  Save,
  SlidersHorizontal,
  Sparkles,
  Upload,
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
import { SkinStudio } from '@/components/SkinStudio'
import { getStoredRhythmEnabled, saveRhythmEnabled } from '@/lib/rhythm'
import { getReactBitsEnabled, saveReactBitsEnabled } from '@/lib/reactbits'

const EFFECT_ICONS: Record<EffectsId, typeof Minus> = {
  none: Minus,
  breath: Waves,
  rainbow: Sparkles,
}

import { enableYouTube, useYouTubeEnabled } from '@/lib/youtube'

type SettingsSection = 'youtube' | 'appearance' | 'skins' | 'audio' | 'language' | 'backup' | 'about'

const SETTINGS_SECTIONS: ReadonlyArray<{ id: SettingsSection; label: string }> = [
  { id: 'appearance', label: 'Apariencia' },
  { id: 'skins', label: 'Skins & Studio' },
  { id: 'audio', label: 'Audio' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'language', label: 'Idioma' },
  { id: 'backup', label: 'Datos y backup' },
  { id: 'about', label: 'Acerca de' },
]

export function SettingsMenu({ standalone = false }: { standalone?: boolean }) {
  const { t, locale, setLocale } = useI18n()
  const { appInfo, notify } = useLibrary()

  const youtube = useYouTubeEnabled()
  const [theme, setTheme] = useState<ThemeId>(getStoredTheme)
  const [effects, setEffects] = useState<EffectsId>(getStoredEffects)
  const [rhythmEnabled, setRhythmEnabled] = useState(getStoredRhythmEnabled)
  const [reactBitsEnabled, setReactBitsEnabled] = useState(getReactBitsEnabled)
  const [isOpen, setIsOpen] = useState(false)
  const [backupBusy, setBackupBusy] = useState(false)
  const [activeSection, setActiveSection] = useState<SettingsSection>('appearance')
  const containerRef = useRef<HTMLDivElement | null>(null)

  const showSection = (section: SettingsSection) => !standalone || activeSection === section

  useEffect(() => {
    applyAppearance(theme, effects)
    saveAppearance(theme, effects)
    void window.musiccheck.syncAppearance({ theme, effects })
  }, [theme, effects])

  useEffect(() => {
    saveRhythmEnabled(rhythmEnabled)
    window.dispatchEvent(new CustomEvent('musiccheck-rhythm-change', { detail: rhythmEnabled }))
  }, [rhythmEnabled])

  useEffect(() => {
    if (!isOpen && !standalone) return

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
  }, [isOpen, standalone])

  const currentTheme = THEMES.find((candidate) => candidate.id === theme) ?? THEMES[0]
  const currentEffects = EFFECTS.find((candidate) => candidate.id === effects) ?? EFFECTS[0]

  const handleExportBackup = async () => {
    setBackupBusy(true)
    try {
      const result = await window.musiccheck.exportBackup()
      if (result) {
        notify(t('Backup exportado correctamente'), 'success')
      }
    } catch (error) {
      notify(t('No se pudo exportar el backup: {error}', { error: String(error) }), 'error')
    } finally {
      setBackupBusy(false)
    }
  }

  const handleImportBackup = async () => {
    setBackupBusy(true)
    try {
      const result = await window.musiccheck.importBackup()
      if (result) {
        notify(t('Backup importado. Recargando biblioteca…'), 'success')
        window.setTimeout(() => window.location.reload(), 450)
      }
    } catch (error) {
      notify(t('No se pudo importar el backup: {error}', { error: String(error) }), 'error')
    } finally {
      setBackupBusy(false)
    }
  }

  const handleCreateBackup = async () => {
    setBackupBusy(true)
    try {
      await window.musiccheck.createBackup()
      notify(t('Copia automática creada'), 'success')
    } catch (error) {
      notify(t('No se pudo crear la copia: {error}', { error: String(error) }), 'error')
    } finally {
      setBackupBusy(false)
    }
  }

  return (
    <div className={standalone ? 'h-full' : 'relative'} ref={containerRef}>
      {!standalone ? <button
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
      </button> : null}

      {isOpen || standalone ? (
        <div
          role="dialog"
          aria-label={t('Ajustes del proyecto')}
          className={standalone
            ? 'flex h-full min-h-0 flex-col bg-ink-850'
            : 'animate-slide-up absolute right-0 top-full z-50 mt-2 max-h-[calc(100vh-76px)] w-80 overflow-y-auto rounded-xl border border-ink-600 bg-ink-850/95 p-3 shadow-2xl shadow-black/60 backdrop-blur-md'}
        >
          <div className="flex shrink-0 items-center gap-2 border-b border-ink-700 px-5 py-3">
            <span className="flex size-7 items-center justify-center rounded-lg border border-ink-600 bg-ink-800 text-accent">
              <Settings2 className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold text-mist-100">{t('Ajustes del proyecto')}</p>
              <p className="text-[9.5px] text-mist-600">{t('Apariencia e idioma')}</p>
            </div>
          </div>

          <div className={standalone ? 'settings-layout' : 'settings-layout-compact'}>
              <aside className={standalone ? 'settings-sidebar' : 'hidden'}>
                <p className="settings-sidebar-title">{t('Ajustes')}</p>
                {SETTINGS_SECTIONS.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-current={activeSection === id ? 'page' : undefined}
                    className={`settings-sidebar-item ${activeSection === id ? 'settings-sidebar-item-active' : ''}`}
                    onClick={() => setActiveSection(id)}
                  >
                    {t(label)}
                  </button>
                ))}
                <div className="settings-sidebar-spacer" />
                <div className="settings-sidebar-user">
                  <span className="settings-avatar">MC</span>
                  <span className="min-w-0">
                    <span className="block truncate text-[11px] font-medium text-mist-200">MusicCheck Studio</span>
                    <span className="block truncate text-[9px] text-mist-600">{t('Catálogo local')}</span>
                  </span>
                </div>
              </aside>
              <div className={standalone ? 'settings-content' : 'settings-content-compact'}>

          {showSection('appearance') ? (
            <div id="settings-appearance">
              <div className={standalone ? 'flex items-center justify-between' : 'mt-3 flex items-center justify-between'}>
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

              <div id="settings-effects" className="mt-3 flex items-center justify-between border-t border-ink-700 pt-3">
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
              <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-ink-700/70 bg-ink-900/60 px-2.5 py-2">
                <span>
                  <span className="block text-[10.5px] font-medium text-mist-200">ReactBits · Motion UI</span>
                  <span className="block text-[9px] text-mist-600">Microanimaciones y fondos interactivos</span>
                </span>
                <input type="checkbox" checked={reactBitsEnabled} onChange={(event) => { setReactBitsEnabled(event.target.checked); saveReactBitsEnabled(event.target.checked) }} className="checkbox-accent" />
              </label>
            </div>
          ) : null}

          {showSection('skins') ? (
            <div className={standalone ? '' : 'mt-3 border-t border-ink-700 pt-3'}>
              <SkinStudio />
            </div>
          ) : null}

          {showSection('audio') ? (
            <div id="settings-audio" className={standalone ? '' : 'mt-3 border-t border-ink-700 pt-3'}>
              {/* Ecualizador */}
              <div>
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
              <div id="settings-rhythm" className="mt-3 border-t border-ink-700 pt-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="panel-label flex items-center gap-1.5">
                    <Activity className="size-3" />
                {t('Visualizador de audio')}
                  </p>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={rhythmEnabled}
                    onClick={() => setRhythmEnabled((v) => !v)}
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${rhythmEnabled ? 'border-accent/50 bg-accent/30' : 'border-ink-600 bg-ink-800'}`}
                title={rhythmEnabled ? t('Desactivar visualizador de audio') : t('Activar visualizador de audio')}
                  >
                    <span className={`inline-block size-3.5 rounded-full bg-white shadow transition-transform ${rhythmEnabled ? 'translate-x-4' : 'translate-x-0.5'}`} />
                  </button>
                </div>
                <p className="mt-2 text-[9px] leading-relaxed text-mist-600">
              {t('Muestra el espectro y la onda de la canción mientras se reproduce.')}
                </p>
              </div>
            </div>
          ) : null}

          {showSection('youtube') && (
            <label className="my-3 flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-ink-700 bg-ink-900/60 p-4">
              <span>
                <span className="block text-sm font-medium text-mist-100">{t('Activar YouTube')}</span>
                <span className="mt-1 block text-xs leading-relaxed text-mist-400">{t('Muestra YouTube en la barra lateral. Abrir un video o una lista conecta con YouTube y pausa el audio local.')}</span>
              </span>
              <input type="checkbox" className="checkbox-accent" checked={youtube} onChange={e => enableYouTube(e.target.checked)} />
            </label>
          )}
          {showSection('language') ? (
            <div id="settings-language" className={standalone ? '' : 'mt-3 border-t border-ink-700 pt-3'}>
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
          ) : null}

          {showSection('backup') ? (
            <div id="settings-backup" className={standalone ? '' : 'mt-3 border-t border-ink-700 pt-3'}>
              <p className="panel-label flex items-center gap-1.5">
                <Download className="size-3" />
                {t('Backup y datos')}
              </p>
              <p className="mt-2 text-[9px] leading-relaxed text-mist-600">
                {t('Guarda evaluaciones, artistas, listas y ajustes. Los archivos de audio permanecen en sus carpetas originales.')}
              </p>
              <div className="mt-2 grid grid-cols-3 gap-1">
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={() => void handleExportBackup()}
                  className="flex flex-col items-center gap-1 rounded-lg border border-ink-600 bg-ink-900/60 px-1 py-2 text-[10px] text-mist-300 transition hover:border-accent/45 hover:text-accent disabled:cursor-wait disabled:opacity-50"
                  title={t('Exportar backup')}
                >
                  <Download className="size-3.5" />
                  {t('Exportar')}
                </button>
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={() => void handleImportBackup()}
                  className="flex flex-col items-center gap-1 rounded-lg border border-ink-600 bg-ink-900/60 px-1 py-2 text-[10px] text-mist-300 transition hover:border-accent/45 hover:text-accent disabled:cursor-wait disabled:opacity-50"
                  title={t('Importar backup')}
                >
                  <Upload className="size-3.5" />
                  {t('Importar')}
                </button>
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={() => void handleCreateBackup()}
                  className="flex flex-col items-center gap-1 rounded-lg border border-ink-600 bg-ink-900/60 px-1 py-2 text-[10px] text-mist-300 transition hover:border-accent/45 hover:text-accent disabled:cursor-wait disabled:opacity-50"
                  title={t('Crear copia local')}
                >
                  <Save className="size-3.5" />
                  {t('Copia local')}
                </button>
              </div>
              <p className="mt-2 text-[9px] leading-relaxed text-mist-600">
                {t('MusicCheck crea también una copia automática al iniciar y conserva las últimas 10.')}
              </p>
            </div>
          ) : null}

          {showSection('about') ? (
            <div id="settings-about" className={standalone ? '' : 'mt-3 border-t border-ink-700 pt-3'}>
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
              <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-ink-700/70 bg-ink-900/60 px-2.5 py-2">
                <div className="min-w-0">
                  <p className="text-[9px] uppercase tracking-wider text-mist-600">Créditos</p>
                  <p className="mt-0.5 truncate text-[10.5px] text-mist-300">Creado por bemtorres</p>
                </div>
                <a
                  href="https://github.com/bemtorres"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-ink-600 px-2 py-1 text-[10px] text-mist-300 transition hover:border-accent/50 hover:text-accent"
                  title="Abrir GitHub de bemtorres"
                >
                  <Code2 className="size-3.5" />
                  GitHub
                </a>
              </div>
            </div>
          ) : null}
              </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
