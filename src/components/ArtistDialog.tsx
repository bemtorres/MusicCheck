import { useEffect, useState, type FormEvent } from 'react'
import { Loader2, UserRound, X } from 'lucide-react'
import type { ArtistWithCount } from '@shared/types'
import { errorMessage, formatCount, initials } from '@/lib/format'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import { ArtistFields, type ArtistDraft } from '@/components/ArtistFields'

function ArtistDialogContent({
  artist,
  onClose,
}: {
  artist: ArtistWithCount
  onClose: () => void
}) {
  const { updateArtist, notify } = useLibrary()
  const { t } = useI18n()
  const [draft, setDraft] = useState<ArtistDraft>({
    name: artist.name,
    vocal_range: artist.vocal_range,
    genre: artist.genre,
    contact_info: artist.contact_info,
    notes: artist.notes,
  })
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!draft.name.trim()) {
      setError(t('El nombre del artista no puede estar vacío'))
      return
    }

    setIsSaving(true)
    setError(null)

    try {
      const updated = await updateArtist(artist.id, { ...draft })
      notify(t('Ficha de {name} actualizada', { name: updated.name }), 'success')
      onClose()
    } catch (saveError) {
      setError(errorMessage(saveError))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-6 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) onClose()
      }}
      role="presentation"
    >
      <div
        className="neon-panel animate-slide-up w-full max-w-lg overflow-hidden rounded-2xl border border-ink-600 bg-ink-850 shadow-2xl shadow-black/60"
        role="dialog"
        aria-modal="true"
        aria-labelledby="artist-dialog-title"
      >
        <div className="flex items-center gap-3 border-b border-ink-700 px-5 py-4">
          <div className="flex size-10 items-center justify-center rounded-xl border border-ink-600 bg-ink-800 text-[12px] font-bold text-accent">
            {initials(draft.name || artist.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="panel-label">{t('Ficha del artista')}</p>
            <h2
              id="artist-dialog-title"
              className="truncate text-[15px] font-semibold text-mist-100"
            >
              {draft.name || artist.name}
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
          <div className="max-h-[62vh] overflow-y-auto px-5 py-4">
            {error ? (
              <p className="mb-3 rounded-lg border border-danger/25 bg-danger/5 px-2.5 py-2 text-[11px] text-danger">
                {error}
              </p>
            ) : null}

            <ArtistFields
              value={draft}
              onChange={(patch) => setDraft((previous) => ({ ...previous, ...patch }))}
              idPrefix="artist-dialog"
              nameError={error}
            />

            <p className="mt-3 flex items-center gap-1.5 text-[10px] text-mist-600">
              <UserRound className="size-3" />
              {artist.song_count === 1
                ? t('{count} tema asociado en esta carpeta.', {
                    count: formatCount(artist.song_count),
                  })
                : t('{count} temas asociados en esta carpeta.', {
                    count: formatCount(artist.song_count),
                  })}
            </p>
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
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-[12px] font-semibold text-ink-950 transition hover:bg-accent/90 disabled:pointer-events-none disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="size-3.5 animate-spin" /> : null}
              {t('Guardar cambios')}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function ArtistDialog() {
  const { editingArtist, closeArtistEditor } = useLibrary()

  if (!editingArtist) return null

  return (
    <ArtistDialogContent
      key={editingArtist.id}
      artist={editingArtist}
      onClose={closeArtistEditor}
    />
  )
}
