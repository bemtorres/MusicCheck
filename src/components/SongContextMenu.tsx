import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Copy, ExternalLink, ListMusic, Loader2, Play, Plus, Trash2 } from 'lucide-react'
import type { Song } from '@shared/types'
import { errorMessage } from '@/lib/format'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'

interface SongContextMenuProps {
  song: Song
  x: number
  y: number
  onClose: () => void
}

const ITEM_CLASS =
  'flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-[11.5px] text-mist-300 transition hover:bg-ink-700 hover:text-mist-100 disabled:pointer-events-none disabled:opacity-40'

export function SongContextMenu({ song, x, y, onClose }: SongContextMenuProps) {
  const {
    playlists,
    playSong,
    revealSong,
    clearVideo,
    refreshLibrary,
    addSongToPlaylist,
    removeSongFromPlaylist,
    notify,
  } = useLibrary()
  const { t } = useI18n()

  const menuRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ left: x, top: y })
  const [ready, setReady] = useState(false)
  const [memberships, setMemberships] = useState<number[] | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  // Se consulta la pertenencia real a listas al abrir el menú; el estado del
  // inspector puede seguir cargando o corresponder a otra canción.
  useEffect(() => {
    let alive = true
    window.musiccheck
      .getSongPlaylists(song.id)
      .then((ids) => {
        if (alive) setMemberships(ids)
      })
      .catch(() => {
        if (alive) setMemberships([])
      })
    return () => {
      alive = false
    }
  }, [song.id])

  // Ajusta el menú para que nunca se salga de la ventana.
  useLayoutEffect(() => {
    const element = menuRef.current
    if (!element) return

    const rect = element.getBoundingClientRect()
    const padding = 8
    setPosition({
      left: Math.max(padding, Math.min(x, window.innerWidth - rect.width - padding)),
      top: Math.max(padding, Math.min(y, window.innerHeight - rect.height - padding)),
    })
    setReady(true)
  }, [x, y, memberships, playlists.length])

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) onClose()
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }

      if (
        (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
        menuRef.current
      ) {
        const items = Array.from(
          menuRef.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
        )
        if (items.length === 0) return

        event.preventDefault()
        const delta = event.key === 'ArrowDown' ? 1 : -1
        const current = items.indexOf(document.activeElement as HTMLButtonElement)
        const next =
          current < 0
            ? delta === 1
              ? 0
              : items.length - 1
            : (current + delta + items.length) % items.length
        items[next].focus()
      }
    }
    const handleViewportChange = () => onClose()
    const handleScroll = (event: Event) => {
      // Desplazar la propia lista de portadas no debe cerrar el menú.
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return
      onClose()
    }

    document.addEventListener('pointerdown', handlePointerDown, true)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('resize', handleViewportChange)
    window.addEventListener('scroll', handleScroll, true)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('resize', handleViewportChange)
      window.removeEventListener('scroll', handleScroll, true)
    }
  }, [onClose])

  // Lleva el foco al menú para que las flechas y Escape funcionen al abrirlo
  // con el teclado (Mayús+F10) o con el ratón.
  useEffect(() => {
    menuRef.current?.focus({ preventScroll: true })
  }, [])

  const copy = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text)
      notify(message, 'success')
      onClose()
    } catch {
      notify(t('No se pudo copiar al portapapeles'), 'error')
    }
  }

  const togglePlaylist = async (playlistId: number) => {
    if (memberships === null) return

    const playlist = playlists.find((item) => item.id === playlistId)
    const included = memberships.includes(playlistId)
    setBusyId(playlistId)

    try {
      if (included) {
        await removeSongFromPlaylist(playlistId, song.id)
        setMemberships((previous) =>
          previous ? previous.filter((id) => id !== playlistId) : previous,
        )
        notify(
          t('Quitado de “{name}”', { name: playlist?.name ?? t('la lista') }),
          'info',
        )
      } else {
        await addSongToPlaylist(playlistId, song.id)
        setMemberships((previous) =>
          previous && !previous.includes(playlistId) ? [...previous, playlistId] : previous,
        )
        notify(
          t('Añadido a “{name}”', { name: playlist?.name ?? t('la lista') }),
          'success',
        )
      }
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setBusyId(null)
    }
  }

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      tabIndex={-1}
      aria-label={t('Acciones para {title}', { title: song.title })}
      className={`fixed z-[120] max-h-[70vh] w-64 overflow-y-auto rounded-xl border border-ink-600 bg-ink-850 py-1.5 shadow-2xl shadow-black/50 focus-visible:ring-2 focus-visible:ring-accent/60 focus-visible:outline-none ${
        ready ? 'animate-fade-in' : 'invisible'
      }`}
      style={{ left: position.left, top: position.top }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <button
        type="button"
        role="menuitem"
        className={ITEM_CLASS}
        disabled={song.missing}
        onClick={() => {
          playSong(song)
          onClose()
        }}
      >
        <Play className="size-3.5 shrink-0" />
        {t('Reproducir')}
      </button>

      <div role="separator" className="my-1 border-t border-ink-700" />

      <button
        type="button"
        role="menuitem"
        className={ITEM_CLASS}
        onClick={() => void copy(song.title, t('Título copiado'))}
      >
        <Copy className="size-3.5 shrink-0" />
        {t('Copiar título')}
      </button>
      <button
        type="button"
        role="menuitem"
        className={ITEM_CLASS}
        onClick={() => void copy(song.artist_name, t('Artista copiado'))}
      >
        <Copy className="size-3.5 shrink-0" />
        {t('Copiar artista')}
      </button>
      <button
        type="button"
        role="menuitem"
        className={ITEM_CLASS}
        onClick={() => void copy(song.file_path, t('Ruta copiada'))}
      >
        <Copy className="size-3.5 shrink-0" />
        {song.format === 'WEB' ? 'Copiar URL' : t('Copiar ruta del archivo')}
      </button>

      {song.format === 'WEB' && (
        <button type="button" role="menuitem" className={ITEM_CLASS} onClick={async () => {
          onClose()
          if (!window.confirm(t('¿Eliminar del catálogo junto con sus evaluaciones y notas?'))) return
          try {
            await window.musiccheck.removeYouTubeLink(song.id)
            clearVideo(song.id)
            await refreshLibrary()
          } catch (error) {
            notify(errorMessage(error), 'error')
          }
        }}>
          <Trash2 className="size-3.5 shrink-0" />
          {t('Eliminar del catálogo')}
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        className={ITEM_CLASS}
        hidden={song.format === 'WEB'}
        disabled={song.missing}
        onClick={() => {
          void revealSong(song.id)
          onClose()
        }}
      >
        <ExternalLink className="size-3.5 shrink-0" />
        {t('Mostrar en el explorador')}
      </button>

      <div role="separator" className="my-1 border-t border-ink-700" />

      <p className="flex items-center gap-1.5 px-3 py-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-mist-600">
        <ListMusic className="size-3 shrink-0" />
        {t('Añadir a lista')}
      </p>

      {playlists.length === 0 ? (
        <p className="px-3 py-1.5 text-[10.5px] leading-relaxed text-mist-500">
          {t('No hay listas todavía. Crea una desde el inspector.')}
        </p>
      ) : memberships === null ? (
        <p className="flex items-center gap-2 px-3 py-1.5 text-[10.5px] text-mist-500">
          <Loader2 className="size-3 animate-spin" />
          {t('Cargando listas…')}
        </p>
      ) : (
        playlists.map((playlist) => {
          const included = memberships.includes(playlist.id)
          const busy = busyId === playlist.id

          return (
            <button
              key={playlist.id}
              type="button"
              role="menuitemcheckbox"
              aria-checked={included}
              className={ITEM_CLASS}
              disabled={busy}
              onClick={() => void togglePlaylist(playlist.id)}
            >
              {busy ? (
                <Loader2 className="size-3.5 shrink-0 animate-spin text-accent" />
              ) : included ? (
                <Check className="size-3.5 shrink-0 text-approved" strokeWidth={3} />
              ) : (
                <Plus className="size-3.5 shrink-0" />
              )}
              <span className="truncate">{playlist.name}</span>
              {included ? (
                <span className="ml-auto shrink-0 text-[9px] text-mist-600">{t('En la lista')}</span>
              ) : null}
            </button>
          )
        })
      )}
    </div>,
    document.body,
  )
}
