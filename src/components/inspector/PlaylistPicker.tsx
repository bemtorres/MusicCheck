import { useState } from 'react'
import { Check, ListMusic, Loader2, Plus } from 'lucide-react'
import { errorMessage } from '@/lib/format'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'

export function PlaylistPicker({ songId }: { songId: number }) {
  const {
    playlists,
    selectedSongPlaylists,
    toggleSongInPlaylist,
    createPlaylist,
    notify,
  } = useLibrary()
  const { t } = useI18n()

  const [isCreating, setIsCreating] = useState(false)
  const [name, setName] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)

  const handleToggle = async (playlistId: number) => {
    setBusyId(playlistId)
    try {
      await toggleSongInPlaylist(playlistId, songId)
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const handleCreate = async () => {
    if (isCreating || !name.trim()) return

    setIsCreating(true)
    try {
      const playlist = await createPlaylist(name)
      setName('')
      setBusyId(playlist.id)
      await toggleSongInPlaylist(playlist.id, songId)
      notify(t('Añadido a “{name}”', { name: playlist.name }), 'success')
    } catch (error) {
      notify(errorMessage(error), 'error')
    } finally {
      setIsCreating(false)
      setBusyId(null)
    }
  }

  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 text-[11.5px] font-medium text-mist-300">
          <ListMusic className="size-3.5 text-mist-500" />
          {t('Listas')}
        </h3>
        <span className="text-[9.5px] text-mist-600">
          {selectedSongPlaylists.length > 0
            ? t('En {count}', { count: selectedSongPlaylists.length })
            : t('Sin asignar')}
        </span>
      </div>

      {playlists.length === 0 && !isCreating ? (
        <p className="rounded-lg border border-dashed border-ink-600 bg-ink-850/50 px-2.5 py-2 text-[10.5px] leading-relaxed text-mist-500">
          {t('Crea una lista para ordenar los temas del EP o de la sesión.')}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-1.5">
        {playlists.map((playlist) => {
          const included = selectedSongPlaylists.includes(playlist.id)
          const busy = busyId === playlist.id

          return (
            <button
              key={playlist.id}
              type="button"
              onClick={() => void handleToggle(playlist.id)}
              disabled={busy}
              className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2 py-1 text-[10.5px] transition ${
                included
                  ? 'border-accent/40 bg-accent/10 text-accent'
                  : 'border-ink-600 bg-ink-850 text-mist-400 hover:border-ink-500 hover:text-mist-200'
              } disabled:opacity-50`}
              title={included ? t('Quitar de la lista') : t('Añadir a la lista')}
            >
              {busy ? (
                <Loader2 className="size-3 shrink-0 animate-spin" />
              ) : included ? (
                <Check className="size-3 shrink-0" strokeWidth={3} />
              ) : (
                <Plus className="size-3 shrink-0" />
              )}
              <span className="truncate">{playlist.name}</span>
            </button>
          )
        })}

        {!isCreating ? (
          <button
            type="button"
            onClick={() => setIsCreating(true)}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-ink-600 px-2 py-1 text-[10.5px] text-mist-500 transition hover:border-accent/40 hover:text-accent"
          >
            <Plus className="size-3" />
            {t('Nueva lista')}
          </button>
        ) : null}
      </div>

      {isCreating ? (
        <div className="mt-2 flex items-center gap-1.5">
          <input
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            value={name}
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void handleCreate()
              } else if (event.key === 'Escape') {
                setIsCreating(false)
                setName('')
              }
            }}
            placeholder={t('Nombre de la lista')}
            className="field-compact flex-1 text-[11.5px]"
          />
          <button
            type="button"
            onClick={() => void handleCreate()}
            disabled={isCreating || name.trim().length === 0}
            className="toolbar-button px-2 py-1 text-[11px]"
          >
            {isCreating ? <Loader2 className="size-3 animate-spin" /> : t('Crear')}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsCreating(false)
              setName('')
            }}
            className="icon-button size-7"
            aria-label={t('Cancelar nueva lista')}
          >
            <Plus className="size-3.5 rotate-45" />
          </button>
        </div>
      ) : null}
    </section>
  )
}
