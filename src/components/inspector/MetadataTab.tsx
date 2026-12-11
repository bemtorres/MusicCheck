import { Clock3, Disc3, Info, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { HistoryEntry, Song, SongMetadata, SongPatch } from '@shared/types'
import { useDebouncedSave } from '@/hooks/useDebouncedSave'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import { SaveIndicator } from '@/components/SaveIndicator'

const EMPTY_METADATA: SongMetadata = {
  album: '', album_artist: '', genre: '', year: null,
  track_number: null, disc_number: null, composer: '', comment: '',
}

function inputClass(): string {
  return 'w-full rounded-lg border border-ink-600 bg-ink-900/70 px-2.5 py-2 text-[11.5px] text-mist-100 outline-none transition placeholder:text-mist-600 focus:border-accent/60 focus:ring-1 focus:ring-accent/20'
}

export function MetadataTab({ song }: { song: Song }) {
  const { updateSong, refreshLibrary, notify } = useLibrary()
  const { t } = useI18n()
  const [draft, setDraft] = useState<SongMetadata>(() => ({ ...EMPTY_METADATA, ...song.metadata }))
  const saver = useDebouncedSave<SongPatch>((patch) => updateSong(song.id, patch), 650)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [undoBusy, setUndoBusy] = useState(false)

  useEffect(() => {
    setDraft({ ...EMPTY_METADATA, ...song.metadata })
    void window.musiccheck.listSongHistory(song.id).then(setHistory).catch(() => setHistory([]))
  }, [song.id, song.metadata])

  const undo = async () => {
    setUndoBusy(true)
    try {
      await window.musiccheck.undoSong(song.id)
      await refreshLibrary()
      setHistory(await window.musiccheck.listSongHistory(song.id))
      notify(t('Cambio deshecho'), 'success')
    } catch (error) {
      notify(String(error), 'error')
    } finally {
      setUndoBusy(false)
    }
  }

  const change = <K extends keyof SongMetadata>(key: K, value: SongMetadata[K]) => {
    const next = { ...draft, [key]: value }
    setDraft(next)
    saver.schedule({ metadata: next })
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="panel-label">{t('Metadatos musicales')}</span>
        <SaveIndicator state={saver.state} error={saver.error} onRetry={saver.retry} />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="col-span-2 space-y-1">
          <span className="field-label">{t('Álbum')}</span>
          <input className={inputClass()} value={draft.album} onChange={(event) => change('album', event.target.value)} placeholder={t('Nombre del álbum')} />
        </label>
        <label className="space-y-1">
          <span className="field-label">{t('Artista del álbum')}</span>
          <input className={inputClass()} value={draft.album_artist} onChange={(event) => change('album_artist', event.target.value)} placeholder={t('Artista principal')} />
        </label>
        <label className="space-y-1">
          <span className="field-label">{t('Género')}</span>
          <input className={inputClass()} value={draft.genre} onChange={(event) => change('genre', event.target.value)} placeholder={t('Ej. House')} />
        </label>
        <label className="space-y-1">
          <span className="field-label">{t('Año')}</span>
          <input className={inputClass()} type="number" min="0" max="9999" value={draft.year ?? ''} onChange={(event) => change('year', event.target.value ? Number(event.target.value) : null)} placeholder="2026" />
        </label>
        <label className="space-y-1">
          <span className="field-label">{t('Compositor')}</span>
          <input className={inputClass()} value={draft.composer} onChange={(event) => change('composer', event.target.value)} placeholder={t('Compositor o autor')} />
        </label>
        <label className="space-y-1">
          <span className="field-label flex items-center gap-1"><Disc3 className="size-3" />{t('Pista / disco')}</span>
          <span className="flex gap-1.5">
            <input className={inputClass()} type="number" min="1" value={draft.track_number ?? ''} onChange={(event) => change('track_number', event.target.value ? Number(event.target.value) : null)} placeholder="1" aria-label={t('Número de pista')} />
            <input className={inputClass()} type="number" min="1" value={draft.disc_number ?? ''} onChange={(event) => change('disc_number', event.target.value ? Number(event.target.value) : null)} placeholder="1" aria-label={t('Número de disco')} />
          </span>
        </label>
        <label className="col-span-2 space-y-1">
          <span className="field-label">{t('Comentario')}</span>
          <textarea className={`${inputClass()} min-h-20 resize-y`} value={draft.comment} onChange={(event) => change('comment', event.target.value)} placeholder={t('Notas del archivo')} />
        </label>
      </div>

      <p className="flex items-start gap-1.5 text-[10px] leading-relaxed text-mist-600">
        <Info className="mt-0.5 size-3 shrink-0" />
        {t('Se guardan en las etiquetas del audio, el catálogo y MusicCheck.mcheck. Se crea una copia .bak antes de escribir.')}
      </p>

      <section className="border-t border-ink-700 pt-3">
        <div className="flex items-center justify-between gap-2">
          <p className="panel-label flex items-center gap-1.5"><Clock3 className="size-3" />{t('Historial')}</p>
          {history.length > 0 ? <button type="button" className="inline-flex items-center gap-1 rounded-md border border-ink-600 px-2 py-1 text-[10px] text-mist-400 transition hover:border-accent/45 hover:text-accent disabled:opacity-40" onClick={() => void undo()} disabled={undoBusy}><RotateCcw className="size-3" />{t('Deshacer')}</button> : null}
        </div>
        {history.length === 0 ? <p className="mt-2 text-[10px] text-mist-600">{t('Todavía no hay cambios registrados.')}</p> : (
          <div className="mt-2 space-y-1.5">
            {history.slice(0, 5).map((entry) => (
              <div key={entry.id} className="flex items-center justify-between gap-2 rounded-md border border-ink-700/70 bg-ink-900/50 px-2 py-1.5 text-[10px]">
                <span className="truncate text-mist-300">{t(entry.action)}</span>
                <time className="shrink-0 text-mist-600" dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString()}</time>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
