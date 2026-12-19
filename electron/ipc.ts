import fs from 'node:fs'
import path from 'node:path'
import { app, BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import { updateFile } from 'music-metadata/node'
import { validLink, type YouTubeLink } from '../shared/youtube'
import { getDb, saveWebLink } from './db'
import { IPC } from '../shared/ipc'
import type { InstalledSkin, SkinSavePayload } from '../shared/skins'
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
import {
  applyWindowMaterialToAllWindows,
  deleteInstalledSkin,
  exportSkinToFile,
  getActiveSkin,
  hasCachedRemoteWallpaper,
  importSkinFromFile,
  listInstalledSkins,
  readWallpaperPreviewDataUrl,
  saveSkinPackage,
  setActiveSkinId,
  syncRemoteWallpaper,
} from './skins'
import { getTrayState, updateTrayState, setTrayLocale } from './tray'
import {
  createAutomaticBackup,
  exportBackup,
  getProjectFilePath,
  importBackup,
  saveProjectFile,
} from './backup'

let activeScanController: AbortController | null = null

function isWindowRoute(window: BrowserWindow, route: 'widget' | 'settings'): boolean {
  return window.webContents.getURL().includes(`window=${route}`)
}

function getMainAppWindow(): BrowserWindow | null {
  return (
    BrowserWindow.getAllWindows().find((window) => {
      if (window.isDestroyed()) return false
      return !isWindowRoute(window, 'widget') && !isWindowRoute(window, 'settings')
    }) ?? null
  )
}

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
    includeWeb: value.includeWeb === true,
    format: typeof value.format === 'string' ? value.format : null,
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
    const known = listRoots().some(root => root.path.toLowerCase() === rootPath.toLowerCase())
    if (!known) await loadProjectForRoot(rootPath)
    const root = addRoot(rootPath)
    setActiveRoot(root.path)
    return root
  })

  ipcMain.handle(IPC.setActiveRoot, (_event, rawPath: unknown) => {
    const rootPath = path.resolve(requireString(rawPath, 'rootPath'))
    // Cambiar de carpeta registrada no debe restaurar una copia antigua del catálogo.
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

  ipcMain.handle(IPC.getStats, (_event, rawRoot: unknown, web: unknown) => {
    const rootPath = typeof rawRoot === 'string' && rawRoot.length > 0 ? rawRoot : null
    return getStats(rootPath, web === true)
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

  ipcMain.handle(IPC.listArtists, (_event, rawRoot: unknown, web: unknown) => {
    const rootPath = typeof rawRoot === 'string' && rawRoot.length > 0 ? rawRoot : null
    return listArtists(rootPath, web === true)
  })

  ipcMain.handle(IPC.updateArtist, async (_event, rawId: unknown, rawPatch: unknown) => {
    const artistId = requireNumber(rawId, 'artistId')
    const patch = requireObject(rawPatch, 'patch') as ArtistPatch
    const artist = updateArtist(artistId, patch)
    await saveActiveProject()
    return artist
  })

  /* --------------------------------- Listas -------------------------------- */

  ipcMain.handle(IPC.addYouTubeLink, (_, link: YouTubeLink) => {
    if (!validLink(link)) throw new Error('Invalid YouTube link')
    return saveWebLink(link)
  })
  ipcMain.handle(IPC.removeYouTubeLink, (_, id: unknown) => {
    getDb().prepare("DELETE FROM songs WHERE format = 'WEB' AND id = ?").run(requireNumber(id, 'id'))
  })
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

    const state = {
      title: sanitize(value.title),
      artist: sanitize(value.artist),
      isPlaying: value.isPlaying === true,
      hasTrack: value.hasTrack === true,
    }
    updateTrayState(state)
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed() && isWindowRoute(window, 'widget')) {
        window.webContents.send(IPC.widgetState, state)
      }
    }
  })

  ipcMain.handle(IPC.widgetCommand, (_event, rawCommand: unknown) => {
    if (!['play-pause', 'next', 'previous'].includes(String(rawCommand))) return
    getMainAppWindow()?.webContents.send(IPC.trayCommand, rawCommand)
  })

  ipcMain.handle(IPC.widgetMove, (event, rawDeltaX: unknown, rawDeltaY: unknown) => {
    if (
      typeof rawDeltaX !== 'number' || !Number.isFinite(rawDeltaX) ||
      typeof rawDeltaY !== 'number' || !Number.isFinite(rawDeltaY)
    ) return
    const widget = BrowserWindow.fromWebContents(event.sender)
    if (!widget || widget.isDestroyed()) return
    const bounds = widget.getBounds()
    widget.setPosition(
      Math.round(bounds.x + Math.max(-80, Math.min(80, rawDeltaX))),
      Math.round(bounds.y + Math.max(-80, Math.min(80, rawDeltaY))),
    )
  })

  ipcMain.handle(IPC.widgetStateGet, () => getTrayState())

  ipcMain.handle(IPC.widgetRestore, (event) => {
    const widget = BrowserWindow.fromWebContents(event.sender)
    widget?.hide()
    const mainAppWindow = getMainAppWindow()
    if (!mainAppWindow) return
    if (mainAppWindow.isMinimized()) mainAppWindow.restore()
    mainAppWindow.show()
    mainAppWindow.focus()
  })

  ipcMain.handle(IPC.widgetClose, (event) => {
    BrowserWindow.fromWebContents(event.sender)?.hide()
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

  /* ------------------------------ Skins / Temas ---------------------------- */

  const broadcastSkin = (skin: InstalledSkin | null, excludeSender?: Electron.WebContents) => {
    applyWindowMaterialToAllWindows(skin)
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed() && window.webContents !== excludeSender) {
        window.webContents.send(IPC.skinChanged, skin)
      }
    }
  }

  ipcMain.handle(IPC.skinsList, () => listInstalledSkins())

  ipcMain.handle(IPC.skinsGetActive, () => getActiveSkin())

  const syncWallpaperIfNeeded = async (skin: InstalledSkin | null): Promise<InstalledSkin | null> => {
    if (!skin || !skin.theme.background.sourceUrl) return skin
    if (!hasCachedRemoteWallpaper(skin)) {
      const synced = await syncRemoteWallpaper(skin.manifest.id)
      return synced?.skin ?? skin
    }
    // Ya existe en caché local: devolvemos al instante y verificamos en segundo plano si cambió.
    void syncRemoteWallpaper(skin.manifest.id).then((result) => {
      if (result?.updated && getActiveSkin()?.manifest.id === result.skin.manifest.id) {
        broadcastSkin(result.skin)
      }
    })
    return skin
  }

  ipcMain.handle(IPC.skinsApply, async (_event, rawId: unknown) => {
    const skinId = rawId === null || rawId === undefined ? null : requireString(rawId, 'skinId')
    let active = setActiveSkinId(skinId)
    active = await syncWallpaperIfNeeded(active)
    broadcastSkin(active)
    return active
  })

  ipcMain.handle(IPC.skinsPreview, (event, rawSkin: unknown) => {
    const skin = rawSkin && typeof rawSkin === 'object' ? (rawSkin as InstalledSkin) : null
    broadcastSkin(skin, event.sender)
  })

  ipcMain.handle(IPC.skinsSave, async (_event, rawPayload: unknown) => {
    const payload = requireObject(rawPayload, 'payload') as unknown as SkinSavePayload
    let saved = saveSkinPackage(payload)
    setActiveSkinId(saved.manifest.id)
    saved = (await syncWallpaperIfNeeded(saved)) ?? saved
    broadcastSkin(saved)
    return saved
  })

  ipcMain.handle(IPC.skinsImport, async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.OpenDialogOptions = {
      title: 'Importar plugin visual (.mcskin / .json)',
      buttonLabel: 'Importar skin',
      properties: ['openFile'],
      filters: [
        { name: 'Plugins visuales de MusicCheck', extensions: ['mcskin', 'json'] },
      ],
    }
    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return null

    let imported = importSkinFromFile(result.filePaths[0])
    setActiveSkinId(imported.manifest.id)
    imported = (await syncWallpaperIfNeeded(imported)) ?? imported
    broadcastSkin(imported)
    return imported
  })

  ipcMain.handle(IPC.skinsExport, async (event, rawId: unknown) => {
    const skinId = requireString(rawId, 'skinId')
    const window = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.SaveDialogOptions = {
      title: 'Exportar plugin visual (.mcskin)',
      defaultPath: path.join(app.getPath('documents'), `${skinId}.mcskin`),
      filters: [{ name: 'Plugin visual MusicCheck', extensions: ['mcskin'] }],
    }
    const result = window
      ? await dialog.showSaveDialog(window, options)
      : await dialog.showSaveDialog(options)
    if (result.canceled || !result.filePath) return null
    return exportSkinToFile(skinId, result.filePath)
  })

  ipcMain.handle(IPC.skinsSelectWallpaper, async (event) => {
    const window = BrowserWindow.fromWebContents(event.sender)
    const options: Electron.OpenDialogOptions = {
      title: 'Seleccionar fondo de pantalla para la skin',
      buttonLabel: 'Usar fondo',
      properties: ['openFile'],
      filters: [
        { name: 'Imágenes', extensions: ['webp', 'png', 'jpg', 'jpeg', 'avif', 'gif'] },
      ],
    }
    const result = window
      ? await dialog.showOpenDialog(window, options)
      : await dialog.showOpenDialog(options)
    if (result.canceled || result.filePaths.length === 0) return null
    const filePath = result.filePaths[0]
    const previewDataUrl = readWallpaperPreviewDataUrl(filePath)
    return { filePath, previewDataUrl }
  })

  ipcMain.handle(IPC.skinsDelete, (_event, rawId: unknown) => {
    const skinId = requireString(rawId, 'skinId')
    deleteInstalledSkin(skinId)
    broadcastSkin(getActiveSkin())
  })
}
