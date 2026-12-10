import { useEffect, useRef, useState, useCallback } from 'react'
import { LAN_PROTOCOL_VERSION } from '@shared/lan-protocol'
import type { LanControlAction, LanMessage, ClientState, ChatMessage } from '../types'

const RECONNECT_DELAY = 3000
const PING_INTERVAL = 15000

export function useLanConnection(serverUrl: string, code: string, userName: string) {
  const wsRef = useRef<WebSocket | null>(null)
  const reconnectTimeoutRef = useRef<number | undefined>(undefined)
  const pingIntervalRef = useRef<number | undefined>(undefined)

  const [state, setState] = useState<ClientState>({
    connected: false,
    authenticated: false,
    sessionInfo: null,
    playlist: [],
    currentIndex: 0,
    position: 0,
    duration: 0,
    playing: false,
    mode: 'live',
    requests: [],
    clientName: '',
    serverTimeOffset: 0,
    hostName: '',
    clients: [],
    chatMessages: [],
    error: null,
  })

  const connect = useCallback(() => {
    if (wsRef.current) return

    try {
      const ws = new WebSocket(serverUrl.replace(/^http/, 'ws'))
      wsRef.current = ws

      ws.onopen = () => {
        setState((s) => ({ ...s, connected: true, error: null }))
        ws.send(
          JSON.stringify({
            type: 'hello',
            version: LAN_PROTOCOL_VERSION,
            role: 'client',
            code,
            name: userName,
          }),
        )
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as LanMessage
          handleMessage(msg)
        } catch (e) {
          console.warn('[LAN Client] Invalid message', e)
        }
      }

      ws.onclose = (event) => {
        // Si el socket ya no es el actual (desconexión manual o cambio de
        // código) no hay que reconectar: evita conexiones fantasma.
        if (wsRef.current !== ws) return
        wsRef.current = null
        setState((s) => ({ ...s, connected: false, authenticated: false }))
        // Código incorrecto / host duplicado: no tiene sentido reconectar en loop.
        if (event.code === 4001 || event.code === 4003) return
        scheduleReconnect()
      }

      ws.onerror = (e) => {
        console.error('[LAN Client] WS error', e)
        setState((s) => ({ ...s, error: 'Connection error' }))
      }
    } catch (e) {
      console.error('[LAN Client] Connect failed', e)
      scheduleReconnect()
    }
  }, [serverUrl, code])

  const scheduleReconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) return
    reconnectTimeoutRef.current = window.setTimeout(() => {
      reconnectTimeoutRef.current = undefined
      connect()
    }, RECONNECT_DELAY) as unknown as number | undefined
  }, [connect])

  const handleMessage = useCallback((msg: LanMessage) => {
    setState((s) => {
      switch (msg.type) {
        case 'welcome': {
          const currentSong = msg.playlist[msg.currentIndex]
          const serverTimeOffset = msg.serverTime ? Date.now() - msg.serverTime : s.serverTimeOffset
          return {
            ...s,
            authenticated: true,
            sessionInfo: {
              sessionId: msg.sessionId,
              hostName: msg.hostName,
              playlist: msg.playlist.length,
              clients: 0,
              url: '',
              code: '',
              qr: '',
            },
            playlist: msg.playlist,
            currentIndex: msg.currentIndex,
            position: msg.position ?? 0,
            duration: msg.duration || currentSong?.duration || 0,
            playing: msg.playing ?? false,
            mode: msg.mode ?? 'live',
            requests: msg.requests ?? [],
            clientName: msg.clientName ?? userName,
            serverTimeOffset,
            hostName: msg.hostName,
            clients: [],
            error: null,
          }
        }
        case 'state': {
          const currentSong = s.playlist[msg.index]
          const serverTimeOffset = s.serverTimeOffset || (msg.serverTime ? Date.now() - msg.serverTime : 0)
          // Compensa el tiempo transcurrido desde que el host envió su posición.
          const elapsedMs =
            msg.playing && serverTimeOffset > 0
              ? Math.max(0, Date.now() - serverTimeOffset - msg.serverTime)
              : 0
          const position = msg.position + elapsedMs / 1000
          const duration = msg.duration || currentSong?.duration || 0

          return {
            ...s,
            currentIndex: msg.index,
            position: duration > 0 ? Math.min(position, duration) : position,
            duration,
            playing: msg.playing,
            serverTimeOffset,
          }
        }
        case 'playlist': {
          const currentSong = msg.songs[msg.currentIndex]
          const changed = s.playlist[s.currentIndex]?.id !== currentSong?.id
          return {
            ...s,
            playlist: msg.songs,
            currentIndex: msg.currentIndex,
            position: changed ? 0 : s.position,
            duration: currentSong?.duration || 0,
          }
        }
        case 'control': {
          return s
        }
        case 'session-mode': {
          return { ...s, mode: msg.mode }
        }
        case 'requests': {
          return { ...s, requests: msg.requests }
        }
        case 'chat': {
          const chatMsg: ChatMessage = {
            id: `${msg.time}-${msg.user}`,
            songId: msg.songId,
            user: msg.user,
            text: msg.text,
            time: msg.time,
            own: false,
          }
          return { ...s, chatMessages: [...s.chatMessages, chatMsg] }
        }
        case 'client-joined':
          return { ...s, clients: [...s.clients, msg.name] }
        case 'client-left':
          return { ...s, clients: s.clients.filter((c) => c !== msg.name) }
        case 'error':
          return { ...s, error: msg.message }
        case 'pong':
          return s
        default:
          return s
      }
    })
  }, [])

  const send = useCallback((msg: LanMessage) => {
    const ws = wsRef.current
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg))
    }
  }, [])

  const sendControl = useCallback(
    (
      action: LanControlAction,
      payload?: { position?: number; index?: number; songId?: number | null },
    ) => {
      send({
        type: 'control',
        action,
        position: payload?.position,
        index: payload?.index,
        songId: payload?.songId,
        serverTime: Date.now() - state.serverTimeOffset,
      })
    },
    [send, state.serverTimeOffset],
  )

  const sendRequest = useCallback(
    (songId: number) => {
      send({ type: 'request', songId })
    },
    [send],
  )

  const sendVote = useCallback(
    (requestId: string) => {
      send({ type: 'vote', requestId })
    },
    [send],
  )

  const sendChat = useCallback(
    (songId: number, text: string) => {
      send({ type: 'chat', songId, user: userName, text, time: Date.now() })
      // Optimistic update
      setState((s) => ({
        ...s,
        chatMessages: [
          ...s.chatMessages,
          {
            id: `${Date.now()}-${userName}`,
            songId,
            user: userName,
            text,
            time: Date.now(),
            own: true,
          },
        ],
      }))
    },
    [send, userName],
  )

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current)
      reconnectTimeoutRef.current = undefined
    }
    if (pingIntervalRef.current) {
      clearInterval(pingIntervalRef.current)
      pingIntervalRef.current = undefined
    }
    wsRef.current?.close()
    wsRef.current = null
    setState((s) => ({ ...s, connected: false, authenticated: false }))
  }, [])

  // Ping interval
  useEffect(() => {
    if (!state.connected) return
    pingIntervalRef.current = window.setInterval(() => {
      send({ type: 'ping' })
    }, PING_INTERVAL) as unknown as number | undefined
    return () => {
      if (pingIntervalRef.current) clearInterval(pingIntervalRef.current)
    }
  }, [state.connected, send])

  // Auto-connect cuando ya hay código (el QR lo incluye). Si no hay código,
  // esperamos a que ConnectionScreen lo reciba manualmente.
  useEffect(() => {
    if (!code) return
    connect()
    return () => disconnect()
  }, [code, connect, disconnect])

  return { state, sendControl, sendRequest, sendVote, sendChat, connect, disconnect }
}
