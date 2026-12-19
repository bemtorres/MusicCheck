import { useState } from 'react'
import { Check, Copy, ExternalLink } from 'lucide-react'
import { SONG_STATUSES, type Checklist, type Song, type SongPatch, type SongStatus } from '@shared/types'
import { formatBitrate, formatDate, formatDuration } from '@/lib/format'
import { CHECKLIST_ITEMS, STATUS_META } from '@/lib/status'
import { useDebouncedSave } from '@/hooks/useDebouncedSave'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import { SaveIndicator } from '@/components/SaveIndicator'
import { Stars } from '@/components/Stars'
import { PlaylistPicker } from '@/components/inspector/PlaylistPicker'

export function EvaluationTab({ song }: { song: Song }) {
  const { updateSong, revealSong, notify } = useLibrary()
  const { t } = useI18n()

  const [status, setStatus] = useState<SongStatus>(song.status)
  const [score, setScore] = useState<number | null>(song.score)
  const [checklist, setChecklist] = useState<Checklist>(song.checklist)
  const [notes, setNotes] = useState(song.producer_notes)
  const [copied, setCopied] = useState(false)

  const saver = useDebouncedSave<SongPatch>(
    (patch) => updateSong(song.id, patch),
    650,
  )

  const changeStatus = (nextStatus: SongStatus) => {
    setStatus(nextStatus)
    saver.schedule({ status: nextStatus })
  }

  const changeScore = (nextScore: number | null) => {
    setScore(nextScore)
    saver.schedule({ score: nextScore })
  }

  const toggleChecklist = (key: keyof Checklist) => {
    const next = { ...checklist, [key]: !checklist[key] }
    setChecklist(next)
    saver.schedule({ checklist: next })
  }

  const changeNotes = (value: string) => {
    setNotes(value)
    saver.schedule({ producer_notes: value })
  }

  const copyPath = () => {
    void navigator.clipboard
      .writeText(song.file_path)
      .then(() => {
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1400)
      })
      .catch(() => notify(t('No se pudo copiar la ruta'), 'error'))
  }

  const completedChecks = Object.values(checklist).filter(Boolean).length

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="panel-label">{t('Validación')}</span>
        <SaveIndicator state={saver.state} error={saver.error} onRetry={saver.retry} />
      </div>

      {/* Estado */}
      <section>
        <h3 className="mb-2 text-[11.5px] font-medium text-mist-300">{t('Estado del tema')}</h3>
        <div className="grid grid-cols-2 gap-1.5">
          {SONG_STATUSES.map((option) => {
            const meta = STATUS_META[option]
            const selected = status === option
            return (
              <button
                key={option}
                type="button"
                onClick={() => changeStatus(option)}
                className={`rounded-lg border px-2.5 py-2 text-left transition ${
                  selected
                    ? meta.selected
                    : 'border-ink-600 bg-ink-850 text-mist-400 hover:border-ink-500 hover:text-mist-200'
                }`}
              >
                <span className="flex items-center gap-1.5 text-[11.5px] font-medium">
                  <span className={`size-1.5 shrink-0 rounded-full ${meta.dot}`} />
                  {t(meta.label)}
                </span>
                <span className="mt-0.5 block text-[9.5px] leading-tight opacity-65">
                  {t(meta.description)}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Puntaje */}
      <section className="flex items-center justify-between rounded-xl border border-ink-700 bg-ink-900/60 px-3 py-2.5">
        <div>
          <p className="text-[11.5px] font-medium text-mist-200">{t('Puntaje')}</p>
          <p className="text-[10px] text-mist-500">
            {score
              ? t('{score} de 5 estrellas', { score })
              : t('Sin puntuar')}
          </p>
        </div>
        <Stars value={score} onChange={changeScore} size="md" />
      </section>

      {/* Listas */}
      <PlaylistPicker songId={song.id} />

      {/* Checklist */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[11.5px] font-medium text-mist-300">{t('Checklist rápido')}</h3>
          <span className="text-[10px] tabular-nums text-mist-500">
            {completedChecks}/{CHECKLIST_ITEMS.length}
          </span>
        </div>
        <div className="space-y-1.5">
          {CHECKLIST_ITEMS.map((item) => {
            const checked = checklist[item.key]
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleChecklist(item.key)}
                className={`flex w-full items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left transition ${
                  checked
                    ? 'border-accent/35 bg-accent/[0.06]'
                    : 'border-ink-600 bg-ink-850 hover:border-ink-500'
                }`}
              >
                <span
                  className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border transition ${
                    checked
                      ? 'border-accent bg-accent text-ink-950'
                      : 'border-ink-500 bg-ink-900 text-transparent'
                  }`}
                >
                  <Check className="size-3" strokeWidth={3} />
                </span>
                <span className="min-w-0">
                  <span
                    className={`block text-[11.5px] font-medium ${
                      checked ? 'text-mist-100' : 'text-mist-300'
                    }`}
                  >
                    {t(item.label)}
                  </span>
                  <span className="block text-[9.5px] leading-tight text-mist-600">
                    {t(item.hint)}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Notas */}
      <section>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[11.5px] font-medium text-mist-300">{t('Notas del productor')}</h3>
          <span className="text-[9.5px] tabular-nums text-mist-600">
            {t('{count} car.', { count: notes.length.toLocaleString('es-ES') })}
          </span>
        </div>
        <textarea
          value={notes}
          onChange={(event) => changeNotes(event.target.value)}
          placeholder={t(
            'Observaciones técnicas: afinación, comping, ruido, dinámica, referencias de mezcla…',
          )}
          className="field min-h-32 resize-y text-[12px] leading-relaxed"
        />
      </section>

      {/* Archivo */}
      <section className="rounded-xl border border-ink-700 bg-ink-900/60 p-3">
        <div className="flex items-center justify-between">
          <span className="panel-label">{song.format === 'WEB' ? 'YouTube · WEB' : t('Archivo')}</span>
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              className="icon-button size-7"
              onClick={copyPath}
              title={t('Copiar ruta')}
              aria-label={t('Copiar ruta')}
            >
              {copied ? <Check className="size-3.5 text-approved" /> : <Copy className="size-3.5" />}
            </button>
            <button
              type="button"
              className="icon-button size-7"
              hidden={song.format === 'WEB'}
              onClick={() => void revealSong(song.id)}
              title={t('Mostrar en el explorador')}
              aria-label={t('Mostrar en el explorador')}
            >
              <ExternalLink className="size-3.5" />
            </button>
          </div>
        </div>

        <p className="mt-1.5 break-all font-mono text-[9.5px] leading-relaxed text-mist-500">
          {song.file_path}
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            [t('Formato'), song.format || '—'],
            [t('Duración'), song.format === 'WEB' ? '—' : formatDuration(song.duration_sec)],
            [t('Bitrate'), formatBitrate(song.bitrate_kbps)],
            [t('Actualizado'), formatDate(song.updated_at)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-lg border border-ink-700/70 bg-ink-850/60 px-2 py-1.5">
              <p className="text-[9px] uppercase tracking-wider text-mist-600">{label}</p>
              <p className="mt-0.5 truncate text-[10.5px] text-mist-300">{value}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
