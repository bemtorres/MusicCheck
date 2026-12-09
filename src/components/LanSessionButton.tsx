import { useState, useEffect, useRef, useCallback } from 'react'
import { Wifi, WifiOff } from 'lucide-react'
import { LanSessionPanel } from '@/components/LanSession'

export function LanSessionButton() {
  const [isOpen, setIsOpen] = useState(false)
  const [sessionActive, setSessionActive] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // No auto-check on mount - user must explicitly start session
  // sessionActive defaults to false (disconnected)

  const handleSessionStart = useCallback(() => {
    setSessionActive(true)
    setIsOpen(false)
  }, [])

  const handleSessionStop = useCallback(() => {
    setSessionActive(false)
  }, [])

  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setIsOpen(false)
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const toggle = () => {
    if (!sessionActive) {
      setIsOpen(true)
    } else {
      setIsOpen(!isOpen)
    }
  }

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={toggle}
        className={`toolbar-button gap-1.5 py-1 pl-2 pr-1.5 ${
          isOpen ? 'border-accent/45 bg-accent/10 text-accent' : ''
        } ${
          sessionActive ? 'text-accent' : ''
        }`}
        aria-haspopup="true"
        aria-expanded={isOpen}
        title={sessionActive ? 'Sesión en red activa' : 'Iniciar sesión en red'}
      >
        {sessionActive ? (
          <Wifi className="size-3.5 text-accent" />
        ) : (
          <WifiOff className="size-3.5 text-mist-400" />
        )}
        <span className="hidden min-w-0 truncate lg:inline">
          {sessionActive ? 'En vivo' : 'Sesión en red'}
        </span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Sesión en red"
          className="animate-slide-up absolute right-0 top-full z-50 mt-2 w-72 overflow-hidden rounded-xl border border-ink-600 bg-ink-850/95 shadow-2xl shadow-black/60 backdrop-blur-md"
        >
          <LanSessionPanel
            isOpen={true}
            onClose={() => setIsOpen(false)}
            onStart={handleSessionStart}
            onStop={handleSessionStop}
          />
        </div>
      )}
    </div>
  )
}