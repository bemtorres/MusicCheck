import { useEffect, useState, type FormEvent } from 'react'
import { ListMusic, Loader2, Trash2, X } from 'lucide-react'
import type { Playlist } from '@shared/types'
import { errorMessage } from '@/lib/format'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'

export type PlaylistDialogState =
  | { mode: 'create' }
  | { mode: 'rename'; playlist: Playlist }
  | { mode: 'delete'; playlist: Playlist }

function PlaylistDialogContent({
  state,
  onClose,
}: {
  state: PlaylistDialogState
  onClose: () => void
}) {
  const { createPlaylist, renamePlaylist, deletePlaylist, selectPlaylist, notify } = useLibrary()
  const { t } = useI18n()
  const [name, setName] = useState(state.mode === 'create' ? '' : state.playlist.name)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isDelete = state.mode === 'delete'

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [isSaving, onClose])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSaving(true)
    setError(null)

    try {
      if (state.mode === 'create') {
        const created = await createPlaylist(name)
        selectPlaylist(created.id)
        notify(t('Lista “{name}” creada', { name: created.name }), 'success')
      } else if (state.mode === 'rename') {
        await renamePlaylist(state.playlist.id, name)
        notify(t('Lista renombrada'), 'success')
      } else {
        await deletePlaylist(state.playlist.id)
        notify(t('Lista “{name}” eliminada', { name: state.playlist.name }), 'info')
      }
      onClose()
    } catch (actionError) {
      setError(errorMessage(actionError))
    } finally {
      setIsSaving(false)
    }
  }

  const title = isDelete
    ? t('Eliminar lista')
    : state.mode === 'create'
      ? t('Nueva lista')
      : t('Renombrar lista')

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-6 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) onClose()
      }}
      role="presentation"
    >
      <div
        className="neon-panel animate-slide-up w-full max-w-sm overflow-hidden rounded-2xl border border-ink-600 bg-ink-850 shadow-2xl shadow-black/60"
        role="dialog"
        aria-modal="true"
        aria-labelledby="playlist-dialog-title"
      >
        <div className="flex items-center gap-3 border-b border-ink-700 px-5 py-4">
          <div className="flex size-9 items-center justify-center rounded-xl border border-ink-600 bg-ink-800 text-accent">
            <ListMusic className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="panel-label">{t('Listas propias')}</p>
            <h2 id="playlist-dialog-title" className="text-[15px] font-semibold text-mist-100">
              {title}
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label={t('Cerrar')}
            disabled={isSaving}
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSubmit(event)}>
          <div className="px-5 py-4">
            {error ? (
              <p className="mb-3 rounded-lg border border-danger/25 bg-danger/5 px-2.5 py-2 text-[11px] text-danger">
                {error}
              </p>
            ) : null}

            {isDelete ? (
              <p className="text-[12px] leading-relaxed text-mist-400">
                {t('¿Eliminar {name}?', { name: state.playlist.name })}{' '}
                {t('Los temas seguirán en el catálogo; solo se borra esta lista y su orden.')}
              </p>
            ) : (
              <label className="block">
                <span className="mb-1.5 block text-[11px] font-medium text-mist-300">
                  {t('Nombre de la lista')}
                </span>
                <input
                  // eslint-disable-next-line jsx-a11y/no-autofocus
                  autoFocus
                  value={name}
                  maxLength={80}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t('Ej. Singles 2026, Orden del EP, Sesión del viernes…')}
                  className="field text-[13px]"
                />
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-ink-700 bg-ink-900/50 px-5 py-3">
            <button
              type="button"
              className="toolbar-button"
              onClick={onClose}
              disabled={isSaving}
            >
              {t('Cancelar')}
            </button>
            <button
              type="submit"
              disabled={isSaving || (!isDelete && name.trim().length === 0)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[12px] font-semibold transition disabled:pointer-events-none disabled:opacity-50 ${
                isDelete
                  ? 'bg-danger text-ink-950 hover:bg-danger/90'
                  : 'bg-accent text-ink-950 hover:bg-accent/90'
              }`}
            >
              {isSaving ? <Loader2 className="size-3.5 animate-spin" /> : null}
              {isDelete ? (
                <>
                  <Trash2 className="size-3.5" />
                  {t('Eliminar')}
                </>
              ) : state.mode === 'create' ? (
                t('Crear lista')
              ) : (
                t('Guardar')
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function PlaylistDialog({
  state,
  onClose,
}: {
  state: PlaylistDialogState | null
  onClose: () => void
}) {
  if (!state) return null

  return (
    <PlaylistDialogContent
      key={state.mode === 'create' ? 'create' : `${state.mode}-${state.playlist.id}`}
      state={state}
      onClose={onClose}
    />
  )
}
