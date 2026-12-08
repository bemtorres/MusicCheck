import { useState } from 'react'
import { AlignLeft, FileText } from 'lucide-react'
import type { Song, SongPatch } from '@shared/types'
import { countWords, formatCount } from '@/lib/format'
import { useDebouncedSave } from '@/hooks/useDebouncedSave'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import { SaveIndicator } from '@/components/SaveIndicator'

export function LyricsTab({ song }: { song: Song }) {
  const { updateSong } = useLibrary()
  const { t } = useI18n()
  const [lyrics, setLyrics] = useState(song.lyrics)

  const saver = useDebouncedSave<SongPatch>((patch) => updateSong(song.id, patch), 650)

  const changeLyrics = (value: string) => {
    setLyrics(value)
    saver.schedule({ lyrics: value })
  }

  const lines = lyrics.length === 0 ? 0 : lyrics.split('\n').length
  const words = countWords(lyrics)

  return (
    <div className="flex min-h-full flex-col">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="panel-label flex items-center gap-1.5">
          <AlignLeft className="size-3" />
          {t('Letra')}
        </span>
        <SaveIndicator state={saver.state} error={saver.error} onRetry={saver.retry} />
      </div>

      <p className="mb-2.5 text-[10.5px] leading-relaxed text-mist-500">
        {t(
          'Pega o corrige la letra. Se guarda automáticamente y se conserva aunque el archivo se mueva o desaparezca del disco.',
        )}
      </p>

      <textarea
        value={lyrics}
        onChange={(event) => changeLyrics(event.target.value)}
        placeholder={t('[Verso 1]\nEscribe aquí la letra…\n\n[Estribillo]\n…')}
        spellCheck={false}
        className="field min-h-[440px] flex-1 resize-y whitespace-pre-wrap font-mono text-[12.5px] leading-6"
        aria-label={t('Letra de la canción')}
      />

      <div className="mt-2 flex items-center justify-between text-[10px] text-mist-600">
        <span className="flex items-center gap-1.5">
          <FileText className="size-3" />
          {t('Líneas: {lines} · Palabras: {words}', {
            lines: formatCount(lines),
            words: formatCount(words),
          })}
        </span>
        <span>{t('autoguardado activo')}</span>
      </div>
    </div>
  )
}
