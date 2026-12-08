import { useEffect, useState } from 'react'
import { CalendarDays, Music2 } from 'lucide-react'
import type { ArtistPatch, Song } from '@shared/types'
import { formatCount, formatDate } from '@/lib/format'
import { useDebouncedSave } from '@/hooks/useDebouncedSave'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import { ArtistFields, type ArtistDraft } from '@/components/ArtistFields'
import { SaveIndicator } from '@/components/SaveIndicator'

function draftFromArtist(
  artist: { name: string; vocal_range: string; genre: string; contact_info: string; notes: string } | null,
  song: Song,
): ArtistDraft {
  if (!artist) {
    return {
      name: song.artist_name,
      vocal_range: '',
      genre: '',
      contact_info: '',
      notes: '',
    }
  }

  return {
    name: artist.name,
    vocal_range: artist.vocal_range,
    genre: artist.genre,
    contact_info: artist.contact_info,
    notes: artist.notes,
  }
}

export function ArtistTab({ song }: { song: Song }) {
  const { artists, updateArtist } = useLibrary()
  const { t } = useI18n()
  const artist = artists.find((candidate) => candidate.id === song.artist_id) ?? null

  const [draft, setDraft] = useState<ArtistDraft>(() => draftFromArtist(artist, song))
  const [loadedArtistId, setLoadedArtistId] = useState<number | null>(artist?.id ?? null)

  useEffect(() => {
    if (artist && artist.id !== loadedArtistId) {
      setDraft(draftFromArtist(artist, song))
      setLoadedArtistId(artist.id)
    }
  }, [artist, loadedArtistId, song])

  const saver = useDebouncedSave<ArtistPatch>(
    (patch) => updateArtist(song.artist_id, patch),
    650,
  )

  const changeField = (patch: Partial<ArtistDraft>) => {
    setDraft((previous) => ({ ...previous, ...patch }))
    saver.schedule(patch)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="panel-label">{t('Ficha del artista')}</span>
        <SaveIndicator state={saver.state} error={saver.error} onRetry={saver.retry} />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-ink-700 bg-ink-900/60 px-2.5 py-2">
          <p className="flex items-center gap-1 text-[9px] uppercase tracking-wider text-mist-600">
            <Music2 className="size-2.5" />
            {t('Catálogo')}
          </p>
          <p className="mt-1 text-[11.5px] text-mist-200">
            {artist
              ? artist.song_count === 1
                ? t('{count} tema', { count: formatCount(artist.song_count) })
                : t('{count} temas', { count: formatCount(artist.song_count) })
              : '—'}
          </p>
        </div>
        <div className="rounded-lg border border-ink-700 bg-ink-900/60 px-2.5 py-2">
          <p className="flex items-center gap-1 text-[9px] uppercase tracking-wider text-mist-600">
            <CalendarDays className="size-2.5" />
            {t('En el estudio desde')}
          </p>
          <p className="mt-1 text-[11.5px] text-mist-200">
            {artist ? formatDate(artist.created_at) : '—'}
          </p>
        </div>
      </div>

      {!artist ? (
        <p className="rounded-lg border border-warn/20 bg-warn/5 px-2.5 py-2 text-[10.5px] leading-relaxed text-warn">
          {t(
            'La ficha aún no está cargada en esta vista. Los cambios se aplicarán al artista asociado al tema; vuelve a escanear si el problema continúa.',
          )}
        </p>
      ) : null}

      <ArtistFields
        value={draft}
        onChange={changeField}
        idPrefix={`artist-tab-${song.id}`}
        nameError={saver.state === 'error' ? saver.error : null}
      />

      <p className="text-[10px] leading-relaxed text-mist-600">
        {t(
          'Estos datos son compartidos por todas las canciones del artista dentro de la carpeta activa.',
        )}
      </p>
    </div>
  )
}
