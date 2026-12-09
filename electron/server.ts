import express from 'express'
import { createServer } from 'http'
import { WebSocketServer, WebSocket } from 'ws'
import { Bonjour } from 'bonjour-service'
import QRCode from 'qrcode'
import { app } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
import { getSongFilePath } from './db'
import type { Song } from '../shared/types'
import {
  LAN_PROTOCOL_VERSION,
  type LanMessage,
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
  private sessionCode = Math.floor(100000 + Math.random() * 900000).toString()
  private playlist: LanSong[] = []
  private songMap = new Map<number, Song>()
  private currentIndex = 0
  private playing = false
  private position = 0
  private serverStart = Date.now()
  private bonjourInstance: InstanceType<typeof Bonjour> | null = null
  private qrDataUrl = ''
  private port = 8080

  constructor() {
    this.setupExpress()
    this.setupWs()
    this.httpServer.on('upgrade', (req, socket, head) => {
      this.wsServer.handleUpgrade(req, socket, head, (ws) => {
        this.wsServer.emit('connection', ws, req)
      })
    })
  }

  private setupExpress(): void {
    this.expressApp.use(express.json())
    this.expressApp.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*')
      res.header('Access-Control-Allow-Methods', 'GET,HEAD,OPTIONS')
      res.header('Access-Control-Allow-Headers', 'Range, Content-Type')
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
          const start = Number(startStr)
          const end = endStr ? Number(endStr) : stat.size - 1
          if (start >= stat.size || end >= stat.size) {
            return res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }).end()
          }
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': end - start + 1,
            'Content-Type': this.mimeFromExt(path.extname(filePath)),
          })
          fs.createReadStream(filePath, { start, end }).pipe(res)
        } else {
          res.writeHead(200, {
            'Content-Length': stat.size,
            'Content-Type': this.mimeFromExt(path.extname(filePath)),
            'Accept-Ranges': 'bytes',
          })
          fs.createReadStream(filePath).pipe(res)
        }
      } catch {
        res.sendStatus(500)
      }
    })

    // Sirve el cliente PWA (build estático)
    // En dev: project-root/dist-client/src/client | En prod: resources/dist-client/src/client (extraResources)
    const isDev = !app.isPackaged
    const baseClientDist = isDev
      ? path.join(__dirname, '..', 'dist-client')  // dev: dist-electron/.. = project-root
      : path.join(process.resourcesPath, 'dist-client')  // prod: resources/dist-client
    // El build de Vite genera el HTML en src/client/ dentro de dist-client
    const clientDist = path.join(baseClientDist, 'src', 'client')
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
          this.sendWelcome(ws)
        } else {
          // Cliente: requiere código
          if (msg.code !== this.sessionCode) {
            this.send(ws, { type: 'error', message: 'Invalid code' } as any)
            ws.close(4001, 'Invalid code')
            return
          }
          const name = `Client ${this.clients.size + 1}`
          this.clients.set(ws, { ws, role: 'client', name, authenticated: true })
          this.sendWelcome(ws)
          this.broadcast({ type: 'client-joined', name } as any, ws)
        }
        break
      }
      case 'control': {
        if (!client?.authenticated) return
        if (client.role !== 'host') {
          // Reenviar al host para que decida
          if (this.hostWs) this.send(this.hostWs, { ...msg, from: client.name })
          return
        }
        // Host ejecuta y broadcast
        this.applyControl(msg)
        this.broadcastState()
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

  private applyControl(msg: Extract<LanMessage, { type: 'control' }>): void {
    switch (msg.action) {
      case 'play':
        this.playing = true
        break
      case 'pause':
        this.playing = false
        break
      case 'seek':
        if (typeof msg.position === 'number') this.position = msg.position
        break
      case 'next':
        this.currentIndex = (this.currentIndex + 1) % this.playlist.length
        this.position = 0
        break
      case 'prev':
        this.currentIndex = (this.currentIndex - 1 + this.playlist.length) % this.playlist.length
        this.position = 0
        break
    }
  }

  private sendWelcome(ws: WebSocket): void {
    this.send(ws, {
      type: 'welcome',
      sessionId: this.sessionId,
      hostName: app.getName(),
      playlist: this.playlist,
      currentIndex: this.currentIndex,
      serverTime: Date.now() - this.serverStart,
    })
  }

  private broadcastState(): void {
    this.broadcast({
      type: 'state',
      position: this.position,
      playing: this.playing,
      index: this.currentIndex,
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
      this.broadcast({ type: 'client-left', name: info.name } as any)
    }
  }

  private findSongById(id: number): Song | undefined {
    return this.songMap.get(id)
  }

  /** Construye playlist desde la biblioteca actual */
  refreshPlaylist(songs: Song[]): void {
    this.songMap.clear()
    this.playlist = songs.map((s) => {
      this.songMap.set(s.id, s)
      return {
        id: s.id,
        title: s.title,
        artist: s.artist_name,
        duration: s.duration_sec,
        coverUrl: s.cover_path ? `http://${this.getLanIp()}:${this.port}/lan/cover/${s.id}` : undefined,
        audioUrl: `http://${this.getLanIp()}:${this.port}/lan/audio/${s.id}`,
      }
    })
    this.currentIndex = 0
    this.position = 0
    this.playing = false
    this.broadcast({ type: 'playlist', songs: this.playlist, currentIndex: 0 })
  }

  private getLanIp(): string {
    const { networkInterfaces } = require('os')
    const nets = networkInterfaces()
    for (const name of Object.keys(nets)) {
      for (const net of nets[name]!) {
        if (net.family === 'IPv4' && !net.internal) return net.address
      }
    }
    return 'localhost'
  }

  /** Inicia servidor + mDNS + QR */
  async start(): Promise<{ port: number; code: string; url: string }> {
    return new Promise((resolve) => {
      this.httpServer.listen(this.port, '0.0.0.0', async () => {
        const ip = this.getLanIp()
        const url = `http://${ip}:${this.port}/lan/client`
        this.qrDataUrl = await QRCode.toDataURL(url)

        // mDNS announce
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

        console.log(`[LAN] Server running at ${url} (code: ${this.sessionCode})`)
        resolve({ port: this.port, code: this.sessionCode, url })
      })
    })
  }

  stop(): void {
    this.bonjourInstance?.unpublishAll(() => {})
    this.bonjourInstance?.destroy()
    for (const ws of this.clients.keys()) ws.close()
    this.wsServer.close()
    this.httpServer.close()
  }

  getSessionInfo() {
    return {
      sessionId: this.sessionId,
      code: this.sessionCode,
      url: `http://${this.getLanIp()}:${this.port}/lan/client`,
      qr: this.qrDataUrl,
      clients: this.clients.size,
      playlist: this.playlist.length,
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