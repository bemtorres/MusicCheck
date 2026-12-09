import path from 'node:path'
import { app, BrowserWindow, Menu, session, shell, ipcMain } from 'electron'
import { closeDatabase, initDatabase } from './db'
import { registerIpcHandlers } from './ipc'
import { registerMediaProtocol, registerMediaScheme } from './media'
import { createTray, destroyTray, isTrayAvailable } from './tray'
import { createLanServer, getLanServer } from './server'
import { listSongs, getActiveRoot } from './db'
import type { Song } from '../shared/types'

// Debe ejecutarse antes de que Electron esté listo.
registerMediaScheme()

// Aplicación de escritorio de audio: permitimos reproducir sin gesto adicional
// (el usuario ya interactuó con la UI para elegir el tema).
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

const devServerUrl = process.env.VITE_DEV_SERVER_URL ?? process.env.ELECTRON_RENDERER_URL
const isDev = !app.isPackaged && Boolean(devServerUrl)

let mainWindow: BrowserWindow | null = null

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

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1120,
    minHeight: 700,
    show: false,
    backgroundColor: '#0f1115',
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
    mainWindow?.show()
  })

  // Minimizar no cierra la app: se oculta junto al reloj para seguir
  // controlando la reproducción desde la bandeja del sistema.
  mainWindow.on('minimize', () => {
    if (isTrayAvailable()) mainWindow?.hide()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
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

function showMainWindow(): void {
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function installSecurityPolicies(): void {
  // La app no necesita cámara, micrófono, notificaciones ni geolocalización.
  // Solo se autoriza escribir en el portapapeles (copiar la ruta de un tema).
  const allowedPermissions = new Set(['clipboard-sanitized-write'])

  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(allowedPermissions.has(permission))
  })
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => {
    return allowedPermissions.has(permission)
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
    registerMediaProtocol()
    registerIpcHandlers()
    installSecurityPolicies()

    // LAN Server
    const lanServer = createLanServer()

    ipcMain.handle('lan:start', async () => {
      const activeRoot = await getActiveRoot()
      const songs = activeRoot
        ? await listSongs({ rootPath: activeRoot.path, status: 'all', artistId: null, search: '' })
        : []
      lanServer.refreshPlaylist(songs)
      return lanServer.start()
    })

    ipcMain.handle('lan:stop', () => {
      lanServer.stop()
      return { ok: true }
    })

    ipcMain.handle('lan:info', () => lanServer.getSessionInfo())

    ipcMain.handle('lan:set-playlist', (_e, songs: Song[]) => {
      lanServer.refreshPlaylist(songs)
      return { ok: true }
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
    getLanServer()?.stop()
    destroyTray()
    closeDatabase()
  })
}
