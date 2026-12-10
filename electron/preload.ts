import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { MusicCheckApi } from '../shared/api'
import { IPC } from '../shared/ipc'
import type { LanRemoteControl, LanSessionUpdate } from '../shared/lan-protocol'
import type { ScanProgress, TrayCommand } from '../shared/types'

/**
 * Única superficie expuesta al Renderer. No se exponen `ipcRenderer`, `require`
 * ni APIs de Node: el renderer queda aislado del sistema operativo.
 */
const api: MusicCheckApi = {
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
  getStats: (rootPath) => ipcRenderer.invoke(IPC.getStats, rootPath),
  revealSong: (songId) => ipcRenderer.invoke(IPC.revealSong, songId),

  listArtists: (rootPath) => ipcRenderer.invoke(IPC.listArtists, rootPath),
  updateArtist: (artistId, patch) => ipcRenderer.invoke(IPC.updateArtist, artistId, patch),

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
}

contextBridge.exposeInMainWorld('musiccheck', api)
