/**
 * Contrato y validación del sistema de Plugins Visuales (.mcskin / theme.json).
 * Compartido entre Main Process, Preload y Renderer (sin dependencias de Node/Electron).
 */

export const SKIN_SCHEMA_VERSION = 1

export type SkinBaseTheme =
  | 'dark'
  | 'light'
  | 'neon'
  | 'aurora'
  | 'sunset'
  | 'relax'
  | 'relax-dark'
  | 'relax-light'

export type SkinBorderMode = 'none' | 'breath' | 'rainbow'
export type SkinBorderStyle = 'solid' | 'dashed' | 'double'
export type SkinBackgroundType = 'none' | 'solid' | 'gradient' | 'image'
export type SkinBackgroundFit = 'cover' | 'contain' | 'fill'
export type SkinBackgroundPattern = 'none' | 'grid' | 'dots' | 'scanlines' | 'pixel-blocks'
export type SkinHeadingTransform = 'none' | 'uppercase' | 'lowercase'
export type SkinVisualizerStyle = 'bars' | 'blocks' | 'mirror'
export type SkinWindowMaterial = 'none' | 'acrylic' | 'mica' | 'tabbed'

export interface SkinManifest {
  schemaVersion: number
  id: string
  name: string
  author: string
  description: string
  version: string
  minAppVersion: string
  colorScheme: 'dark' | 'light'
  tags: string[]
  entry: string
  preview?: string
  license?: {
    type: 'free' | 'paid'
    marketplaceId?: string
  }
  signature?: string
}

export interface SkinTheme {
  extends: SkinBaseTheme
  palette: {
    accent?: string
    accentSecondary?: string
    surfaceBase?: string
    surfaceElevated?: string
    surfaceCard?: string
    textPrimary?: string
    textSecondary?: string
    textMuted?: string
    border?: string
    status?: {
      pending?: string
      approved?: string
      needsWork?: string
      rejected?: string
    }
  }
  background: {
    type: SkinBackgroundType
    color?: string
    gradient?: string
    source?: string
    sourceUrl?: string
    reactiveToCover?: boolean
    fit?: SkinBackgroundFit
    position?: string
    opacity?: number
    blurPx?: number
    brightness?: number
    saturate?: number
    vignette?: number
    noiseOpacity?: number
    overlayGradient?: string
    pattern?: SkinBackgroundPattern
    patternOpacity?: number
  }
  borders: {
    widthPx?: number
    style?: SkinBorderStyle
    radiusPx?: number
    panelRadiusPx?: number
    panelGapPx?: number
    panelPaddingPx?: number
    panelShadow?: string
    buttonShadow?: string
  }
  glass: {
    enabled: boolean
    windowMaterial?: SkinWindowMaterial
    blurPx?: number
    saturate?: number
    panelOpacity?: number
    borderOpacity?: number
    shadowStrength?: number
  }
  typography: {
    fontDisplay?: string
    fontBody?: string
    fontMono?: string
    scale?: number
    letterSpacing?: string
    headingTransform?: SkinHeadingTransform
  }
  effects: {
    borderMode?: SkinBorderMode
    glowIntensity?: number
    hoverLiftPx?: number
    radiusScale?: number
  }
  components: {
    topBar?: {
      background?: string
      blurPx?: number
      heightPx?: number
      borderBottom?: string
    }
    sidebar?: {
      background?: string
      blurPx?: number
      itemRadiusPx?: number
      activeBackground?: string
      activeBorder?: string
      activeText?: string
    }
    songBrowser?: {
      background?: string
      rowRadiusPx?: number
      rowHoverBg?: string
      rowSelectedBg?: string
      rowSelectedBorder?: string
      coverRadiusPx?: number
    }
    inspector?: {
      background?: string
      blurPx?: number
      cardBackground?: string
      cardRadiusPx?: number
      tabIndicatorColor?: string
    }
    player?: {
      background?: string
      blurPx?: number
      borderTop?: string
      progressTrackBg?: string
      progressFill?: string
      playButtonBg?: string
      playButtonText?: string
      playButtonRadiusPx?: number
      playButtonGlow?: string
    }
    visualizer?: {
      barStyle?: SkinVisualizerStyle
      barColorStart?: string
      barColorMid?: string
      barColorEnd?: string
      waveformColor?: string
      background?: string
      gridColor?: string
      badgeBg?: string
      badgeText?: string
      glow?: boolean
    }
    buttons?: {
      radiusPx?: number
      primaryBg?: string
      primaryText?: string
      secondaryBg?: string
      secondaryBorder?: string
      secondaryText?: string
      dangerBg?: string
      dangerText?: string
    }
    inputs?: {
      background?: string
      border?: string
      focusBorder?: string
      radiusPx?: number
    }
    stars?: {
      activeColor?: string
      inactiveColor?: string
    }
    scrollbars?: {
      widthPx?: number
      thumbColor?: string
      thumbHoverColor?: string
      radiusPx?: number
    }
  }
}

export interface InstalledSkin {
  manifest: SkinManifest
  theme: SkinTheme
  source: 'local' | 'marketplace'
  installedAt: string
  assetBaseUrl: string
  wallpaperVersion?: number
}

export interface SkinSavePayload {
  manifest: SkinManifest
  theme: SkinTheme
  /** Ruta absoluta local de una imagen de fondo seleccionada para copiar a assets/ */
  wallpaperFilePath?: string | null
}

export const DEFAULT_SKIN_THEME: SkinTheme = {
  extends: 'dark',
  palette: {
    accent: '#ffae2b',
    accentSecondary: '#ff4d3d',
    surfaceBase: '#0d0b09',
    surfaceElevated: '#15110e',
    surfaceCard: '#1c1712',
    textPrimary: '#fff8ef',
    textSecondary: '#ddc6a9',
    textMuted: '#92765d',
    border: '#38291f',
    status: {
      pending: '#b79b7c',
      approved: '#b7d66b',
      needsWork: '#ff8b36',
      rejected: '#ee6680',
    },
  },
  background: {
    type: 'none',
    color: '#0d0b09',
    gradient: 'radial-gradient(circle at 20% 20%, rgba(255, 174, 43, 0.22), rgba(13, 11, 9, 0.96) 65%)',
    source: '',
    sourceUrl: '',
    reactiveToCover: false,
    fit: 'cover',
    position: 'center',
    opacity: 0.85,
    blurPx: 0,
    brightness: 0.9,
    saturate: 1.1,
    vignette: 0.2,
    noiseOpacity: 0.03,
    overlayGradient: 'linear-gradient(135deg, rgba(13,11,9,0.68), rgba(255,77,61,0.10))',
    pattern: 'none',
    patternOpacity: 0.14,
  },
  borders: {
    widthPx: 1,
    style: 'solid',
    radiusPx: 10,
    panelRadiusPx: 0,
    panelGapPx: 0,
    panelPaddingPx: 0,
    panelShadow: '',
    buttonShadow: '',
  },
  glass: {
    enabled: false,
    windowMaterial: 'none',
    blurPx: 18,
    saturate: 1.25,
    panelOpacity: 0.76,
    borderOpacity: 0.24,
    shadowStrength: 0.35,
  },
  typography: {
    fontDisplay: '',
    fontBody: '',
    fontMono: '',
    scale: 1,
    letterSpacing: 'normal',
    headingTransform: 'none',
  },
  effects: {
    borderMode: 'none',
    glowIntensity: 0.5,
    hoverLiftPx: 0,
    radiusScale: 1,
  },
  components: {
    topBar: {
      background: '',
      blurPx: 16,
      heightPx: 52,
      borderBottom: '',
    },
    sidebar: {
      background: '',
      blurPx: 18,
      itemRadiusPx: 8,
      activeBackground: '',
      activeBorder: '',
      activeText: '',
    },
    songBrowser: {
      background: '',
      rowRadiusPx: 8,
      rowHoverBg: '',
      rowSelectedBg: '',
      rowSelectedBorder: '',
      coverRadiusPx: 6,
    },
    inspector: {
      background: '',
      blurPx: 18,
      cardBackground: '',
      cardRadiusPx: 12,
      tabIndicatorColor: '',
    },
    player: {
      background: '',
      blurPx: 20,
      borderTop: '',
      progressTrackBg: '',
      progressFill: '',
      playButtonBg: '',
      playButtonText: '',
      playButtonRadiusPx: 999,
      playButtonGlow: '',
    },
    visualizer: {
      barStyle: 'bars',
      barColorStart: '',
      barColorMid: '',
      barColorEnd: '',
      waveformColor: '',
      background: '',
      gridColor: '',
      badgeBg: '',
      badgeText: '',
      glow: true,
    },
    buttons: {
      radiusPx: 8,
      primaryBg: '',
      primaryText: '',
      secondaryBg: '',
      secondaryBorder: '',
      secondaryText: '',
      dangerBg: '',
      dangerText: '',
    },
    inputs: {
      background: '',
      border: '',
      focusBorder: '',
      radiusPx: 8,
    },
    stars: {
      activeColor: '',
      inactiveColor: '',
    },
    scrollbars: {
      widthPx: 8,
      thumbColor: '',
      thumbHoverColor: '',
      radiusPx: 999,
    },
  },
}

const VALID_BASE_THEMES = new Set<SkinBaseTheme>([
  'dark',
  'light',
  'neon',
  'aurora',
  'sunset',
  'relax',
  'relax-dark',
  'relax-light',
])

const VALID_BORDER_MODES = new Set<SkinBorderMode>(['none', 'breath', 'rainbow'])
const VALID_BORDER_STYLES = new Set<SkinBorderStyle>(['solid', 'dashed', 'double'])
const VALID_BG_TYPES = new Set<SkinBackgroundType>(['none', 'solid', 'gradient', 'image'])
const VALID_BG_FITS = new Set<SkinBackgroundFit>(['cover', 'contain', 'fill'])
const VALID_BG_PATTERNS = new Set<SkinBackgroundPattern>([
  'none',
  'grid',
  'dots',
  'scanlines',
  'pixel-blocks',
])
const VALID_HEADING_TRANSFORMS = new Set<SkinHeadingTransform>(['none', 'uppercase', 'lowercase'])
const VALID_VISUALIZER_STYLES = new Set<SkinVisualizerStyle>(['bars', 'blocks', 'mirror'])
const VALID_WINDOW_MATERIALS = new Set<SkinWindowMaterial>(['none', 'acrylic', 'mica', 'tabbed'])
const SAFE_LETTER_SPACING_RE = /^(normal|-?[0-9.]+(em|px))$/

const SAFE_COLOR_RE =
  /^(#[0-9a-fA-F]{3,8}|(rgb|rgba|hsl|hsla|oklch|oklab)\([0-9a-zA-Z.,%\s/+-]+\)|transparent)$/
const SAFE_GRADIENT_RE =
  /^(linear-gradient|radial-gradient|conic-gradient)\([0-9a-zA-Z#.,%\s/+-]+\)$/
const SAFE_BORDER_RE = /^[0-9.]+px\s+(solid|dashed|dotted)\s+[0-9a-zA-Z#.,%\s/()+-]+$/
const SAFE_SHADOW_RE = /^[0-9a-zA-Z#.,%\s/()+-]{1,120}$/
const SAFE_FONT_RE = /^[0-9a-zA-Z\s,'"-]{1,120}$/
const SAFE_POSITION_RE = /^[0-9a-zA-Z%\s-]{1,40}$/
const SAFE_SKIN_ID_RE = /^[a-z0-9][a-z0-9._-]{1,62}$/

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.min(max, Math.max(min, num))
}

export function sanitizeColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed || !SAFE_COLOR_RE.test(trimmed)) return undefined
  return trimmed
}

export function sanitizePaint(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed) return undefined
  if (SAFE_COLOR_RE.test(trimmed) || SAFE_GRADIENT_RE.test(trimmed)) return trimmed
  return undefined
}

export function sanitizeBorder(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed || !SAFE_BORDER_RE.test(trimmed)) return undefined
  return trimmed
}

export function sanitizeShadow(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed || trimmed.includes('url(') || !SAFE_SHADOW_RE.test(trimmed)) return undefined
  return trimmed
}

export function sanitizeFont(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed || !SAFE_FONT_RE.test(trimmed)) return undefined
  return trimmed
}

export function sanitizeAssetSource(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim().replace(/\\/g, '/')
  if (!trimmed) return undefined
  // Solo rutas relativas dentro de assets/ (bloquea path traversal, http://, javascript:, data:)
  if (trimmed.includes('..') || trimmed.startsWith('/') || /^[a-zA-Z]+:/.test(trimmed)) {
    return undefined
  }
  if (!/^assets\/[a-zA-Z0-9._/-]+\.(webp|png|jpg|jpeg|avif|gif)$/i.test(trimmed)) {
    return undefined
  }
  return trimmed
}

export function sanitizeImageUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 1024) return undefined
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined
    return parsed.toString()
  } catch {
    return undefined
  }
}

export function sanitizeSkinId(raw: unknown): string {
  const str = typeof raw === 'string' ? raw.trim().toLowerCase() : ''
  const cleaned = str.replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)
  if (SAFE_SKIN_ID_RE.test(cleaned)) return cleaned
  return `custom.skin-${Date.now()}`
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

export function sanitizeSkinManifest(raw: unknown): SkinManifest {
  const obj = asRecord(raw)
  const licenseObj = asRecord(obj.license)
  const tags = Array.isArray(obj.tags)
    ? obj.tags
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim().slice(0, 24))
        .slice(0, 8)
    : []

  return {
    schemaVersion: SKIN_SCHEMA_VERSION,
    id: sanitizeSkinId(obj.id),
    name:
      typeof obj.name === 'string' && obj.name.trim()
        ? obj.name.trim().slice(0, 64)
        : 'Skin personalizada',
    author:
      typeof obj.author === 'string' && obj.author.trim()
        ? obj.author.trim().slice(0, 48)
        : 'Comunidad',
    description:
      typeof obj.description === 'string' ? obj.description.trim().slice(0, 240) : '',
    version:
      typeof obj.version === 'string' && /^\d+\.\d+\.\d+/.test(obj.version.trim())
        ? obj.version.trim().slice(0, 20)
        : '1.0.0',
    minAppVersion:
      typeof obj.minAppVersion === 'string' && obj.minAppVersion.trim()
        ? obj.minAppVersion.trim().slice(0, 20)
        : '1.0.0',
    colorScheme: obj.colorScheme === 'light' ? 'light' : 'dark',
    tags,
    entry: 'theme.json',
    preview: typeof obj.preview === 'string' ? obj.preview.trim().slice(0, 80) : undefined,
    license:
      licenseObj.type === 'paid'
        ? {
            type: 'paid',
            marketplaceId:
              typeof licenseObj.marketplaceId === 'string'
                ? licenseObj.marketplaceId.trim().slice(0, 64)
                : undefined,
          }
        : { type: 'free' },
    signature: typeof obj.signature === 'string' ? obj.signature.trim().slice(0, 256) : undefined,
  }
}

export function sanitizeSkinTheme(raw: unknown): SkinTheme {
  const obj = asRecord(raw)
  const palette = asRecord(obj.palette)
  const status = asRecord(palette.status)
  const background = asRecord(obj.background)
  const borders = asRecord(obj.borders)
  const glass = asRecord(obj.glass)
  const typography = asRecord(obj.typography)
  const effects = asRecord(obj.effects)
  const components = asRecord(obj.components)

  const topBar = asRecord(components.topBar)
  const sidebar = asRecord(components.sidebar)
  const songBrowser = asRecord(components.songBrowser)
  const inspector = asRecord(components.inspector)
  const player = asRecord(components.player)
  const visualizer = asRecord(components.visualizer)
  const buttons = asRecord(components.buttons)
  const inputs = asRecord(components.inputs)
  const stars = asRecord(components.stars)
  const scrollbars = asRecord(components.scrollbars)

  const baseTheme =
    typeof obj.extends === 'string' && VALID_BASE_THEMES.has(obj.extends as SkinBaseTheme)
      ? (obj.extends as SkinBaseTheme)
      : 'dark'

  const bgType =
    typeof background.type === 'string' && VALID_BG_TYPES.has(background.type as SkinBackgroundType)
      ? (background.type as SkinBackgroundType)
      : 'none'

  const bgFit =
    typeof background.fit === 'string' && VALID_BG_FITS.has(background.fit as SkinBackgroundFit)
      ? (background.fit as SkinBackgroundFit)
      : 'cover'

  const bgPattern =
    typeof background.pattern === 'string' &&
    VALID_BG_PATTERNS.has(background.pattern as SkinBackgroundPattern)
      ? (background.pattern as SkinBackgroundPattern)
      : 'none'

  const borderStyle =
    typeof borders.style === 'string' && VALID_BORDER_STYLES.has(borders.style as SkinBorderStyle)
      ? (borders.style as SkinBorderStyle)
      : 'solid'

  const headingTransform =
    typeof typography.headingTransform === 'string' &&
    VALID_HEADING_TRANSFORMS.has(typography.headingTransform as SkinHeadingTransform)
      ? (typography.headingTransform as SkinHeadingTransform)
      : 'none'

  const visualizerStyle =
    typeof visualizer.barStyle === 'string' &&
    VALID_VISUALIZER_STYLES.has(visualizer.barStyle as SkinVisualizerStyle)
      ? (visualizer.barStyle as SkinVisualizerStyle)
      : 'bars'

  const windowMaterial =
    typeof glass.windowMaterial === 'string' &&
    VALID_WINDOW_MATERIALS.has(glass.windowMaterial as SkinWindowMaterial)
      ? (glass.windowMaterial as SkinWindowMaterial)
      : 'none'

  const letterSpacing =
    typeof typography.letterSpacing === 'string' &&
    SAFE_LETTER_SPACING_RE.test(typography.letterSpacing.trim())
      ? typography.letterSpacing.trim()
      : 'normal'

  const borderMode =
    typeof effects.borderMode === 'string' &&
    VALID_BORDER_MODES.has(effects.borderMode as SkinBorderMode)
      ? (effects.borderMode as SkinBorderMode)
      : 'none'

  const bgPosition =
    typeof background.position === 'string' && SAFE_POSITION_RE.test(background.position.trim())
      ? background.position.trim()
      : 'center'

  return {
    extends: baseTheme,
    palette: {
      accent: sanitizeColor(palette.accent),
      accentSecondary: sanitizeColor(palette.accentSecondary),
      surfaceBase: sanitizeColor(palette.surfaceBase),
      surfaceElevated: sanitizeColor(palette.surfaceElevated),
      surfaceCard: sanitizeColor(palette.surfaceCard),
      textPrimary: sanitizeColor(palette.textPrimary),
      textSecondary: sanitizeColor(palette.textSecondary),
      textMuted: sanitizeColor(palette.textMuted),
      border: sanitizeColor(palette.border),
      status: {
        pending: sanitizeColor(status.pending),
        approved: sanitizeColor(status.approved),
        needsWork: sanitizeColor(status.needsWork),
        rejected: sanitizeColor(status.rejected),
      },
    },
    background: {
      type: bgType,
      color: sanitizeColor(background.color),
      gradient: sanitizePaint(background.gradient),
      source: sanitizeAssetSource(background.source),
      sourceUrl: sanitizeImageUrl(background.sourceUrl),
      reactiveToCover: Boolean(background.reactiveToCover),
      fit: bgFit,
      position: bgPosition,
      opacity: clampNumber(background.opacity, 0, 1, 0.85),
      blurPx: clampNumber(background.blurPx, 0, 60, 0),
      brightness: clampNumber(background.brightness, 0.2, 1.6, 0.9),
      saturate: clampNumber(background.saturate, 0, 2.5, 1.1),
      vignette: clampNumber(background.vignette, 0, 1, 0.2),
      noiseOpacity: clampNumber(background.noiseOpacity, 0, 0.3, 0.03),
      overlayGradient: sanitizePaint(background.overlayGradient),
      pattern: bgPattern,
      patternOpacity: clampNumber(background.patternOpacity, 0, 0.45, 0.14),
    },
    borders: {
      widthPx: borders.widthPx !== undefined ? clampNumber(borders.widthPx, 0, 4, 1) : 1,
      style: borderStyle,
      radiusPx: borders.radiusPx !== undefined ? clampNumber(borders.radiusPx, 0, 28, 10) : undefined,
      panelRadiusPx:
        borders.panelRadiusPx !== undefined ? clampNumber(borders.panelRadiusPx, 0, 28, 0) : 0,
      panelGapPx: borders.panelGapPx !== undefined ? clampNumber(borders.panelGapPx, 0, 18, 0) : 0,
      panelPaddingPx:
        borders.panelPaddingPx !== undefined ? clampNumber(borders.panelPaddingPx, 0, 18, 0) : 0,
      panelShadow: sanitizeShadow(borders.panelShadow),
      buttonShadow: sanitizeShadow(borders.buttonShadow),
    },
    glass: {
      enabled: Boolean(glass.enabled),
      windowMaterial,
      blurPx: clampNumber(glass.blurPx, 0, 48, 18),
      saturate: clampNumber(glass.saturate, 0.8, 2.2, 1.25),
      panelOpacity: clampNumber(glass.panelOpacity, 0.2, 1, 0.76),
      borderOpacity: clampNumber(glass.borderOpacity, 0, 1, 0.24),
      shadowStrength: clampNumber(glass.shadowStrength, 0, 1, 0.35),
    },
    typography: {
      fontDisplay: sanitizeFont(typography.fontDisplay),
      fontBody: sanitizeFont(typography.fontBody),
      fontMono: sanitizeFont(typography.fontMono),
      scale: clampNumber(typography.scale, 0.85, 1.2, 1),
      letterSpacing,
      headingTransform,
    },
    effects: {
      borderMode,
      glowIntensity: clampNumber(effects.glowIntensity, 0, 1.5, 0.5),
      hoverLiftPx: clampNumber(effects.hoverLiftPx, 0, 6, 0),
      radiusScale: clampNumber(effects.radiusScale, 0.5, 2, 1),
    },
    components: {
      topBar: {
        background: sanitizePaint(topBar.background),
        blurPx: topBar.blurPx !== undefined ? clampNumber(topBar.blurPx, 0, 48, 16) : undefined,
        heightPx: topBar.heightPx !== undefined ? clampNumber(topBar.heightPx, 40, 72, 52) : undefined,
        borderBottom: sanitizeBorder(topBar.borderBottom),
      },
      sidebar: {
        background: sanitizePaint(sidebar.background),
        blurPx: sidebar.blurPx !== undefined ? clampNumber(sidebar.blurPx, 0, 48, 18) : undefined,
        itemRadiusPx:
          sidebar.itemRadiusPx !== undefined ? clampNumber(sidebar.itemRadiusPx, 0, 24, 8) : undefined,
        activeBackground: sanitizePaint(sidebar.activeBackground),
        activeBorder: sanitizeBorder(sidebar.activeBorder),
        activeText: sanitizeColor(sidebar.activeText),
      },
      songBrowser: {
        background: sanitizePaint(songBrowser.background),
        rowRadiusPx:
          songBrowser.rowRadiusPx !== undefined
            ? clampNumber(songBrowser.rowRadiusPx, 0, 24, 8)
            : undefined,
        rowHoverBg: sanitizePaint(songBrowser.rowHoverBg),
        rowSelectedBg: sanitizePaint(songBrowser.rowSelectedBg),
        rowSelectedBorder: sanitizeBorder(songBrowser.rowSelectedBorder),
        coverRadiusPx:
          songBrowser.coverRadiusPx !== undefined
            ? clampNumber(songBrowser.coverRadiusPx, 0, 24, 6)
            : undefined,
      },
      inspector: {
        background: sanitizePaint(inspector.background),
        blurPx: inspector.blurPx !== undefined ? clampNumber(inspector.blurPx, 0, 48, 18) : undefined,
        cardBackground: sanitizePaint(inspector.cardBackground),
        cardRadiusPx:
          inspector.cardRadiusPx !== undefined
            ? clampNumber(inspector.cardRadiusPx, 0, 28, 12)
            : undefined,
        tabIndicatorColor: sanitizeColor(inspector.tabIndicatorColor),
      },
      player: {
        background: sanitizePaint(player.background),
        blurPx: player.blurPx !== undefined ? clampNumber(player.blurPx, 0, 48, 20) : undefined,
        borderTop: sanitizeBorder(player.borderTop),
        progressTrackBg: sanitizePaint(player.progressTrackBg),
        progressFill: sanitizePaint(player.progressFill),
        playButtonBg: sanitizePaint(player.playButtonBg),
        playButtonText: sanitizeColor(player.playButtonText),
        playButtonRadiusPx:
          player.playButtonRadiusPx !== undefined
            ? clampNumber(player.playButtonRadiusPx, 0, 999, 999)
            : undefined,
        playButtonGlow: sanitizeShadow(player.playButtonGlow),
      },
      visualizer: {
        barStyle: visualizerStyle,
        barColorStart: sanitizeColor(visualizer.barColorStart),
        barColorMid: sanitizeColor(visualizer.barColorMid),
        barColorEnd: sanitizeColor(visualizer.barColorEnd),
        waveformColor: sanitizeColor(visualizer.waveformColor),
        background: sanitizeColor(visualizer.background),
        gridColor: sanitizeColor(visualizer.gridColor),
        badgeBg: sanitizeColor(visualizer.badgeBg),
        badgeText: sanitizeColor(visualizer.badgeText),
        glow: visualizer.glow !== undefined ? Boolean(visualizer.glow) : true,
      },
      buttons: {
        radiusPx:
          buttons.radiusPx !== undefined ? clampNumber(buttons.radiusPx, 0, 999, 8) : undefined,
        primaryBg: sanitizePaint(buttons.primaryBg),
        primaryText: sanitizeColor(buttons.primaryText),
        secondaryBg: sanitizePaint(buttons.secondaryBg),
        secondaryBorder: sanitizeBorder(buttons.secondaryBorder),
        secondaryText: sanitizeColor(buttons.secondaryText),
        dangerBg: sanitizePaint(buttons.dangerBg),
        dangerText: sanitizeColor(buttons.dangerText),
      },
      inputs: {
        background: sanitizePaint(inputs.background),
        border: sanitizeBorder(inputs.border),
        focusBorder: sanitizeColor(inputs.focusBorder),
        radiusPx: inputs.radiusPx !== undefined ? clampNumber(inputs.radiusPx, 0, 24, 8) : undefined,
      },
      stars: {
        activeColor: sanitizeColor(stars.activeColor),
        inactiveColor: sanitizeColor(stars.inactiveColor),
      },
      scrollbars: {
        widthPx:
          scrollbars.widthPx !== undefined ? clampNumber(scrollbars.widthPx, 4, 16, 8) : undefined,
        thumbColor: sanitizeColor(scrollbars.thumbColor),
        thumbHoverColor: sanitizeColor(scrollbars.thumbHoverColor),
        radiusPx:
          scrollbars.radiusPx !== undefined ? clampNumber(scrollbars.radiusPx, 0, 999, 999) : undefined,
      },
    },
  }
}
