export const LAN_PROTOCOL_VERSION = 3

export type LanControlAction = 'play' | 'pause' | 'seek' | 'next' | 'prev' | 'select'

/**
 * Modo de la sesión LAN:
 *  - `live`: los invitados pueden controlar la reproducción (play/pausa/seek…).
 *  - `requests`: los invitados piden temas y votan; el host aprueba.
 */
export type LanSessionMode = 'live' | 'requests'

export interface LanSong {
  id: number
  title: string
  artist: string
  duration: number
  coverUrl?: string
  audioUrl: string
  /** Letra del tema, si el host la cargó. El cliente la usa para seguirla. */
  lyrics?: string
}

/** Pedido de un invitado para escuchar una canción de la cola. */
export interface LanRequest {
  id: string
  songId: number
  title: string
  artist: string
  requestedBy: string
  voters: string[]
  createdAt: number
}

/** Estado de la sesión que el servidor empuja al host (IPC). */
export interface LanSessionUpdate {
  mode: LanSessionMode
  requests: LanRequest[]
}

/** Estado de reproducción del host (la app de escritorio). */
export interface LanHostState {
  position: number
  playing: boolean
  index: number
  songId: number | null
  duration: number
}

/** Control enviado por un cliente y aplicado por el host. */
export interface LanRemoteControl {
  action: LanControlAction
  position?: number
  index?: number
  songId?: number | null
  from?: string
}

export type LanMessage =
  | { type: 'hello'; version: number; role: 'host' | 'client'; code?: string; name?: string }
  | {
      type: 'welcome'
      sessionId: string
      hostName: string
      playlist: LanSong[]
      currentIndex: number
      position: number
      playing: boolean
      duration: number
      serverTime: number
      mode: LanSessionMode
      requests: LanRequest[]
      clientName?: string
    }
  | {
      type: 'control'
      action: LanControlAction
      position?: number
      index?: number
      songId?: number | null
      serverTime: number
      from?: string
    }
  | {
      type: 'state'
      position: number
      playing: boolean
      index: number
      duration: number
      serverTime: number
    }
  | { type: 'playlist'; songs: LanSong[]; currentIndex: number }
  | { type: 'session-mode'; mode: LanSessionMode }
  | { type: 'requests'; requests: LanRequest[] }
  | { type: 'request'; songId: number }
  | { type: 'vote'; requestId: string }
  | { type: 'chat'; songId: number; user: string; text: string; time: number }
  | { type: 'ping' }
  | { type: 'pong' }
  | { type: 'client-joined'; name: string }
  | { type: 'client-left'; name: string }
  | { type: 'error'; message: string }

export function isLanMessage(msg: unknown): msg is LanMessage {
  return typeof msg === 'object' && msg !== null && 'type' in msg
}
