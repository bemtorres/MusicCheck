export const LAN_PROTOCOL_VERSION = 1

export type LanMessage =
  | { type: 'hello'; version: number; role: 'host' | 'client'; code?: string }
  | { type: 'welcome'; sessionId: string; hostName: string; playlist: LanSong[]; currentIndex: number; serverTime: number }
  | { type: 'control'; action: 'play' | 'pause' | 'seek' | 'next' | 'prev'; position?: number; serverTime: number; from?: string }
  | { type: 'state'; position: number; playing: boolean; index: number; serverTime: number }
  | { type: 'playlist'; songs: LanSong[]; currentIndex: number }
  | { type: 'chat'; songId: number; user: string; text: string; time: number }
  | { type: 'ping' }
  | { type: 'pong' }
  | { type: 'client-joined'; name: string }
  | { type: 'client-left'; name: string }
  | { type: 'error'; message: string }

export interface LanSong {
  id: number
  title: string
  artist: string
  duration: number
  coverUrl?: string
  audioUrl: string
}

export function isLanMessage(msg: unknown): msg is LanMessage {
  return typeof msg === 'object' && msg !== null && 'type' in msg
}