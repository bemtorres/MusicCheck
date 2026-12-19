import type {
  AppInfo,
  AppearanceState,
  BackupResult,
  HistoryEntry,
  ArtistPatch,
  ArtistWithCount,
  LibraryStats,
  Playlist,
  Root,
  ScanProgress,
  ScanResult,
  Song,
  SongFilter,
  SongPatch,
  TrayCommand,
  TrayState,
  WindowState,
} from './types'
import type { LanHostState, LanRemoteControl, LanRequest, LanSessionMode, LanSessionUpdate } from './lan-protocol'
import type { InstalledSkin, SkinSavePayload } from './skins'

/**
 * Contrato de la API que el Preload expone al Renderer a través de
 * `contextBridge`. Es la única superficie de comunicación permitida.
 */
export interface MusicCheckApi {
  onBandControl(callback: (control: import('./band-protocol').BandControl) => void): () => void
  onBandSelect(callback: (song: Song) => void): () => void
  bandCommand(command: import('./band-protocol').BandCommand): Promise<void>
  bandStatus(): Promise<{ info: import('./band-protocol').BandInfo | null; addresses: { name: string; address: string }[] }>
  onBandChange(callback: (info: import('./band-protocol').BandInfo | null) => void): () => void
  bandPosition(position: import('./band-protocol').BandPosition): void
  selectFolder(): Promise<Root | null>
  listRoots(): Promise<Root[]>
  getActiveRoot(): Promise<Root | null>
  setActiveRoot(rootPath: string): Promise<void>
  scanLibrary(rootPath: string): Promise<ScanResult>
  cancelScan(): Promise<void>
  onScanProgress(callback: (progress: ScanProgress) => void): () => void

  listSongs(filter: SongFilter): Promise<Song[]>
  updateSong(songId: number, patch: SongPatch): Promise<Song>
  listSongHistory(songId: number): Promise<HistoryEntry[]>
  undoSong(songId: number): Promise<Song>
  selectCover(songId: number): Promise<Song | null>
  removeCover(songId: number): Promise<Song>
  getStats(rootPath: string | null, includeWeb?: boolean): Promise<LibraryStats>
  revealSong(songId: number): Promise<void>

  listArtists(rootPath: string | null, includeWeb?: boolean): Promise<ArtistWithCount[]>
  updateArtist(artistId: number, patch: ArtistPatch): Promise<ArtistWithCount>

  addYouTubeLink(link: import('./youtube').YouTubeLink): Promise<Song>
  removeYouTubeLink(id: number): Promise<void>
  listPlaylists(): Promise<Playlist[]>
  createPlaylist(name: string): Promise<Playlist>
  renamePlaylist(playlistId: number, name: string): Promise<Playlist>
  deletePlaylist(playlistId: number): Promise<void>
  listPlaylistSongs(playlistId: number): Promise<Song[]>
  addSongToPlaylist(playlistId: number, songId: number): Promise<void>
  removeSongFromPlaylist(playlistId: number, songId: number): Promise<void>
  reorderPlaylist(playlistId: number, songIds: number[]): Promise<void>
  getSongPlaylists(songId: number): Promise<number[]>

  updateTrayState(state: TrayState): Promise<void>
  onTrayCommand(callback: (command: TrayCommand) => void): () => void
  widgetCommand(command: TrayCommand): Promise<void>
  moveWidget(deltaX: number, deltaY: number): Promise<void>
  getWidgetState(): Promise<TrayState>
  onWidgetState(callback: (state: TrayState) => void): () => void
  restoreMainWindow(): Promise<void>
  closeWidget(): Promise<void>

  setLocale(locale: 'es' | 'en' | 'pt'): Promise<void>
  onLocaleChanged(callback: (locale: 'es' | 'en' | 'pt') => void): () => void

  lanStart(): Promise<{ port: number; code: string; url: string }>
  lanStop(): Promise<{ ok: boolean }>
  lanInfo(): Promise<{
    active: boolean
    sessionId: string
    code: string
    url: string
    qr: string
    clients: number
    playlist: number
    mode: LanSessionMode
    requests: LanRequest[]
  }>
  lanSetPlaylist(songs: Song[]): Promise<{ ok: boolean }>
  lanSetMode(mode: LanSessionMode): Promise<{ ok: boolean }>
  lanResolveRequest(requestId: string, action: 'play' | 'reject'): Promise<{ ok: boolean }>
  lanUpdateState(state: LanHostState): Promise<void>
  onLanControl(callback: (control: LanRemoteControl) => void): () => void
  onLanSessionUpdate(callback: (update: LanSessionUpdate) => void): () => void

  getAppInfo(): Promise<AppInfo>
  openSettings(): Promise<void>
  getWindowState(): Promise<WindowState>
  minimizeWindow(): Promise<void>
  toggleMaximizeWindow(): Promise<WindowState>
  closeWindow(): Promise<void>
  syncAppearance(state: AppearanceState): Promise<void>
  onAppearanceChanged(callback: (state: AppearanceState) => void): () => void
  listSkins(): Promise<InstalledSkin[]>
  getActiveSkin(): Promise<InstalledSkin | null>
  applySkin(skinId: string | null): Promise<InstalledSkin | null>
  previewSkin(skin: InstalledSkin | null): Promise<void>
  saveSkin(payload: SkinSavePayload): Promise<InstalledSkin>
  importSkin(): Promise<InstalledSkin | null>
  exportSkin(skinId: string): Promise<{ path: string } | null>
  selectSkinWallpaper(): Promise<{ filePath: string; previewDataUrl: string } | null>
  deleteSkin(skinId: string): Promise<void>
  onSkinChanged(callback: (skin: InstalledSkin | null) => void): () => void
  exportBackup(): Promise<BackupResult | null>
  importBackup(): Promise<BackupResult | null>
  createBackup(): Promise<BackupResult>
}
