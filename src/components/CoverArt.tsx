import { YouTubeIcon } from './YouTubeIcon'
import { useEffect, useState, type ReactNode } from 'react'
import { Music2 } from 'lucide-react'
import { toCoverUrl } from '@/lib/media'

interface CoverArtProps {
  coverPath: string | null | undefined
  youtube?: boolean
  alt?: string
  className?: string
  iconClassName?: string
  fallback?: ReactNode
}

/**
 * Muestra la carátula embebida si existe y, si no, un marcador con un icono.
 * Si la imagen falla al cargar (archivo borrado o formato no soportado),
 * vuelve al marcador en lugar de dejar un hueco roto.
 */
export function CoverArt({
  coverPath,
  youtube,
  alt = '',
  className = '',
  iconClassName = 'size-4 text-mist-500',
  fallback,
}: CoverArtProps) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [coverPath])

  const showImage = Boolean(coverPath) && !failed

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br from-ink-700 to-ink-850 ${className}`}
    >
      {youtube ? (
        <YouTubeIcon className="size-2/3" />
      ) : showImage ? (
        <img
          src={toCoverUrl(coverPath!)}
          alt={alt}
          draggable={false}
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        (fallback ?? <Music2 className={iconClassName} />)
      )}
    </div>
  )
}
