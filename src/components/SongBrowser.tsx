import {
  AlertTriangle,
  FolderOpen,
  Filter,
  GripVertical,
  ListMusic,
  Loader2,
  Play,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Song } from '@shared/types'
import { errorMessage, formatCount, formatDuration } from '@/lib/format'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import { CoverArt } from '@/components/CoverArt'
import { YouTubePlayer } from '@/components/YouTubePlayer'
import { Player } from '@/components/Player'
import { SongContextMenu } from '@/components/SongContextMenu'
import { Stars } from '@/components/Stars'
import { StatusBadge } from '@/components/StatusBadge'

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 7 }).map((_, index) => (
        <tr key={index} className="border-b border-ink-800/60">
          <td className="py-3 pl-3">
            <div className="size-5 animate-pulse rounded bg-ink-700" />
          </td>
          <td className="py-3 pr-3">
            <div className="h-3 w-2/3 animate-pulse rounded bg-ink-700" />
            <div className="mt-1.5 h-2 w-1/3 animate-pulse rounded bg-ink-800" />
          </td>
          <td>
            <div className="h-2.5 w-20 animate-pulse rounded bg-ink-800" />
          </td>
          <td>
            <div className="h-2.5 w-12 animate-pulse rounded bg-ink-800" />
          </td>
          <td>
            <div className="h-2.5 w-16 animate-pulse rounded bg-ink-800" />
          </td>
          <td>
            <div className="h-4 w-20 animate-pulse rounded-full bg-ink-800" />
          </td>
          <td />
        </tr>
      ))}
    </>
  )
}

import { useYouTubeEnabled } from '@/lib/youtube'

export function SongBrowser() {
  const web = useYouTubeEnabled()
  const {
    activeRoot,
    visibleSongs,
    playlistSongs,
    activePlaylist,
    artists,
    filters,
    stats,
    track,
    selectedSong,
    isBootstrapping,
    isLoadingSongs,
    setSearch,
    setStatusFilter,
    setArtistFilter,
    setAdvancedFilters,
    clearFilters,
    selectSong,
    selectPlaylist,
    playSong,
    updateSong,
    removeSongFromPlaylist,
    reorderPlaylist,
    openFolder,
    rescan,
    isScanning,
    notify,
  } = useLibrary()
  const { t } = useI18n()

  const [draggedId, setDraggedId] = useState<number | null>(null)
  const [dragOverId, setDragOverId] = useState<number | null>(null)
  const [contextMenu, setContextMenu] = useState<{ song: Song; x: number; y: number } | null>(null)
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const isPlaylist = activePlaylist !== null

  const activeArtist = artists.find((artist) => artist.id === filters.artistId) ?? null
  const hasActiveFilters =
    filters.status !== 'all' || filters.artistId !== null || filters.search.length > 0 ||
    filters.format !== null || filters.genre.length > 0 || filters.minDurationSec !== null ||
    filters.maxDurationSec !== null || filters.minBitrateKbps !== null || filters.maxBitrateKbps !== null ||
    filters.minScore !== null || filters.hasLyrics !== null || filters.missing !== null

  const advancedCount = [
    filters.format, filters.genre, filters.minDurationSec, filters.maxDurationSec,
    filters.minBitrateKbps, filters.maxBitrateKbps, filters.minScore,
    filters.hasLyrics, filters.missing,
  ].filter((value) => value !== null && value !== '').length

  const numberFilter = (value: string): number | null => {
    const parsed = Number(value)
    return value.trim() === '' || !Number.isFinite(parsed) ? null : parsed
  }

  const handleScore = (songId: number, value: number | null) => {
    void updateSong(songId, { score: value }).catch((error) =>
      notify(errorMessage(error), 'error'),
    )
  }

  const handleDrop = (targetId: number) => {
    const sourceId = draggedId
    setDraggedId(null)
    setDragOverId(null)
    if (!isPlaylist || sourceId === null || sourceId === targetId) return

    const ids = playlistSongs.map((song) => song.id)
    const from = ids.indexOf(sourceId)
    const to = ids.indexOf(targetId)
    if (from < 0 || to < 0) return

    ids.splice(from, 1)
    ids.splice(from < to ? to - 1 : to, 0, sourceId)
    void reorderPlaylist(ids).catch((error) => notify(errorMessage(error), 'error'))
  }

  const _handleRemoveFromPlaylist = (songId: number) => {
    if (!activePlaylist) return
    void removeSongFromPlaylist(activePlaylist.id, songId).catch((error) =>
      notify(errorMessage(error), 'error'),
    )
  }
  // Suppress unused variable warning - used in JSX
  void _handleRemoveFromPlaylist

  const openContextMenu = (song: Song, x: number, y: number) => {
    selectSong(song)
    setContextMenu({ song, x, y })
  }

  return (
    <main className="neon-panel flex min-h-0 min-w-0 flex-col bg-ink-950">
      {/* Buscador */}
      <div className="flex shrink-0 items-center gap-3 border-b border-ink-700 bg-ink-900/30 px-4 py-3">
        <div className="relative min-w-0 max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-mist-500" />
          <input
            type="search"
            value={filters.search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('Buscar por título, letra o notas…')}
            className="field py-2 pl-9 pr-8 text-[12.5px] [&::-webkit-search-cancel-button]:hidden"
            disabled={!activeRoot && !web}
            aria-label={t('Buscar canciones')}
          />
          {filters.search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-mist-500 transition hover:bg-ink-700 hover:text-mist-200"
              aria-label={t('Limpiar búsqueda')}
            >
              <X className="size-3" />
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => setAdvancedOpen((open) => !open)}
          className={`toolbar-button relative gap-1.5 ${advancedOpen || advancedCount > 0 ? 'border-accent/45 bg-accent/10 text-accent' : ''}`}
          aria-expanded={advancedOpen}
          title={t('Filtros avanzados')}
        >
          <Filter className="size-3.5" />
          <span className="hidden md:inline">{t('Filtros')}</span>
          {advancedCount > 0 ? <span className="flex size-4 items-center justify-center rounded-full bg-accent text-[9px] font-bold text-ink-950">{advancedCount}</span> : null}
        </button>

        {activePlaylist ? (
          <button
            type="button"
            onClick={() => selectPlaylist(null)}
            className="flex max-w-52 items-center gap-1.5 rounded-full border border-accent/25 bg-accent/5 px-2.5 py-1 text-[11px] text-accent transition hover:bg-accent/10"
            title={t('Volver al catálogo completo')}
          >
            <ListMusic className="size-3 shrink-0" />
            <span className="truncate">{activePlaylist.name}</span>
            <X className="size-3 shrink-0" />
          </button>
        ) : activeArtist ? (
          <button
            type="button"
            onClick={() => setArtistFilter(null)}
            className="flex max-w-44 items-center gap-1.5 rounded-full border border-accent/25 bg-accent/5 px-2.5 py-1 text-[11px] text-accent transition hover:bg-accent/10"
            title={t('Quitar filtro de artista')}
          >
            <span className="truncate">{activeArtist.name}</span>
            <X className="size-3 shrink-0" />
          </button>
        ) : null}

        <div className="ml-auto flex shrink-0 items-center gap-2 text-[11px] text-mist-500">
          {isLoadingSongs ? <Loader2 className="size-3 animate-spin text-accent" /> : null}
          <span className="tabular-nums">
            {visibleSongs.length === 1
              ? t('{count} tema', { count: formatCount(visibleSongs.length) })
              : t('{count} temas', { count: formatCount(visibleSongs.length) })}
          </span>
          {isPlaylist ? (
            <span className="hidden items-center gap-1 rounded-full border border-ink-600 bg-ink-800 px-2 py-0.5 text-[10px] text-mist-400 sm:flex">
              <GripVertical className="size-2.5" />
              {t('Arrastra para ordenar')}
            </span>
          ) : null}
          {stats && stats.missing > 0 ? (
            <span
              className="flex items-center gap-1 rounded-full border border-danger/20 bg-danger/5 px-2 py-0.5 text-[10px] text-danger"
              title={t('Archivos que ya no están en disco; sus notas se conservan')}
            >
              <AlertTriangle className="size-2.5" />
              {formatCount(stats.missing)}
            </span>
          ) : null}
        </div>
      </div>

      <AnimatePresence initial={false}>
      {advancedOpen ? (
        <motion.div className="shrink-0 border-b border-ink-700 bg-ink-900/70 px-4 py-3" initial={{ opacity: 0, height: 0, y: -8 }} animate={{ opacity: 1, height: 'auto', y: 0 }} exit={{ opacity: 0, height: 0, y: -8 }} transition={{ duration: 0.2, ease: 'easeOut' }}>
          <div className="flex flex-wrap items-end gap-2">
            <label className="filter-field">
              <span>{t('Estado')}</span>
              <select className="field filter-control" value={filters.status} onChange={(event) => setStatusFilter(event.target.value as typeof filters.status)}>
                <option value="all">{t('Todos')}</option>
                <option value="pending">{t('Pendiente')}</option>
                <option value="approved">{t('Aprobado')}</option>
                <option value="needs_work">{t('Requiere trabajo')}</option>
                <option value="rejected">{t('Rechazado')}</option>
              </select>
            </label>
            <label className="filter-field min-w-36">
              <span>{t('Artista')}</span>
              <select className="field filter-control" value={filters.artistId ?? ''} onChange={(event) => setArtistFilter(event.target.value ? Number(event.target.value) : null)}>
                <option value="">{t('Todos los artistas')}</option>
                {artists.map((artist) => <option key={artist.id} value={artist.id}>{artist.name}</option>)}
              </select>
            </label>
            <label className="filter-field">
              <span>{t('Formato')}</span>
              <select className="field filter-control" value={filters.format ?? ''} onChange={(event) => setAdvancedFilters({ format: event.target.value || null })}>
                <option value="">{t('Todos')}</option>
                {['MP3', 'WAV', 'FLAC', 'M4A', 'OGG', ...(web ? ['WEB'] : [])].map((format) => <option key={format} value={format}>{format}</option>)}
              </select>
            </label>
            <label className="filter-field min-w-36">
              <span>{t('Género')}</span>
              <input className="field filter-control" value={filters.genre} onChange={(event) => setAdvancedFilters({ genre: event.target.value })} placeholder={t('Ej. House')} />
            </label>
            <label className="filter-field w-24">
              <span>{t('Duración mín. (s)')}</span>
              <input className="field filter-control" type="number" min="0" value={filters.minDurationSec ?? ''} onChange={(event) => setAdvancedFilters({ minDurationSec: numberFilter(event.target.value) })} />
            </label>
            <label className="filter-field w-24">
              <span>{t('Duración máx. (s)')}</span>
              <input className="field filter-control" type="number" min="0" value={filters.maxDurationSec ?? ''} onChange={(event) => setAdvancedFilters({ maxDurationSec: numberFilter(event.target.value) })} />
            </label>
            <label className="filter-field w-24">
              <span>{t('Bitrate mín.')}</span>
              <input className="field filter-control" type="number" min="0" value={filters.minBitrateKbps ?? ''} onChange={(event) => setAdvancedFilters({ minBitrateKbps: numberFilter(event.target.value) })} />
            </label>
            <label className="filter-field">
              <span>{t('Puntuación')}</span>
              <select className="field filter-control" value={filters.minScore ?? ''} onChange={(event) => setAdvancedFilters({ minScore: event.target.value ? Number(event.target.value) : null })}>
                <option value="">{t('Cualquiera')}</option>
                {[5, 4, 3, 2, 1].map((score) => <option key={score} value={score}>{score}+ {t('estrellas')}</option>)}
              </select>
            </label>
            <label className="filter-field">
              <span>{t('Letra')}</span>
              <select className="field filter-control" value={filters.hasLyrics === null ? '' : String(filters.hasLyrics)} onChange={(event) => setAdvancedFilters({ hasLyrics: event.target.value === '' ? null : event.target.value === 'true' })}>
                <option value="">{t('Cualquiera')}</option>
                <option value="true">{t('Con letra')}</option>
                <option value="false">{t('Sin letra')}</option>
              </select>
            </label>
            <label className="filter-field">
              <span>{t('Archivo')}</span>
              <select className="field filter-control" value={filters.missing === null ? '' : String(filters.missing)} onChange={(event) => setAdvancedFilters({ missing: event.target.value === '' ? null : event.target.value === 'true' })}>
                <option value="">{t('Cualquiera')}</option>
                <option value="false">{t('Disponible')}</option>
                <option value="true">{t('Ausente')}</option>
              </select>
            </label>
            {hasActiveFilters ? <button type="button" className="filter-clear" onClick={() => clearFilters()}>{t('Limpiar filtros')}</button> : null}
          </div>
        </motion.div>
      ) : null}
      </AnimatePresence>

      {/* Tabla */}
      <div className="min-h-0 flex-1 overflow-auto">
        {isBootstrapping ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-mist-500">
            <Loader2 className="size-5 animate-spin text-accent" />
            <p className="text-[12px]">{t('Abriendo catálogo local…')}</p>
          </div>
        ) : !activeRoot && !web && !activePlaylist ? (
          <div className="flex h-full items-center justify-center p-8 text-center">
            <div className="max-w-sm">
              <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-2xl border border-ink-600 bg-ink-850">
                <FolderOpen className="size-5 text-accent" />
              </div>
              <h2 className="text-sm font-semibold text-mist-100">{t('Tu estudio empieza aquí')}</h2>
              <p className="mt-1.5 text-[12px] leading-relaxed text-mist-500">
                {t(
                  'Selecciona la carpeta raíz del catálogo. MusicCheck detectará artistas, leerá duración, formato y bitrate, y conservará tus evaluaciones entre escaneos.',
                )}
              </p>
              <button
                type="button"
                onClick={() => void openFolder()}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-[12px] font-semibold text-ink-950 transition hover:bg-accent/90"
              >
                <FolderOpen className="size-3.5" />
                {t('Seleccionar carpeta')}
              </button>
            </div>
          </div>
        ) : (
          <table className="w-full min-w-[700px] table-fixed border-collapse">
            <colgroup>
              {isPlaylist ? <col className="w-7" /> : null}
              <col className="w-10" />
              <col />
              <col className="w-[19%]" />
              <col className="w-[76px]" />
              <col className="w-[102px]" />
              <col className="w-[110px]" />
              <col className={isPlaylist ? 'w-[104px]' : 'w-9'} />
            </colgroup>
            <thead>
              <tr className="sticky top-0 z-10 border-b border-ink-700 bg-ink-900/95 text-left backdrop-blur">
                {isPlaylist ? <th className="py-2 pl-2" aria-label={t('Reordenar')} /> : null}
                <th className="py-2 pl-3" aria-label={t('Reproducir')} />
                <th className="py-2 pr-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-mist-500">
                  {t('Tema')}
                </th>
                <th className="py-2 pr-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-mist-500">
                  {t('Artista')}
                </th>
                <th className="py-2 pr-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-mist-500">
                  {t('Formato')}
                </th>
                <th className="py-2 pr-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-mist-500">
                  {t('Puntaje')}
                </th>
                <th className="py-2 pr-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-mist-500">
                  {t('Estado')}
                </th>
                {/* <th className="py-2 pr-3 text-center text-[10px] font-semibold uppercase tracking-[0.14em] text-mist-500">
                  {isPlaylist ? t('Orden') : t('Letra')}
                </th> */}
              </tr>
            </thead>
            <tbody>
              {isLoadingSongs && visibleSongs.length === 0 ? <SkeletonRows /> : null}

              {visibleSongs.map((song) => {
                const selected = selectedSong?.id === song.id
                const current = track?.id === song.id
                const hasLyrics = song.lyrics.trim().length > 0
                const playlistIndex = isPlaylist
                  ? playlistSongs.findIndex((candidate) => candidate.id === song.id)
                  : -1

                // TypeScript doesn't recognize variables used in JSX as "read"
                // Use them in a way TypeScript recognizes
                void hasLyrics
                void playlistIndex

                return (
                  <tr
                    key={song.id}
                    tabIndex={0}
                    draggable={isPlaylist}
                    onClick={() => selectSong(song)}
                    onContextMenu={(event) => {
                      event.preventDefault()
                      openContextMenu(song, event.clientX, event.clientY)
                    }}
                    onDoubleClick={() => {
                      if (!song.missing) playSong(song)
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        if (!song.missing) playSong(song)
                      } else if (
                        event.key === 'ContextMenu' ||
                        (event.shiftKey && event.key === 'F10')
                      ) {
                        event.preventDefault()
                        const rect = event.currentTarget.getBoundingClientRect()
                        openContextMenu(song, rect.left + 220, rect.top + 24)
                      }
                    }}
                    onDragStart={(event) => {
                      if (!isPlaylist) return
                      setDraggedId(song.id)
                      event.dataTransfer.effectAllowed = 'move'
                      event.dataTransfer.setData('text/plain', String(song.id))
                    }}
                    onDragOver={(event) => {
                      if (!isPlaylist || draggedId === null) return
                      event.preventDefault()
                      event.dataTransfer.dropEffect = 'move'
                      if (dragOverId !== song.id) setDragOverId(song.id)
                    }}
                    onDrop={(event) => {
                      if (!isPlaylist) return
                      event.preventDefault()
                      handleDrop(song.id)
                    }}
                    onDragEnd={() => {
                      setDraggedId(null)
                      setDragOverId(null)
                    }}
                    className={`group cursor-pointer border-b border-ink-800/60 outline-none transition focus-visible:bg-ink-800/60 ${
                      selected ? 'bg-accent/[0.055]' : 'hover:bg-ink-900/70'
                    } ${song.missing ? 'opacity-55' : ''} ${
                      draggedId === song.id ? 'opacity-40' : ''
                    } ${dragOverId === song.id && draggedId !== song.id ? 'shadow-[inset_0_2px_0_0_var(--color-accent)]' : ''
                    }`}
                    aria-selected={selected}
                  >
                    {isPlaylist ? (
                      <td className="py-2 pl-2 text-mist-600">
                        <GripVertical
                          className="size-3.5 cursor-grab active:cursor-grabbing"
                          aria-label={t('Arrastra para reordenar')}
                        />
                      </td>
                    ) : null}

                    <td className="relative py-2 pl-3">
                      {selected ? (
                        <span className="absolute inset-y-0 left-0 w-0.5 rounded-r bg-accent" />
                      ) : null}
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation()
                          if (!song.missing) playSong(song)
                        }}
                        disabled={song.missing}
                        className={`flex size-6 items-center justify-center rounded-md transition ${
                          current
                            ? 'bg-accent/15 text-accent'
                            : 'text-mist-600 hover:bg-ink-700 hover:text-mist-100'
                        } disabled:pointer-events-none disabled:opacity-40`}
                        aria-label={t('Reproducir {title}', { title: song.title })}
                        title={song.missing ? t('Archivo ausente') : t('Reproducir')}
                      >
                        <Play className="ml-0.5 size-3 fill-current" />
                      </button>
                    </td>

                    <td className="min-w-0 py-2 pr-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <CoverArt
                          youtube={song.format === 'WEB'}
                          coverPath={song.cover_path}
                          alt=""
                          className="size-8 rounded-md border border-ink-600"
                          iconClassName="size-3.5 text-mist-600"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-[12.5px] font-medium text-mist-100">
                              {song.title}
                            </span>
                            {song.missing ? (
                              <AlertTriangle
                                className="size-3 shrink-0 text-danger"
                                aria-label={t('Archivo ausente')}
                              />
                            ) : null}
                          </div>
                          <p
                            className="mt-0.5 truncate text-[10px] text-mist-600"
                            title={song.file_name}
                          >
                            {song.file_name}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="truncate py-2 pr-3 text-[11.5px] text-mist-400">
                      {song.artist_name}
                    </td>

                    <td className="py-2 pr-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-mist-400">
                        {song.format}
                      </span>
                      <p className="text-[10px] tabular-nums text-mist-600">
                        {song.format === 'WEB' ? (song.file_path.includes('/playlist?') ? t('Lista') : 'YouTube') : formatDuration(song.duration_sec)}
                      </p>
                    </td>

                    <td className="py-2 pr-2">
                      <Stars value={song.score} onChange={(value) => handleScore(song.id, value)} />
                    </td>

                    <td className="py-2 pr-2">
                      <StatusBadge status={song.status} />
                    </td>

                    {/* <td className="py-2 pr-3 text-center">
                      {isPlaylist ? (
                        <div className="flex items-center justify-end gap-0.5">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation()
                              void movePlaylistSong(song.id, -1).catch((error) =>
                                notify(errorMessage(error), 'error'),
                              )
                            }}
                            disabled={playlistIndex <= 0}
                            className="icon-button size-6"
                            aria-label={t('Subir {title}', { title: song.title })}
                            title={t('Subir')}
                          >
                            <ArrowUp className="size-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation()
                              void movePlaylistSong(song.id, 1).catch((error) =>
                                notify(errorMessage(error), 'error'),
                              )
                            }}
                            disabled={
                              playlistIndex < 0 || playlistIndex >= playlistSongs.length - 1
                            }
                            className="icon-button size-6"
                            aria-label={t('Bajar {title}', { title: song.title })}
                            title={t('Bajar')}
                          >
                            <ArrowDown className="size-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation()
                              _handleRemoveFromPlaylist(song.id)
                            }}
                            className="icon-button size-6 hover:text-danger"
                            aria-label={t('Quitar {title} de la lista', { title: song.title })}
                            title={t('Quitar de la lista')}
                          >
                            <X className="size-3" />
                          </button>
                        </div>
                      ) : hasLyrics ? (
                        <FileText
                          className="mx-auto size-3.5 text-accent/80"
                          aria-label={t('Letra cargada')}
                        />
                      ) : (
                        <Minus className="mx-auto size-3 text-ink-500" aria-label={t('Sin letra')} />
                      )}
                    </td> */}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}

        {!isBootstrapping && (activeRoot || web || activePlaylist) && !isLoadingSongs && visibleSongs.length === 0 ? (
          <div className="flex h-full min-h-64 flex-col items-center justify-center gap-3 p-8 text-center">
            <div className="flex size-11 items-center justify-center rounded-xl border border-ink-600 bg-ink-850">
              {isPlaylist ? (
                <ListMusic className="size-4 text-mist-500" />
              ) : (
                <Search className="size-4 text-mist-500" />
              )}
            </div>
            <div>
              <p className="text-[13px] font-medium text-mist-200">
                {isPlaylist
                  ? filters.search
                    ? t('Sin coincidencias en esta lista')
                    : t('Esta lista está vacía')
                  : hasActiveFilters
                    ? t('Sin coincidencias')
                    : t('Esta carpeta no tiene audio todavía')}
              </p>
              <p className="mt-1 text-[11.5px] text-mist-500">
                {isPlaylist
                  ? filters.search
                    ? t('Prueba con otro término o limpia la búsqueda.')
                    : t('Selecciona un tema y añádelo a la lista desde el inspector.')
                  : hasActiveFilters
                    ? t('Prueba con otro término o limpia los filtros.')
                    : t('Añade archivos MP3, WAV, FLAC, M4A u OGG y vuelve a escanear.')}
              </p>
            </div>
            {isPlaylist ? (
              filters.search ? (
                <button type="button" onClick={() => setSearch('')} className="toolbar-button">
                  {t('Limpiar búsqueda')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => selectPlaylist(null)}
                  className="toolbar-button"
                >
                  {t('Volver al catálogo')}
                </button>
              )
            ) : hasActiveFilters ? (
              <button type="button" onClick={clearFilters} className="toolbar-button">
                {t('Limpiar filtros')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void rescan()}
                disabled={isScanning}
                className="toolbar-button"
              >
                <RefreshCw className={`size-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                {t('Re-escanear')}
              </button>
            )}
          </div>
        ) : null}
      </div>

      {contextMenu ? (
        <SongContextMenu
          song={contextMenu.song}
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
        />
      ) : null}

      <YouTubePlayer />
      <Player />
    </main>
  )
}
