import { useState, useEffect } from 'react'
import { Wifi, WifiOff, CheckCircle2, Loader2, Smartphone, MousePointerClick } from 'lucide-react'
import type { LanSessionInfo } from '../types'

interface ConnectionScreenProps {
  sessionInfo: LanSessionInfo | null
  connected: boolean
  authenticated: boolean
  error: string | null
  onRetry: () => void
  onManualConnect: (code: string) => void
}

export function ConnectionScreen({
  sessionInfo,
  connected,
  authenticated,
  error,
  onRetry,
  onManualConnect,
}: ConnectionScreenProps) {
  const [manualCode, setManualCode] = useState('')
  const [showManual, setShowManual] = useState(false)

  // Animate connection status
  const [pulse, setPulse] = useState(false)
  useEffect(() => {
    if (connected && !authenticated) {
      const interval = setInterval(() => setPulse((p) => !p), 1000)
      return () => clearInterval(interval)
    }
  }, [connected, authenticated])

  if (authenticated) return null

  return (
    <div className="lan-connection-screen" role="alert">
      <div className="lan-connection-card">
        {/* Status icon */}
        <div className="lan-status-icon">
          {connected ? (
            <>
              <div className={`lan-pulse-ring ${pulse ? 'active' : ''}`} />
              <Wifi size={48} className="lan-wifi-connected" />
            </>
          ) : (
            <>
              <div className="lan-pulse-ring" />
              <WifiOff size={48} className="lan-wifi-disconnected" />
            </>
          )}
        </div>

        {/* Title & description */}
        <h1 className="lan-connection-title">
          {connected ? 'Enter the code' : 'Connect to session'}
        </h1>
        <p className="lan-connection-desc">
          {connected
            ? 'The host shared a 6-digit code. Enter it below to join.'
            : 'Waiting for connection… Make sure you\'re on the same Wi-Fi.'}
        </p>

        {/* QR Code */}
        {sessionInfo?.qr && (
          <div className="lan-qr-container">
            <img
              src={sessionInfo.qr}
              alt="Scan to join session"
              className="lan-qr-code"
              width={200}
              height={200}
            />
            <p className="lan-qr-hint">
              <Smartphone size={16} /> Scan with your camera app
            </p>
          </div>
        )}

        {/* Connection code */}
        {sessionInfo?.code && (
          <div className="lan-code-display">
            <span className="lan-code-label">Session code</span>
            <code className="lan-code">{sessionInfo.code}</code>
            <p className="lan-code-hint">Valid for this session only</p>
          </div>
        )}

        {/* Manual entry fallback */}
        <button
          type="button"
          className="lan-manual-toggle"
          onClick={() => setShowManual(!showManual)}
        >
          {showManual ? (
            <>
              <MousePointerClick size={16} /> Enter code manually
            </>
          ) : (
            <>
              <MousePointerClick size={16} /> Can't scan? Enter code manually
            </>
          )}
        </button>

        {showManual && (
          <form
            className="lan-manual-form"
            onSubmit={(e) => {
              e.preventDefault()
              if (manualCode.length === 6) onManualConnect(manualCode)
            }}
          >
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value.toUpperCase().replace(/[^0-9]/g, ''))}
              maxLength={6}
              placeholder="000000"
              pattern="[0-9]{6}"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              className="lan-code-input"
              aria-label="6-digit session code"
            />
            <button type="submit" disabled={manualCode.length !== 6} className="lan-btn-primary">
              Join Session
            </button>
          </form>
        )}

        {/* Error */}
        {error && (
          <div className="lan-error" role="alert">
            <WifiOff size={18} />
            <span>{error}</span>
            <button type="button" onClick={onRetry} className="lan-retry-btn">
              Retry
            </button>
          </div>
        )}

        {/* Loading state */}
        {connected && !authenticated && (
          <div className="lan-connecting">
            <Loader2 size={24} className="lan-spinner" />
            <span>Verifying code…</span>
          </div>
        )}

        {/* Success state */}
        {authenticated && (
          <div className="lan-success">
            <CheckCircle2 size={48} className="lan-success-icon" />
            <span>Connected! Loading session…</span>
          </div>
        )}
      </div>
    </div>
  )
}