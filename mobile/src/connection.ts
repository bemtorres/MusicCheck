import type { BandControl, BandModule, BandClientMessage, BandMessage, BandSong, BandState } from '../../shared/band-protocol'

export type Invitation = { address: string; code: string }
export type Join = Invitation & { name: string; instrument: string; modules: BandModule[] }
export type Monitor = BandState & { canControl?: boolean; canSelect: boolean; modules: BandModule[]; name: string; songs: BandSong[]; received: number }
export type Connection = {
  phase: 'connecting' | 'pending' | 'online' | 'reconnecting' | 'closed'
  label: string
  monitor?: Monitor
}

export function parseInvitation(address: string, code: string): Invitation | null {
  const match = /^((?:\d{1,3}\.){3}\d{1,3}):(\d{1,5})$/.exec(address.trim())
  if (!match || !/^\d{8}$/.test(code.trim())) return null
  const ip = match[1].split('.').map(Number)
  if (ip.some(n => n > 255) || ip.join('.') !== match[1] || +match[2] < 1 || +match[2] > 65535) return null
  if (!(ip[0] === 10 || (ip[0] === 192 && ip[1] === 168) || (ip[0] === 172 && ip[1] >= 16 && ip[1] <= 31))) return null
  return { address: address.trim(), code: code.trim() }
}

export function parseQR(data: string) {
  const parts = /^musiccheck:\/\/band\/([^/]+)\/(\d{8})$/.exec(data)
  return parts ? parseInvitation(parts[1], parts[2]) : null
}

function validState(m: BandState) {
  return Number.isInteger(m.sequence) && typeof m.sessionId === 'string' &&
    (m.songId === null || Number.isSafeInteger(m.songId)) &&
    (m.nextSongId === null || Number.isSafeInteger(m.nextSongId)) &&
    Number.isFinite(m.positionSec) && m.positionSec >= 0 && typeof m.playing === 'boolean'
}

function validSong(song: BandSong) {
  return !!song && Number.isSafeInteger(song.id) && typeof song.title === 'string' &&
    typeof song.artist === 'string' && Number.isFinite(song.duration) && song.duration >= 0 &&
    (song.lyrics === undefined || typeof song.lyrics === 'string') &&
    (song.audioUrl === undefined || typeof song.audioUrl === 'string')
}

export function positionAt(m: Monitor, now: number) {
  const duration = m.songs.find(s => s.id === m.songId)?.duration
  return Math.min(duration || Infinity, m.positionSec + (m.playing ? Math.max(0, now - m.received) / 1000 : 0))
}

export function connectBand(join: Join, change: (state: Connection) => void) {
  let socket: WebSocket | undefined
  let token: string | undefined
  let monitor: Monitor | undefined
  let retry: ReturnType<typeof setTimeout> | undefined
  let lastMessage = Date.now()
  let disconnectedAt = 0
  let attempts = 0
  let closed = false

  function send(message: BandClientMessage) {
    if (socket?.readyState === 1) socket.send(JSON.stringify(message))
  }
  function finish(reason?: string) {
    if (closed) return
    closed = true
    clearTimeout(retry)
    clearInterval(heartbeat)
    if (!reason) send({ type: 'band.leave' })
    socket?.close()
    token = undefined
    monitor = undefined
    if (reason) change({ phase: 'closed', label: reason })
  }
  function reconnect() {
    if (closed || retry) return
    if (!token) return finish('No se pudo conectar. Revisa la red y la invitación.')
    if (!disconnectedAt) disconnectedAt = Date.now()
    if (Date.now() - disconnectedAt > 75000) return finish('Se perdió la conexión. Solicita otra invitación.')
    change({ phase: 'reconnecting', label: 'Sin conexión · Reintentando…' })
    retry = setTimeout(() => { retry = undefined; open() }, Math.min(5000, 800 * ++attempts))
  }
  function open() {
    if (closed) return
    lastMessage = Date.now()
    let ws: WebSocket
    try { ws = new WebSocket('ws://' + join.address + '/band') }
    catch { reconnect(); return }
    socket = ws
    ws.onopen = () => {
      if (closed || ws !== socket) return
      send({ type: 'band.join', version: 1, supportsSelect: true, supportsTransport: true, name: join.name, instrument: join.instrument, modules: join.modules, code: token ? '' : join.code, token })
    }
    ws.onmessage = event => {
      if (closed || ws !== socket) return
      let msg: BandMessage
      try { msg = JSON.parse(event.data) } catch { return finish('Respuesta inválida del director.') }
      lastMessage = Date.now()
      switch (msg?.type) {
        case 'band.pending':
          if (!token && typeof msg.name === 'string') change({phase:'pending', label:msg.name})
          break
        case 'band.snapshot':
          if (msg.version !== 1 || !validState(msg) || typeof msg.name !== 'string' ||
              typeof msg.token !== 'string' || !msg.token || !Array.isArray(msg.songs) ||
              msg.songs.length > 300 || !msg.songs.every(validSong) ||
              (monitor && monitor.sessionId !== msg.sessionId)) return finish('Sesión incompatible.')
          const modules = msg.modules ?? join.modules ?? ['now','lyrics','setlist']
          if (!Array.isArray(modules) || !modules.length || !modules.every(m => ['now','lyrics','setlist','audio'].includes(m)))
            return finish('Módulos incompatibles.')
          token = msg.token
          attempts = disconnectedAt = 0
          monitor = { canControl: msg.canControl === true && msg.canSelect === true && modules.includes('setlist'), canSelect: msg.canSelect === true && modules.includes('setlist'), modules, name: msg.name, songs: msg.songs, received: Date.now(), sequence: msg.sequence,
            sessionId: msg.sessionId, songId: msg.songId, nextSongId: msg.nextSongId,
            positionSec: msg.positionSec, playing: msg.playing }
          change({phase:'online', label: monitor.name, monitor})
          break
        case 'band.state':
          if (!monitor || !validState(msg) || msg.sessionId !== monitor.sessionId || msg.sequence <= monitor.sequence) return
          monitor = { ...monitor, songId: msg.songId, playing: msg.playing, positionSec: msg.positionSec,
            nextSongId: msg.nextSongId, sequence: msg.sequence, received: Date.now() }
          change({phase:'online', label:monitor.name, monitor})
          break
        case 'band.revoked': return finish('El director rechazó o retiró el acceso.')
        case 'band.ended': return finish('El ensayo finalizó.')
        case 'band.pong': break
        default: finish('Versión de MusicCheck incompatible.')
      }
    }
    ws.onerror = () => ws.close()
    ws.onclose = event => {
      if (closed || ws !== socket) return
      socket = undefined
      if (event.code === 4001) finish('Código incorrecto, vencido o sin cupos.')
      else if (event.code === 4003 || event.code === 4004) finish('Sesión finalizada o acceso retirado.')
      else if (event.code === 4000) finish('Versión incompatible.')
      else reconnect()
    }
  }
  const heartbeat = setInterval(() => {
    if (!socket) return
    if (Date.now() - lastMessage > 15000) {
      const stale = socket
      socket = undefined
      stale.close()
      reconnect()
    } else send({ type:'band.ping' })
  }, 5000)
  open()
  return {
    control: (command: BandControl) => {
      if (!closed && monitor?.canControl && monitor.songId === command.songId) {
        send({type:'band.control', ...command})
      }
    },
    selectSong: (songId: number) => {
      if (!closed && monitor?.canSelect && monitor.songs.some(song => song.id === songId)) {
        send({type:'band.select',songId})
      }
    },
    leave: () => finish(),
    resume: () => {
      if (monitor && socket?.readyState === 1) send({type:'band.resync'})
    },
  }
}
