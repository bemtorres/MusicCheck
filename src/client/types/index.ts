export interface LanSong {
  id: number
  title: string
  artist: string
  duration: number
  coverUrl?: string
  audioUrl: string
}

export interface LanSessionInfo {
  sessionId: string
  code: string
  url: string
  qr: string
  clients: number
  playlist: number
}

export type LanMessage =
  | { type: 'hello'; version: number; role: 'client'; code?: string }
  | { type: 'welcome'; sessionId: string; hostName: string; playlist: LanSong[]; currentIndex: number; serverTime: number }
  | { type: 'control'; action: 'play' | 'pause' | 'seek' | 'next' | 'prev'; position?: number; serverTime: number }
  | { type: 'state'; position: number; playing: boolean; index: number; serverTime: number }
  | { type: 'playlist'; songs: LanSong[]; currentIndex: number }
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