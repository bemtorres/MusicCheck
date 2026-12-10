import { Disc3, Info } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Song, SongMetadata, SongPatch } from '@shared/types'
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
  const { updateSong } = useLibrary()
  const { t } = useI18n()
  const [draft, setDraft] = useState<SongMetadata>(() => ({ ...EMPTY_METADATA, ...song.metadata }))
  const saver = useDebouncedSave<SongPatch>((patch) => updateSong(song.id, patch), 650)

  useEffect(() => {
    setDraft({ ...EMPTY_METADATA, ...song.metadata })
  }, [song.id, song.metadata])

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
        {t('Se guardan en el catálogo y en el archivo MusicCheck.mcheck. El archivo de audio original permanece intacto.')}
      </p>
    </div>
  )
}
