import {
  app,
  BrowserWindow,
  Menu,
  Tray,
  nativeImage,
  type MenuItemConstructorOptions,
} from 'electron'
import { IPC } from '../shared/ipc'
import type { TrayCommand, TrayState } from '../shared/types'

/**
 * Icono 32x32 (nota musical sobre disco oscuro) embebido para no depender de
 * archivos externos: el empaquetado ASAR no incluye una carpeta de recursos
 * aparte para la bandeja.
 */
const TRAY_ICON_PNG =
  'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAANGSURBVFhH1VdNaBNBFM7RozT9SZu2u7NF7EG0IoioiBdFPfXkD1QoRbF4kBYKilDpQRRRFL20B7EnFVSIIKUHBbWHFg8xyW7A0h6qnozZ3eixYLvyvc2sm5luNtnk4oMPht335n3z3ps3M7HY/yRKvjTADOu2ptvvNcN2tsASM+zpvqx1QrRtSLScOcxyZoE7UufSTs+TN07XxE0PPTOvHCW16JFhueJvTbevKWtr28T5apY+o3SUZX7qNOHHlc2uKzec1n2HnZa2ZCDiO3c7nSPjHhkinjOHxblDRdOtUZY119nSN3LckmSSszAkzlxw1LfGJhHJ2w9EH4HCDGsKRsrrpY3WXfulietBnPVTeoiEYc+HpgQrhzJyDGNxwqhITj3iJGZFn55QzrPmOlbeTOcc3Q+fukWaM8dE3zGEhqULebaw2nDYA5FklFZaZL6QqCAAVmDXOXpVNmwi2o8NuqkQixLbBVutnmpvO3Tc6X32TvoeBhRlRRSQ+yirBwHYJSfvO/HeHdL/IPAoeLWAcOBDvbkHAXU+4yHev0fSCYK6sLqBlu4SyBZXlBcfJKUwgEDP9EtaPVKBSIg6Qei+N0tRIAIY4IOoFAZOAGOElY9rAdo1EUAhYIADRVQKg58Axt13Hks6QegYPF8moBf7qQBHxiWlMPgJIP+tew9KOkHghRhTMiWVIoADZwvFavATqBcdp05X1kDy1oykFIZGCCSGLv8jgCaEw0dUCgIvOFR+VAJd1+/6COj2cy39o6Yu6DWRMqISUOfSm5puLZdTYJ3FZKhMUVEEKt1PoHNsStIJAxoebHG/JAJKprQdvRk9WlQWkTh3qYJAPd2Pg98NlJx5gAhQGsrtGCEWDUS0Dw45iYsTkZzjzsg+FzZwg/acUxTyhQSdUKlFyaiZwG6j1edLAxUEIPwuiBCJhs0A33ooetG3J8ywU1RcETpjNbQdOemGXreWUXOiX09wNYNSMyOB67nr3PyF1i/6lAQM+fMLDSrsMRIEFBzPOa28Fud+oXdgebvhuK6VCBzjdGWfvv9x97udqhr2agLWvC4AdDCkBk0LW5YDhwuc+t+H2Gq47olzRhKXCEXki8+BDN38Si/kGh3/BRgcNWalrx+TAAAAAElFTkSuQmCC'

const EMPTY_STATE: TrayState = {
  title: null,
  artist: null,
  isPlaying: false,
  hasTrack: false,
}

let tray: Tray | null = null
let getWindow: (() => BrowserWindow | null) | null = null
let state: TrayState = EMPTY_STATE

function truncate(text: string, maxLength: number): string {
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text
}

function showWindow(): void {
  const win = getWindow?.()
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

function sendCommand(command: TrayCommand): void {
  const win = getWindow?.()
  if (!win || win.isDestroyed() || win.webContents.isDestroyed()) return
  win.webContents.send(IPC.trayCommand, command)
}

function nowPlayingLabel(): string {
  if (!state.hasTrack) return 'Sin pista seleccionada'
  const title = state.title?.trim() || 'Sin título'
  const artist = state.artist?.trim()
  return truncate(artist ? `${title} — ${artist}` : title, 60)
}

function refreshTray(): void {
  if (!tray) return

  const label = nowPlayingLabel()
  tray.setToolTip(state.hasTrack ? `MusicCheck · ${label}` : 'MusicCheck')

  const template: MenuItemConstructorOptions[] = [
    { label, enabled: false },
    { type: 'separator' },
    {
      label: state.isPlaying ? 'Pausar' : 'Reproducir',
      enabled: state.hasTrack,
      click: () => sendCommand('play-pause'),
    },
    {
      label: 'Tema anterior',
      enabled: state.hasTrack,
      click: () => sendCommand('previous'),
    },
    {
      label: 'Tema siguiente',
      enabled: state.hasTrack,
      click: () => sendCommand('next'),
    },
    { type: 'separator' },
    { label: 'Mostrar MusicCheck', click: showWindow },
    { type: 'separator' },
    { label: 'Salir de MusicCheck', click: () => app.quit() },
  ]

  tray.setContextMenu(Menu.buildFromTemplate(template))
}

/** Indica si la bandeja está disponible (puede fallar en algunos Linux). */
export function isTrayAvailable(): boolean {
  return tray !== null
}

/**
 * Crea el icono de la bandeja. Devuelve `false` si el sistema no permite
 * crearlo, en cuyo caso la ventana debe minimizarse con normalidad.
 */
export function createTray(windowGetter: () => BrowserWindow | null): boolean {
  getWindow = windowGetter

  if (tray) {
    refreshTray()
    return true
  }

  try {
    const icon = nativeImage.createFromDataURL(`data:image/png;base64,${TRAY_ICON_PNG}`)
    if (icon.isEmpty()) {
      console.error('[tray] el icono embebido no es válido')
      return false
    }

    tray = new Tray(icon)
    tray.setToolTip('MusicCheck')
    tray.on('click', showWindow)
    tray.on('double-click', showWindow)
    refreshTray()
    return true
  } catch (error) {
    console.error('[tray] no se pudo crear el icono de la bandeja:', error)
    tray = null
    return false
  }
}

/** Actualiza el tema actual y el estado de reproducción del menú. */
export function updateTrayState(next: TrayState): void {
  state = next
  refreshTray()
}

export function destroyTray(): void {
  if (!tray) return
  tray.destroy()
  tray = null
}
