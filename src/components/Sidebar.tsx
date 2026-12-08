import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock3,
  FolderPlus,
  Inbox,
  Library,
  ListMusic,
  ListPlus,
  Loader2,
  Music2,
  Pencil,
  RefreshCw,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import { useState } from 'react'
import type { StatusFilter } from '@shared/types'
import { formatCount, initials } from '@/lib/format'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import { PlaylistDialog, type PlaylistDialogState } from '@/components/PlaylistDialog'

interface FilterItem {
  key: StatusFilter
  label: string
  count: number
  dot: string
  icon: typeof Inbox
}

export function Sidebar() {
  const {
    roots,
    activeRoot,
    artists,
    stats,
    filters,
    isScanning,
    scanProgress,
    appInfo,
    playlists,
    activePlaylist,
    setStatusFilter,
    setArtistFilter,
    selectPlaylist,
    switchRoot,
    openFolder,
    rescan,
    cancelScan,
    openArtistEditor,
  } = useLibrary()
  const { t } = useI18n()

  const [playlistDialog, setPlaylistDialog] = useState<PlaylistDialogState | null>(null)

  const filterItems: FilterItem[] = [
    { key: 'all', label: t('Todas'), count: stats?.total ?? 0, dot: 'bg-mist-400', icon: Inbox },
    {
      key: 'pending',
      label: t('Pendientes'),
      count: stats?.pending ?? 0,
      dot: 'bg-mist-400',
      icon: Clock3,
    },
    {
      key: 'approved',
      label: t('Aprobadas'),
      count: stats?.approved ?? 0,
      dot: 'bg-approved',
      icon: CheckCircle2,
    },
    {
      key: 'needs_work',
      label: t('Por mejorar'),
      count: stats?.needs_work ?? 0,
      dot: 'bg-warn',
      icon: AlertTriangle,
    },
    {
      key: 'rejected',
      label: t('Descartadas'),
      count: stats?.rejected ?? 0,
      dot: 'bg-danger',
      icon: XCircle,
    },
  ]

  const scanPercent =
    scanProgress && scanProgress.total > 0
      ? Math.min(100, Math.round((scanProgress.processed / scanProgress.total) * 100))
      : scanProgress?.phase === 'finalizing' || scanProgress?.phase === 'done'
        ? 100
        : 0

  return (
    <aside className="neon-panel flex min-h-0 flex-col bg-ink-900/40">
      {/* Carpeta activa */}
      <div className="space-y-3 border-b border-ink-700 p-4">
        <div className="flex items-center justify-between">
          <span className="panel-label">{t('Carpeta activa')}</span>
          {roots.length > 1 ? (
            <span className="text-[10px] text-mist-600">
              {t('{count} fuentes', { count: roots.length })}
            </span>
          ) : null}
        </div>

        {roots.length === 0 ? (
          <div className="rounded-xl border border-dashed border-ink-600 bg-ink-850/60 p-3.5 text-center">
            <div className="mx-auto mb-2 flex size-9 items-center justify-center rounded-lg bg-ink-700/70">
              <FolderPlus className="size-4 text-mist-400" />
            </div>
            <p className="text-[12px] font-medium text-mist-200">{t('Aún no hay biblioteca')}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-mist-500">
              {t('Elige la carpeta raíz donde viven tus temas.')}
            </p>
            <button
              type="button"
              onClick={() => void openFolder()}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-[12px] font-semibold text-ink-950 transition hover:bg-accent/90"
            >
              <FolderPlus className="size-3.5" />
              {t('Seleccionar carpeta')}
            </button>
          </div>
        ) : (
          <>
            <div className="relative">
              <select
                className="field-compact appearance-none pr-8"
                value={activeRoot?.path ?? ''}
                onChange={(event) => void switchRoot(event.target.value)}
                disabled={isScanning}
                title={activeRoot?.path}
              >
                {roots.map((root) => (
                  <option key={root.id} value={root.path}>
                    {t('{name} · {count} temas', {
                      name: root.name,
                      count: formatCount(root.song_count),
                    })}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-mist-500" />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                className="toolbar-button flex-1 justify-center"
                onClick={() => void openFolder()}
                disabled={isScanning}
              >
                <FolderPlus className="size-3.5" />
                {t('Añadir')}
              </button>
              <button
                type="button"
                className="toolbar-button flex-1 justify-center"
                onClick={() => void rescan()}
                disabled={!activeRoot || isScanning}
              >
                <RefreshCw className={`size-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                {t('Re-escanear')}
              </button>
            </div>

            {scanProgress ? (
              <div className="rounded-lg border border-ink-600 bg-ink-850 p-2.5">
                <div className="flex items-center justify-between gap-2 text-[10.5px]">
                  <span className="flex min-w-0 items-center gap-1.5 text-mist-300">
                    {isScanning ? (
                      <Loader2 className="size-3 shrink-0 animate-spin text-accent" />
                    ) : (
                      <CheckCircle2 className="size-3 shrink-0 text-approved" />
                    )}
                    <span className="truncate">
                      {scanProgress.phase === 'discovering'
                        ? t('Buscando audio…')
                        : scanProgress.phase === 'finalizing'
                          ? t('Consolidando…')
                          : scanProgress.phase === 'done'
                            ? t('Escaneo finalizado')
                            : t('Analizando metadatos…')}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums text-mist-500">
                    {formatCount(scanProgress.processed)}/{formatCount(scanProgress.total)}
                  </span>
                </div>
                <div className="mt-2 h-1 overflow-hidden rounded-full bg-ink-700">
                  <div
                    className="h-full rounded-full bg-accent transition-[width] duration-300"
                    style={{ width: `${scanPercent}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-2">
                  <p className="truncate text-[10px] text-mist-600" title={scanProgress.currentFile ?? undefined}>
                    {scanProgress.currentFile ?? t('Preparando biblioteca')}
                  </p>
                  {isScanning ? (
                    <button
                      type="button"
                      onClick={cancelScan}
                      className="inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 text-[10px] text-mist-500 transition hover:bg-ink-700 hover:text-danger"
                    >
                      <X className="size-2.5" />
                      {t('Cancelar')}
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Listas */}
      <div className="border-b border-ink-700 p-3">
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="panel-label flex items-center gap-1.5">
            <ListMusic className="size-3" />
            {t('Listas')}
            <span className="font-normal tabular-nums text-mist-600">{playlists.length}</span>
          </span>
          <button
            type="button"
            className="icon-button size-6"
            onClick={() => setPlaylistDialog({ mode: 'create' })}
            title={t('Nueva lista')}
            aria-label={t('Nueva lista')}
          >
            <ListPlus className="size-3.5" />
          </button>
        </div>

        <nav className="max-h-44 space-y-0.5 overflow-y-auto">
          <button
            type="button"
            onClick={() => selectPlaylist(null)}
            className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[12px] transition ${
              !activePlaylist
                ? 'bg-ink-700 text-mist-100 shadow-sm'
                : 'text-mist-400 hover:bg-ink-800 hover:text-mist-200'
            }`}
          >
            <Library
              className={`size-3.5 ${!activePlaylist ? 'text-accent' : 'text-mist-600'}`}
            />
            <span className="flex-1 text-left">{t('Catálogo completo')}</span>
            <span
              className={`min-w-5 rounded-md px-1.5 py-0.5 text-center text-[10px] tabular-nums ${
                !activePlaylist ? 'bg-ink-600 text-mist-200' : 'bg-ink-800 text-mist-500'
              }`}
            >
              {formatCount(stats?.total ?? 0)}
            </span>
          </button>

          {playlists.map((playlist) => {
            const active = activePlaylist?.id === playlist.id
            return (
              <div
                key={playlist.id}
                className={`group flex items-center rounded-lg transition ${
                  active ? 'bg-ink-700/80' : 'hover:bg-ink-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => selectPlaylist(playlist.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 py-1.5 pl-2 pr-1 text-left"
                  title={playlist.name}
                >
                  <ListMusic
                    className={`size-3.5 shrink-0 ${active ? 'text-accent' : 'text-mist-600'}`}
                  />
                  <span
                    className={`min-w-0 flex-1 truncate text-[12px] ${
                      active ? 'text-mist-100' : 'text-mist-300'
                    }`}
                  >
                    {playlist.name}
                  </span>
                  <span className="shrink-0 text-[10px] tabular-nums text-mist-600">
                    {formatCount(playlist.song_count)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPlaylistDialog({ mode: 'rename', playlist })}
                  className="hidden size-6 shrink-0 items-center justify-center rounded-md text-mist-500 transition hover:bg-ink-600 hover:text-mist-100 group-hover:flex"
                  aria-label={t('Renombrar {name}', { name: playlist.name })}
                  title={t('Renombrar lista')}
                >
                  <Pencil className="size-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setPlaylistDialog({ mode: 'delete', playlist })}
                  className="mr-1 hidden size-6 shrink-0 items-center justify-center rounded-md text-mist-500 transition hover:bg-ink-600 hover:text-danger group-hover:flex"
                  aria-label={t('Eliminar {name}', { name: playlist.name })}
                  title={t('Eliminar lista')}
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            )
          })}
        </nav>

        {playlists.length === 0 ? (
          <p className="px-1 pt-2 text-[10.5px] leading-relaxed text-mist-600">
            {t('Crea listas para ordenar tus temas. Añade canciones desde el inspector.')}
          </p>
        ) : null}
      </div>

      {activePlaylist ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          <div className="rounded-xl border border-accent/20 bg-accent/[0.04] p-3">
            <p className="panel-label text-accent/80">{t('Lista activa')}</p>
            <p className="mt-1 truncate text-[13px] font-semibold text-mist-100" title={activePlaylist.name}>
              {activePlaylist.name}
            </p>
            <p className="mt-1 text-[10.5px] leading-relaxed text-mist-500">
              {activePlaylist.song_count === 1
                ? t(
                    '{count} tema. Arrastra las filas o usa las flechas para definir qué va primero.',
                    { count: formatCount(activePlaylist.song_count) },
                  )
                : t(
                    '{count} temas. Arrastra las filas o usa las flechas para definir qué va primero.',
                    { count: formatCount(activePlaylist.song_count) },
                  )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => selectPlaylist(null)}
            className="toolbar-button justify-center"
          >
            <Library className="size-3.5" />
            {t('Volver al catálogo')}
          </button>

          <p className="text-[10.5px] leading-relaxed text-mist-600">
            {t(
              'Para añadir más temas, vuelve al catálogo, selecciona una canción y usa la sección «Listas» de la pestaña Evaluación.',
            )}
          </p>
        </div>
      ) : (
        <>
          {/* Filtros */}
          <div className="border-b border-ink-700 p-3">
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="panel-label">{t('Filtros')}</span>
          {filters.status !== 'all' || filters.artistId !== null ? (
            <button
              type="button"
              className="text-[10px] text-mist-600 transition hover:text-mist-300"
              onClick={() => {
                setStatusFilter('all')
                setArtistFilter(null)
              }}
            >
              {t('Limpiar')}
            </button>
          ) : null}
        </div>
        <nav className="space-y-0.5">
          {filterItems.map((item) => {
            const active = filters.status === item.key
            const Icon = item.icon
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setStatusFilter(item.key)}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-[12px] transition ${
                  active
                    ? 'bg-ink-700 text-mist-100 shadow-sm'
                    : 'text-mist-400 hover:bg-ink-800 hover:text-mist-200'
                }`}
              >
                <Icon className={`size-3.5 ${active ? 'text-accent' : 'text-mist-600'}`} />
                <span className="flex-1 text-left">{item.label}</span>
                <span
                  className={`min-w-5 rounded-md px-1.5 py-0.5 text-center text-[10px] tabular-nums ${
                    active ? 'bg-ink-600 text-mist-200' : 'bg-ink-800 text-mist-500'
                  }`}
                >
                  {formatCount(item.count)}
                </span>
              </button>
            )
          })}
        </nav>
      </div>

      {/* Artistas */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between px-4 pb-1.5 pt-3">
          <span className="panel-label flex items-center gap-1.5">
            <Users className="size-3" />
            {t('Artistas')}
          </span>
          <span className="text-[10px] tabular-nums text-mist-600">
            {formatCount(artists.length)}
          </span>
        </div>

        <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-3">
          <button
            type="button"
            onClick={() => setArtistFilter(null)}
            className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[12px] transition ${
              filters.artistId === null
                ? 'bg-ink-700/70 text-mist-200'
                : 'text-mist-400 hover:bg-ink-800 hover:text-mist-200'
            }`}
          >
            <span className="flex size-6 items-center justify-center rounded-md bg-ink-700 text-mist-500">
              <Music2 className="size-3" />
            </span>
            <span className="flex-1">{t('Todos los artistas')}</span>
          </button>

          {artists.length === 0 ? (
            <p className="px-2 py-3 text-[11px] leading-relaxed text-mist-600">
              {t(
                'Los artistas se detectan automáticamente desde los tags ID3 o desde la estructura de carpetas.',
              )}
            </p>
          ) : null}

          {artists.map((artist) => {
            const active = filters.artistId === artist.id
            return (
              <div
                key={artist.id}
                className={`group flex items-center rounded-lg transition ${
                  active ? 'bg-ink-700/80' : 'hover:bg-ink-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setArtistFilter(artist.id)}
                  className="flex min-w-0 flex-1 items-center gap-2 py-1.5 pl-2 pr-1 text-left"
                  title={artist.name}
                >
                  <span
                    className={`flex size-6 shrink-0 items-center justify-center rounded-md text-[9px] font-bold tracking-wide ${
                      active ? 'bg-accent/15 text-accent' : 'bg-ink-700 text-mist-400'
                    }`}
                  >
                    {initials(artist.name)}
                  </span>
                  <span
                    className={`min-w-0 flex-1 truncate text-[12px] ${
                      active ? 'text-mist-100' : 'text-mist-300'
                    }`}
                  >
                    {artist.name}
                  </span>
                  <span className="shrink-0 text-[10px] tabular-nums text-mist-600">
                    {formatCount(artist.song_count)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => openArtistEditor(artist)}
                  className="mr-1.5 hidden size-6 shrink-0 items-center justify-center rounded-md text-mist-500 transition hover:bg-ink-600 hover:text-mist-100 group-hover:flex"
                  aria-label={t('Editar ficha de {name}', { name: artist.name })}
                  title={t('Editar ficha')}
                >
                  <Pencil className="size-3" />
                </button>
              </div>
            )
          })}
        </div>
          </div>
        </>
      )}

      {/* Pie */}
      <div className="shrink-0 border-t border-ink-700 px-4 py-3">
        {stats && stats.missing > 0 ? (
          <p className="mb-2 flex items-center gap-1.5 text-[10.5px] text-danger">
            <AlertTriangle className="size-3" />
            {stats.missing === 1
              ? t('{count} archivo ausente', { count: formatCount(stats.missing) })
              : t('{count} archivos ausentes', { count: formatCount(stats.missing) })}
          </p>
        ) : null}
        <div className="flex items-center justify-between text-[10px] text-mist-600">
          <span>MusicCheck v{appInfo?.version ?? '1.0.0'}</span>
          <span className="uppercase tracking-wider">{appInfo?.platform ?? 'desktop'}</span>
        </div>
      </div>

      <PlaylistDialog state={playlistDialog} onClose={() => setPlaylistDialog(null)} />
    </aside>
  )
}
