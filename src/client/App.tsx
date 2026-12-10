import { useState, useEffect, useCallback } from 'react'
import { useLanConnection } from './hooks/useLanConnection'
import { Player } from './components/Player'
import { Playlist } from './components/Playlist'
import { Requests } from './components/Requests'
import { Lyrics } from './components/Lyrics'
import { Chat } from './components/Chat'
import { ConnectionScreen } from './components/ConnectionScreen'
import type { LanSessionInfo } from './types'
import './styles.css'

function App() {
  // El cliente se sirve desde el mismo servidor LAN, así que el origen ya es
  // el servidor correcto (aunque 8080 esté ocupado y se use otro puerto).
  const urlParams = new URLSearchParams(window.location.search)
  const serverUrl = urlParams.get('server') ?? window.location.origin
  const codeFromUrl = urlParams.get('code') ?? ''
  const userName = urlParams.get('user') ?? `Guest ${Math.random().toString(36).slice(2, 6)}`

  const [code, setCode] = useState(codeFromUrl)
  const [sessionInfo, setSessionInfo] = useState<LanSessionInfo | null>(null)
  const [showChat, setShowChat] = useState(false)
  const [showLyrics, setShowLyrics] = useState(false)

  const {
    state,
    sendControl,
    sendRequest,
    sendVote,
    sendChat,
    connect,
    disconnect,
  } = useLanConnection(serverUrl, code, userName)

  // Fetch session info on mount
  useEffect(() => {
    const fetchInfo = async () => {
      try {
        const res = await fetch(`${serverUrl}/lan/info`)
        if (res.ok) {
          const info = await res.json()
          setSessionInfo({
            ...info,
            playlist: Array.isArray(info.playlist) ? info.playlist.length : info.playlist,
          })
          // Si no vino el código en el QR/URL, lo tomamos del servidor para
          // conectar automáticamente (es una red local de confianza).
          if (typeof info.code === 'string') setCode((current) => current || info.code)
        }
      } catch (e) {
        console.warn('[LAN Client] Could not fetch session info', e)
      }
    }
    fetchInfo()
  }, [serverUrl])

  // Update session info when we get welcome message
  useEffect(() => {
    if (state.sessionInfo && !sessionInfo) {
      setSessionInfo({
        sessionId: state.sessionInfo.sessionId,
        code,
        url: serverUrl,
        qr: '',
        clients: state.clients.length,
        playlist: state.playlist.length,
      })
    }
  }, [state.sessionInfo, sessionInfo, code, serverUrl])

  const currentSong = state.playlist[state.currentIndex]

  const handleSeek = useCallback((position: number) => {
    // Throttle seek updates to host
    if (window.lanPositionThrottle) return
    window.lanPositionThrottle = true
    sendControl('seek', { position })
    setTimeout(() => { window.lanPositionThrottle = false }, 200)
  }, [sendControl])

  const handlePlayPause = useCallback(() => {
    sendControl(state.playing ? 'pause' : 'play')
  }, [sendControl, state.playing])

  const handleNext = useCallback(() => sendControl('next'), [sendControl])
  const handlePrev = useCallback(() => sendControl('prev'), [sendControl])
  const requestMode = state.mode === 'requests'
  const handleSelect = useCallback(
    (index: number) => {
      const song = state.playlist[index]
      if (!song) return
      // En modo solicitudes, tocar un tema lo pide en vez de cambiar la
      // reproducción: el host decide qué suena.
      if (requestMode) {
        sendRequest(song.id)
        return
      }
      sendControl('select', { index })
    },
    [requestMode, sendControl, sendRequest, state.playlist],
  )

  // El avance al terminar lo decide el host; si el cliente también pidiera
  // "next" se saltaría una canción. Solo esperamos el próximo estado.
  const handleTrackEnded = useCallback(() => undefined, [])

  const handleChatSend = useCallback((text: string) => {
    if (currentSong) sendChat(currentSong.id, text)
  }, [sendChat, currentSong])

  const handleRetry = useCallback(() => {
    disconnect()
    setTimeout(() => connect(), 500)
  }, [connect, disconnect])

  const handleManualConnect = useCallback((manualCode: string) => {
    // Reconnect with new code
    window.location.search = `?server=${encodeURIComponent(serverUrl)}&code=${manualCode}&user=${encodeURIComponent(userName)}`
  }, [serverUrl, userName])

  // If not authenticated, show connection screen
  if (!state.authenticated) {
    return (
      <ConnectionScreen
        sessionInfo={sessionInfo}
        connected={state.connected}
        authenticated={state.authenticated}
        error={state.error}
        onRetry={handleRetry}
        onManualConnect={handleManualConnect}
      />
    )
  }

  return (
    <div className="lan-app">
      <header className="lan-header">
        <div className="lan-header-left">
          <span className="lan-host-name">{state.hostName}</span>
          <span className="lan-session-id">{state.sessionInfo?.sessionId}</span>
        </div>
        <div className="lan-header-right">
          <span className={`lan-mode-pill ${requestMode ? 'requests' : 'live'}`}>
            {requestMode ? 'Solicitudes' : 'En vivo'}
          </span>
          <button
            className="lan-header-btn"
            onClick={() => {
              setShowChat((current) => !current)
              setShowLyrics(false)
            }}
            aria-label="Toggle chat"
          >
            💬 {state.chatMessages.filter((m) => m.songId === currentSong?.id).length}
          </button>
          <button
            className={`lan-header-btn ${showLyrics ? 'active' : ''}`}
            onClick={() => {
              setShowLyrics((current) => !current)
              setShowChat(false)
            }}
            aria-label="Ver letra"
            title="Ver letra"
            aria-pressed={showLyrics}
          >
            🎤
          </button>
          <button className="lan-header-btn" onClick={disconnect} aria-label="Leave session">
            ← Leave
          </button>
        </div>
      </header>

      <main className="lan-main">
        <div className="lan-player-section">
          {currentSong && (
            <Player
              src={currentSong.audioUrl}
              targetPosition={state.position}
              targetPlaying={state.playing}
              duration={state.duration}
              locked={requestMode}
              onSeek={handleSeek}
              onEnded={handleTrackEnded}
              onPlayPause={handlePlayPause}
              onNext={handleNext}
              onPrev={handlePrev}
            />
          )}
        </div>

        <div className="lan-playlist-section">
          {requestMode && (
            <Requests
              requests={state.requests}
              currentUser={state.clientName || userName}
              onVote={sendVote}
            />
          )}
          <Playlist
            songs={state.playlist}
            currentIndex={state.currentIndex}
            playing={state.playing}
            position={state.position}
            duration={state.duration}
            mode={state.mode}
            requests={state.requests}
            onSelect={handleSelect}
            coverUrl={currentSong?.coverUrl}
          />
        </div>
      </main>

      {showChat && currentSong && (
        <aside className="lan-chat-sidebar">
          <Chat
            messages={state.chatMessages}
            currentSongId={currentSong.id}
            onSend={handleChatSend}
          />
        </aside>
      )}

      {showLyrics && currentSong && (
        <aside className="lan-chat-sidebar lan-lyrics-sidebar">
          <Lyrics
            lyrics={currentSong.lyrics}
            position={state.position}
            duration={state.duration || currentSong.duration}
            playing={state.playing}
            canSeek={state.mode === 'live'}
            onSeek={handleSeek}
          />
        </aside>
      )}
    </div>
  )
}

// Global throttle flag
declare global {
  interface Window {
    lanPositionThrottle: boolean
  }
}
window.lanPositionThrottle = false

export default App