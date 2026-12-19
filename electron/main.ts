import path from 'node:path'
import { app, BrowserWindow, Menu, screen, session, shell, ipcMain } from 'electron'
import { closeDatabase, initDatabase } from './db'
import { registerIpcHandlers } from './ipc'
import { registerMediaProtocol, registerMediaScheme } from './media'
import { applyWindowMaterialToWindow, getActiveSkin, registerSkinProtocol } from './skins'
import { createTray, destroyTray, isTrayAvailable } from './tray'
import { createLanServer, getLanServer } from './server'
import { BandServer, bandAddresses } from './band-server'
import type { BandCommand, BandPosition } from '../shared/band-protocol'
import { listSongs, getSong, getSongFilePath, getActiveRoot } from './db'
import { IPC } from '../shared/ipc'
import type { LanHostState } from '../shared/lan-protocol'
import type { Song } from '../shared/types'
import { createAutomaticBackup } from './backup'

// Debe ejecutarse antes de que Electron esté listo.
registerMediaScheme()

// Aplicación de escritorio de audio: permitimos reproducir sin gesto adicional
// (el usuario ya interactuó con la UI para elegir el tema).
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

const devServerUrl = process.env.VITE_DEV_SERVER_URL ?? process.env.ELECTRON_RENDERER_URL
const isDev = !app.isPackaged && Boolean(devServerUrl)
const appIconPath = app.isPackaged
  ? path.join(process.resourcesPath, 'icon.png')
  : path.join(app.getAppPath(), 'build', 'icon.png')

let mainWindow: BrowserWindow | null = null
let settingsWindow: BrowserWindow | null = null
let widgetWindow: BrowserWindow | null = null

app.setName('MusicCheck')
if (process.platform === 'win32') {
  app.setAppUserModelId('studio.musiccheck.app')
}

// Hook de desarrollo/pruebas: permite aislar la base de datos en una carpeta
// temporal sin tocar el perfil real del usuario.
const userDataOverride = process.env.MUSICCHECK_USER_DATA
if (userDataOverride) {
  app.setPath('userData', path.resolve(userDataOverride))
}

const band = new BandServer(info => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(IPC.bandChange, info)
}, id => {
  if (!mainWindow || mainWindow.isDestroyed()) return
  const song = getSong(id)
  if (song && !song.missing && song.format !== 'WEB') mainWindow.webContents.send(IPC.bandSelect, song)
}, control => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(IPC.bandControl, control)
}, getSongFilePath)

function createWindow(): void {
  const activeSkin = getActiveSkin()
  const initialMaterial = activeSkin?.theme.glass.windowMaterial ?? 'none'
  const useTransparentBg = process.platform === 'win32' && initialMaterial !== 'none'

  mainWindow = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1120,
    minHeight: 700,
    show: false,
    frame: false,
    icon: appIconPath,
    backgroundColor: useTransparentBg ? '#00000000' : '#0d0b09',
    ...(useTransparentBg ? { backgroundMaterial: initialMaterial } : {}),
    title: 'MusicCheck',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      navigateOnDragDrop: false,
      devTools: isDev,
    },
  })

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) {
      applyWindowMaterialToWindow(mainWindow, getActiveSkin())
      mainWindow.show()
    }
  })

  // Minimizar no cierra la app: se oculta junto al reloj para seguir
  // controlando la reproducción desde la bandeja del sistema.
  mainWindow.on('minimize', () => {
    openWidgetWindow()
    if (isTrayAvailable()) mainWindow?.hide()
  })

  mainWindow.webContents.on('render-process-gone', () => band.stop())
  mainWindow.webContents.on('did-start-navigation', (_event, _url, inPlace, isMainFrame) => {
    if (isMainFrame && !inPlace) band.stop()
  })
  mainWindow.on('restore', hideWidgetWindow)
  mainWindow.on('show', hideWidgetWindow)

  mainWindow.on('closed', () => {
    hideWidgetWindow()
    mainWindow = null
    band.stop()
  })

  if (isDev) {
    void mainWindow.loadURL(devServerUrl!)
    mainWindow.webContents.on('before-input-event', (_event, input) => {
      if (input.type === 'keyDown' && (input.key === 'F12' || input.key === 'F24')) {
        mainWindow?.webContents.toggleDevTools()
      }
    })
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

function hideWidgetWindow(): void {
  if (widgetWindow && !widgetWindow.isDestroyed()) widgetWindow.hide()
}

function openWidgetWindow(): void {
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.showInactive()
    return
  }

  const workArea = screen.getPrimaryDisplay().workArea
  const width = 430
  const height = 84
  widgetWindow = new BrowserWindow({
    width,
    height,
    x: Math.max(workArea.x, workArea.x + workArea.width - width - 24),
    y: Math.max(workArea.y, workArea.y + workArea.height - height - 24),
    show: false,
    frame: false,
    resizable: true,
    minWidth: 300,
    minHeight: 70,
    minimizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    icon: appIconPath,
    backgroundColor: '#0d0b09',
    title: 'MusicCheck Widget',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
    },
  })

  widgetWindow.once('ready-to-show', () => widgetWindow?.showInactive())
  widgetWindow.on('closed', () => { widgetWindow = null })

  if (isDev) {
    void widgetWindow.loadURL(`${devServerUrl}?window=widget`)
  } else {
    void widgetWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
      query: { window: 'widget' },
    })
  }
}

function showMainWindow(): void {
  if (!mainWindow) return
  hideWidgetWindow()
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function openSettingsWindow(parent: BrowserWindow | null): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.show()
    settingsWindow.focus()
    return
  }

  settingsWindow = new BrowserWindow({
    width: 760,
    height: 820,
    minWidth: 620,
    minHeight: 620,
    parent: parent ?? undefined,
    modal: Boolean(parent),
    show: false,
    frame: false,
    icon: appIconPath,
    backgroundColor: '#0d0b09',
    title: 'MusicCheck — Ajustes',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
    },
  })

  settingsWindow.once('ready-to-show', () => settingsWindow?.show())
  settingsWindow.on('closed', () => {
    settingsWindow = null
  })

  if (isDev) {
    void settingsWindow.loadURL(`${devServerUrl}?window=settings`)
  } else {
    void settingsWindow.loadFile(path.join(__dirname, '../dist/index.html'), {
      query: { window: 'settings' },
    })
  }
}

function installSecurityPolicies(): void {
  // file:// no aporta una identidad HTTP al reproductor incrustado.
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://www.youtube-nocookie.com/embed/*'] },
    (details, done) => {
      const headers = details.requestHeaders
      if (details.resourceType === 'subFrame' && details.webContentsId === mainWindow?.webContents.id) {
        headers.Referer = 'https://studio.musiccheck.app/'
      }
      done({ requestHeaders: headers })
    },
  )

  // La app no necesita cámara, micrófono, notificaciones ni geolocalización.
  // La pantalla completa se limita a la ventana principal.
  const allowedPermissions = new Set(['clipboard-sanitized-write'])

  session.defaultSession.setPermissionRequestHandler((contents, permission, callback) => {
    callback(allowedPermissions.has(permission) || (permission === 'fullscreen' && contents === mainWindow?.webContents))
  })
  session.defaultSession.setPermissionCheckHandler((contents, permission) => {
    return allowedPermissions.has(permission) || (permission === 'fullscreen' && contents === mainWindow?.webContents)
  })

  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) {
        void shell.openExternal(url)
      }
      return { action: 'deny' }
    })

    contents.on('will-navigate', (event, url) => {
      // Se permite recargar la SPA; cualquier navegación a otro documento se bloquea.
      if (url === contents.getURL()) return
      event.preventDefault()
    })
  })
}

const gotSingleInstanceLock = app.requestSingleInstanceLock()

if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    showMainWindow()
  })

  app.whenReady().then(() => {
    initDatabase(app.getPath('userData'))
    void createAutomaticBackup(app.getPath('userData')).catch((error) => {
      console.warn('[backup] No se pudo crear la copia automática:', error)
    })
    registerMediaProtocol()
    registerSkinProtocol()
    registerIpcHandlers()
    ipcMain.handle(IPC.openSettings, (event) => {
      openSettingsWindow(BrowserWindow.fromWebContents(event.sender))
    })
    ipcMain.handle(IPC.windowState, (event) => {
      const window = BrowserWindow.fromWebContents(event.sender)
      return { maximized: Boolean(window?.isMaximized()) }
    })
    ipcMain.handle(IPC.windowMinimize, (event) => {
      BrowserWindow.fromWebContents(event.sender)?.minimize()
    })
    ipcMain.handle(IPC.windowToggleMaximize, (event) => {
      const window = BrowserWindow.fromWebContents(event.sender)
      if (!window) return { maximized: false }
      if (window.isMaximized()) window.unmaximize()
      else window.maximize()
      return { maximized: window.isMaximized() }
    })
    ipcMain.handle(IPC.windowClose, (event) => {
      BrowserWindow.fromWebContents(event.sender)?.close()
    })
    ipcMain.handle(IPC.appearanceSync, (event, rawState: unknown) => {
      if (!rawState || typeof rawState !== 'object') return
      const state = rawState as { theme?: unknown; effects?: unknown }
      if (typeof state.theme !== 'string' || typeof state.effects !== 'string') return

      for (const window of BrowserWindow.getAllWindows()) {
        if (!window.isDestroyed() && window.webContents !== event.sender) {
          window.webContents.send(IPC.appearanceChanged, {
            theme: state.theme,
            effects: state.effects,
          })
        }
      }
    })
    installSecurityPolicies()

    const isDirector = (event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent) =>
      !!mainWindow && event.sender === mainWindow.webContents && event.senderFrame === event.sender.mainFrame
    ipcMain.handle(IPC.bandStatus, event => {
      if (!isDirector(event)) throw new Error('Solo la ventana principal puede dirigir el ensayo.')
      return { info: band.status(), addresses: bandAddresses() }
    })
    ipcMain.on(IPC.bandPosition, (event, state: BandPosition) => {
      if (isDirector(event) && state && Number.isFinite(state.positionSec)) {
        band.update({ songId: state.songId, positionSec: Math.max(0, state.positionSec), playing: state.playing === true })
      }
    })
    ipcMain.handle(IPC.bandCommand, async (event, command: BandCommand) => {
      if (!isDirector(event)) throw new Error('Acceso denegado.')
      switch (command.action) {
        case 'start': {
          if (!bandAddresses().some(n => n.address === command.address)) throw new Error('Selecciona una red local disponible.')
          if (!Array.isArray(command.ids) || command.ids.length > 300) throw new Error('Selecciona hasta 300 temas.')
          const songs = [...new Set(command.ids)].flatMap(id => {
            const song = Number.isSafeInteger(id) && getSong(id)
            if (!song || song.missing || song.format === 'WEB') return []
            return [{ id, title: song.title, artist: song.artist_name, duration: song.duration_sec,
              lyrics: command.lyrics === true ? song.lyrics : undefined }]
          })
          if (Buffer.byteLength(JSON.stringify(songs)) > 2000000) throw new Error('Elige una lista más corta o desactiva las letras.')
          return band.start(command.address, command.name, songs)
        }
        case 'selector': return band.setSelector(command.id, command.transport === true)
        case 'modules': return band.setModules(command.id, command.modules)
        case 'accept': return band.accept(command.id)
        case 'remove': return band.remove(command.id)
        case 'renew': return band.renew()
        case 'stop': return band.stop()
      }
    })

    // LAN Server
    const lanServer = createLanServer()

    // Los controles de los clientes se aplican en el reproductor del host.
    lanServer.setHostControlHandler((control) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(IPC.lanControl, control)
      }
    })

    // Cambios de modo/pedidos para el panel del host.
    lanServer.setSessionUpdateHandler((update) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(IPC.lanSessionUpdate, update)
      }
    })

    ipcMain.handle(IPC.lanStart, async () => {
      // Si el renderer todavía no cargó la cola, comparte la raíz activa.
      if (!lanServer.hasPlaylist()) {
        const activeRoot = await getActiveRoot()
        const songs = activeRoot
          ? await listSongs({ rootPath: activeRoot.path, status: 'all', artistId: null, search: '' })
          : []
        lanServer.refreshPlaylist(songs)
      }
      return lanServer.start()
    })

    ipcMain.handle(IPC.lanStop, async () => {
      await lanServer.stop()
      return { ok: true }
    })

    ipcMain.handle(IPC.lanInfo, () => lanServer.getSessionInfo())

    ipcMain.handle(IPC.lanSetPlaylist, (_e, songs: Song[]) => {
      lanServer.refreshPlaylist(Array.isArray(songs) ? songs : [])
      return { ok: true }
    })

    ipcMain.handle(IPC.lanSetMode, (_e, rawMode: unknown) => {
      if (rawMode === 'live' || rawMode === 'requests') {
        lanServer.setMode(rawMode)
      }
      return { ok: true }
    })

    ipcMain.handle(
      IPC.lanResolveRequest,
      (_e, rawRequestId: unknown, rawAction: unknown) => {
        if (typeof rawRequestId !== 'string' || rawRequestId.length === 0) {
          return { ok: false }
        }
        const action = rawAction === 'play' ? 'play' : 'reject'
        lanServer.resolveRequest(rawRequestId, action)
        return { ok: true }
      },
    )

    ipcMain.handle(IPC.lanUpdateState, (_e, rawState: unknown) => {
      if (!rawState || typeof rawState !== 'object') return
      const state = rawState as Partial<LanHostState>

      lanServer.updatePlaybackState({
        position:
          typeof state.position === 'number' && Number.isFinite(state.position)
            ? Math.max(0, state.position)
            : 0,
        playing: state.playing === true,
        index:
          typeof state.index === 'number' && Number.isInteger(state.index) ? state.index : 0,
        songId: typeof state.songId === 'number' ? state.songId : null,
        duration:
          typeof state.duration === 'number' && Number.isFinite(state.duration)
            ? Math.max(0, state.duration)
            : 0,
      })
    })

    if (process.platform === 'darwin') {
      Menu.setApplicationMenu(
        Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]),
      )
    } else {
      Menu.setApplicationMenu(null)
    }

    createWindow()
    createTray(() => mainWindow)

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('will-quit', () => {
    settingsWindow?.close()
    band.stop()
    getLanServer()?.stop()
    destroyTray()
    closeDatabase()
  })
}
