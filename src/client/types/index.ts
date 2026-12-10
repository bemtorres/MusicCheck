import type { LanRequest, LanSessionMode } from '@shared/lan-protocol'

export type { LanRequest, LanSessionMode }

export type LanControlAction = 'play' | 'pause' | 'seek' | 'next' | 'prev' | 'select'

export interface LanSong {
  id: number
  title: string
  artist: string
  duration: number
  coverUrl?: string
  audioUrl: string
  lyrics?: string
}

export interface LanSessionInfo {
  active?: boolean
  sessionId: string
  code: string
  url: string
  qr: string
  clients: number
  playlist: number
  mode?: LanSessionMode
  requests?: LanRequest[]
}

export type LanMessage =
  | { type: 'hello'; version: number; role: 'client'; code?: string; name?: string }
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
      mode?: LanSessionMode
      requests?: LanRequest[]
      clientName?: string
    }
  | {
      type: 'control'
      action: LanControlAction
      position?: number
      index?: number
      songId?: number | null
      serverTime: number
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
  | { type: 'client-joined'; name: string }
  | { type: 'client-left'; name: string }
  | { type: 'error'; message: string }
  | { type: 'ping' }
  | { type: 'pong' }

export interface ClientState {
  connected: boolean
  authenticated: boolean
  sessionInfo: LanSessionInfo | null
  playlist: LanSong[]
  currentIndex: number
  position: number
  duration: number
  playing: boolean
  mode: LanSessionMode
  requests: LanRequest[]
  clientName: string
  serverTimeOffset: number
  hostName: string
  clients: string[]
  chatMessages: ChatMessage[]
  error: string | null
}

export interface ChatMessage {
  id: string
  songId: number
  user: string
  text: string
  time: number
  own: boolean
}
