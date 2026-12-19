import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { MusicCheckApi } from '../shared/api'
import { IPC } from '../shared/ipc'
import type { LanRemoteControl, LanSessionUpdate } from '../shared/lan-protocol'
import type { InstalledSkin, SkinSavePayload } from '../shared/skins'
import type { AppearanceState, ScanProgress, TrayCommand, TrayState } from '../shared/types'

/**
 * Única superficie expuesta al Renderer. No se exponen `ipcRenderer`, `require`
 * ni APIs de Node: el renderer queda aislado del sistema operativo.
 */
const api: MusicCheckApi = {
  onBandControl: callback => {
    const listener = (_event: IpcRendererEvent, control: Parameters<typeof callback>[0]) => callback(control)
    ipcRenderer.on(IPC.bandControl, listener)
    return () => { ipcRenderer.removeListener(IPC.bandControl, listener) }
  },
  onBandSelect: callback => {
    const listener = (_event: IpcRendererEvent, song: Parameters<typeof callback>[0]) => callback(song)
    ipcRenderer.on(IPC.bandSelect, listener)
    return () => { ipcRenderer.removeListener(IPC.bandSelect, listener) }
  },
  bandCommand: command => ipcRenderer.invoke(IPC.bandCommand, command),
  bandStatus: () => ipcRenderer.invoke(IPC.bandStatus),
  bandPosition: position => ipcRenderer.send(IPC.bandPosition, position),
  onBandChange: callback => {
    const listener = (_event: IpcRendererEvent, info: Parameters<typeof callback>[0]) => callback(info)
    ipcRenderer.on(IPC.bandChange, listener)
    return () => { ipcRenderer.removeListener(IPC.bandChange, listener) }
  },
  selectFolder: () => ipcRenderer.invoke(IPC.selectFolder),
  listRoots: () => ipcRenderer.invoke(IPC.listRoots),
  getActiveRoot: () => ipcRenderer.invoke(IPC.getActiveRoot),
  setActiveRoot: (rootPath) => ipcRenderer.invoke(IPC.setActiveRoot, rootPath),
  scanLibrary: (rootPath) => ipcRenderer.invoke(IPC.scanLibrary, rootPath),
  cancelScan: () => ipcRenderer.invoke(IPC.cancelScan),

  onScanProgress: (callback) => {
    const listener = (_event: IpcRendererEvent, progress: ScanProgress) => {
      callback(progress)
    }
    ipcRenderer.on(IPC.scanProgress, listener)
    return () => {
      ipcRenderer.removeListener(IPC.scanProgress, listener)
    }
  },

  listSongs: (filter) => ipcRenderer.invoke(IPC.listSongs, filter),
  updateSong: (songId, patch) => ipcRenderer.invoke(IPC.updateSong, songId, patch),
  listSongHistory: (songId) => ipcRenderer.invoke(IPC.listSongHistory, songId),
  undoSong: (songId) => ipcRenderer.invoke(IPC.undoSong, songId),
  selectCover: (songId) => ipcRenderer.invoke(IPC.selectCover, songId),
  removeCover: (songId) => ipcRenderer.invoke(IPC.removeCover, songId),
  getStats: (rootPath, web) => ipcRenderer.invoke(IPC.getStats, rootPath, web),
  revealSong: (songId) => ipcRenderer.invoke(IPC.revealSong, songId),

  listArtists: (rootPath, web) => ipcRenderer.invoke(IPC.listArtists, rootPath, web),
  updateArtist: (artistId, patch) => ipcRenderer.invoke(IPC.updateArtist, artistId, patch),

  addYouTubeLink: (link) => ipcRenderer.invoke(IPC.addYouTubeLink, link),
  removeYouTubeLink: (id) => ipcRenderer.invoke(IPC.removeYouTubeLink, id),
  listPlaylists: () => ipcRenderer.invoke(IPC.listPlaylists),
  createPlaylist: (name) => ipcRenderer.invoke(IPC.createPlaylist, name),
  renamePlaylist: (playlistId, name) => ipcRenderer.invoke(IPC.renamePlaylist, playlistId, name),
  deletePlaylist: (playlistId) => ipcRenderer.invoke(IPC.deletePlaylist, playlistId),
  listPlaylistSongs: (playlistId) => ipcRenderer.invoke(IPC.listPlaylistSongs, playlistId),
  addSongToPlaylist: (playlistId, songId) =>
    ipcRenderer.invoke(IPC.addSongToPlaylist, playlistId, songId),
  removeSongFromPlaylist: (playlistId, songId) =>
    ipcRenderer.invoke(IPC.removeSongFromPlaylist, playlistId, songId),
  reorderPlaylist: (playlistId, songIds) =>
    ipcRenderer.invoke(IPC.reorderPlaylist, playlistId, songIds),
  getSongPlaylists: (songId) => ipcRenderer.invoke(IPC.getSongPlaylists, songId),

  updateTrayState: (state) => ipcRenderer.invoke(IPC.trayUpdate, state),
  widgetCommand: (command) => ipcRenderer.invoke(IPC.widgetCommand, command),
  moveWidget: (deltaX, deltaY) => ipcRenderer.invoke(IPC.widgetMove, deltaX, deltaY),
  getWidgetState: () => ipcRenderer.invoke(IPC.widgetStateGet),
  onWidgetState: (callback) => {
    const listener = (_event: IpcRendererEvent, state: TrayState) => callback(state)
    ipcRenderer.on(IPC.widgetState, listener)
    return () => ipcRenderer.removeListener(IPC.widgetState, listener)
  },
  restoreMainWindow: () => ipcRenderer.invoke(IPC.widgetRestore),
  closeWidget: () => ipcRenderer.invoke(IPC.widgetClose),
  onTrayCommand: (callback) => {
    const listener = (_event: IpcRendererEvent, command: TrayCommand) => {
      if (command === 'play-pause' || command === 'next' || command === 'previous') {
        callback(command)
      }
    }
    ipcRenderer.on(IPC.trayCommand, listener)
    return () => {
      ipcRenderer.removeListener(IPC.trayCommand, listener)
    }
  },

  setLocale: (locale) => ipcRenderer.invoke(IPC.setLocale, locale),
  onLocaleChanged: (callback) => {
    const listener = (_event: IpcRendererEvent, locale: 'es' | 'en' | 'pt') => callback(locale)
    ipcRenderer.on(IPC.localeChanged, listener)
    return () => {
      ipcRenderer.removeListener(IPC.localeChanged, listener)
    }
  },

  lanStart: () => ipcRenderer.invoke(IPC.lanStart),
  lanStop: () => ipcRenderer.invoke(IPC.lanStop),
  lanInfo: () => ipcRenderer.invoke(IPC.lanInfo),
  lanSetPlaylist: (songs) => ipcRenderer.invoke(IPC.lanSetPlaylist, songs),
  lanSetMode: (mode) => ipcRenderer.invoke(IPC.lanSetMode, mode),
  lanResolveRequest: (requestId, action) =>
    ipcRenderer.invoke(IPC.lanResolveRequest, requestId, action),
  lanUpdateState: (state) => ipcRenderer.invoke(IPC.lanUpdateState, state),
  onLanControl: (callback) => {
    const listener = (_event: IpcRendererEvent, control: LanRemoteControl) => callback(control)
    ipcRenderer.on(IPC.lanControl, listener)
    return () => {
      ipcRenderer.removeListener(IPC.lanControl, listener)
    }
  },
  onLanSessionUpdate: (callback) => {
    const listener = (_event: IpcRendererEvent, update: LanSessionUpdate) => callback(update)
    ipcRenderer.on(IPC.lanSessionUpdate, listener)
    return () => {
      ipcRenderer.removeListener(IPC.lanSessionUpdate, listener)
    }
  },

  getAppInfo: () => ipcRenderer.invoke(IPC.appInfo),
  openSettings: () => ipcRenderer.invoke(IPC.openSettings),
  getWindowState: () => ipcRenderer.invoke(IPC.windowState),
  minimizeWindow: () => ipcRenderer.invoke(IPC.windowMinimize),
  toggleMaximizeWindow: () => ipcRenderer.invoke(IPC.windowToggleMaximize),
  closeWindow: () => ipcRenderer.invoke(IPC.windowClose),
  syncAppearance: (state: AppearanceState) => ipcRenderer.invoke(IPC.appearanceSync, state),
  onAppearanceChanged: (callback) => {
    const listener = (_event: IpcRendererEvent, state: AppearanceState) => callback(state)
    ipcRenderer.on(IPC.appearanceChanged, listener)
    return () => {
      ipcRenderer.removeListener(IPC.appearanceChanged, listener)
    }
  },
  listSkins: () => ipcRenderer.invoke(IPC.skinsList),
  getActiveSkin: () => ipcRenderer.invoke(IPC.skinsGetActive),
  applySkin: (skinId: string | null) => ipcRenderer.invoke(IPC.skinsApply, skinId),
  previewSkin: (skin: InstalledSkin | null) => ipcRenderer.invoke(IPC.skinsPreview, skin),
  saveSkin: (payload: SkinSavePayload) => ipcRenderer.invoke(IPC.skinsSave, payload),
  importSkin: () => ipcRenderer.invoke(IPC.skinsImport),
  exportSkin: (skinId: string) => ipcRenderer.invoke(IPC.skinsExport, skinId),
  selectSkinWallpaper: () => ipcRenderer.invoke(IPC.skinsSelectWallpaper),
  deleteSkin: (skinId: string) => ipcRenderer.invoke(IPC.skinsDelete, skinId),
  onSkinChanged: (callback) => {
    const listener = (_event: IpcRendererEvent, skin: InstalledSkin | null) => callback(skin)
    ipcRenderer.on(IPC.skinChanged, listener)
    return () => {
      ipcRenderer.removeListener(IPC.skinChanged, listener)
    }
  },
  exportBackup: () => ipcRenderer.invoke(IPC.exportBackup),
  importBackup: () => ipcRenderer.invoke(IPC.importBackup),
  createBackup: () => ipcRenderer.invoke(IPC.createBackup),
}

contextBridge.exposeInMainWorld('musiccheck', api)
