import { randomInt, randomUUID } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import { createServer, type ServerResponse } from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import QRCode from 'qrcode'
import { WebSocket, WebSocketServer } from 'ws'
import type { BandControl, BandInfo, BandSong, BandPosition, BandMember, BandModule, BandMessage, BandClientMessage } from '../shared/band-protocol'

type Peer = BandMember & { lastSong?: number | null; socket?: WebSocket; token: string; deadline: number }
const clean = (v: unknown) => typeof v === 'string' ? v.trim().slice(0, 40) : ''

export function bandAddresses() {
  return Object.entries(networkInterfaces()).flatMap(([name, nets]) =>
    (nets ?? []).filter(n => n.family === 'IPv4' && !n.internal &&
      /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))
      .map(n => ({ name, address: n.address })))
    .sort((a,b) => Number(/virtual|docker|wsl|vpn/i.test(a.name)) - Number(/virtual|docker|wsl|vpn/i.test(b.name)))
}

export class BandServer {
  private server?: WebSocketServer
  private http?: ReturnType<typeof createServer>
  private info: BandInfo | null = null
  private peers = new Map<string, Peer>()
  private songs: BandSong[] = []
  private timer?: ReturnType<typeof setInterval>
  private sequence = 0
  private position: BandPosition = { songId: null, positionSec: 0, playing: false }
  private changed = 0

  private readonly notify: (info: BandInfo | null) => void
  private readonly selectSong: (id: number) => void
  private readonly control: (command: BandControl) => void
  private readonly filePath: (id: number) => string | null
  constructor(notify: (info: BandInfo | null) => void, selectSong: (id: number) => void,
    control: (command: BandControl) => void, filePath: (id: number) => string | null = () => null) {
    this.control = control
    this.notify = notify
    this.filePath = filePath
    this.selectSong = selectSong
  }

  status(): BandInfo | null {
    if (!this.info) return null
    const members = Array.from(this.peers.values(), ({id, name, instrument, status, modules, canControl, canSelect, supportsSelect, supportsTransport}) =>
      ({id, name, instrument, status, modules, canControl, canSelect, supportsSelect, supportsTransport}))
    return { ...this.info, members }
  }

  async start(host: string, name: string, songs: BandSong[]) {
    if (this.server) throw new Error('Ya hay un ensayo abierto.')
    if (!songs.length || !clean(name)) throw new Error('Indica un nombre y elige temas locales.')
    const http = createServer((req, res) => this.media(req.url, req.headers.range, res))
    const server = new WebSocketServer({ server: http, path: '/band', maxPayload: 2048, perMessageDeflate: false })
    this.server = server
    this.http = http
    try {
      await new Promise<void>((resolve, reject) => {
        http.once('listening', resolve)
        http.once('error', reject)
        http.listen(0, host)
      })
      const endpoint = http.address()
      if (!endpoint || typeof endpoint === 'string' || this.server !== server) throw new Error('No se pudo abrir el ensayo.')
      this.songs = songs
      this.info = { sessionId: randomUUID(), name: clean(name), count: songs.length, lyricsEnabled: songs.some(song => !!song.lyrics), address: host + ':' + endpoint.port,
        qr: '', code: '', expiresAt: 0, members: [] }
      server.on('error', () => { if (this.server === server) this.stop() })
      server.on('connection', socket => this.connect(socket))
      this.timer = setInterval(() => {
        const now = Date.now()
        for (const peer of this.peers.values()) {
          if (now > peer.deadline) {
            if (peer.status === 'online') peer.socket?.terminate()
            else this.remove(peer.id)
          }
        }
        if (this.info && now >= this.info.expiresAt && this.info.code) {
          this.info.code = this.info.qr = ''
          this.notify(this.status())
        }
      }, 2000)
      await this.renew()
    } catch (err) {
      if (this.server === server) this.stop()
      throw err
    }
  }

  private media(rawUrl: string | undefined, range: string | undefined, res: ServerResponse) {
    const url = new URL(rawUrl ?? '/', 'http://musiccheck.local')
    const match = /^\/band\/audio\/(\d+)$/.exec(url.pathname)
    if (!match) { res.writeHead(404).end(); return }
    const id = Number(match[1])
    const peer = Array.from(this.peers.values()).find(p => p.token === url.searchParams.get('token') && p.status === 'online' && p.modules.includes('audio'))
    const song = this.songs.find(item => item.id === id)
    const filePath = peer && song ? this.filePath(id) : null
    if (!filePath) { res.writeHead(403).end(); return }
    try {
      const stat = fs.statSync(filePath)
      let start = 0, end = stat.size - 1, status = 200
      if (range) {
        const [a, b] = range.replace(/^bytes=/, '').split('-')
        start = a ? Number(a) : Math.max(0, stat.size - Number(b))
        end = b ? Number(b) : end
        if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start > end || start >= stat.size) { res.writeHead(416, {'Content-Range': `bytes */${stat.size}`}).end(); return }
        end = Math.min(end, stat.size - 1); status = 206
      }
      const headers: Record<string, string | number> = {'Accept-Ranges':'bytes','Content-Length':end-start+1,'Content-Type':this.mime(path.extname(filePath)),'Cache-Control':'no-store','Access-Control-Allow-Origin':'*'}
      if (status === 206) headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`
      res.writeHead(status, headers)
      fs.createReadStream(filePath,{start,end}).pipe(res)
    } catch { res.writeHead(404).end() }
  }

  private mime(ext: string) {
    return ({'.mp3':'audio/mpeg','.wav':'audio/wav','.flac':'audio/flac','.m4a':'audio/mp4','.ogg':'audio/ogg','.aac':'audio/aac'} as Record<string,string>)[ext.toLowerCase()] ?? 'application/octet-stream'
  }

  async renew() {
    const info = this.info
    if (!info) return
    const code = String(randomInt(10000000, 100000000))
    const qr = await QRCode.toDataURL('musiccheck://band/' + info.address + '/' + code, { width: 300, margin: 2 })
    if (info !== this.info) return
    Object.assign(info, { code, qr, expiresAt: Date.now() + 5 * 60_000 })
    this.notify(this.status())
  }

  private send(socket: WebSocket, message: BandMessage) {
    if (socket.readyState !== WebSocket.OPEN) return
    if (socket.bufferedAmount > 1024 * 1024) return socket.terminate()
    socket.send(JSON.stringify(message))
  }

  private connect(socket: WebSocket) {
    if (!this.info || !this.server || this.server.clients.size > 32) return socket.terminate()
    let peer: Peer | undefined
    let lastSync = 0
    let lastSelection = 0
    let windowStart = Date.now()
    let received = 0
    const timeout = setTimeout(() => socket.terminate(), 10000)
    socket.on('error', () => socket.terminate())
    socket.on('close', () => {
      clearTimeout(timeout)
      if (!peer || peer.socket !== socket || !this.peers.has(peer.id)) return
      if (peer.status === 'pending') this.peers.delete(peer.id)
      else {
        peer.canControl = peer.canSelect = false
        peer.socket = undefined
        peer.status = 'offline'
        peer.deadline = Date.now() + 90_000
      }
      this.notify(this.status())
    })
    socket.on('message', data => {
      if (!this.info || socket.readyState !== WebSocket.OPEN) return
      if (Date.now() - windowStart >= 1000) {
        windowStart = Date.now()
        received = 0
      }
      if (++received > 12) return socket.close(4000, 'Message limit')
      let msg: BandClientMessage
      try { msg = JSON.parse(data.toString()) } catch { return socket.close(4000, 'Invalid message') }
      if (!peer) {
        if (msg?.type !== 'band.join' || msg.version !== 1) return socket.close(4000, 'Version')
        clearTimeout(timeout)
        if (msg.token) {
          const previous = Array.from(this.peers.values()).find(p => p.token === msg.token && p.status !== 'pending')
          if (!previous || previous.deadline < Date.now()) return socket.close(4003, 'Expired')
          previous.socket?.close(4003)
          peer = previous
          peer.canControl = peer.canSelect = false
          peer.supportsSelect = msg.supportsSelect === true
          peer.supportsTransport = msg.supportsTransport === true
          peer.socket = socket
          this.accept(peer.id)
          return
        }
        if (!this.info.code || msg.code !== this.info.code || Date.now() >= this.info.expiresAt ||
            !clean(msg.name) || this.peers.size >= 24) return socket.close(4001, 'Invalid invitation')
        peer = { id: randomUUID(), token: randomUUID(), name: clean(msg.name), instrument: clean(msg.instrument),
          canControl: false, canSelect: false, supportsSelect: msg.supportsSelect === true, supportsTransport: msg.supportsTransport === true,
          modules: this.allowed(msg.modules), status: 'pending', socket, deadline: Date.now() + 120000 }
        this.peers.set(peer.id, peer)
        this.send(socket, { type: 'band.pending', name: this.info.name })
        this.notify(this.status())
        return
      }
      if (peer.socket !== socket || !this.peers.has(peer.id)) return
      if (peer.status === 'online') peer.deadline = Date.now() + 30000
      if (msg?.type === 'band.ping') this.send(socket, { type: 'band.pong' })
      else if (msg?.type === 'band.control') {
        if (peer.status !== 'online' || !peer.canControl || !peer.canSelect || !peer.supportsTransport || !peer.modules.includes('setlist')) return
        const songId = msg.songId
        if (!Number.isSafeInteger(songId) || songId !== this.position.songId) return
        const song = this.songs.find(s => s.id === songId)
        if (!song) return
        if (msg.action === 'play' || msg.action === 'pause') {
          this.control({songId, action: msg.action})
        } else if (msg.action === 'seek' && Number.isFinite(msg.positionSec) && song.duration > 0) {
          this.control({songId, action: 'seek', positionSec: Math.max(0, Math.min(song.duration, msg.positionSec))})
        } else if (msg.action === 'skip' && (msg.seconds === 10 || msg.seconds === -10)) {
          this.control({songId, action: 'skip', seconds: msg.seconds})
        }
      }
      else if (msg?.type === 'band.select') {
        if (peer.status !== 'online' || !peer.canSelect || !peer.modules.includes('setlist')) return
        if (!Number.isSafeInteger(msg.songId) || !this.songs.some(song => song.id === msg.songId)) return
        if (Date.now() - lastSelection < 450) return
        lastSelection = Date.now()
        this.selectSong(msg.songId)
      }
      else if (msg?.type === 'band.leave') this.remove(peer.id)
      else if (msg?.type === 'band.resync' && peer.status === 'online') {
        if (Date.now() - lastSync > 1000) {
          lastSync = Date.now()
          this.snapshot(peer)
        }
      }
      else socket.close(4000, 'Read only')
    })
  }

  private state() {
    const i = this.songs.findIndex(s => s.id === this.position.songId)
    const song = this.songs[i]
    const elapsed = this.position.playing ? (Date.now() - this.changed) / 1000 : 0
    return { sessionId: this.info!.sessionId, sequence: ++this.sequence,
      songId: song?.id ?? null, nextSongId: song ? this.songs[i+1]?.id ?? null : null,
      positionSec: song ? Math.min(song.duration || Infinity, this.position.positionSec + elapsed) : 0,
      playing: !!song && this.position.playing }
  }

  private allowed(request?: BandModule[]): BandModule[] {
    const options: BandModule[] = ['now', 'lyrics', 'setlist', 'audio']
    const modules = Array.isArray(request) ? request : options
    const valid = [...new Set(modules.filter(m => options.includes(m) && (m !== 'lyrics' || this.info?.lyricsEnabled)))]
    return valid.length ? valid : ['now']
  }

  setSelector(id: string | null, transport = false) {
    const next = id === null ? null : this.peers.get(id)
    if (id !== null && (!next || next.status !== 'online' || !next.supportsSelect ||
      next.socket?.readyState !== WebSocket.OPEN || !next.modules.includes('setlist'))) {
      throw new Error('Se necesita un móvil conectado con Repertorio activo.')
    }
    if (transport && !next?.supportsTransport) throw new Error('Actualiza la app móvil para controlar el reproductor.')
    for (const peer of this.peers.values()) {
      const enabled = peer === next
      const full = enabled && transport
      if (peer.canSelect === enabled && peer.canControl === full) continue
      peer.canControl = full
      peer.canSelect = enabled
      this.snapshot(peer)
    }
    this.notify(this.status())
  }

  setModules(id: string, modules: BandModule[]) {
    const peer = this.peers.get(id)
    if (!peer) return
    peer.modules = this.allowed(modules)
    if (!peer.modules.includes('setlist')) peer.canControl = peer.canSelect = false
    if (peer.status === 'online') this.snapshot(peer)
    this.notify(this.status())
  }

  private snapshot(peer: Peer) {
    if (!this.info || !peer.socket) return
    const state = this.state()
    const list = peer.modules.includes('setlist')
    const lyrics = peer.modules.includes('lyrics')
    const visible = list ? this.songs : this.songs.filter(song => song.id === state.songId)
    const audio = peer.modules.includes('audio')
    const songs = visible.map(song => ({
      id: song.id, title: song.title, artist: song.artist, duration: song.duration,
      ...(lyrics && song.lyrics ? { lyrics: song.lyrics } : {}),
      ...(audio ? { audioUrl: `http://${this.info!.address}/band/audio/${song.id}?token=${encodeURIComponent(peer.token)}` } : {}),
    }))
    peer.lastSong = state.songId
    this.send(peer.socket, { type: 'band.snapshot', version: 1, name: this.info.name,
      token: peer.token, canSelect: peer.canSelect, canControl: peer.canControl, songs, modules: peer.modules, ...state, nextSongId: list ? state.nextSongId : null })
  }

  accept(id: string) {
    const peer = this.peers.get(id)
    if (!peer?.socket) return
    peer.status = 'online'
    peer.deadline = Date.now() + 30000
    this.snapshot(peer)
    this.notify(this.status())
  }

  remove(id: string) {
    const peer = this.peers.get(id)
    if (!peer) return
    this.peers.delete(id)
    if (peer.socket) {
      this.send(peer.socket, { type: 'band.revoked' })
      peer.socket.close(4003)
    }
    this.notify(this.status())
  }

  update(position: BandPosition) {
    this.position = position
    this.changed = Date.now()
    if (!this.info) return
    const state = this.state()
    for (const peer of this.peers.values()) {
      if (peer.status !== 'online' || !peer.socket) continue
      const list = peer.modules.includes('setlist')
      if (!list && peer.lastSong !== state.songId) this.snapshot(peer)
      else this.send(peer.socket, { type: 'band.state', ...state, nextSongId: list ? state.nextSongId : null })
    }
  }

  stop() {
    clearInterval(this.timer)
    this.peers.clear()
    this.info = null
    this.songs = []
    this.position = { songId: null, positionSec: 0, playing: false }
    for (const socket of this.server?.clients ?? []) {
      this.send(socket, { type: 'band.ended' })
      socket.close(4004)
    }
    this.server?.close()
    this.http?.close()
    this.server = undefined
    this.http = undefined
    this.notify(null)
  }
}
