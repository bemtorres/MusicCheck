import { useEffect, useState, type CSSProperties } from 'react'
import type { InstalledSkin, SkinBackgroundPattern } from '@shared/skins'
import { getCurrentSkin, resolveSkinWallpaperUrl, subscribeSkinChange } from '@/lib/skin-engine'
import { toCoverUrl } from '@/lib/media'
import { useLibrary } from '@/state/LibraryContext'

function getPatternStyle(pattern: SkinBackgroundPattern | undefined, opacity: number): CSSProperties | null {
  if (!pattern || pattern === 'none' || opacity <= 0) return null

  switch (pattern) {
    case 'grid':
      return {
        opacity,
        backgroundImage:
          'linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      }
    case 'dots':
      return {
        opacity,
        backgroundImage: 'radial-gradient(rgba(255,255,255,0.38) 1.25px, transparent 1.25px)',
        backgroundSize: '18px 18px',
      }
    case 'scanlines':
      return {
        opacity,
        backgroundImage:
          'repeating-linear-gradient(0deg, rgba(0,0,0,0.45) 0px, rgba(0,0,0,0.45) 1px, transparent 1px, transparent 4px)',
      }
    case 'pixel-blocks':
      return {
        opacity,
        backgroundImage:
          'linear-gradient(45deg, rgba(255,255,255,0.16) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.16) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(0,0,0,0.28) 75%), linear-gradient(-45deg, transparent 75%, rgba(0,0,0,0.28) 75%)',
        backgroundSize: '24px 24px',
        backgroundPosition: '0 0, 0 12px, 12px -12px, -12px 0',
      }
    default:
      return null
  }
}

/**
 * Capa de fondo declarativa controlada por el tema/skin activa.
 * Soporta color sólido, gradiente, imagen local (`skin://`), fondo reactivo
 * a la carátula y texturas CSS (grid, dots, scanlines, pixel-blocks).
 */
export function SkinBackdrop() {
  const { track, selectedSong } = useLibrary()
  const [skin, setSkin] = useState<InstalledSkin | null>(() => getCurrentSkin())

  useEffect(() => subscribeSkinChange(setSkin), [])

  if (!skin) return null

  const bg = skin.theme.background
  const coverPath = track?.cover_path ?? selectedSong?.cover_path ?? null
  const coverUrl = coverPath ? toCoverUrl(coverPath) : null
  const imageUrl = resolveSkinWallpaperUrl(skin, coverUrl)
  const patternStyle = getPatternStyle(bg.pattern, bg.patternOpacity ?? 0.14)

  const hasVisualBg =
    bg.type === 'solid' ||
    bg.type === 'gradient' ||
    (bg.type === 'image' && Boolean(imageUrl)) ||
    (bg.reactiveToCover && Boolean(imageUrl)) ||
    Boolean(patternStyle)

  if (!hasVisualBg) return null

  const blurPx = bg.blurPx ?? 18
  const brightness = bg.brightness ?? 0.78
  const saturate = bg.saturate ?? 1.2
  const opacity = bg.opacity ?? 0.45
  const vignette = bg.vignette ?? 0.35

  return (
    <div
      aria-hidden="true"
      className="skin-backdrop pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {bg.type === 'solid' && bg.color ? (
        <div
          className="absolute inset-0"
          style={{ backgroundColor: bg.color, opacity }}
        />
      ) : null}

      {bg.type === 'gradient' && bg.gradient ? (
        <div
          className="absolute inset-0"
          style={{ backgroundImage: bg.gradient, opacity }}
        />
      ) : null}

      {imageUrl ? (
        <img
          src={imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full transition-all duration-500"
          style={{
            objectFit: bg.fit ?? 'cover',
            objectPosition: bg.position ?? 'center',
            opacity,
            transform: blurPx > 0 ? 'scale(1.06)' : undefined,
            filter: `blur(${blurPx}px) brightness(${brightness}) saturate(${saturate})`,
          }}
        />
      ) : null}

      {patternStyle ? <div className="absolute inset-0" style={patternStyle} /> : null}

      {bg.overlayGradient ? (
        <div
          className="absolute inset-0"
          style={{ backgroundImage: bg.overlayGradient }}
        />
      ) : null}

      {vignette > 0 ? (
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at center, transparent 35%, rgba(0, 0, 0, ${vignette}) 100%)`,
          }}
        />
      ) : null}
    </div>
  )
}
