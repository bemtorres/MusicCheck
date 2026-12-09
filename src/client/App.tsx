import { useState, useEffect, useCallback } from 'react'
import { useLanConnection } from './hooks/useLanConnection'
import { Player } from './components/Player'
import { Playlist } from './components/Playlist'
import { Chat } from './components/Chat'
import { ConnectionScreen } from './components/ConnectionScreen'
import type { LanSessionInfo } from './types'
import './styles.css'

function App() {
  // Get session info from URL params or localStorage
  const urlParams = new URLSearchParams(window.location.search)
  const serverUrl = urlParams.get('server') ?? `${window.location.origin}`.replace(/:?\d+$/, ':8080')
  const code = urlParams.get('code') ?? ''
  const userName = urlParams.get('user') ?? `Guest ${Math.random().toString(36).slice(2, 6)}`

  const [sessionInfo, setSessionInfo] = useState<LanSessionInfo | null>(null)
  const [showChat, setShowChat] = useState(false)

  const {
    state,
    sendControl,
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
          setSessionInfo(info)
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

  const handlePositionChange = useCallback((pos: number) => {
    // Throttle position updates to host
    if (window.lanPositionThrottle) return
    window.lanPositionThrottle = true
    sendControl('seek', pos)
    setTimeout(() => { window.lanPositionThrottle = false }, 200)
  }, [sendControl])

  const handlePlayPause = useCallback(() => {
    sendControl(state.playing ? 'pause' : 'play')
  }, [sendControl, state.playing])

  const handleNext = useCallback(() => sendControl('next'), [sendControl])
  const handlePrev = useCallback(() => sendControl('prev'), [sendControl])
  const handleSelect = useCallback((_index: number) => {
    sendControl('seek', 0)
    // The host will handle the index change via control
    // We'll get a state update with new currentIndex
  }, [sendControl])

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
          <button className="lan-header-btn" onClick={() => setShowChat(!showChat)} aria-label="Toggle chat">
            💬 {state.chatMessages.filter((m) => m.songId === currentSong?.id).length}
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
              onPositionChange={handlePositionChange}
              onEnded={handleNext}
              onPlayPause={handlePlayPause}
              onNext={handleNext}
              onPrev={handlePrev}
            />
          )}
        </div>

        <div className="lan-playlist-section">
          <Playlist
            songs={state.playlist}
            currentIndex={state.currentIndex}
            playing={state.playing}
            position={state.position}
            duration={state.duration}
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