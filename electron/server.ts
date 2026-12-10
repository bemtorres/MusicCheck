import express from 'express'
import { createServer } from 'http'
import type { AddressInfo } from 'node:net'
import { networkInterfaces } from 'node:os'
import { WebSocketServer, WebSocket } from 'ws'
import { Bonjour } from 'bonjour-service'
import QRCode from 'qrcode'
import { app } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
import { getCoversDirectory, getSongFilePath } from './db'
import type { Song } from '../shared/types'
import {
  LAN_PROTOCOL_VERSION,
  type LanHostState,
  type LanMessage,
  type LanRemoteControl,
  type LanRequest,
  type LanSessionMode,
  type LanSessionUpdate,
  type LanSong,
} from '../shared/lan-protocol'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

interface ClientInfo {
  ws: WebSocket
  role: 'host' | 'client'
  name: string
  authenticated: boolean
}

export class LanServer {
  private httpServer = createServer()
  private wsServer = new WebSocketServer({ noServer: true })
  private expressApp = express()
  private clients = new Map<WebSocket, ClientInfo>()
  private hostWs: WebSocket | null = null
  private sessionId = crypto.randomUUID().slice(0, 8)
  private sessionCode = this.createCode()
  private playlist: LanSong[] = []
  private sharedSongs: Song[] = []
  private songMap = new Map<number, Song>()
  private currentIndex = 0
  private playing = false
  private position = 0
  private mode: LanSessionMode = 'live'
  private requests: LanRequest[] = []
  private requestSeq = 0
  private serverStart = Date.now()
  private bonjourInstance: InstanceType<typeof Bonjour> | null = null
  private qrDataUrl = ''
  private port = 8080
  private closing: Promise<void> | null = null
  private hostControlHandler: ((control: LanRemoteControl) => void) | null = null
  private sessionUpdateHandler: ((update: LanSessionUpdate) => void) | null = null

  constructor() {
    this.setupExpress()
    this.setupWs()
    this.httpServer.on('upgrade', (req, socket, head) => {
      this.wsServer.handleUpgrade(req, socket, head, (ws) => {
        this.wsServer.emit('connection', ws, req)
      })
    })
  }

  /** La app de escritorio (host) recibe aquí los controles de los clientes. */
  setHostControlHandler(handler: (control: LanRemoteControl) => void): void {
    this.hostControlHandler = handler
  }

  /** La app de escritorio recibe cambios de modo/pedidos en tiempo real. */
  setSessionUpdateHandler(handler: (update: LanSessionUpdate) => void): void {
    this.sessionUpdateHandler = handler
  }

  hasPlaylist(): boolean {
    return this.playlist.length > 0
  }

  private createCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString()
  }

  private setupExpress(): void {
    this.expressApp.use(express.json())
    this.expressApp.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*')
      res.header('Access-Control-Allow-Methods', 'GET,HEAD,OPTIONS')
      res.header('Access-Control-Allow-Headers', 'Range, Content-Type')
      res.header('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges')
      if (req.method === 'OPTIONS') return res.sendStatus(204)
      next()
    })

    // Health / info
    this.expressApp.get('/lan/info', (_, res) => {
      res.json({
        version: LAN_PROTOCOL_VERSION,
        sessionId: this.sessionId,
        code: this.sessionCode,
        host: app.getName(),
        playlist: this.playlist,
        currentIndex: this.currentIndex,
        playing: this.playing,
        position: this.position,
        clients: this.clients.size,
        mode: this.mode,
        requests: this.requests,
      })
    })

    // Audio streaming con Range support
    this.expressApp.get('/lan/audio/:id', (req, res) => {
      const songId = Number(req.params.id)
      const song = this.findSongById(songId)
      if (!song) return res.sendStatus(404)

      const filePath = getSongFilePath(songId)
      if (!filePath) return res.sendStatus(404)

      try {
        const stat = fs.statSync(filePath)
        const range = req.headers.range

        if (range) {
          const [startStr, endStr] = range.replace('bytes=', '').split('-')
          let start = Number(startStr)
          let end = endStr ? Number(endStr) : stat.size - 1

          // Rango sufijo: bytes=-500
          if (!startStr) {
            const suffix = Number(endStr)
            if (!Number.isFinite(suffix) || suffix <= 0) {
              return res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }).end()
            }
            start = Math.max(0, stat.size - suffix)
            end = stat.size - 1
          }

          if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= stat.size) {
            return res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }).end()
          }

          end = Math.min(end, stat.size - 1)
          if (start > end) {
            return res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }).end()
          }

          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': end - start + 1,
            'Content-Type': this.mimeFromExt(path.extname(filePath)),
            'Cache-Control': 'no-store',
          })
          fs.createReadStream(filePath, { start, end }).pipe(res)
        } else {
          res.writeHead(200, {
            'Content-Length': stat.size,
            'Content-Type': this.mimeFromExt(path.extname(filePath)),
            'Accept-Ranges': 'bytes',
            'Cache-Control': 'no-store',
          })
          fs.createReadStream(filePath).pipe(res)
        }
      } catch {
        res.sendStatus(500)
      }
    })

    // Carátulas cacheadas
    this.expressApp.get('/lan/cover/:id', (req, res) => {
      const song = this.findSongById(Number(req.params.id))
      if (!song?.cover_path) return res.sendStatus(404)

      const filePath = path.join(getCoversDirectory(), path.basename(song.cover_path))
      res.sendFile(filePath, { headers: { 'Cache-Control': 'public, max-age=86400' } }, (error) => {
        if (error && !res.headersSent) res.sendStatus(404)
      })
    })

    // Sirve el cliente PWA (build estático). El build genera dist-client/index.html
    // y dist-client/assets/*. Lo montamos completo bajo /lan/client.
    // En dev: project-root/dist-client | En prod: resources/dist-client
    const isDev = !app.isPackaged
    const clientDist = isDev
      ? path.join(__dirname, '..', 'dist-client')
      : path.join(process.resourcesPath, 'dist-client')

    this.expressApp.use('/lan/client', express.static(clientDist, { index: 'index.html' }))
    // SPA fallback para rutas del cliente
    this.expressApp.use('/lan/client', (req, res, next) => {
      if (req.method === 'GET' && !req.path.includes('.')) {
        res.sendFile(path.join(clientDist, 'index.html'))
      } else {
        next()
      }
    })

    this.httpServer.on('request', (req, res) => this.expressApp(req, res))
  }

  private mimeFromExt(ext: string): string {
    const map: Record<string, string> = {
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.flac': 'audio/flac',
      '.m4a': 'audio/mp4',
      '.ogg': 'audio/ogg',
      '.aac': 'audio/aac',
    }
    return map[ext.toLowerCase()] || 'application/octet-stream'
  }

  private setupWs(): void {
    this.wsServer.on('connection', (ws, req) => {
      const clientIp = req.socket.remoteAddress
      console.log('[LAN] WS connection from', clientIp)

      ws.on('message', (raw) => {
        try {
          const msg = JSON.parse(raw.toString()) as LanMessage
          this.handleMessage(ws, msg)
        } catch (e) {
          console.warn('[LAN] Invalid message', e)
        }
      })

      ws.on('close', () => this.onClientDisconnect(ws))
      ws.on('error', (e) => console.error('[LAN] WS error', e))

      // Enviar hello esperado
      this.send(ws, { type: 'hello', version: LAN_PROTOCOL_VERSION, role: 'host' })
    })
  }

  private handleMessage(ws: WebSocket, msg: LanMessage): void {
    const client = this.clients.get(ws)
    switch (msg.type) {
      case 'hello': {
        if (msg.role === 'host') {
          // Solo un host permitido
          if (this.hostWs) {
            ws.close(4003, 'Host already exists')
            return
          }
          this.hostWs = ws
          this.clients.set(ws, { ws, role: 'host', name: 'Host', authenticated: true })
          this.sendWelcome(ws, 'Host')
        } else {
          // Cliente: requiere código
          if (msg.code !== this.sessionCode) {
            this.send(ws, { type: 'error', message: 'Código incorrecto' })
            ws.close(4001, 'Invalid code')
            return
          }
          const name = this.uniqueClientName(this.sanitizeClientName(msg.name))
          this.clients.set(ws, { ws, role: 'client', name, authenticated: true })
          this.sendWelcome(ws, name)
          this.broadcast({ type: 'client-joined', name }, ws)
        }
        break
      }
      case 'control': {
        if (!client?.authenticated) return

        // En modo solicitudes el host conserva el control de reproducción.
        if (client.role !== 'host' && this.mode === 'requests') {
          this.send(ws, {
            type: 'error',
            message: 'El host está en modo solicitudes: pedí un tema en la lista.',
          })
          break
        }

        const control: LanRemoteControl = {
          action: msg.action,
          position: msg.position,
          index: msg.index,
          songId: msg.songId,
          from: client.name,
        }

        if (client.role === 'host') {
          this.applyControl(msg)
          this.broadcastState()
          break
        }

        // Reenviar al host (app de escritorio) y actualizar el estado de forma
        // optimista para que el resto de clientes responda al instante.
        this.hostControlHandler?.(control)
        this.applyControl(msg)
        this.broadcastState()
        break
      }
      case 'request': {
        if (!client?.authenticated) return
        if (this.mode !== 'requests') {
          this.send(ws, {
            type: 'error',
            message: 'El host está en modo en vivo. Esperá a que active las solicitudes.',
          })
          break
        }
        this.addRequest(client.name, msg.songId)
        break
      }
      case 'vote': {
        if (!client?.authenticated || this.mode !== 'requests') return
        this.voteRequest(client.name, msg.requestId)
        break
      }
      case 'chat': {
        if (!client?.authenticated) return
        this.broadcast(msg, ws)
        break
      }
      case 'ping':
        this.send(ws, { type: 'pong' })
        break
    }
  }

  private sanitizeClientName(raw: string | undefined): string {
    if (typeof raw !== 'string') return ''
    return raw.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 32)
  }

  private uniqueClientName(raw: string): string {
    const base = raw || `Invitado ${this.clients.size + 1}`
    const used = new Set([...this.clients.values()].map((info) => info.name))
    if (!used.has(base)) return base

    let suffix = 2
    while (used.has(`${base} (${suffix})`)) suffix += 1
    return `${base} (${suffix})`
  }

  private applyControl(msg: Extract<LanMessage, { type: 'control' }>): void {
    switch (msg.action) {
      case 'play':
        this.playing = true
        break
      case 'pause':
        this.playing = false
        break
      case 'seek':
        if (typeof msg.position === 'number' && Number.isFinite(msg.position)) {
          this.position = Math.max(0, msg.position)
        }
        break
      case 'next':
        if (this.playlist.length === 0) break
        this.currentIndex = (this.currentIndex + 1) % this.playlist.length
        this.position = 0
        this.playing = true
        break
      case 'prev':
        if (this.playlist.length === 0) break
        this.currentIndex = (this.currentIndex - 1 + this.playlist.length) % this.playlist.length
        this.position = 0
        this.playing = true
        break
      case 'select': {
        const index =
          typeof msg.index === 'number'
            ? msg.index
            : typeof msg.songId === 'number'
              ? this.playlist.findIndex((song) => song.id === msg.songId)
              : -1
        if (index < 0 || index >= this.playlist.length) break
        this.currentIndex = index
        this.position = 0
        this.playing = true
        break
      }
    }
  }

  /** Cambia el modo de la sesión y lo comunica a invitados y host. */
  setMode(mode: LanSessionMode): void {
    if (mode !== 'live' && mode !== 'requests') return
    if (this.mode === mode) return
    this.mode = mode
    this.broadcast({ type: 'session-mode', mode })
    this.notifySessionUpdate()
  }

  /** Aprueba (reproduce ahora) o rechaza un pedido de la cola colaborativa. */
  resolveRequest(requestId: string, action: 'play' | 'reject'): void {
    const index = this.requests.findIndex((request) => request.id === requestId)
    if (index === -1) return

    const [request] = this.requests.splice(index, 1)

    if (action === 'play') {
      const songIndex = this.playlist.findIndex((song) => song.id === request.songId)
      if (songIndex >= 0) {
        this.currentIndex = songIndex
        this.position = 0
        this.playing = true
        this.hostControlHandler?.({
          action: 'select',
          index: songIndex,
          songId: request.songId,
          from: 'request',
        })
        this.broadcastState()
      }
    }

    this.broadcastRequests()
  }

  private addRequest(clientName: string, songId: number): void {
    const song = this.playlist.find((candidate) => candidate.id === songId)
    if (!song) return

    const existing = this.requests.find((request) => request.songId === songId)
    if (existing) {
      if (!existing.voters.includes(clientName)) {
        existing.voters.push(clientName)
        this.broadcastRequests()
      }
      return
    }

    if (this.requests.length >= 50) return

    const request: LanRequest = {
      id: `req-${++this.requestSeq}`,
      songId,
      title: song.title,
      artist: song.artist,
      requestedBy: clientName,
      voters: [clientName],
      createdAt: Date.now(),
    }
    this.requests.push(request)
    this.broadcastRequests()
  }

  private voteRequest(clientName: string, requestId: string): void {
    const request = this.requests.find((candidate) => candidate.id === requestId)
    if (!request || request.voters.includes(clientName)) return
    request.voters.push(clientName)
    this.broadcastRequests()
  }

  private broadcastRequests(): void {
    this.broadcast({ type: 'requests', requests: this.requests })
    this.notifySessionUpdate()
  }

  private notifySessionUpdate(): void {
    this.sessionUpdateHandler?.({ mode: this.mode, requests: this.requests })
  }

  private removeRequestsForSong(songId: number | null): void {
    if (songId === null) return
    const before = this.requests.length
    this.requests = this.requests.filter((request) => request.songId !== songId)
    if (this.requests.length !== before) this.broadcastRequests()
  }

  /** El host informa su estado real de reproducción; se difunde a los clientes. */
  updatePlaybackState(state: LanHostState): void {
    if (
      typeof state.position === 'number' &&
      Number.isFinite(state.position) &&
      state.position >= 0
    ) {
      this.position = state.position
    }

    this.playing = state.playing === true

    const bySongId =
      typeof state.songId === 'number'
        ? this.playlist.findIndex((song) => song.id === state.songId)
        : -1

    if (bySongId >= 0) {
      this.currentIndex = bySongId
    } else if (
      typeof state.index === 'number' &&
      Number.isInteger(state.index) &&
      state.index >= 0 &&
      state.index < this.playlist.length
    ) {
      this.currentIndex = state.index
    }

    // Si el tema ya está sonando, su pedido deja de tener sentido.
    this.removeRequestsForSong(this.playlist[this.currentIndex]?.id ?? null)
    this.broadcastState()
  }

  private currentDuration(): number {
    return this.playlist[this.currentIndex]?.duration ?? 0
  }

  private sendWelcome(ws: WebSocket, clientName: string): void {
    this.send(ws, {
      type: 'welcome',
      sessionId: this.sessionId,
      hostName: app.getName(),
      playlist: this.playlist,
      currentIndex: this.currentIndex,
      position: this.position,
      playing: this.playing,
      duration: this.currentDuration(),
      serverTime: Date.now() - this.serverStart,
      mode: this.mode,
      requests: this.requests,
      clientName,
    })
  }

  private broadcastState(): void {
    this.broadcast({
      type: 'state',
      position: this.position,
      playing: this.playing,
      index: this.currentIndex,
      duration: this.currentDuration(),
      serverTime: Date.now() - this.serverStart,
    })
  }

  private broadcast(msg: LanMessage, exclude?: WebSocket): void {
    const data = JSON.stringify(msg)
    for (const [ws, info] of this.clients) {
      if (ws !== exclude && ws.readyState === WebSocket.OPEN && info.authenticated) {
        ws.send(data)
      }
    }
  }

  private send(ws: WebSocket, msg: LanMessage): void {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
  }

  private onClientDisconnect(ws: WebSocket): void {
    const info = this.clients.get(ws)
    if (info) {
      console.log('[LAN] Client disconnected:', info.name)
      this.clients.delete(ws)
      if (ws === this.hostWs) this.hostWs = null
      this.broadcast({ type: 'client-left', name: info.name })
    }
  }

  private findSongById(id: number): Song | undefined {
    return this.songMap.get(id)
  }

  /** Construye/actualiza la playlist desde la biblioteca actual. */
  refreshPlaylist(songs: Song[]): void {
    this.sharedSongs = songs
    const currentSong = this.playlist[this.currentIndex]
    const baseUrl = this.buildUrl().replace(/\/lan\/client\/.*$/, '')

    this.songMap.clear()
    const next = songs.map((song) => {
      this.songMap.set(song.id, song)
      return {
        id: song.id,
        title: song.title,
        artist: song.artist_name,
        duration: song.duration_sec,
        coverUrl: song.cover_path ? `${baseUrl}/lan/cover/${song.id}` : undefined,
        audioUrl: `${baseUrl}/lan/audio/${song.id}`,
        lyrics: song.lyrics.trim() ? song.lyrics : undefined,
      }
    })

    const unchanged =
      next.length === this.playlist.length &&
      next.every(
        (song, index) =>
          song.id === this.playlist[index]?.id &&
          song.audioUrl === this.playlist[index]?.audioUrl &&
          song.lyrics === this.playlist[index]?.lyrics,
      )
    if (unchanged) return

    this.playlist = next

    const preservedIndex = currentSong
      ? this.playlist.findIndex((song) => song.id === currentSong.id)
      : -1

    if (preservedIndex >= 0) {
      this.currentIndex = preservedIndex
    } else {
      this.currentIndex = 0
      this.position = 0
      this.playing = false
    }

    this.broadcast({ type: 'playlist', songs: this.playlist, currentIndex: this.currentIndex })
    this.broadcastState()

    // Pedidos de canciones que ya no están en la cola: descartarlos.
    const beforeRequests = this.requests.length
    this.requests = this.requests.filter((request) =>
      this.playlist.some((song) => song.id === request.songId),
    )
    if (this.requests.length !== beforeRequests) this.broadcastRequests()
  }

  /** IP de la red local, priorizando Wi-Fi/Ethernet sobre adaptadores virtuales. */
  private getLanIp(): string {
    const candidates: { address: string; score: number }[] = []

    for (const [name, entries] of Object.entries(networkInterfaces())) {
      for (const net of entries ?? []) {
        const isIpv4 = net.family === 'IPv4' || String(net.family) === '4'
        if (!isIpv4 || net.internal) continue
        if (net.address.startsWith('169.254.')) continue

        let score = 0
        if (net.address.startsWith('192.168.')) score += 40
        else if (net.address.startsWith('10.')) score += 35
        else if (/^172\.(1[6-9]|2\d|3[01])\./.test(net.address)) score += 30

        if (/wi-?fi|wlan|ethernet|eth\d|en\d/i.test(name)) score += 6
        if (/virtual|vmware|vbox|hyper-v|vethernet|docker|wsl|tailscale|zerotier|loopback/i.test(name)) {
          score -= 50
        }

        candidates.push({ address: net.address, score })
      }
    }

    candidates.sort((a, b) => b.score - a.score)
    return candidates[0]?.address ?? '127.0.0.1'
  }

  private buildUrl(): string {
    return `http://${this.getLanIp()}:${this.port}/lan/client/?code=${this.sessionCode}`
  }

  private listen(port: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const onError = (error: NodeJS.ErrnoException) => {
        this.httpServer.off('listening', onListening)
        reject(error)
      }
      const onListening = () => {
        this.httpServer.off('error', onError)
        resolve()
      }
      this.httpServer.once('error', onError)
      this.httpServer.once('listening', onListening)
      this.httpServer.listen(port, '0.0.0.0')
    })
  }

  /** Inicia servidor + mDNS + QR */
  async start(): Promise<{ port: number; code: string; url: string }> {
    if (this.httpServer.listening) {
      return { port: this.port, code: this.sessionCode, url: this.buildUrl() }
    }

    // Si se acaba de detener, esperar a que el socket anterior se libere.
    if (this.closing) {
      await this.closing
      this.closing = null
    }

    this.sessionId = crypto.randomUUID().slice(0, 8)
    this.sessionCode = this.createCode()
    this.serverStart = Date.now()
    this.port = 8080
    this.requests = []
    this.requestSeq = 0

    try {
      await this.listen(this.port)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === 'EADDRINUSE') {
        // 8080 ocupado: usamos un puerto libre y la URL/QR se generan con el real.
        try {
          await this.listen(0)
        } catch {
          throw new Error('No se pudo iniciar el servidor LAN (puerto ocupado)')
        }
      } else {
        throw new Error(`No se pudo iniciar el servidor LAN: ${(error as Error).message}`)
      }
    }

    const address = this.httpServer.address() as AddressInfo | null
    if (address && typeof address === 'object') this.port = address.port

    // Si el puerto cambió (8080 ocupado) hay que regenerar las URLs de audio.
    this.refreshPlaylist(this.sharedSongs)

    const url = this.buildUrl()
    this.qrDataUrl = await QRCode.toDataURL(url, { margin: 1, width: 320 })

    try {
      this.bonjourInstance?.destroy()
      this.bonjourInstance = new Bonjour()
      this.bonjourInstance.publish({
        name: `MusicCheck-${this.sessionId}`,
        type: 'musiccheck',
        port: this.port,
        txt: {
          sessionId: this.sessionId,
          code: this.sessionCode,
          version: LAN_PROTOCOL_VERSION.toString(),
        },
      })
    } catch (error) {
      // mDNS es opcional; la URL directa/QR siguen funcionando.
      console.warn('[LAN] mDNS unavailable:', error)
    }

    console.log(`[LAN] Server running at ${url} (code: ${this.sessionCode})`)
    this.notifySessionUpdate()
    return { port: this.port, code: this.sessionCode, url }
  }

  async stop(): Promise<void> {
    this.bonjourInstance?.unpublishAll(() => {})
    this.bonjourInstance?.destroy()
    this.bonjourInstance = null

    for (const ws of this.clients.keys()) {
      try {
        ws.close()
      } catch {
        // ignorar
      }
    }
    this.clients.clear()
    this.hostWs = null

    this.playing = false
    this.position = 0
    this.requests = []
    this.requestSeq = 0
    this.notifySessionUpdate()

    if (this.httpServer.listening) {
      const closed = new Promise<void>((resolve) => {
        this.httpServer.close(() => resolve())
      })
      // Cortar conexiones keep-alive/streams para que el puerto se libere ya.
      const server = this.httpServer as typeof this.httpServer & {
        closeAllConnections?: () => void
      }
      server.closeAllConnections?.()
      this.closing = closed
      await closed
      this.closing = null
    }
  }

  getSessionInfo() {
    return {
      active: this.httpServer.listening,
      sessionId: this.sessionId,
      code: this.sessionCode,
      url: this.buildUrl(),
      qr: this.qrDataUrl,
      clients: this.clients.size,
      playlist: this.playlist.length,
      mode: this.mode,
      requests: this.requests,
    }
  }
}

// Singleton
let lanServer: LanServer | null = null

export function createLanServer(): LanServer {
  if (lanServer) return lanServer
  lanServer = new LanServer()
  return lanServer
}

export function getLanServer(): LanServer | null {
  return lanServer
}
