import { useEffect, useRef, useState, useCallback } from 'react'
import type { LanMessage, ClientState, ChatMessage } from '../types'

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
    serverTimeOffset: 0,
    hostName: '',
    clients: [],
    chatMessages: [],
    error: null,
  })

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    try {
      const ws = new WebSocket(serverUrl.replace(/^http/, 'ws'))
      wsRef.current = ws

      ws.onopen = () => {
        setState((s) => ({ ...s, connected: true, error: null }))
        ws.send(JSON.stringify({ type: 'hello', version: 1, role: 'client', code }))
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as LanMessage
          handleMessage(msg)
        } catch (e) {
          console.warn('[LAN Client] Invalid message', e)
        }
      }

      ws.onclose = () => {
        setState((s) => ({ ...s, connected: false, authenticated: false }))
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
            position: msg.serverTime ? 0 : 0,
            duration: currentSong?.duration ?? 0,
            playing: false,
            serverTimeOffset: msg.serverTime ? Date.now() - msg.serverTime : 0,
            hostName: msg.hostName,
            clients: [],
            error: null,
          }
        }
        case 'state': {
          const currentSong = s.playlist[msg.index]
          return {
            ...s,
            currentIndex: msg.index,
            position: msg.position,
            duration: currentSong?.duration ?? 0,
            playing: msg.playing,
            serverTimeOffset: msg.serverTime ? Date.now() - msg.serverTime : s.serverTimeOffset,
          }
        }
        case 'playlist': {
          const currentSong = msg.songs[msg.currentIndex]
          return {
            ...s,
            playlist: msg.songs,
            currentIndex: msg.currentIndex,
            position: 0,
            duration: currentSong?.duration ?? 0,
            playing: false,
          }
        }
        case 'control': {
          // Host echoes control back as state, but we can show immediate feedback
          return s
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
    (action: 'play' | 'pause' | 'seek' | 'next' | 'prev', position?: number) => {
      send({
        type: 'control',
        action,
        position,
        serverTime: Date.now() - state.serverTimeOffset,
      })
    },
    [send, state.serverTimeOffset]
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
    [send, userName]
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

  // Auto-connect
  useEffect(() => {
    connect()
    return () => disconnect()
  }, [connect, disconnect])

  return { state, sendControl, sendChat, connect, disconnect }
}