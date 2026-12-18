import { useEffect, useState } from 'react'
import {
  Check,
  Code2,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Palette,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  DEFAULT_SKIN_THEME,
  SKIN_SCHEMA_VERSION,
  sanitizeSkinId,
  sanitizeSkinTheme,
  type InstalledSkin,
  type SkinBackgroundPattern,
  type SkinBackgroundType,
  type SkinBaseTheme,
  type SkinBorderMode,
  type SkinBorderStyle,
  type SkinHeadingTransform,
  type SkinManifest,
  type SkinTheme,
  type SkinVisualizerStyle,
  type SkinWindowMaterial,
} from '@shared/skins'
import { applySkinToDocument, cacheActiveSkin } from '@/lib/skin-engine'
import { useLibrary } from '@/state/LibraryContext'

type StudioTab = 'palette' | 'background' | 'glass' | 'components' | 'json'

interface QuickPreset {
  label: string
  hint: string
  manifest: Partial<SkinManifest>
  theme: SkinTheme
}

const QUICK_PRESETS: QuickPreset[] = [
  {
    label: 'Carátula Viva',
    hint: 'Fondo reactivo a la carátula + glassmorphism',
    manifest: {
      id: 'studio.caratula-viva',
      name: 'Carátula Viva Glass',
      author: 'MusicCheck Studio',
      description: 'Usa la carátula del tema actual difuminada como fondo con paneles translúcidos.',
      tags: ['glass', 'reactive', 'dark'],
    },
    theme: {
      ...DEFAULT_SKIN_THEME,
      extends: 'dark',
      background: {
        ...DEFAULT_SKIN_THEME.background,
        type: 'none',
        reactiveToCover: true,
        opacity: 0.55,
        blurPx: 28,
        brightness: 0.65,
        saturate: 1.45,
        vignette: 0.45,
      },
      glass: {
        enabled: true,
        blurPx: 22,
        saturate: 1.35,
        panelOpacity: 0.68,
        borderOpacity: 0.25,
        shadowStrength: 0.4,
      },
    },
  },
  {
    label: 'Cyber Neón',
    hint: 'Gradiente violeta-cian + botones pill',
    manifest: {
      id: 'studio.cyber-neon',
      name: 'Cyber Neón Pro',
      author: 'MusicCheck Studio',
      description: 'Estética cyberpunk con gradiente ambiental, acento cian y bordes neón.',
      tags: ['neon', 'cyber', 'gradient'],
    },
    theme: {
      ...DEFAULT_SKIN_THEME,
      extends: 'neon',
      palette: {
        ...DEFAULT_SKIN_THEME.palette,
        accent: '#22d3ee',
        accentSecondary: '#e879f9',
        surfaceBase: '#07060f',
        surfaceElevated: '#100d1d',
        surfaceCard: '#17122a',
        border: '#2e2252',
      },
      background: {
        ...DEFAULT_SKIN_THEME.background,
        type: 'gradient',
        gradient:
          'radial-gradient(circle at 15% 15%, rgba(34, 211, 238, 0.28), transparent 48%), radial-gradient(circle at 85% 80%, rgba(232, 121, 249, 0.26), #07060f 65%)',
        opacity: 0.9,
        blurPx: 0,
        vignette: 0.4,
      },
      glass: {
        enabled: true,
        blurPx: 18,
        saturate: 1.4,
        panelOpacity: 0.72,
        borderOpacity: 0.3,
        shadowStrength: 0.45,
      },
      effects: {
        borderMode: 'rainbow',
        glowIntensity: 0.85,
        hoverLiftPx: 2,
        radiusScale: 1.15,
      },
      components: {
        ...DEFAULT_SKIN_THEME.components,
        buttons: {
          ...DEFAULT_SKIN_THEME.components.buttons,
          radiusPx: 999,
          primaryBg: '#22d3ee',
          primaryText: '#07060f',
        },
        player: {
          ...DEFAULT_SKIN_THEME.components.player,
          playButtonBg: '#22d3ee',
          playButtonText: '#07060f',
          playButtonGlow: '0 0 22px rgba(34, 211, 238, 0.55)',
        },
      },
    },
  },
]

function createEmptyManifest(): SkinManifest {
  return {
    schemaVersion: SKIN_SCHEMA_VERSION,
    id: `custom.skin-${Date.now().toString(36)}`,
    name: 'Mi Skin Personalizada',
    author: 'Mi Estudio',
    description: 'Tema visual creado con MusicCheck Skin Studio',
    version: '1.0.0',
    minAppVersion: '1.0.0',
    colorScheme: 'dark',
    tags: ['custom'],
    entry: 'theme.json',
    license: { type: 'free' },
  }
}

export function SkinStudio() {
  const { notify } = useLibrary()
  const [skins, setSkins] = useState<InstalledSkin[]>([])
  const [activeSkinId, setActiveSkinId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<StudioTab>('palette')

  const [manifest, setManifest] = useState<SkinManifest>(createEmptyManifest)
  const [theme, setTheme] = useState<SkinTheme>(() => structuredClone(DEFAULT_SKIN_THEME))
  const [wallpaperFilePath, setWallpaperFilePath] = useState<string | null>(null)
  const [wallpaperPreviewUrl, setWallpaperPreviewUrl] = useState<string | null>(null)
  const [jsonText, setJsonText] = useState(() => JSON.stringify(DEFAULT_SKIN_THEME, null, 2))
  const [jsonError, setJsonError] = useState<string | null>(null)
  const [livePreview, setLivePreview] = useState(false)

  const refreshSkins = async () => {
    const [installed, active] = await Promise.all([
      window.musiccheck.listSkins(),
      window.musiccheck.getActiveSkin(),
    ])
    setSkins(installed)
    setActiveSkinId(active?.manifest.id ?? null)
  }

  useEffect(() => {
    void refreshSkins()
  }, [])

  // Sincroniza vista previa en vivo hacia la ventana principal cuando livePreview está activo.
  useEffect(() => {
    if (!livePreview) return
    const previewTheme: SkinTheme = structuredClone(theme)
    if (wallpaperPreviewUrl && previewTheme.background.type === 'image') {
      previewTheme.background.source = wallpaperPreviewUrl
    }
    const previewSkin: InstalledSkin = {
      manifest,
      theme: previewTheme,
      source: 'local',
      installedAt: new Date().toISOString(),
      assetBaseUrl: `skin://${manifest.id}`,
    }
    applySkinToDocument(previewSkin)
    void window.musiccheck.previewSkin(previewSkin)
  }, [livePreview, manifest, theme, wallpaperPreviewUrl])

  const updateTheme = (updater: (draft: SkinTheme) => SkinTheme) => {
    setTheme((prev) => {
      const next = updater(structuredClone(prev))
      setJsonText(JSON.stringify(next, null, 2))
      setJsonError(null)
      return next
    })
  }

  const handleLoadIntoEditor = (skin: InstalledSkin) => {
    setManifest(structuredClone(skin.manifest))
    setTheme(structuredClone(skin.theme))
    setJsonText(JSON.stringify(skin.theme, null, 2))
    setWallpaperFilePath(null)
    setWallpaperPreviewUrl(null)
    setJsonError(null)
    notify(`Cargada "${skin.manifest.name}" en el editor`, 'info')
  }

  const handleApplyQuickPreset = (preset: QuickPreset) => {
    const nextManifest: SkinManifest = {
      ...createEmptyManifest(),
      ...preset.manifest,
    }
    setManifest(nextManifest)
    setTheme(structuredClone(preset.theme))
    setJsonText(JSON.stringify(preset.theme, null, 2))
    setWallpaperFilePath(null)
    setWallpaperPreviewUrl(null)
    setLivePreview(true)
    notify(`Plantilla "${preset.label}" cargada con vista previa en vivo`, 'info')
  }

  const handleActivateSkin = async (skinId: string | null) => {
    setBusy(true)
    try {
      setLivePreview(false)
      const active = await window.musiccheck.applySkin(skinId)
      applySkinToDocument(active)
      cacheActiveSkin(active)
      setActiveSkinId(active?.manifest.id ?? null)
      notify(active ? `Skin "${active.manifest.name}" activada` : 'Tema base restaurado', 'success')
    } catch (error) {
      notify(String(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleImportSkin = async () => {
    setBusy(true)
    try {
      const imported = await window.musiccheck.importSkin()
      if (!imported) return
      applySkinToDocument(imported)
      cacheActiveSkin(imported)
      await refreshSkins()
      handleLoadIntoEditor(imported)
      notify(`Plugin visual "${imported.manifest.name}" importado y activado`, 'success')
    } catch (error) {
      notify(`No se pudo importar la skin: ${String(error)}`, 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleSaveSkin = async () => {
    setBusy(true)
    try {
      const cleanManifest: SkinManifest = {
        ...manifest,
        id: sanitizeSkinId(manifest.id || manifest.name),
      }
      const saved = await window.musiccheck.saveSkin({
        manifest: cleanManifest,
        theme,
        wallpaperFilePath,
      })
      setLivePreview(false)
      setWallpaperFilePath(null)
      setWallpaperPreviewUrl(null)
      setManifest(saved.manifest)
      setTheme(saved.theme)
      setJsonText(JSON.stringify(saved.theme, null, 2))
      applySkinToDocument(saved)
      cacheActiveSkin(saved)
      await refreshSkins()
      notify(`Skin "${saved.manifest.name}" guardada y aplicada`, 'success')
    } catch (error) {
      notify(`No se pudo guardar la skin: ${String(error)}`, 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleExportSkin = async (skinId: string) => {
    setBusy(true)
    try {
      const result = await window.musiccheck.exportSkin(skinId)
      if (result) {
        notify(`Paquete .mcskin exportado en ${result.path}`, 'success')
      }
    } catch (error) {
      notify(`No se pudo exportar la skin: ${String(error)}`, 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteSkin = async (skinId: string) => {
    setBusy(true)
    try {
      await window.musiccheck.deleteSkin(skinId)
      if (activeSkinId === skinId) {
        applySkinToDocument(null)
        cacheActiveSkin(null)
      }
      await refreshSkins()
      notify('Skin eliminada', 'info')
    } catch (error) {
      notify(String(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const handleSelectWallpaper = async () => {
    try {
      const picked = await window.musiccheck.selectSkinWallpaper()
      if (!picked) return
      setWallpaperFilePath(picked.filePath)
      setWallpaperPreviewUrl(picked.previewDataUrl)
      updateTheme((draft) => {
        draft.background.type = 'image'
        draft.background.reactiveToCover = false
        return draft
      })
      setLivePreview(true)
    } catch (error) {
      notify(String(error), 'error')
    }
  }

  const handleApplyJson = () => {
    try {
      const parsed = JSON.parse(jsonText) as unknown
      const clean = sanitizeSkinTheme(parsed)
      setTheme(clean)
      setJsonText(JSON.stringify(clean, null, 2))
      setJsonError(null)
      setLivePreview(true)
      notify('JSON aplicado al editor', 'success')
    } catch (error) {
      setJsonError(error instanceof Error ? error.message : 'JSON inválido')
    }
  }

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(jsonText)
      notify('JSON copiado al portapapeles', 'success')
    } catch {
      notify('No se pudo copiar el JSON', 'error')
    }
  }

  return (
    <div id="settings-skins" className="space-y-4">
      {/* Cabecera e importación */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="panel-label flex items-center gap-1.5">
            <Sparkles className="size-3 text-accent" />
            Plugins visuales (.mcskin / JSON)
          </p>
          <p className="mt-0.5 text-[10.5px] text-mist-500">
            Importa skins de la comunidad o diseña la tuya editando colores, fondo, blur y componentes.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleImportSkin()}
            className="toolbar-button gap-1.5 px-2.5 py-1.5 text-[11px]"
          >
            <Upload className="size-3.5 text-accent" />
            Importar .mcskin
          </button>
          {activeSkinId ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleActivateSkin(null)}
              className="toolbar-button gap-1.5 px-2.5 py-1.5 text-[11px]"
            >
              <RotateCcw className="size-3.5" />
              Tema base
            </button>
          ) : null}
        </div>
      </div>

      {/* Skins instaladas */}
      <div className="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold text-mist-200">
            Skins instaladas ({skins.length})
          </p>
          <div className="flex items-center gap-1.5">
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleApplyQuickPreset(preset)}
                className="rounded-md border border-ink-600 bg-ink-850 px-2 py-0.5 text-[10px] text-mist-300 transition hover:border-accent/50 hover:text-accent"
                title={preset.hint}
              >
                + {preset.label}
              </button>
            ))}
          </div>
        </div>

        {skins.length === 0 ? (
          <p className="mt-2 text-[10.5px] text-mist-600">
            Aún no tienes skins instaladas. Prueba una plantilla rápida arriba, importa un archivo .mcskin o guarda tu diseño abajo.
          </p>
        ) : (
          <div className="mt-2 space-y-1.5">
            {skins.map((skin) => {
              const isActive = skin.manifest.id === activeSkinId
              return (
                <div
                  key={skin.manifest.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition ${
                    isActive
                      ? 'border-accent/50 bg-accent/10'
                      : 'border-ink-700/80 bg-ink-850/70'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ background: skin.theme.palette.accent ?? '#ffae2b' }}
                      />
                      <p className="truncate text-[11.5px] font-semibold text-mist-100">
                        {skin.manifest.name}
                      </p>
                      <span className="rounded bg-ink-800 px-1.5 py-0.5 text-[9px] text-mist-500">
                        v{skin.manifest.version}
                      </span>
                    </div>
                    <p className="truncate text-[9.5px] text-mist-500">
                      {skin.manifest.author} · {skin.manifest.id}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleActivateSkin(isActive ? null : skin.manifest.id)}
                      className={`rounded-md border px-2 py-1 text-[10px] font-medium transition ${
                        isActive
                          ? 'border-accent/50 bg-accent/15 text-accent'
                          : 'border-ink-600 bg-ink-800 text-mist-300 hover:border-accent/40'
                      }`}
                    >
                      {isActive ? (
                        <span className="inline-flex items-center gap-1">
                          <Check className="size-3" /> Activa
                        </span>
                      ) : (
                        'Usar'
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleLoadIntoEditor(skin)}
                      className="rounded-md border border-ink-600 bg-ink-800 px-2 py-1 text-[10px] text-mist-300 hover:text-mist-100"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleExportSkin(skin.manifest.id)}
                      className="rounded-md border border-ink-600 bg-ink-800 p-1 text-mist-300 hover:text-accent"
                      title="Exportar .mcskin"
                    >
                      <Download className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDeleteSkin(skin.manifest.id)}
                      className="rounded-md border border-ink-600 bg-ink-800 p-1 text-mist-400 hover:border-danger/40 hover:text-danger"
                      title="Eliminar skin"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Studio Visual */}
      <div className="rounded-xl border border-ink-700 bg-ink-900/70 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-700 pb-2.5">
          <div>
            <p className="text-[12px] font-semibold text-mist-100">Skin Studio (Editor Visual)</p>
            <p className="text-[10px] text-mist-500">
              Edita y previsualiza en tiempo real en la ventana principal antes de guardar o exportar.
            </p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-[10.5px] text-mist-300">
            <input
              type="checkbox"
              className="checkbox-accent"
              checked={livePreview}
              onChange={(event) => {
                const next = event.target.checked
                setLivePreview(next)
                if (!next) {
                  void window.musiccheck.getActiveSkin().then((active) => {
                    applySkinToDocument(active)
                    void window.musiccheck.previewSkin(active)
                  })
                }
              }}
            />
            Vista previa en vivo
          </label>
        </div>

        {/* Metadatos básicos */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[10px] text-mist-400">
            Nombre de la skin
            <input
              type="text"
              value={manifest.name}
              onChange={(event) =>
                setManifest((prev) => ({
                  ...prev,
                  name: event.target.value,
                  id: sanitizeSkinId(`custom.${event.target.value}`),
                }))
              }
              className="rounded-lg border border-ink-600 bg-ink-850 px-2.5 py-1.5 text-[11.5px] text-mist-100"
            />
          </label>
          <label className="flex flex-col gap-1 text-[10px] text-mist-400">
            Autor / Creador
            <input
              type="text"
              value={manifest.author}
              onChange={(event) => setManifest((prev) => ({ ...prev, author: event.target.value }))}
              className="rounded-lg border border-ink-600 bg-ink-850 px-2.5 py-1.5 text-[11.5px] text-mist-100"
            />
          </label>
        </div>

        {/* Tabs del editor */}
        <div className="mt-3 flex flex-wrap gap-1 border-b border-ink-700 pb-2">
          {(
            [
              { id: 'palette', label: 'Colores', icon: Palette },
              { id: 'background', label: 'Fondo & Blur', icon: ImageIcon },
              { id: 'glass', label: 'Vidrio & Efectos', icon: Layers },
              { id: 'components', label: 'Componentes', icon: Sliders },
              { id: 'json', label: 'JSON', icon: Code2 },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10.5px] font-medium transition ${
                tab === id
                  ? 'border-accent/50 bg-accent/15 text-accent'
                  : 'border-ink-700 bg-ink-850 text-mist-400 hover:text-mist-200'
              }`}
            >
              <Icon className="size-3" />
              {label}
            </button>
          ))}
        </div>

        {/* Contenido de cada tab */}
        <div className="mt-3 space-y-3">
          {tab === 'palette' ? (
            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                Tema base (herencia)
                <select
                  value={theme.extends}
                  onChange={(event) =>
                    updateTheme((draft) => {
                      draft.extends = event.target.value as SkinBaseTheme
                      return draft
                    })
                  }
                  className="rounded-lg border border-ink-600 bg-ink-850 px-2 py-1.5 text-[11px] text-mist-100"
                >
                  <option value="dark">Estudio (oscuro)</option>
                  <option value="light">Claro</option>
                  <option value="neon">Neón</option>
                  <option value="aurora">Aurora</option>
                  <option value="sunset">Atardecer</option>
                  <option value="relax-dark">Relax oscuro</option>
                  <option value="relax-light">Relax claro</option>
                </select>
              </label>

              {(
                [
                  ['accent', 'Acento principal', '#ffae2b'],
                  ['accentSecondary', 'Acento secundario', '#ff4d3d'],
                  ['surfaceBase', 'Fondo base', '#0d0b09'],
                  ['surfaceElevated', 'Paneles elevados', '#15110e'],
                  ['textPrimary', 'Texto principal', '#fff8ef'],
                  ['border', 'Bordes', '#38291f'],
                ] as const
              ).map(([key, label, fallback]) => (
                <label
                  key={key}
                  className="flex items-center justify-between rounded-lg border border-ink-700 bg-ink-850/70 px-2.5 py-1.5 text-[10.5px] text-mist-300"
                >
                  <span>{label}</span>
                  <input
                    type="color"
                    value={theme.palette[key] ?? fallback}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.palette[key] = event.target.value
                        return draft
                      })
                    }
                    className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
              ))}
            </div>
          ) : null}

          {tab === 'background' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Tipo de fondo
                  <select
                    value={theme.background.type}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.background.type = event.target.value as SkinBackgroundType
                        return draft
                      })
                    }
                    className="rounded-lg border border-ink-600 bg-ink-850 px-2 py-1.5 text-[11px] text-mist-100"
                  >
                    <option value="none">Ninguno</option>
                    <option value="solid">Color sólido</option>
                    <option value="gradient">Gradiente CSS</option>
                    <option value="image">Imagen / Wallpaper</option>
                  </select>
                </label>

                <div className="flex flex-col justify-end">
                  <button
                    type="button"
                    onClick={() => void handleSelectWallpaper()}
                    className="toolbar-button justify-center gap-1.5 py-1.5 text-[11px]"
                  >
                    <ImageIcon className="size-3.5 text-accent" />
                    Elegir imagen local
                  </button>
                </div>
              </div>

              <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                URL de imagen de fondo (se descarga 1 vez y se guarda en caché local)
                <input
                  type="url"
                  placeholder="https://ejemplo.com/mi-fondo.webp"
                  value={theme.background.sourceUrl ?? ''}
                  onChange={(event) =>
                    updateTheme((draft) => {
                      const val = event.target.value
                      draft.background.sourceUrl = val
                      if (val.trim()) {
                        draft.background.type = 'image'
                        draft.background.reactiveToCover = false
                      }
                      return draft
                    })
                  }
                  className="rounded-lg border border-ink-600 bg-ink-850 px-2.5 py-1.5 font-mono text-[10.5px] text-mist-100"
                />
              </label>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    updateTheme((draft) => {
                      draft.background.blurPx = 0
                      draft.background.opacity = 1
                      draft.background.brightness = 1
                      draft.background.vignette = 0
                      draft.background.overlayGradient = ''
                      draft.glass.enabled = true
                      draft.glass.panelOpacity = 0.58
                      return draft
                    })
                  }
                  className="rounded-md border border-ink-600 bg-ink-850 px-2 py-1 text-[10px] text-mist-200 hover:border-accent/50 hover:text-accent"
                >
                  Fondo 100% nítido (sin blur)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateTheme((draft) => {
                      draft.background.blurPx = 22
                      draft.background.opacity = 0.72
                      draft.background.brightness = 0.75
                      draft.background.vignette = 0.35
                      draft.glass.enabled = true
                      draft.glass.panelOpacity = 0.65
                      return draft
                    })
                  }
                  className="rounded-md border border-ink-600 bg-ink-850 px-2 py-1 text-[10px] text-mist-200 hover:border-accent/50 hover:text-accent"
                >
                  Fondo difuminado (con blur)
                </button>
              </div>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-ink-700 bg-ink-850/70 px-2.5 py-2 text-[11px] text-mist-200">
                <input
                  type="checkbox"
                  className="checkbox-accent"
                  checked={Boolean(theme.background.reactiveToCover)}
                  onChange={(event) =>
                    updateTheme((draft) => {
                      draft.background.reactiveToCover = event.target.checked
                      return draft
                    })
                  }
                />
                Usar carátula de la canción actual como fondo reactivo
              </label>

              {theme.background.type === 'gradient' ? (
                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Gradiente CSS
                  <input
                    type="text"
                    value={theme.background.gradient ?? ''}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.background.gradient = event.target.value
                        return draft
                      })
                    }
                    className="rounded-lg border border-ink-600 bg-ink-850 px-2.5 py-1.5 font-mono text-[10.5px] text-mist-100"
                  />
                </label>
              ) : null}

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Blur de fondo: {theme.background.blurPx ?? 0}px
                  <input
                    type="range"
                    min={0}
                    max={60}
                    value={theme.background.blurPx ?? 18}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.background.blurPx = Number(event.target.value)
                        return draft
                      })
                    }
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Opacidad de fondo: {Math.round((theme.background.opacity ?? 0.45) * 100)}%
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((theme.background.opacity ?? 0.45) * 100)}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.background.opacity = Number(event.target.value) / 100
                        return draft
                      })
                    }
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Brillo: {Math.round((theme.background.brightness ?? 0.78) * 100)}%
                  <input
                    type="range"
                    min={20}
                    max={150}
                    value={Math.round((theme.background.brightness ?? 0.78) * 100)}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.background.brightness = Number(event.target.value) / 100
                        return draft
                      })
                    }
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Viñeta oscura: {Math.round((theme.background.vignette ?? 0.35) * 100)}%
                  <input
                    type="range"
                    min={0}
                    max={95}
                    value={Math.round((theme.background.vignette ?? 0.35) * 100)}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.background.vignette = Number(event.target.value) / 100
                        return draft
                      })
                    }
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Textura de fondo
                  <select
                    value={theme.background.pattern ?? 'none'}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.background.pattern = event.target.value as SkinBackgroundPattern
                        return draft
                      })
                    }
                    className="rounded-lg border border-ink-600 bg-ink-850 px-2 py-1.5 text-[11px] text-mist-100"
                  >
                    <option value="none">Ninguna</option>
                    <option value="pixel-blocks">Bloques pixel (MiniCraft)</option>
                    <option value="grid">Cuadrícula técnica</option>
                    <option value="dots">Puntos lo-fi</option>
                    <option value="scanlines">Líneas CRT / Cyberpunk</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Opacidad de textura: {Math.round((theme.background.patternOpacity ?? 0.14) * 100)}%
                  <input
                    type="range"
                    min={0}
                    max={45}
                    value={Math.round((theme.background.patternOpacity ?? 0.14) * 100)}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.background.patternOpacity = Number(event.target.value) / 100
                        return draft
                      })
                    }
                  />
                </label>
              </div>
            </div>
          ) : null}

          {tab === 'glass' ? (
            <div className="space-y-3">
              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-ink-700 bg-ink-850/70 px-2.5 py-2 text-[11px] text-mist-200">
                <input
                  type="checkbox"
                  className="checkbox-accent"
                  checked={theme.glass.enabled}
                  onChange={(event) =>
                    updateTheme((draft) => {
                      draft.glass.enabled = event.target.checked
                      return draft
                    })
                  }
                />
                Activar modo Glassmorphism (vidrio esmerilado en paneles)
              </label>

              <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                Transparencia real de ventana (Windows Aero / Mica)
                <select
                  value={theme.glass.windowMaterial ?? 'none'}
                  onChange={(event) =>
                    updateTheme((draft) => {
                      draft.glass.windowMaterial = event.target.value as SkinWindowMaterial
                      if (draft.glass.windowMaterial !== 'none') {
                        draft.glass.enabled = true
                      }
                      return draft
                    })
                  }
                  className="rounded-lg border border-ink-600 bg-ink-850 px-2 py-1.5 text-[11px] text-mist-100"
                >
                  <option value="none">Ventana opaca (normal)</option>
                  <option value="acrylic">Aero Glass transparente (Acrylic — deja ver el escritorio)</option>
                  <option value="mica">Windows 11 Mica (tinte del fondo de pantalla)</option>
                  <option value="tabbed">Windows 11 Mica Tabbed</option>
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Radio global de toda la UI: {theme.borders?.radiusPx ?? 10}px
                  <input
                    type="range"
                    min={0}
                    max={24}
                    value={theme.borders?.radiusPx ?? 10}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.borders = { ...draft.borders, radiusPx: Number(event.target.value) }
                        return draft
                      })
                    }
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Grosor de bordes globales: {theme.borders?.widthPx ?? 1}px
                  <input
                    type="range"
                    min={0}
                    max={4}
                    value={theme.borders?.widthPx ?? 1}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.borders = { ...draft.borders, widthPx: Number(event.target.value) }
                        return draft
                      })
                    }
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Estilo de borde
                  <select
                    value={theme.borders?.style ?? 'solid'}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.borders = { ...draft.borders, style: event.target.value as SkinBorderStyle }
                        return draft
                      })
                    }
                    className="rounded-lg border border-ink-600 bg-ink-850 px-2 py-1.5 text-[11px] text-mist-100"
                  >
                    <option value="solid">Sólido</option>
                    <option value="dashed">Discontinuo (dashed)</option>
                    <option value="double">Doble (retro)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Separación de paneles flotantes: {theme.borders?.panelGapPx ?? 0}px
                  <input
                    type="range"
                    min={0}
                    max={16}
                    value={theme.borders?.panelGapPx ?? 0}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        const gap = Number(event.target.value)
                        draft.borders = {
                          ...draft.borders,
                          panelGapPx: gap,
                          panelPaddingPx: gap,
                        }
                        return draft
                      })
                    }
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Radio de paneles: {theme.borders?.panelRadiusPx ?? 0}px
                  <input
                    type="range"
                    min={0}
                    max={24}
                    value={theme.borders?.panelRadiusPx ?? 0}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.borders = { ...draft.borders, panelRadiusPx: Number(event.target.value) }
                        return draft
                      })
                    }
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Tipografía general
                  <select
                    value={theme.typography.fontBody ?? ''}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        const val = event.target.value
                        draft.typography.fontBody = val
                        draft.typography.fontDisplay = val
                        return draft
                      })
                    }
                    className="rounded-lg border border-ink-600 bg-ink-850 px-2 py-1.5 text-[11px] text-mist-100"
                  >
                    <option value="">Por defecto (Sistema)</option>
                    <option value="Cascadia Mono, Consolas, monospace">Monospace / Pixel Voxel</option>
                    <option value="Georgia, Cambria, serif">Editorial / Serif clásica</option>
                    <option value="Trebuchet MS, Verdana, sans-serif">Geométrica / Retro</option>
                    <option value="Bahnschrift, Arial Narrow, sans-serif">Condensada / Industrial</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Títulos en mayúsculas
                  <select
                    value={theme.typography.headingTransform ?? 'none'}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.typography.headingTransform = event.target.value as SkinHeadingTransform
                        return draft
                      })
                    }
                    className="rounded-lg border border-ink-600 bg-ink-850 px-2 py-1.5 text-[11px] text-mist-100"
                  >
                    <option value="none">Normal</option>
                    <option value="uppercase">MAYÚSCULAS</option>
                    <option value="lowercase">minúsculas</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Escala tipográfica: {Math.round((theme.typography.scale ?? 1) * 100)}%
                  <input
                    type="range"
                    min={88}
                    max={116}
                    value={Math.round((theme.typography.scale ?? 1) * 100)}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.typography.scale = Number(event.target.value) / 100
                        return draft
                      })
                    }
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Blur de paneles: {theme.glass.blurPx ?? 18}px
                  <input
                    type="range"
                    min={0}
                    max={48}
                    value={theme.glass.blurPx ?? 18}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.glass.blurPx = Number(event.target.value)
                        return draft
                      })
                    }
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Opacidad de paneles: {Math.round((theme.glass.panelOpacity ?? 0.76) * 100)}%
                  <input
                    type="range"
                    min={25}
                    max={100}
                    value={Math.round((theme.glass.panelOpacity ?? 0.76) * 100)}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.glass.panelOpacity = Number(event.target.value) / 100
                        return draft
                      })
                    }
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Efecto de borde neón
                  <select
                    value={theme.effects.borderMode ?? 'none'}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.effects.borderMode = event.target.value as SkinBorderMode
                        return draft
                      })
                    }
                    className="rounded-lg border border-ink-600 bg-ink-850 px-2 py-1.5 text-[11px] text-mist-100"
                  >
                    <option value="none">Suave</option>
                    <option value="breath">Respiración</option>
                    <option value="rainbow">Arcoíris</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                  Elevación al pasar el mouse: {theme.effects.hoverLiftPx ?? 0}px
                  <input
                    type="range"
                    min={0}
                    max={6}
                    value={theme.effects.hoverLiftPx ?? 0}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.effects.hoverLiftPx = Number(event.target.value)
                        return draft
                      })
                    }
                  />
                </label>
              </div>
            </div>
          ) : null}

          {tab === 'components' ? (
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                Radio de botones: {theme.components.buttons?.radiusPx ?? 8}px
                <input
                  type="range"
                  min={0}
                  max={28}
                  value={Math.min(28, theme.components.buttons?.radiusPx ?? 8)}
                  onChange={(event) =>
                    updateTheme((draft) => {
                      draft.components.buttons = {
                        ...draft.components.buttons,
                        radiusPx: Number(event.target.value),
                      }
                      return draft
                    })
                  }
                />
              </label>

              <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                Radio botón Play: {theme.components.player?.playButtonRadiusPx ?? 999}px
                <input
                  type="range"
                  min={0}
                  max={30}
                  value={Math.min(30, theme.components.player?.playButtonRadiusPx ?? 30)}
                  onChange={(event) =>
                    updateTheme((draft) => {
                      const val = Number(event.target.value)
                      draft.components.player = {
                        ...draft.components.player,
                        playButtonRadiusPx: val >= 30 ? 999 : val,
                      }
                      return draft
                    })
                  }
                />
              </label>

              <label className="flex items-center justify-between rounded-lg border border-ink-700 bg-ink-850/70 px-2.5 py-1.5 text-[10.5px] text-mist-300">
                <span>Color botón Play</span>
                <input
                  type="color"
                  value={theme.components.player?.playButtonBg || theme.palette.accent || '#ffae2b'}
                  onChange={(event) =>
                    updateTheme((draft) => {
                      draft.components.player = {
                        ...draft.components.player,
                        playButtonBg: event.target.value,
                      }
                      return draft
                    })
                  }
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                />
              </label>

              <label className="flex items-center justify-between rounded-lg border border-ink-700 bg-ink-850/70 px-2.5 py-1.5 text-[10.5px] text-mist-300">
                <span>Color botones primarios</span>
                <input
                  type="color"
                  value={theme.components.buttons?.primaryBg || theme.palette.accent || '#ffae2b'}
                  onChange={(event) =>
                    updateTheme((draft) => {
                      draft.components.buttons = {
                        ...draft.components.buttons,
                        primaryBg: event.target.value,
                      }
                      return draft
                    })
                  }
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                />
              </label>

              <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                Blur del reproductor: {theme.components.player?.blurPx ?? 20}px
                <input
                  type="range"
                  min={0}
                  max={48}
                  value={theme.components.player?.blurPx ?? 20}
                  onChange={(event) =>
                    updateTheme((draft) => {
                      draft.components.player = {
                        ...draft.components.player,
                        blurPx: Number(event.target.value),
                      }
                      return draft
                    })
                  }
                />
              </label>

              <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                Altura barra superior: {theme.components.topBar?.heightPx ?? 52}px
                <input
                  type="range"
                  min={42}
                  max={68}
                  value={theme.components.topBar?.heightPx ?? 52}
                  onChange={(event) =>
                    updateTheme((draft) => {
                      draft.components.topBar = {
                        ...draft.components.topBar,
                        heightPx: Number(event.target.value),
                      }
                      return draft
                    })
                  }
                />
              </label>

              {/* Controles del SPECTRUM */}
              <div className="col-span-2 mt-1 border-t border-ink-700 pt-2.5">
                <p className="text-[10.5px] font-semibold text-mist-200">
                  SPECTRUM (Visualizador de audio)
                </p>
              </div>

              <label className="flex flex-col gap-1 text-[10px] text-mist-400">
                Estilo de barras
                <select
                  value={theme.components.visualizer?.barStyle ?? 'bars'}
                  onChange={(event) =>
                    updateTheme((draft) => {
                      draft.components.visualizer = {
                        ...draft.components.visualizer,
                        barStyle: event.target.value as SkinVisualizerStyle,
                      }
                      return draft
                    })
                  }
                  className="rounded-lg border border-ink-600 bg-ink-850 px-2 py-1.5 text-[11px] text-mist-100"
                >
                  <option value="bars">Barras clásicas</option>
                  <option value="blocks">Bloques pixel / VU (MiniCraft)</option>
                  <option value="mirror">Espejo simétrico (Mirror)</option>
                </select>
              </label>

              <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-ink-700 bg-ink-850/70 px-2.5 py-1.5 text-[10.5px] text-mist-200">
                <input
                  type="checkbox"
                  className="checkbox-accent"
                  checked={theme.components.visualizer?.glow ?? true}
                  onChange={(event) =>
                    updateTheme((draft) => {
                      draft.components.visualizer = {
                        ...draft.components.visualizer,
                        glow: event.target.checked,
                      }
                      return draft
                    })
                  }
                />
                Resplandor (Glow) en SPECTRUM
              </label>

              {(
                [
                  ['barColorStart', 'SPECTRUM base', '#ff4d3d'],
                  ['barColorMid', 'SPECTRUM medio', '#ffae2b'],
                  ['barColorEnd', 'SPECTRUM pico', '#4aedd9'],
                  ['waveformColor', 'Onda (Waveform)', '#fff8ef'],
                ] as const
              ).map(([key, label, fallback]) => (
                <label
                  key={key}
                  className="flex items-center justify-between rounded-lg border border-ink-700 bg-ink-850/70 px-2.5 py-1.5 text-[10.5px] text-mist-300"
                >
                  <span>{label}</span>
                  <input
                    type="color"
                    value={theme.components.visualizer?.[key] || fallback}
                    onChange={(event) =>
                      updateTheme((draft) => {
                        draft.components.visualizer = {
                          ...draft.components.visualizer,
                          [key]: event.target.value,
                        }
                        return draft
                      })
                    }
                    className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
              ))}
            </div>
          ) : null}

          {tab === 'json' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-mist-500">
                  Esquema JSON completo (editable y listo para exportar)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleCopyJson()}
                    className="rounded-md border border-ink-600 bg-ink-850 px-2 py-1 text-[10px] text-mist-300 hover:text-mist-100"
                  >
                    <span className="inline-flex items-center gap-1">
                      <Copy className="size-3" /> Copiar
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyJson}
                    className="rounded-md border border-accent/50 bg-accent/15 px-2 py-1 text-[10px] font-medium text-accent"
                  >
                    Aplicar JSON
                  </button>
                </div>
              </div>
              <textarea
                value={jsonText}
                onChange={(event) => setJsonText(event.target.value)}
                rows={12}
                spellCheck={false}
                className="w-full rounded-lg border border-ink-600 bg-ink-950 p-2.5 font-mono text-[10.5px] leading-relaxed text-mist-200"
              />
              {jsonError ? <p className="text-[10.5px] text-danger">{jsonError}</p> : null}
            </div>
          ) : null}
        </div>

        {/* Acciones de guardado / exportación */}
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-ink-700 pt-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSaveSkin()}
            className="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold"
          >
            <Save className="size-3.5" />
            Guardar y aplicar skin
          </button>
        </div>
      </div>
    </div>
  )
}
