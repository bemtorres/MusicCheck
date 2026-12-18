import type { InstalledSkin } from '@shared/skins'
import { applyAppearance, getStoredEffects, getStoredTheme, type EffectsId, type ThemeId } from '@/lib/theme'

const ACTIVE_SKIN_CACHE_KEY = 'musiccheck.activeSkin'

const MANAGED_CSS_VARS = [
  '--mc-accent',
  '--mc-accent-2',
  '--mc-ink-950',
  '--mc-ink-900',
  '--mc-ink-850',
  '--mc-ink-800',
  '--mc-ink-700',
  '--mc-ink-600',
  '--mc-ink-500',
  '--mc-ink-400',
  '--mc-mist-100',
  '--mc-mist-200',
  '--mc-mist-300',
  '--mc-mist-400',
  '--mc-mist-500',
  '--mc-mist-600',
  '--mc-approved',
  '--mc-warn',
  '--mc-danger',
  '--font-sans',
  '--font-display',
  '--font-body',
  '--font-mono',
  '--radius-xs',
  '--radius-sm',
  '--radius-md',
  '--radius-lg',
  '--radius-xl',
  '--radius-2xl',
  '--radius-card',
  '--radius-control',
  '--mc-skin-font-scale',
  '--mc-skin-letter-spacing',
  '--mc-skin-heading-transform',
  '--mc-skin-border-width',
  '--mc-skin-border-style',
  '--mc-skin-radius',
  '--mc-skin-panel-radius',
  '--mc-skin-panel-gap',
  '--mc-skin-panel-padding',
  '--mc-skin-panel-shadow',
  '--mc-skin-button-shadow',
  '--mc-skin-glow',
  '--mc-skin-hover-lift',
  '--mc-skin-radius-scale',
  '--mc-skin-glass-blur',
  '--mc-skin-glass-saturate',
  '--mc-skin-glass-opacity',
  '--mc-skin-glass-border-opacity',
  '--mc-skin-glass-shadow',
  '--mc-skin-topbar-bg',
  '--mc-skin-topbar-blur',
  '--mc-skin-topbar-height',
  '--mc-skin-topbar-border',
  '--mc-skin-sidebar-bg',
  '--mc-skin-sidebar-blur',
  '--mc-skin-sidebar-item-radius',
  '--mc-skin-sidebar-active-bg',
  '--mc-skin-sidebar-active-border',
  '--mc-skin-sidebar-active-text',
  '--mc-skin-browser-bg',
  '--mc-skin-browser-row-radius',
  '--mc-skin-browser-row-hover',
  '--mc-skin-browser-row-selected',
  '--mc-skin-browser-row-selected-border',
  '--mc-skin-browser-cover-radius',
  '--mc-skin-inspector-bg',
  '--mc-skin-inspector-blur',
  '--mc-skin-inspector-card-bg',
  '--mc-skin-inspector-card-radius',
  '--mc-skin-inspector-tab-color',
  '--mc-skin-player-bg',
  '--mc-skin-player-blur',
  '--mc-skin-player-border',
  '--mc-skin-player-track-bg',
  '--mc-skin-player-fill',
  '--mc-skin-player-play-bg',
  '--mc-skin-player-play-text',
  '--mc-skin-player-play-radius',
  '--mc-skin-player-play-glow',
  '--mc-skin-spectrum-style',
  '--mc-skin-spectrum-start',
  '--mc-skin-spectrum-mid',
  '--mc-skin-spectrum-end',
  '--mc-skin-spectrum-wave',
  '--mc-skin-spectrum-bg',
  '--mc-skin-spectrum-grid',
  '--mc-skin-spectrum-badge-bg',
  '--mc-skin-spectrum-badge-text',
  '--mc-skin-spectrum-glow',
  '--mc-skin-btn-radius',
  '--mc-skin-btn-primary-bg',
  '--mc-skin-btn-primary-text',
  '--mc-skin-btn-secondary-bg',
  '--mc-skin-btn-secondary-border',
  '--mc-skin-btn-secondary-text',
  '--mc-skin-btn-danger-bg',
  '--mc-skin-btn-danger-text',
  '--mc-skin-input-bg',
  '--mc-skin-input-border',
  '--mc-skin-input-focus',
  '--mc-skin-input-radius',
  '--mc-skin-star-active',
  '--mc-skin-star-inactive',
  '--mc-skin-scrollbar-width',
  '--mc-skin-scrollbar-thumb',
  '--mc-skin-scrollbar-thumb-hover',
  '--mc-skin-scrollbar-radius',
] as const

type SkinListener = (skin: InstalledSkin | null) => void

let currentSkin: InstalledSkin | null = null
const listeners = new Set<SkinListener>()

function setVar(root: HTMLElement, name: string, value: string | undefined): void {
  if (value !== undefined && value !== '') {
    root.style.setProperty(name, value)
  } else {
    root.style.removeProperty(name)
  }
}

export function clearSkinVars(): void {
  const root = document.documentElement
  for (const name of MANAGED_CSS_VARS) {
    root.style.removeProperty(name)
  }
  delete root.dataset.skin
  delete root.dataset.skinGlass
  delete root.dataset.skinWallpaper
  delete root.dataset.skinFloating
  delete root.dataset.skinWindowMaterial
}

export function applySkinToDocument(skin: InstalledSkin | null): void {
  currentSkin = skin
  const root = document.documentElement

  if (!skin) {
    clearSkinVars()
    applyAppearance(getStoredTheme(), getStoredEffects())
    emitSkinChange(null)
    return
  }

  clearSkinVars()

  const { theme, manifest } = skin
  const baseTheme = (theme.extends || 'dark') as ThemeId
  const borderMode = (theme.effects?.borderMode || 'none') as EffectsId
  applyAppearance(baseTheme, borderMode)

  root.dataset.skin = manifest.id
  if (theme.glass.enabled) {
    root.dataset.skinGlass = 'true'
  }
  if (
    theme.background.type !== 'none' ||
    theme.background.reactiveToCover ||
    (theme.background.pattern && theme.background.pattern !== 'none')
  ) {
    root.dataset.skinWallpaper = 'true'
  }
  if ((theme.borders?.panelGapPx ?? 0) > 0 || (theme.borders?.panelRadiusPx ?? 0) > 0) {
    root.dataset.skinFloating = 'true'
  }
  if (theme.glass.windowMaterial && theme.glass.windowMaterial !== 'none') {
    root.dataset.skinWindowMaterial = theme.glass.windowMaterial
  }

  // Paleta global completa (deriva automáticamente la rampa ink/mist para que no queden colores viejos)
  const p = theme.palette
  setVar(root, '--mc-accent', p.accent)
  setVar(root, '--mc-accent-2', p.accentSecondary)
  setVar(root, '--mc-ink-950', p.surfaceBase)
  setVar(root, '--mc-ink-900', p.surfaceElevated)
  setVar(root, '--mc-ink-850', p.surfaceCard ?? p.surfaceElevated)
  if (p.surfaceCard || p.surfaceElevated) {
    const card = p.surfaceCard ?? p.surfaceElevated!
    const border = p.border ?? card
    setVar(root, '--mc-ink-800', `color-mix(in srgb, ${card} 78%, ${border})`)
  }
  if (p.border) {
    setVar(root, '--mc-ink-700', p.border)
    const primary = p.textPrimary ?? '#ffffff'
    setVar(root, '--mc-ink-600', `color-mix(in srgb, ${p.border} 76%, ${primary})`)
    setVar(root, '--mc-ink-500', `color-mix(in srgb, ${p.border} 56%, ${primary})`)
    setVar(root, '--mc-ink-400', `color-mix(in srgb, ${p.border} 38%, ${primary})`)
  }
  setVar(root, '--mc-mist-100', p.textPrimary)
  if (p.textPrimary && p.textSecondary) {
    setVar(root, '--mc-mist-200', `color-mix(in srgb, ${p.textPrimary} 60%, ${p.textSecondary})`)
  } else if (p.textPrimary) {
    setVar(root, '--mc-mist-200', p.textPrimary)
  }
  setVar(root, '--mc-mist-300', p.textSecondary)
  if (p.textSecondary && p.textMuted) {
    setVar(root, '--mc-mist-400', `color-mix(in srgb, ${p.textSecondary} 55%, ${p.textMuted})`)
  }
  setVar(root, '--mc-mist-500', p.textMuted)
  if (p.textMuted && p.surfaceBase) {
    setVar(root, '--mc-mist-600', `color-mix(in srgb, ${p.textMuted} 72%, ${p.surfaceBase})`)
  }
  setVar(root, '--mc-approved', p.status?.approved)
  setVar(root, '--mc-warn', p.status?.needsWork)
  setVar(root, '--mc-danger', p.status?.rejected)

  // Tipografía global (sobrescribe también --font-sans de Tailwind)
  setVar(root, '--font-display', theme.typography.fontDisplay)
  setVar(root, '--font-body', theme.typography.fontBody)
  setVar(root, '--font-sans', theme.typography.fontBody)
  setVar(root, '--font-mono', theme.typography.fontMono)
  if (theme.typography.scale !== undefined) {
    setVar(root, '--mc-skin-font-scale', String(theme.typography.scale))
  }
  setVar(root, '--mc-skin-letter-spacing', theme.typography.letterSpacing)
  setVar(root, '--mc-skin-heading-transform', theme.typography.headingTransform)

  // Bordes y geometría global (sobrescribe todos los radios de Tailwind)
  const b = theme.borders
  if (b) {
    if (b.widthPx !== undefined) setVar(root, '--mc-skin-border-width', `${b.widthPx}px`)
    if (b.style) setVar(root, '--mc-skin-border-style', b.style)
    if (b.radiusPx !== undefined) {
      const r = b.radiusPx
      setVar(root, '--mc-skin-radius', `${r}px`)
      setVar(root, '--radius-xs', `${Math.max(0, Math.round(r * 0.35))}px`)
      setVar(root, '--radius-sm', `${Math.max(0, Math.round(r * 0.55))}px`)
      setVar(root, '--radius-md', `${Math.max(0, Math.round(r * 0.8))}px`)
      setVar(root, '--radius-lg', `${r}px`)
      setVar(root, '--radius-xl', `${Math.round(r * 1.25)}px`)
      setVar(root, '--radius-2xl', `${Math.round(r * 1.5)}px`)
      setVar(root, '--radius-card', `${Math.round(r * 1.2)}px`)
      setVar(root, '--radius-control', `${r}px`)
    }
    if (b.panelRadiusPx !== undefined) setVar(root, '--mc-skin-panel-radius', `${b.panelRadiusPx}px`)
    if (b.panelGapPx !== undefined) setVar(root, '--mc-skin-panel-gap', `${b.panelGapPx}px`)
    if (b.panelPaddingPx !== undefined) setVar(root, '--mc-skin-panel-padding', `${b.panelPaddingPx}px`)
    setVar(root, '--mc-skin-panel-shadow', b.panelShadow)
    setVar(root, '--mc-skin-button-shadow', b.buttonShadow)
  }

  // Efectos globales
  if (theme.effects.glowIntensity !== undefined) {
    setVar(root, '--mc-skin-glow', String(theme.effects.glowIntensity))
  }
  if (theme.effects.hoverLiftPx !== undefined) {
    setVar(root, '--mc-skin-hover-lift', `${theme.effects.hoverLiftPx}px`)
  }
  if (theme.effects.radiusScale !== undefined) {
    setVar(root, '--mc-skin-radius-scale', String(theme.effects.radiusScale))
  }

  // Glassmorphism global
  if (theme.glass.blurPx !== undefined) {
    setVar(root, '--mc-skin-glass-blur', `${theme.glass.blurPx}px`)
  }
  if (theme.glass.saturate !== undefined) {
    setVar(root, '--mc-skin-glass-saturate', String(theme.glass.saturate))
  }
  if (theme.glass.panelOpacity !== undefined) {
    setVar(root, '--mc-skin-glass-opacity', `${Math.round(theme.glass.panelOpacity * 100)}%`)
  }
  if (theme.glass.borderOpacity !== undefined) {
    setVar(root, '--mc-skin-glass-border-opacity', `${Math.round(theme.glass.borderOpacity * 100)}%`)
  }
  if (theme.glass.shadowStrength !== undefined) {
    setVar(root, '--mc-skin-glass-shadow', String(theme.glass.shadowStrength))
  }

  // Componentes
  const c = theme.components
  setVar(root, '--mc-skin-topbar-bg', c.topBar?.background)
  if (c.topBar?.blurPx !== undefined) setVar(root, '--mc-skin-topbar-blur', `${c.topBar.blurPx}px`)
  if (c.topBar?.heightPx !== undefined) setVar(root, '--mc-skin-topbar-height', `${c.topBar.heightPx}px`)
  setVar(root, '--mc-skin-topbar-border', c.topBar?.borderBottom)

  setVar(root, '--mc-skin-sidebar-bg', c.sidebar?.background)
  if (c.sidebar?.blurPx !== undefined) setVar(root, '--mc-skin-sidebar-blur', `${c.sidebar.blurPx}px`)
  if (c.sidebar?.itemRadiusPx !== undefined) {
    setVar(root, '--mc-skin-sidebar-item-radius', `${c.sidebar.itemRadiusPx}px`)
  }
  setVar(root, '--mc-skin-sidebar-active-bg', c.sidebar?.activeBackground)
  setVar(root, '--mc-skin-sidebar-active-border', c.sidebar?.activeBorder)
  setVar(root, '--mc-skin-sidebar-active-text', c.sidebar?.activeText)

  setVar(root, '--mc-skin-browser-bg', c.songBrowser?.background)
  if (c.songBrowser?.rowRadiusPx !== undefined) {
    setVar(root, '--mc-skin-browser-row-radius', `${c.songBrowser.rowRadiusPx}px`)
  }
  setVar(root, '--mc-skin-browser-row-hover', c.songBrowser?.rowHoverBg)
  setVar(root, '--mc-skin-browser-row-selected', c.songBrowser?.rowSelectedBg)
  setVar(root, '--mc-skin-browser-row-selected-border', c.songBrowser?.rowSelectedBorder)
  if (c.songBrowser?.coverRadiusPx !== undefined) {
    setVar(root, '--mc-skin-browser-cover-radius', `${c.songBrowser.coverRadiusPx}px`)
  }

  setVar(root, '--mc-skin-inspector-bg', c.inspector?.background)
  if (c.inspector?.blurPx !== undefined) {
    setVar(root, '--mc-skin-inspector-blur', `${c.inspector.blurPx}px`)
  }
  setVar(root, '--mc-skin-inspector-card-bg', c.inspector?.cardBackground)
  if (c.inspector?.cardRadiusPx !== undefined) {
    setVar(root, '--mc-skin-inspector-card-radius', `${c.inspector.cardRadiusPx}px`)
  }
  setVar(root, '--mc-skin-inspector-tab-color', c.inspector?.tabIndicatorColor)

  setVar(root, '--mc-skin-player-bg', c.player?.background)
  if (c.player?.blurPx !== undefined) setVar(root, '--mc-skin-player-blur', `${c.player.blurPx}px`)
  setVar(root, '--mc-skin-player-border', c.player?.borderTop)
  setVar(root, '--mc-skin-player-track-bg', c.player?.progressTrackBg)
  setVar(root, '--mc-skin-player-fill', c.player?.progressFill)
  setVar(root, '--mc-skin-player-play-bg', c.player?.playButtonBg)
  setVar(root, '--mc-skin-player-play-text', c.player?.playButtonText)
  if (c.player?.playButtonRadiusPx !== undefined) {
    setVar(root, '--mc-skin-player-play-radius', `${c.player.playButtonRadiusPx}px`)
  }
  setVar(root, '--mc-skin-player-play-glow', c.player?.playButtonGlow)

  setVar(root, '--mc-skin-spectrum-style', c.visualizer?.barStyle)
  setVar(root, '--mc-skin-spectrum-start', c.visualizer?.barColorStart)
  setVar(root, '--mc-skin-spectrum-mid', c.visualizer?.barColorMid)
  setVar(root, '--mc-skin-spectrum-end', c.visualizer?.barColorEnd)
  setVar(root, '--mc-skin-spectrum-wave', c.visualizer?.waveformColor)
  setVar(root, '--mc-skin-spectrum-bg', c.visualizer?.background)
  setVar(root, '--mc-skin-spectrum-grid', c.visualizer?.gridColor)
  setVar(root, '--mc-skin-spectrum-badge-bg', c.visualizer?.badgeBg)
  setVar(root, '--mc-skin-spectrum-badge-text', c.visualizer?.badgeText)
  if (c.visualizer?.glow !== undefined) {
    setVar(root, '--mc-skin-spectrum-glow', c.visualizer.glow ? '1' : '0')
  }

  if (c.buttons?.radiusPx !== undefined) setVar(root, '--mc-skin-btn-radius', `${c.buttons.radiusPx}px`)
  setVar(root, '--mc-skin-btn-primary-bg', c.buttons?.primaryBg)
  setVar(root, '--mc-skin-btn-primary-text', c.buttons?.primaryText)
  setVar(root, '--mc-skin-btn-secondary-bg', c.buttons?.secondaryBg)
  setVar(root, '--mc-skin-btn-secondary-border', c.buttons?.secondaryBorder)
  setVar(root, '--mc-skin-btn-secondary-text', c.buttons?.secondaryText)
  setVar(root, '--mc-skin-btn-danger-bg', c.buttons?.dangerBg)
  setVar(root, '--mc-skin-btn-danger-text', c.buttons?.dangerText)

  setVar(root, '--mc-skin-input-bg', c.inputs?.background)
  setVar(root, '--mc-skin-input-border', c.inputs?.border)
  setVar(root, '--mc-skin-input-focus', c.inputs?.focusBorder)
  if (c.inputs?.radiusPx !== undefined) setVar(root, '--mc-skin-input-radius', `${c.inputs.radiusPx}px`)

  setVar(root, '--mc-skin-star-active', c.stars?.activeColor)
  setVar(root, '--mc-skin-star-inactive', c.stars?.inactiveColor)

  if (c.scrollbars?.widthPx !== undefined) {
    setVar(root, '--mc-skin-scrollbar-width', `${c.scrollbars.widthPx}px`)
  }
  setVar(root, '--mc-skin-scrollbar-thumb', c.scrollbars?.thumbColor)
  setVar(root, '--mc-skin-scrollbar-thumb-hover', c.scrollbars?.thumbHoverColor)
  if (c.scrollbars?.radiusPx !== undefined) {
    setVar(root, '--mc-skin-scrollbar-radius', `${c.scrollbars.radiusPx}px`)
  }

  emitSkinChange(skin)
}

export function getCurrentSkin(): InstalledSkin | null {
  return currentSkin
}

export function subscribeSkinChange(listener: SkinListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function emitSkinChange(skin: InstalledSkin | null): void {
  for (const listener of listeners) {
    listener(skin)
  }
}

export function cacheActiveSkin(skin: InstalledSkin | null): void {
  try {
    if (skin) {
      window.localStorage.setItem(ACTIVE_SKIN_CACHE_KEY, JSON.stringify(skin))
    } else {
      window.localStorage.removeItem(ACTIVE_SKIN_CACHE_KEY)
    }
  } catch {
    /* almacenamiento no disponible */
  }
}

export function initCachedSkin(): void {
  try {
    const raw = window.localStorage.getItem(ACTIVE_SKIN_CACHE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw) as InstalledSkin
    if (parsed && parsed.manifest && parsed.theme) {
      applySkinToDocument(parsed)
    }
  } catch {
    /* caché corrupto o no disponible */
  }
}

export function resolveSkinWallpaperUrl(
  skin: InstalledSkin | null,
  activeCoverUrl?: string | null,
): string | null {
  if (!skin) return null
  const bg = skin.theme.background
  if (bg.reactiveToCover && activeCoverUrl) {
    return activeCoverUrl
  }
  if (bg.type !== 'image' || !bg.source) return null
  if (bg.source.startsWith('data:image/')) return bg.source
  if (!skin.assetBaseUrl) return null
  const base = `${skin.assetBaseUrl.replace(/\/+$/, '')}/${bg.source.replace(/^\/+/, '')}`
  return skin.wallpaperVersion ? `${base}?v=${skin.wallpaperVersion}` : base
}
