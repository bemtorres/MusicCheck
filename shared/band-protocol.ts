/** Contrato de Conectar banda. El audio opcional se sirve por LAN con un token temporal. */
export type BandSong = { id: number; title: string; artist: string; duration: number; lyrics?: string; audioUrl?: string }
export type BandTransport =
  | { action: 'play' | 'pause' }
  | { action: 'seek'; positionSec: number }
  | { action: 'skip'; seconds: -10 | 10 }
export type BandControl = BandTransport & { songId: number }
export type BandPosition = { songId: number | null; positionSec: number; playing: boolean }
export type BandState = BandPosition & { sequence: number; sessionId: string; nextSongId: number | null }
export type BandModule = 'now' | 'lyrics' | 'setlist' | 'audio'
export type BandMember = { canControl: boolean; canSelect: boolean; supportsSelect: boolean; supportsTransport: boolean; modules: BandModule[]; id: string; name: string; instrument: string; status: 'pending' | 'online' | 'offline' }
export type BandInfo = {
  name: string; address: string; code: string; qr: string; expiresAt: number
  lyricsEnabled: boolean; members: BandMember[]; count: number; sessionId: string
}
export type BandCommand =
  | { action: 'start'; name: string; ids: number[]; lyrics: boolean; address: string }
  | { action: 'selector'; id: string | null; transport?: boolean }
  | { action: 'modules'; id: string; modules: BandModule[] }
  | { action: 'accept' | 'remove'; id: string }
  | { action: 'stop' | 'renew' }
export type BandClientMessage =
  | { type: 'band.join'; version: 1; name: string; instrument: string; code: string; token?: string; modules?: BandModule[]; supportsSelect?: boolean; supportsTransport?: boolean }
  | ({ type: 'band.control' } & BandControl)
  | { type: 'band.select'; songId: number }
  | { type: 'band.resync' | 'band.leave' | 'band.ping' }
export type BandMessage =
  | { type: 'band.pending'; name: string }
  | ({ type: 'band.snapshot'; version: 1; name: string; token: string; songs: BandSong[]; modules?: BandModule[]; canSelect?: boolean; canControl?: boolean } & BandState)
  | ({ type: 'band.state' } & BandState)
  | { type: 'band.ended' | 'band.revoked' | 'band.pong' }
