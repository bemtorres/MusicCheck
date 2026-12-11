/**
 * Canales IPC. Se centralizan para evitar strings mágicos entre
 * el Main Process y el Preload.
 */
export const IPC = {
  selectFolder: 'library:select-folder',
  listRoots: 'library:list-roots',
  getActiveRoot: 'library:get-active-root',
  setActiveRoot: 'library:set-active-root',
  scanLibrary: 'library:scan',
  cancelScan: 'library:cancel-scan',
  scanProgress: 'library:scan-progress',

  listSongs: 'songs:list',
  updateSong: 'songs:update',
  listSongHistory: 'songs:history:list',
  undoSong: 'songs:history:undo',
  selectCover: 'songs:cover:select',
  removeCover: 'songs:cover:remove',
  getStats: 'songs:stats',
  revealSong: 'songs:reveal',

  listArtists: 'artists:list',
  updateArtist: 'artists:update',

  listPlaylists: 'playlists:list',
  createPlaylist: 'playlists:create',
  renamePlaylist: 'playlists:rename',
  deletePlaylist: 'playlists:delete',
  listPlaylistSongs: 'playlists:songs',
  addSongToPlaylist: 'playlists:add-song',
  removeSongFromPlaylist: 'playlists:remove-song',
  reorderPlaylist: 'playlists:reorder',
  getSongPlaylists: 'playlists:for-song',

  trayUpdate: 'tray:update',
  trayCommand: 'tray:command',
  setLocale: 'app:set-locale',
  localeChanged: 'app:locale-changed',

  lanStart: 'lan:start',
  lanStop: 'lan:stop',
  lanInfo: 'lan:info',
  lanSetPlaylist: 'lan:set-playlist',
  lanSetMode: 'lan:set-mode',
  lanResolveRequest: 'lan:resolve-request',
  lanSessionUpdate: 'lan:session-update',
  lanUpdateState: 'lan:update-state',
  lanControl: 'lan:control',

  appInfo: 'app:info',
  openSettings: 'app:open-settings',
  windowState: 'window:state',
  windowMinimize: 'window:minimize',
  windowToggleMaximize: 'window:toggle-maximize',
  windowClose: 'window:close',
  appearanceSync: 'appearance:sync',
  appearanceChanged: 'appearance:changed',
  exportBackup: 'backup:export',
  importBackup: 'backup:import',
  createBackup: 'backup:create',
} as const

export type IpcChannel = (typeof IPC)[keyof typeof IPC]
