import fs from 'node:fs'
import path from 'node:path'
import { BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import { IPC } from '../shared/ipc'
import type {
  ArtistPatch,
  ScanProgress,
  SongFilter,
  SongPatch,
  StatusFilter,
} from '../shared/types'
import {
  addRoot,
  addSongToPlaylist,
  createPlaylist,
  deletePlaylist,
  getActiveRoot,
  getSongFilePath,
  getSongPlaylistIds,
  getStats,
  listArtists,
  listPlaylistSongs,
  listPlaylists,
  listRoots,
  listSongs,
  removeSongFromPlaylist,
  renamePlaylist,
  reorderPlaylist,
  setActiveRoot,
  updateArtist,
  updateSong,
} from './db'
import { scanLibrary } from './scanner'
import { getAppInfo } from './app-info'
import { updateTrayState, setTrayLocale } from './tray'

let activeScanController: AbortController | null = null

function requireString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Parámetro "${field}" no válido`)
  }
  return value
}

function requireNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Parámetro "${field}" no válido`)
  }
  return value
}

function requireObject(value: unknown, field: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`Parámetro "${field}" no válido`)
  }
  return value as Record<string, unknown>
}

function requireNumberArray(value: unknown, field: string): number[] {
  if (
    !Array.isArray(value) ||
    value.length > 100_000 ||
    value.some((item) => typeof item !== 'number' || !Number.isFinite(item))
  ) {
    throw new Error(`Parámetro "${field}" no válido`)
  }
  return value.map((item) => Math.trunc(item as number))
}

function normalizeFilter(raw: unknown): SongFilter {
  const value = raw && typeof raw === 'object' ? (raw as Partial<SongFilter>) : {}
  const statuses: StatusFilter[] = ['all', 'pending', 'approved', 'needs_work', 'rejected']

  return {
    rootPath: typeof value.rootPath === 'string' ? value.rootPath : null,
    status: statuses.includes(value.status as StatusFilter)
      ? (value.status as StatusFilter)
      : 'all',
    artistId:
      typeof value.artistId === 'number' && Number.isFinite(value.artistId)
        ? value.artistId
        : null,
    search: typeof value.search === 'string' ? value.search : '',
  }
}

async function assertDirectory(targetPath: string): Promise<void> {
  const info = await fs.promises.stat(targetPath).catch(() => null)
  if (!info?.isDirectory()) {
    throw new Error(`La carpeta no existe o no es accesible: ${targetPath}`)
  }
}

export function registerIpcHandlers(): void {
  /* ------------------------------- Biblioteca ------------------------------ */

  ipcMain.handle(IPC.listRoots, () => listRoots())

  ipcMain.handle(IPC.getActiveRoot, () => getActiveRoot())

  ipcMain.handle(IPC.selectFolder, async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const active = getActiveRoot()

    const options: Electron.OpenDialogOptions = {
      title: 'Selecciona la carpeta raíz de tu catálogo',
      buttonLabel: 'Usar esta carpeta',
      defaultPath: active?.path,
      properties: ['openDirectory'],
    }

    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options)

    if (result.canceled || result.filePaths.length === 0) return null

    const rootPath = path.resolve(result.filePaths[0])
    await assertDirectory(rootPath)
    const root = addRoot(rootPath)
    setActiveRoot(root.path)
    return root
  })

  ipcMain.handle(IPC.setActiveRoot, (_event, rawPath: unknown) => {
    const rootPath = path.resolve(requireString(rawPath, 'rootPath'))
    setActiveRoot(rootPath)
  })

  ipcMain.handle(IPC.scanLibrary, async (event: IpcMainInvokeEvent, rawPath: unknown) => {
    const rootPath = path.resolve(requireString(rawPath, 'rootPath'))
    await assertDirectory(rootPath)

    if (activeScanController) {
      throw new Error('Ya hay un escaneo en curso')
    }

    const controller = new AbortController()
    activeScanController = controller
    const sender = event.sender

    try {
      addRoot(rootPath)
      setActiveRoot(rootPath)

      return await scanLibrary(rootPath, controller.signal, (progress: ScanProgress) => {
        if (!sender.isDestroyed()) {
          sender.send(IPC.scanProgress, progress)
        }
      })
    } finally {
      activeScanController = null
    }
  })

  ipcMain.handle(IPC.cancelScan, () => {
    activeScanController?.abort()
  })

  /* -------------------------------- Canciones ------------------------------ */

  ipcMain.handle(IPC.listSongs, (_event, rawFilter: unknown) => {
    return listSongs(normalizeFilter(rawFilter))
  })

  ipcMain.handle(IPC.updateSong, (_event, rawId: unknown, rawPatch: unknown) => {
    const songId = requireNumber(rawId, 'songId')
    const patch = requireObject(rawPatch, 'patch') as SongPatch
    return updateSong(songId, patch)
  })

  ipcMain.handle(IPC.getStats, (_event, rawRoot: unknown) => {
    const rootPath = typeof rawRoot === 'string' && rawRoot.length > 0 ? rawRoot : null
    return getStats(rootPath)
  })

  ipcMain.handle(IPC.revealSong, (_event, rawId: unknown) => {
    const songId = requireNumber(rawId, 'songId')
    const filePath = getSongFilePath(songId)
    if (!filePath) throw new Error('Canción no encontrada')

    if (!fs.existsSync(filePath)) {
      throw new Error('El archivo ya no existe en disco')
    }

    shell.showItemInFolder(filePath)
  })

  /* -------------------------------- Artistas ------------------------------- */

  ipcMain.handle(IPC.listArtists, (_event, rawRoot: unknown) => {
    const rootPath = typeof rawRoot === 'string' && rawRoot.length > 0 ? rawRoot : null
    return listArtists(rootPath)
  })

  ipcMain.handle(IPC.updateArtist, (_event, rawId: unknown, rawPatch: unknown) => {
    const artistId = requireNumber(rawId, 'artistId')
    const patch = requireObject(rawPatch, 'patch') as ArtistPatch
    return updateArtist(artistId, patch)
  })

  /* --------------------------------- Listas -------------------------------- */

  ipcMain.handle(IPC.listPlaylists, () => listPlaylists())

  ipcMain.handle(IPC.createPlaylist, (_event, rawName: unknown) => {
    return createPlaylist(requireString(rawName, 'name'))
  })

  ipcMain.handle(IPC.renamePlaylist, (_event, rawId: unknown, rawName: unknown) => {
    return renamePlaylist(requireNumber(rawId, 'playlistId'), requireString(rawName, 'name'))
  })

  ipcMain.handle(IPC.deletePlaylist, (_event, rawId: unknown) => {
    deletePlaylist(requireNumber(rawId, 'playlistId'))
  })

  ipcMain.handle(IPC.listPlaylistSongs, (_event, rawId: unknown) => {
    return listPlaylistSongs(requireNumber(rawId, 'playlistId'))
  })

  ipcMain.handle(IPC.addSongToPlaylist, (_event, rawPlaylistId: unknown, rawSongId: unknown) => {
    addSongToPlaylist(
      requireNumber(rawPlaylistId, 'playlistId'),
      requireNumber(rawSongId, 'songId'),
    )
  })

  ipcMain.handle(
    IPC.removeSongFromPlaylist,
    (_event, rawPlaylistId: unknown, rawSongId: unknown) => {
      removeSongFromPlaylist(
        requireNumber(rawPlaylistId, 'playlistId'),
        requireNumber(rawSongId, 'songId'),
      )
    },
  )

  ipcMain.handle(IPC.reorderPlaylist, (_event, rawId: unknown, rawOrder: unknown) => {
    reorderPlaylist(requireNumber(rawId, 'playlistId'), requireNumberArray(rawOrder, 'songIds'))
  })

  ipcMain.handle(IPC.getSongPlaylists, (_event, rawId: unknown) => {
    return getSongPlaylistIds(requireNumber(rawId, 'songId'))
  })

  /* ---------------------------------- App ---------------------------------- */

  ipcMain.handle(IPC.trayUpdate, (_event, rawState: unknown) => {
    const value = requireObject(rawState, 'trayState')

    const sanitize = (input: unknown): string | null => {
      if (typeof input !== 'string') return null
      const cleaned = input.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
      return cleaned.length > 0 ? cleaned.slice(0, 200) : null
    }

    updateTrayState({
      title: sanitize(value.title),
      artist: sanitize(value.artist),
      isPlaying: value.isPlaying === true,
      hasTrack: value.hasTrack === true,
    })
  })

  ipcMain.handle(IPC.setLocale, (_event, rawLocale: unknown) => {
    if (typeof rawLocale !== 'string') return
    const locale = rawLocale as 'es' | 'en' | 'pt'
    if (!['es', 'en', 'pt'].includes(locale)) return
    setTrayLocale(locale)
  })

  ipcMain.handle(IPC.appInfo, () => getAppInfo())
}
