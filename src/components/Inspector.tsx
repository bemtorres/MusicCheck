import { useState } from 'react'
import {
  AlertTriangle,
  ExternalLink,
  FileText,
  FolderOpen,
  Tags,
  SlidersHorizontal,
  User,
  UserRoundSearch,
  ImagePlus,
  Trash2,
  Loader2,
} from 'lucide-react'
import { formatDuration } from '@/lib/format'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import { CoverArt } from '@/components/CoverArt'
import { Stars } from '@/components/Stars'
import { StatusBadge } from '@/components/StatusBadge'
import { EvaluationTab } from '@/components/inspector/EvaluationTab'
import { LyricsTab } from '@/components/inspector/LyricsTab'
import { ArtistTab } from '@/components/inspector/ArtistTab'
import { MetadataTab } from '@/components/inspector/MetadataTab'

type InspectorTab = 'evaluation' | 'lyrics' | 'metadata' | 'artist'

const TABS: Array<{ id: InspectorTab; label: string; icon: typeof SlidersHorizontal }> = [
  { id: 'evaluation', label: 'Evaluación', icon: SlidersHorizontal },
  { id: 'lyrics', label: 'Letra', icon: FileText },
  { id: 'metadata', label: 'Metadatos', icon: Tags },
  { id: 'artist', label: 'Artista', icon: User },
]

export function Inspector() {
  const { selectedSong, playSong, revealSong, refreshLibrary, notify } = useLibrary()
  const { t } = useI18n()
  const [activeTab, setActiveTab] = useState<InspectorTab>('evaluation')
  const [coverBusy, setCoverBusy] = useState(false)

  const selectCover = async () => {
    if (!selectedSong) return
    setCoverBusy(true)
    try {
      const updated = await window.musiccheck.selectCover(selectedSong.id)
      if (updated) {
        await refreshLibrary()
        notify(t('Carátula actualizada'), 'success')
      }
    } catch (error) {
      notify(String(error), 'error')
    } finally {
      setCoverBusy(false)
    }
  }

  const removeCover = async () => {
    if (!selectedSong || !selectedSong.cover_path) return
    setCoverBusy(true)
    try {
      await window.musiccheck.removeCover(selectedSong.id)
      await refreshLibrary()
      notify(t('Carátula eliminada'), 'success')
    } catch (error) {
      notify(String(error), 'error')
    } finally {
      setCoverBusy(false)
    }
  }

  if (!selectedSong) {
    return (
      <aside className="neon-panel flex min-h-0 flex-col border-l border-ink-700 bg-ink-900/40">
        <div className="border-b border-ink-700 px-4 py-3.5">
          <span className="panel-label">{t('Inspector')}</span>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl border border-dashed border-ink-600 bg-ink-850/60">
            <UserRoundSearch className="size-5 text-mist-500" />
          </div>
          <div>
            <p className="text-[13px] font-medium text-mist-200">{t('Nada seleccionado')}</p>
            <p className="mt-1 max-w-[240px] text-[11.5px] leading-relaxed text-mist-500">
              {t(
                'Elige un tema de la lista para evaluar su estado, escribir la letra o editar la ficha del artista.',
              )}
            </p>
          </div>
          <div className="mt-1 flex items-center gap-1.5 rounded-full border border-ink-600 bg-ink-800 px-2.5 py-1 text-[10px] text-mist-500">
            <FolderOpen className="size-3" />
            {t('Espacio · reproducir')}
          </div>
        </div>
      </aside>
    )
  }

  return (
    <aside className="neon-panel flex min-h-0 flex-col border-l border-ink-700 bg-ink-900/40">
      <div className="shrink-0 border-b border-ink-700 px-4 pb-0 pt-3.5">
        <div className="flex items-center justify-between">
          <span className="panel-label">{t('Inspector')}</span>
          <div className="flex items-center gap-1">
            {selectedSong.missing ? (
              <span className="mr-1 inline-flex items-center gap-1 rounded-full border border-danger/25 bg-danger/10 px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-danger">
                <AlertTriangle className="size-2.5" />
                {t('Ausente')}
              </span>
            ) : null}
            <button
              type="button"
              className="icon-button size-7"
              onClick={() => selectedSong.format === 'WEB' ? playSong(selectedSong) : void revealSong(selectedSong.id)}
              title={selectedSong.format === 'WEB' ? 'YouTube' : t('Mostrar archivo en el explorador')}
              aria-label={selectedSong.format === 'WEB' ? 'YouTube' : t('Mostrar archivo en el explorador')}
            >
              <ExternalLink className="size-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-2 flex items-start gap-3">
          <div className="relative shrink-0">
            <CoverArt
              youtube={selectedSong.format === 'WEB'}
              coverPath={selectedSong.cover_path}
              alt={t('Portada de {title}', { title: selectedSong.title })}
              className="size-16 rounded-xl border border-ink-600"
              iconClassName="size-5 text-mist-500"
            />
            <div hidden={selectedSong.format === 'WEB'} className="absolute -bottom-1 -right-1 flex gap-0.5 rounded-md border border-ink-600 bg-ink-900 p-0.5 shadow-lg">
              <button type="button" className="icon-button size-6" onClick={() => void selectCover()} disabled={coverBusy} title={t('Cambiar carátula')} aria-label={t('Cambiar carátula')}>
                {coverBusy ? <Loader2 className="size-3 animate-spin" /> : <ImagePlus className="size-3" />}
              </button>
              {selectedSong.cover_path ? <button type="button" className="icon-button size-6 text-danger" onClick={() => void removeCover()} disabled={coverBusy} title={t('Eliminar carátula')} aria-label={t('Eliminar carátula')}><Trash2 className="size-3" /></button> : null}
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <h2
              className="truncate text-[17px] font-semibold leading-tight text-mist-100"
              title={selectedSong.title}
            >
              {selectedSong.title}
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11.5px] text-mist-400">
              <User className="size-3 shrink-0 text-mist-600" />
              {selectedSong.artist_name}
            </p>

            <div className="mt-1.5 flex items-center gap-2">
              <StatusBadge status={selectedSong.status} />
              <Stars value={selectedSong.score} />
            </div>

            <p className="mt-1 text-[10px] tabular-nums text-mist-600">
              {selectedSong.format} · {selectedSong.format === 'WEB' ? 'YouTube' : formatDuration(selectedSong.duration_sec)}
            </p>
          </div>
        </div>

        <div className="mt-2 flex">
          {TABS.map((tab) => {
            const active = activeTab === tab.id
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`tab-button ${active ? 'tab-button-active' : ''}`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Icon className="size-3.5" />
                  {t(tab.label)}
                </span>
                {active ? (
                  <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-accent" />
                ) : null}
              </button>
            )
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {activeTab === 'evaluation' ? <EvaluationTab key={`eval-${selectedSong.id}`} song={selectedSong} /> : null}
        {activeTab === 'lyrics' ? <LyricsTab key={`lyrics-${selectedSong.id}`} song={selectedSong} /> : null}
        {activeTab === 'metadata' ? <MetadataTab key={`metadata-${selectedSong.id}`} song={selectedSong} /> : null}
        {activeTab === 'artist' ? <ArtistTab key={`artist-${selectedSong.id}`} song={selectedSong} /> : null}
      </div>
    </aside>
  )
}
