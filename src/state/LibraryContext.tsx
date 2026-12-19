import { parseYouTube, type YouTubeLink } from '@shared/youtube'
import { useYouTubeEnabled } from '@/lib/youtube'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type {
  AppInfo,
  ArtistPatch,
  ArtistWithCount,
  LibraryStats,
  Playlist,
  Root,
  ScanProgress,
  Song,
  SongPatch,
  StatusFilter,
  ToastKind,
} from '@shared/types'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { errorMessage } from '@/lib/format'
import { getLocale, translate } from '@/i18n/core'

/** Traduce usando el idioma activo sin añadir dependencias a los callbacks. */
function tr(key: string, values?: Record<string, string | number>): string {
  return translate(getLocale(), key, values)
}

export interface FilterState {
  status: StatusFilter
  artistId: number | null
  search: string
  format: string | null
  genre: string
  minDurationSec: number | null
  maxDurationSec: number | null
  minBitrateKbps: number | null
  maxBitrateKbps: number | null
  minScore: number | null
  hasLyrics: boolean | null
  missing: boolean | null
}

export interface Toast {
  id: number
  message: string
  kind: ToastKind
}

export interface LibraryContextValue {
  roots: Root[]
  activeRoot: Root | null
  songs: Song[]
  visibleSongs: Song[]
  queue: Song[]
  artists: ArtistWithCount[]
  stats: LibraryStats | null
  filters: FilterState
  selectedSong: Song | null
  track: Song | null
  video: YouTubeLink | null
  setVideo: (video: YouTubeLink | null) => void
  playSignal: number
  appInfo: AppInfo | null
  isBootstrapping: boolean
  isLoadingSongs: boolean
  isScanning: boolean
  scanProgress: ScanProgress | null
  editingArtist: ArtistWithCount | null
  toasts: Toast[]

  playlists: Playlist[]
  activePlaylist: Playlist | null
  playlistSongs: Song[]
  selectedSongPlaylists: number[]

  setStatusFilter: (status: StatusFilter) => void
  setArtistFilter: (artistId: number | null) => void
  setSearch: (search: string) => void
  setAdvancedFilters: (patch: Partial<Omit<FilterState, 'status' | 'artistId' | 'search'>>) => void
  clearFilters: () => void

  selectSong: (song: Song | null) => void
  playSong: (song: Song) => void
  updateSong: (songId: number, patch: SongPatch) => Promise<Song>
  updateArtist: (artistId: number, patch: ArtistPatch) => Promise<ArtistWithCount>

  selectPlaylist: (playlistId: number | null) => void
  createPlaylist: (name: string) => Promise<Playlist>
  renamePlaylist: (playlistId: number, name: string) => Promise<void>
  deletePlaylist: (playlistId: number) => Promise<void>
  addSongToPlaylist: (playlistId: number, songId: number) => Promise<void>
  removeSongFromPlaylist: (playlistId: number, songId: number) => Promise<void>
  toggleSongInPlaylist: (playlistId: number, songId: number) => Promise<void>
  movePlaylistSong: (songId: number, offset: -1 | 1) => Promise<void>
  reorderPlaylist: (songIds: number[]) => Promise<void>

  openFolder: () => Promise<void>
  rescan: () => Promise<void>
  cancelScan: () => void
  switchRoot: (rootPath: string) => Promise<void>
  clearVideo: (id?: number) => void
  refreshLibrary: () => Promise<void>
  revealSong: (songId: number) => Promise<void>

  openArtistEditor: (artist: ArtistWithCount) => void
  closeArtistEditor: () => void

  notify: (message: string, kind?: ToastKind) => void
  dismissToast: (id: number) => void
}

const LibraryContext = createContext<LibraryContextValue | null>(null)

const INITIAL_FILTERS: FilterState = {
  status: 'all', artistId: null, search: '', format: null, genre: '',
  minDurationSec: null, maxDurationSec: null, minBitrateKbps: null,
  maxBitrateKbps: null, minScore: null, hasLyrics: null, missing: null,
}

function sortPlaylists(rows: Playlist[]): Playlist[] {
  return [...rows].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }))
}

export function LibraryProvider({ children }: { children: ReactNode }) {
  const web = useYouTubeEnabled()
  const [roots, setRoots] = useState<Root[]>([])
  const [activeRoot, setActiveRoot] = useState<Root | null>(null)
  const [songs, setSongs] = useState<Song[]>([])
  const [artists, setArtists] = useState<ArtistWithCount[]>([])
  const [stats, setStats] = useState<LibraryStats | null>(null)
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS)
  const [selectedSong, setSelectedSong] = useState<Song | null>(null)
  const [track, setTrack] = useState<Song | null>(null)
  const [video, setVideo] = useState<YouTubeLink | null>(null)
  const [playSignal, setPlaySignal] = useState(0)
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null)

  const [isBootstrapping, setIsBootstrapping] = useState(true)
  const [isLoadingSongs, setIsLoadingSongs] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const [scanProgress, setScanProgress] = useState<ScanProgress | null>(null)
  const [editingArtist, setEditingArtist] = useState<ArtistWithCount | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [activePlaylistId, setActivePlaylistId] = useState<number | null>(null)
  const [playlistSongs, setPlaylistSongs] = useState<Song[]>([])
  const [selectedSongPlaylists, setSelectedSongPlaylists] = useState<number[]>([])

  const [listVersion, setListVersion] = useState(0)
  const [metaVersion, setMetaVersion] = useState(0)
  const [playlistVersion, setPlaylistVersion] = useState(0)

  const debouncedSearch = useDebouncedValue(filters.search, 220)
  const activeRootPath = activeRoot?.path ?? null
  const activePlaylist = useMemo(
    () => playlists.find((playlist) => playlist.id === activePlaylistId) ?? null,
    [activePlaylistId, playlists],
  )

  const visibleSongs = useMemo(() => {
    if (!activePlaylist) return songs

    const term = filters.search.trim().toLocaleLowerCase('es')
    return playlistSongs.filter((song) => {
      if (term && ![song.title, song.artist_name, song.lyrics, song.producer_notes, song.metadata.album, song.metadata.genre].some((value) => value.toLocaleLowerCase('es').includes(term))) return false
      if (filters.status !== 'all' && song.status !== filters.status) return false
      if (filters.artistId !== null && song.artist_id !== filters.artistId) return false
      if (filters.format && song.format !== filters.format) return false
      if (filters.genre && !song.metadata.genre.toLocaleLowerCase('es').includes(filters.genre.toLocaleLowerCase('es'))) return false
      if (filters.minDurationSec !== null && song.duration_sec < filters.minDurationSec) return false
      if (filters.maxDurationSec !== null && song.duration_sec > filters.maxDurationSec) return false
      if (filters.minBitrateKbps !== null && (song.bitrate_kbps ?? 0) < filters.minBitrateKbps) return false
      if (filters.maxBitrateKbps !== null && (song.bitrate_kbps ?? Number.MAX_SAFE_INTEGER) > filters.maxBitrateKbps) return false
      if (filters.minScore !== null && (song.score ?? 0) < filters.minScore) return false
      if (filters.hasLyrics !== null && (song.lyrics.trim().length > 0) !== filters.hasLyrics) return false
      if (filters.missing !== null && song.missing !== filters.missing) return false
      return true
    })
  }, [activePlaylist, filters, playlistSongs, songs])

  const queue = useMemo(() => {
    const rows = activePlaylist ? playlistSongs : songs
    return web ? rows : rows.filter(song => song.format !== 'WEB')
  }, [activePlaylist, playlistSongs, songs, web])

  const clearVideo = useCallback((id?: number) => {
    const keep = (song: Song | null) =>
      song?.format === 'WEB' && (!id || song.id === id) ? null : song
    if (!id || track?.id === id) setVideo(null)
    setSelectedSong(keep)
    setTrack(keep)
  }, [track?.id])

  useEffect(() => {
    if (!web) {
      clearVideo()
      setFilters(old => old.format === 'WEB' ? { ...old, format: null } : old)
    }
  }, [web, clearVideo])

  const scanningRef = useRef(false)
  const songsRequestRef = useRef(0)
  const toastIdRef = useRef(0)
  const toastTimersRef = useRef(new Map<number, number>())

  const notify = useCallback((message: string, kind: ToastKind = 'info') => {
    toastIdRef.current += 1
    const id = toastIdRef.current
    setToasts((previous) => [...previous.slice(-3), { id, message, kind }])

    const timer = window.setTimeout(
      () => {
        setToasts((previous) => previous.filter((toast) => toast.id !== id))
        toastTimersRef.current.delete(id)
      },
      kind === 'error' ? 8000 : 4800,
    )
    toastTimersRef.current.set(id, timer)
  }, [])

  const dismissToast = useCallback((id: number) => {
    const timer = toastTimersRef.current.get(id)
    if (timer) window.clearTimeout(timer)
    toastTimersRef.current.delete(id)
    setToasts((previous) => previous.filter((toast) => toast.id !== id))
  }, [])

  /* ------------------------------- Bootstrap ------------------------------- */

  useEffect(() => {
    let alive = true

    void (async () => {
      try {
        const [nextRoots, nextActive, info] = await Promise.all([
          window.musiccheck.listRoots(),
          window.musiccheck.getActiveRoot(),
          window.musiccheck.getAppInfo(),
        ])
        if (!alive) return
        setRoots(nextRoots)
        setActiveRoot(nextActive ?? nextRoots[0] ?? null)
        setAppInfo(info)
      } catch (error) {
        if (alive) notify(tr('No se pudo abrir la biblioteca: {error}', { error: errorMessage(error) }), 'error')
      } finally {
        if (alive) setIsBootstrapping(false)
      }
    })()

    return () => {
      alive = false
    }
  }, [notify])

  /* --------------------------- Escucha de escaneo -------------------------- */

  useEffect(() => {
    return window.musiccheck.onScanProgress((progress) => {
      setScanProgress(progress)
    })
  }, [])

  /* ------------------------------ Canciones -------------------------------- */

  useEffect(() => {
    if (!activeRootPath && !web) {
      setSongs([])
      setIsLoadingSongs(false)
      return
    }

    let alive = true
    const requestId = ++songsRequestRef.current
    setIsLoadingSongs(true)

    void (async () => {
      try {
        const rows = await window.musiccheck.listSongs({
          rootPath: activeRootPath,
          includeWeb: web,
          status: filters.status,
          artistId: filters.artistId,
          search: debouncedSearch,
          format: filters.format,
          genre: filters.genre,
          minDurationSec: filters.minDurationSec,
          maxDurationSec: filters.maxDurationSec,
          minBitrateKbps: filters.minBitrateKbps,
          maxBitrateKbps: filters.maxBitrateKbps,
          minScore: filters.minScore,
          hasLyrics: filters.hasLyrics,
          missing: filters.missing,
        })
        if (alive && requestId === songsRequestRef.current) setSongs(rows)
      } catch (error) {
        if (alive) notify(tr('No se pudo cargar el catálogo: {error}', { error: errorMessage(error) }), 'error')
      } finally {
        if (alive && requestId === songsRequestRef.current) setIsLoadingSongs(false)
      }
    })()

    return () => {
      alive = false
    }
  }, [web, activeRootPath, filters, debouncedSearch, listVersion, notify])

  /* --------------------------- Stats + artistas --------------------------- */

  useEffect(() => {
    if (!activeRootPath && !web) {
      setStats(null)
      setArtists([])
      return
    }

    let alive = true

    void (async () => {
      try {
        const [nextStats, nextArtists] = await Promise.all([
          window.musiccheck.getStats(activeRootPath, web),
          window.musiccheck.listArtists(activeRootPath, web),
        ])
        if (!alive) return
        setStats(nextStats)
        setArtists(nextArtists)
      } catch (error) {
        if (alive) notify(tr('No se pudieron cargar las estadísticas: {error}', { error: errorMessage(error) }), 'error')
      }
    })()

    return () => {
      alive = false
    }
  }, [web, activeRootPath, metaVersion, notify])

  /* --------------------------------- Listas -------------------------------- */

  useEffect(() => {
    let alive = true

    void (async () => {
      try {
        const rows = await window.musiccheck.listPlaylists()
        if (!alive) return
        setPlaylists(rows)
        setActivePlaylistId((current) =>
          current !== null && !rows.some((playlist) => playlist.id === current) ? null : current,
        )
      } catch (error) {
        if (alive) notify(tr('No se pudieron cargar las listas: {error}', { error: errorMessage(error) }), 'error')
      }
    })()

    return () => {
      alive = false
    }
  }, [playlistVersion, notify])

  useEffect(() => {
    if (activePlaylistId === null) {
      setPlaylistSongs([])
      return
    }

    let alive = true

    void (async () => {
      try {
        const rows = await window.musiccheck.listPlaylistSongs(activePlaylistId)
        if (alive) setPlaylistSongs(rows)
      } catch (error) {
        if (!alive) return
        notify(tr('No se pudo abrir la lista: {error}', { error: errorMessage(error) }), 'error')
        setActivePlaylistId(null)
      }
    })()

    return () => {
      alive = false
    }
  }, [activePlaylistId, playlistVersion, notify])

  useEffect(() => {
    const songId = selectedSong?.id
    if (!songId) {
      setSelectedSongPlaylists([])
      return
    }

    let alive = true

    void (async () => {
      try {
        const ids = await window.musiccheck.getSongPlaylists(songId)
        if (alive) setSelectedSongPlaylists(ids)
      } catch {
        if (alive) setSelectedSongPlaylists([])
      }
    })()

    return () => {
      alive = false
    }
  }, [selectedSong?.id, playlistVersion])

  // Mantiene sincronizado el inspector y el reproductor cuando la lista se
  // recarga (por ejemplo, tras un re-escaneo que marca un archivo como ausente).
  useEffect(() => {
    setSelectedSong((previous) => {
      if (!previous) return previous
      return songs.find((song) => song.id === previous.id) ?? previous
    })
    setTrack((previous) => {
      if (!previous) return previous
      return songs.find((song) => song.id === previous.id) ?? previous
    })
  }, [songs])

  /* -------------------------------- Acciones ------------------------------- */

  const clearFilters = useCallback(() => setFilters(INITIAL_FILTERS), [])
  const setStatusFilter = useCallback(
    (status: StatusFilter) => setFilters((previous) => ({ ...previous, status })),
    [],
  )
  const setArtistFilter = useCallback(
    (artistId: number | null) => setFilters((previous) => ({ ...previous, artistId })),
    [],
  )
  const setSearch = useCallback(
    (search: string) => setFilters((previous) => ({ ...previous, search })),
    [],
  )
  const setAdvancedFilters = useCallback(
    (patch: Partial<Omit<FilterState, 'status' | 'artistId' | 'search'>>) => setFilters((previous) => ({ ...previous, ...patch })),
    [],
  )

  const selectSong = useCallback((song: Song | null) => {
    setSelectedSong(song)
    if (song) {
      setTrack((previous) => previous ?? song)
    }
  }, [])

  const playSong = useCallback((song: Song) => {
    if (song.format === 'WEB' && !web) {
      notify('Activa YouTube en Ajustes para reproducir este video.', 'error')
      return
    }
    setSelectedSong(song)
    setTrack(song)
    setVideo(song.format === 'WEB'
      ? parseYouTube(song.file_path, song.title.slice(0, 150))
      : null)
    setPlaySignal((signal) => signal + 1)
  }, [web, notify])

  const updateSong = useCallback(async (songId: number, patch: SongPatch) => {
    const updated = await window.musiccheck.updateSong(songId, patch)
    setSongs((previous) => previous.map((song) => (song.id === songId ? updated : song)))
    setPlaylistSongs((previous) =>
      previous.map((song) => (song.id === songId ? updated : song)),
    )
    setSelectedSong((previous) => (previous?.id === songId ? updated : previous))
    setTrack((previous) => (previous?.id === songId ? updated : previous))

    if ('status' in patch || 'artist_id' in patch) {
      setMetaVersion((version) => version + 1)
    }

    return updated
  }, [])

  const updateArtist = useCallback(
    async (artistId: number, patch: ArtistPatch) => {
      const updated = await window.musiccheck.updateArtist(artistId, patch)

      setArtists((previous) =>
        previous.map((artist) => (artist.id === artistId ? updated : artist)),
      )
      setSongs((previous) =>
        previous.map((song) =>
          song.artist_id === artistId ? { ...song, artist_name: updated.name } : song,
        ),
      )
      setPlaylistSongs((previous) =>
        previous.map((song) =>
          song.artist_id === artistId ? { ...song, artist_name: updated.name } : song,
        ),
      )
      setSelectedSong((previous) =>
        previous?.artist_id === artistId
          ? { ...previous, artist_name: updated.name }
          : previous,
      )
      setTrack((previous) =>
        previous?.artist_id === artistId
          ? { ...previous, artist_name: updated.name }
          : previous,
      )
      setEditingArtist((previous) => (previous?.id === artistId ? updated : previous))
      setMetaVersion((version) => version + 1)

      return updated
    },
    [],
  )

  /* ------------------------------ Listas ---------------------------------- */

  const selectPlaylist = useCallback((playlistId: number | null) => {
    setActivePlaylistId(playlistId)
    setFilters(INITIAL_FILTERS)
  }, [])

  const createPlaylist = useCallback(async (name: string) => {
    const playlist = await window.musiccheck.createPlaylist(name)
    setPlaylists((previous) => sortPlaylists([...previous, playlist]))
    return playlist
  }, [])

  const renamePlaylist = useCallback(async (playlistId: number, name: string) => {
    const updated = await window.musiccheck.renamePlaylist(playlistId, name)
    setPlaylists((previous) =>
      sortPlaylists(previous.map((playlist) => (playlist.id === playlistId ? updated : playlist))),
    )
  }, [])

  const deletePlaylist = useCallback(async (playlistId: number) => {
    await window.musiccheck.deletePlaylist(playlistId)
    setPlaylists((previous) => previous.filter((playlist) => playlist.id !== playlistId))
    setActivePlaylistId((current) => (current === playlistId ? null : current))
    setSelectedSongPlaylists((previous) => previous.filter((id) => id !== playlistId))
  }, [])

  const addSongToPlaylist = useCallback(async (playlistId: number, songId: number) => {
    await window.musiccheck.addSongToPlaylist(playlistId, songId)
    setSelectedSongPlaylists((previous) =>
      previous.includes(playlistId) ? previous : [...previous, playlistId],
    )
    setPlaylistVersion((version) => version + 1)
  }, [])

  const removeSongFromPlaylist = useCallback(async (playlistId: number, songId: number) => {
    await window.musiccheck.removeSongFromPlaylist(playlistId, songId)
    setPlaylistSongs((previous) => previous.filter((song) => song.id !== songId))
    setSelectedSongPlaylists((previous) => previous.filter((id) => id !== playlistId))
    setPlaylistVersion((version) => version + 1)
  }, [])

  const toggleSongInPlaylist = useCallback(
    async (playlistId: number, songId: number) => {
      if (selectedSongPlaylists.includes(playlistId)) {
        await removeSongFromPlaylist(playlistId, songId)
      } else {
        await addSongToPlaylist(playlistId, songId)
      }
    },
    [addSongToPlaylist, removeSongFromPlaylist, selectedSongPlaylists],
  )

  const persistOrder = useCallback(
    async (next: Song[]) => {
      if (!activePlaylist) return
      setPlaylistSongs(next)
      try {
        await window.musiccheck.reorderPlaylist(
          activePlaylist.id,
          next.map((song) => song.id),
        )
      } catch (error) {
        notify(tr('No se pudo guardar el orden: {error}', { error: errorMessage(error) }), 'error')
        setPlaylistVersion((version) => version + 1)
      }
    },
    [activePlaylist, notify],
  )

  const movePlaylistSong = useCallback(
    async (songId: number, offset: -1 | 1) => {
      const index = playlistSongs.findIndex((song) => song.id === songId)
      const target = index + offset
      if (index < 0 || target < 0 || target >= playlistSongs.length) return

      const next = [...playlistSongs]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      await persistOrder(next)
    },
    [persistOrder, playlistSongs],
  )

  const reorderPlaylist = useCallback(
    async (songIds: number[]) => {
      const byId = new Map(playlistSongs.map((song) => [song.id, song]))
      const next = songIds
        .map((songId) => byId.get(songId))
        .filter((song): song is Song => Boolean(song))

      if (next.length !== playlistSongs.length) return
      await persistOrder(next)
    },
    [persistOrder, playlistSongs],
  )

  const refreshLibrary = useCallback(async () => {
    const [nextRoots, nextActive] = await Promise.all([
      window.musiccheck.listRoots(),
      window.musiccheck.getActiveRoot(),
    ])
    setRoots(nextRoots)
    setActiveRoot(nextActive ?? nextRoots[0] ?? null)
    setMetaVersion((version) => version + 1)
    setListVersion((version) => version + 1)
    setPlaylistVersion((version) => version + 1)
  }, [])

  const scan = useCallback(
    async (rootPath: string) => {
      if (scanningRef.current) return

      scanningRef.current = true
      setIsScanning(true)
      setScanProgress(null)

      try {
        const result = await window.musiccheck.scanLibrary(rootPath)
        await refreshLibrary()

        if (result.cancelled) {
          notify(tr('Escaneo cancelado. No se marcaron archivos como ausentes.'), 'info')
        } else {
          const summary = [
            tr('Nuevos: {count}', { count: result.added }),
            tr('Actualizados: {count}', { count: result.updated }),
          ]
          if (result.missing > 0) summary.push(tr('Ausentes: {count}', { count: result.missing }))
          if (result.errors.length > 0) {
            summary.push(tr('Con errores: {count}', { count: result.errors.length }))
          }
          notify(
            tr('Escaneo completo · {summary}', { summary: summary.join(' · ') }),
            result.errors.length ? 'info' : 'success',
          )
        }
      } catch (error) {
        notify(tr('No se pudo escanear la carpeta: {error}', { error: errorMessage(error) }), 'error')
      } finally {
        scanningRef.current = false
        setIsScanning(false)
        window.setTimeout(() => {
          setScanProgress((previous) => (previous?.phase === 'done' ? null : previous))
        }, 1600)
      }
    },
    [notify, refreshLibrary],
  )

  const openFolder = useCallback(async () => {
    try {
      const root = await window.musiccheck.selectFolder()
      if (!root) return

      const nextRoots = await window.musiccheck.listRoots()
      setRoots(nextRoots)
      setActiveRoot(root)
      setActivePlaylistId(null)
      setFilters(INITIAL_FILTERS)
      setSelectedSong(null)
      setVideo(null)
      setTrack(null)
      setSongs([])
      await scan(root.path)
    } catch (error) {
      notify(tr('No se pudo abrir la carpeta: {error}', { error: errorMessage(error) }), 'error')
    }
  }, [notify, scan])

  const rescan = useCallback(async () => {
    if (!activeRoot) return
    await scan(activeRoot.path)
  }, [activeRoot, scan])

  const cancelScan = useCallback(() => {
    void window.musiccheck.cancelScan()
  }, [])

  const switchRoot = useCallback(
    async (rootPath: string) => {
      const root = roots.find((candidate) => candidate.path === rootPath)
      if (!root || root.path === activeRoot?.path) return

      try {
        await window.musiccheck.setActiveRoot(rootPath)
        setActiveRoot(root)
        setFilters(INITIAL_FILTERS)
        setSelectedSong(null)
        setVideo(null)
        setTrack(null)
        setSongs([])
        setScanProgress(null)
      } catch (error) {
        notify(tr('No se pudo cambiar de carpeta: {error}', { error: errorMessage(error) }), 'error')
      }
    },
    [activeRoot?.path, notify, roots],
  )

  const revealSong = useCallback(
    async (songId: number) => {
      try {
        await window.musiccheck.revealSong(songId)
      } catch (error) {
        notify(errorMessage(error), 'error')
      }
    },
    [notify],
  )

  const openArtistEditor = useCallback((artist: ArtistWithCount) => {
    setEditingArtist(artist)
  }, [])

  const closeArtistEditor = useCallback(() => setEditingArtist(null), [])

  const value: LibraryContextValue = {
    roots,
    activeRoot,
    songs,
    visibleSongs,
    queue,
    artists,
    stats,
    filters,
    selectedSong,
    track,
    playSignal,
    video: web ? video : null,
    setVideo,
    appInfo,
    isBootstrapping,
    isLoadingSongs,
    isScanning,
    scanProgress,
    editingArtist,
    toasts,
    playlists,
    activePlaylist,
    playlistSongs,
    selectedSongPlaylists,
    setStatusFilter,
    setArtistFilter,
    setSearch,
    setAdvancedFilters,
    clearFilters,
    selectSong,
    playSong,
    updateSong,
    updateArtist,
    selectPlaylist,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    addSongToPlaylist,
    removeSongFromPlaylist,
    toggleSongInPlaylist,
    movePlaylistSong,
    reorderPlaylist,
    openFolder,
    rescan,
    cancelScan,
    switchRoot,
    clearVideo,
    refreshLibrary,
    revealSong,
    openArtistEditor,
    closeArtistEditor,
    notify,
    dismissToast,
  }

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
}

export function useLibrary(): LibraryContextValue {
  const context = useContext(LibraryContext)
  if (!context) throw new Error('useLibrary debe usarse dentro de LibraryProvider')
  return context
}
