import fs from 'node:fs'
import path from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import { updateFile } from 'music-metadata/node'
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
  getCoversDirectory,
  getSongPlaylistIds,
  getStats,
  listArtists,
  listPlaylistSongs,
  listPlaylists,
  listRoots,
  listSongs,
  listSongHistory,
  removeSongFromPlaylist,
  renamePlaylist,
  reorderPlaylist,
  setActiveRoot,
  updateArtist,
  updateSong,
  updateSongCover,
  undoSong,
} from './db'
import { scanLibrary } from './scanner'
import { getAppInfo } from './app-info'
import { updateTrayState, setTrayLocale } from './tray'
import {
  createAutomaticBackup,
  exportBackup,
  getProjectFilePath,
  importBackup,
  saveProjectFile,
} from './backup'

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

async function saveActiveProject(): Promise<void> {
  const activeRoot = getActiveRoot()
  if (!activeRoot) return
  await saveProjectFile(activeRoot.path, app.getVersion())
}

async function loadProjectForRoot(rootPath: string): Promise<void> {
  const projectPath = getProjectFilePath(rootPath)
  if (!fs.existsSync(projectPath)) return
  await importBackup(projectPath)
  addRoot(rootPath)
  setActiveRoot(rootPath)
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
    addRoot(rootPath)
    setActiveRoot(rootPath)
    await loadProjectForRoot(rootPath)
    return addRoot(rootPath)
  })

  ipcMain.handle(IPC.setActiveRoot, async (_event, rawPath: unknown) => {
    const rootPath = path.resolve(requireString(rawPath, 'rootPath'))
    setActiveRoot(rootPath)
    await loadProjectForRoot(rootPath)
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

      const result = await scanLibrary(rootPath, controller.signal, (progress: ScanProgress) => {
        if (!sender.isDestroyed()) {
          sender.send(IPC.scanProgress, progress)
        }
      })
      await saveProjectFile(rootPath, app.getVersion())
      return result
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

  ipcMain.handle(IPC.updateSong, async (_event, rawId: unknown, rawPatch: unknown) => {
    const songId = requireNumber(rawId, 'songId')
    const patch = requireObject(rawPatch, 'patch') as SongPatch

    if (patch.metadata !== undefined || patch.title !== undefined) {
      const filePath = getSongFilePath(songId)
      if (filePath && fs.existsSync(filePath)) {
        const metadata = patch.metadata
        await updateFile(filePath, {
          ...(patch.title !== undefined ? { title: patch.title } : {}),
          ...(metadata
            ? {
                album: metadata.album || null,
                albumArtist: metadata.album_artist || null,
                genres: metadata.genre ? [metadata.genre] : null,
                year: metadata.year,
                trackNumber: metadata.track_number,
                discNumber: metadata.disc_number,
                composers: metadata.composer ? [metadata.composer] : null,
                comments: metadata.comment ? [{ text: metadata.comment }] : null,
              }
            : {}),
        }, { backup: true })
      }
    }
    const song = updateSong(songId, patch)
    await saveActiveProject()
    return song
  })

  ipcMain.handle(IPC.listSongHistory, (_event, rawId: unknown) => {
    return listSongHistory(requireNumber(rawId, 'songId'))
  })

  ipcMain.handle(IPC.undoSong, async (_event, rawId: unknown) => {
    const songId = requireNumber(rawId, 'songId')
    const song = undoSong(songId)
    const audioPath = getSongFilePath(songId)
    if (audioPath && fs.existsSync(audioPath)) {
      const picture = song.cover_path && fs.existsSync(song.cover_path)
        ? [{
            format: path.extname(song.cover_path).toLowerCase() === '.png' ? 'image/png' : 'image/jpeg',
            data: await fs.promises.readFile(song.cover_path),
            description: 'MusicCheck cover',
            type: 'Cover (front)',
          }]
        : null
      await updateFile(audioPath, {
        title: song.title,
        album: song.metadata.album || null,
        albumArtist: song.metadata.album_artist || null,
        genres: song.metadata.genre ? [song.metadata.genre] : null,
        year: song.metadata.year,
        trackNumber: song.metadata.track_number,
        discNumber: song.metadata.disc_number,
        composers: song.metadata.composer ? [song.metadata.composer] : null,
        comments: song.metadata.comment ? [{ text: song.metadata.comment }] : null,
        picture,
      }, { backup: true })
    }
    await saveActiveProject()
    return song
  })

  ipcMain.handle(IPC.selectCover, async (event, rawId: unknown) => {
    const songId = requireNumber(rawId, 'songId')
    const audioPath = getSongFilePath(songId)
    if (!audioPath || !fs.existsSync(audioPath)) throw new Error('El archivo de audio ya no existe en disco')
    const window = BrowserWindow.fromWebContents(event.sender)
    const result = window
      ? await dialog.showOpenDialog(window, {
          title: 'Selecciona una carátula',
          buttonLabel: 'Usar carátula',
          properties: ['openFile'],
          filters: [{ name: 'Imágenes', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
        })
      : await dialog.showOpenDialog({ properties: ['openFile'] })
    if (result.canceled || result.filePaths.length === 0) return null

    const sourcePath = result.filePaths[0]
    const extension = path.extname(sourcePath).toLowerCase() || '.jpg'
    const mime = extension === '.png' ? 'image/png' : extension === '.webp' ? 'image/webp' : 'image/jpeg'
    const data = await fs.promises.readFile(sourcePath)
    const coverPath = path.join(getCoversDirectory(), `manual-${songId}-${Date.now()}${extension}`)
    await fs.promises.mkdir(getCoversDirectory(), { recursive: true })
    await fs.promises.copyFile(sourcePath, coverPath)
    await updateFile(audioPath, {
      picture: [{ format: mime, data, description: 'MusicCheck cover', type: 'Cover (front)' }],
    }, { backup: true })
    const song = updateSongCover(songId, coverPath)
    await saveActiveProject()
    return song
  })

  ipcMain.handle(IPC.removeCover, async (_event, rawId: unknown) => {
    const songId = requireNumber(rawId, 'songId')
    const audioPath = getSongFilePath(songId)
    if (audioPath && fs.existsSync(audioPath)) await updateFile(audioPath, { picture: null }, { backup: true })
    const song = updateSongCover(songId, null)
    await saveActiveProject()
    return song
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

  ipcMain.handle(IPC.updateArtist, async (_event, rawId: unknown, rawPatch: unknown) => {
    const artistId = requireNumber(rawId, 'artistId')
    const patch = requireObject(rawPatch, 'patch') as ArtistPatch
    const artist = updateArtist(artistId, patch)
    await saveActiveProject()
    return artist
  })

  /* --------------------------------- Listas -------------------------------- */

  ipcMain.handle(IPC.listPlaylists, () => listPlaylists())

  ipcMain.handle(IPC.createPlaylist, async (_event, rawName: unknown) => {
    const playlist = createPlaylist(requireString(rawName, 'name'))
    await saveActiveProject()
    return playlist
  })

  ipcMain.handle(IPC.renamePlaylist, async (_event, rawId: unknown, rawName: unknown) => {
    const playlist = renamePlaylist(requireNumber(rawId, 'playlistId'), requireString(rawName, 'name'))
    await saveActiveProject()
    return playlist
  })

  ipcMain.handle(IPC.deletePlaylist, async (_event, rawId: unknown) => {
    deletePlaylist(requireNumber(rawId, 'playlistId'))
    await saveActiveProject()
  })

  ipcMain.handle(IPC.listPlaylistSongs, (_event, rawId: unknown) => {
    return listPlaylistSongs(requireNumber(rawId, 'playlistId'))
  })

  ipcMain.handle(IPC.addSongToPlaylist, async (_event, rawPlaylistId: unknown, rawSongId: unknown) => {
    addSongToPlaylist(
      requireNumber(rawPlaylistId, 'playlistId'),
      requireNumber(rawSongId, 'songId'),
    )
    await saveActiveProject()
  })

  ipcMain.handle(
    IPC.removeSongFromPlaylist,
    async (_event, rawPlaylistId: unknown, rawSongId: unknown) => {
      removeSongFromPlaylist(
        requireNumber(rawPlaylistId, 'playlistId'),
        requireNumber(rawSongId, 'songId'),
      )
      await saveActiveProject()
    },
  )

  ipcMain.handle(IPC.reorderPlaylist, async (_event, rawId: unknown, rawOrder: unknown) => {
    reorderPlaylist(requireNumber(rawId, 'playlistId'), requireNumberArray(rawOrder, 'songIds'))
    await saveActiveProject()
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

  ipcMain.handle(IPC.setLocale, (event, rawLocale: unknown) => {
    if (typeof rawLocale !== 'string') return
    const locale = rawLocale as 'es' | 'en' | 'pt'
    if (!['es', 'en', 'pt'].includes(locale)) return
    setTrayLocale(locale)
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed() && window.webContents !== event.sender) {
        window.webContents.send(IPC.localeChanged, locale)
      }
    }
  })

  ipcMain.handle(IPC.appInfo, () => getAppInfo())

  /* --------------------------------- Backup -------------------------------- */

  ipcMain.handle(IPC.exportBackup, async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const stamp = new Date().toISOString().slice(0, 10)
    const options: Electron.SaveDialogOptions = {
      title: 'Exportar backup de MusicCheck',
      defaultPath: path.join(app.getPath('documents'), `MusicCheck-backup-${stamp}.json`),
      filters: [{ name: 'Backup de MusicCheck', extensions: ['json'] }],
    }
    const result = window
      ? await dialog.showSaveDialog(window, options)
      : await dialog.showSaveDialog(options)
    if (result.canceled || !result.filePath) return null
    return exportBackup(result.filePath, app.getVersion())
  })

  ipcMain.handle(IPC.importBackup, async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.OpenDialogOptions = {
      title: 'Importar backup de MusicCheck',
      properties: ['openFile'],
      filters: [{ name: 'Backup de MusicCheck', extensions: ['json'] }],
    }
    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return null

    const confirmation = window
      ? await dialog.showMessageBox(window, {
          type: 'warning',
          buttons: ['Cancelar', 'Importar y reemplazar'],
          defaultId: 0,
          cancelId: 0,
          title: 'Reemplazar biblioteca local',
          message: 'La importación reemplazará canciones, listas, artistas y ajustes locales.',
          detail: 'Los archivos de audio no se copian. Después de importar, puedes volver a escanear sus carpetas originales.',
        })
      : await dialog.showMessageBox({
          type: 'warning',
          buttons: ['Cancelar', 'Importar y reemplazar'],
          defaultId: 0,
          cancelId: 0,
          title: 'Reemplazar biblioteca local',
          message: 'La importación reemplazará canciones, listas, artistas y ajustes locales.',
          detail: 'Los archivos de audio no se copian. Después de importar, puedes volver a escanear sus carpetas originales.',
        })
    if (confirmation.response !== 1) return null
    return importBackup(result.filePaths[0])
  })

  ipcMain.handle(IPC.createBackup, () => createAutomaticBackup(app.getPath('userData')))
}
