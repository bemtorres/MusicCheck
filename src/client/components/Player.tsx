import { useState, useEffect, useRef } from 'react'
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react'
import { useSyncedAudio } from '../hooks/useSyncedAudio'
import { formatDuration } from '../utils/format'

interface PlayerProps {
  src: string
  targetPosition: number
  targetPlaying: boolean
  duration: number
  locked?: boolean
  onSeek: (position: number) => void
  onEnded: () => void
  onPlayPause: () => void
  onNext: () => void
  onPrev: () => void
}

export function Player({
  src,
  targetPosition,
  targetPlaying,
  duration,
  locked = false,
  onSeek,
  onEnded,
  onPlayPause,
  onNext,
  onPrev,
}: PlayerProps) {
  const [volume, setVolume] = useState(0.8)
  const [muted, setMuted] = useState(false)
  const [localPosition, setLocalPosition] = useState(0)
  const draggingRef = useRef(false)

  const { error, audioRef, duration: audioDuration, seek } = useSyncedAudio({
    src,
    targetPosition,
    targetPlaying,
    onTimeUpdate: (position) => {
      if (!draggingRef.current) setLocalPosition(position)
    },
    onEnded,
  })

  const totalDuration = duration || audioDuration || 1

  // Reiniciar la posición visual al cambiar de canción.
  useEffect(() => {
    setLocalPosition(0)
    draggingRef.current = false
  }, [src])

  // Aplicar volumen/mute al elemento real (antes no se aplicaban).
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = Math.max(0, Math.min(1, volume))
    audio.muted = muted || volume === 0
  }, [audioRef, volume, muted, src])

  const handleSeek = (event: React.ChangeEvent<HTMLInputElement>) => {
    const position = Number(event.target.value)
    draggingRef.current = true
    setLocalPosition(position)
    seek(position)
    onSeek(position)
  }

  const startDrag = () => {
    draggingRef.current = true
  }

  const handleSeekEnd = () => {
    draggingRef.current = false
  }

  const toggleMute = () => {
    setMuted((current) => !current)
  }

  const handleVolumeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const next = Number(event.target.value)
    setVolume(next)
    setMuted(next === 0)
  }

  return (
    <div className="lan-player">
      {error && (
        <div
          className="lan-player-error"
          onClick={() => {
            void audioRef.current?.play().catch(() => {})
          }}
        >
          {error} — tocá para reintentar
        </div>
      )}

      <div className="lan-player-controls">
        <button className="lan-btn" onClick={onPrev} disabled={locked} aria-label="Anterior">
          <SkipBack size={24} />
        </button>

        <button
          className="lan-btn lan-btn-main"
          onClick={onPlayPause}
          disabled={locked}
          aria-label={targetPlaying ? 'Pausar' : 'Reproducir'}
        >
          {targetPlaying ? <Pause size={32} /> : <Play size={32} />}
        </button>

        <button className="lan-btn" onClick={onNext} disabled={locked} aria-label="Siguiente">
          <SkipForward size={24} />
        </button>
      </div>

      {locked && (
        <div className="lan-player-locked">
          El host controla la reproducción. Pedí un tema desde la lista.
        </div>
      )}

      <div className="lan-progress-container">
        <span className="lan-time">{formatDuration(localPosition)}</span>
        <input
          type="range"
          className="lan-slider"
          min={0}
          max={totalDuration}
          step={0.1}
          value={Math.min(localPosition, totalDuration)}
          onChange={handleSeek}
          onMouseDown={startDrag}
          onMouseUp={handleSeekEnd}
          onTouchStart={startDrag}
          onTouchEnd={handleSeekEnd}
          disabled={locked}
          aria-label="Buscar"
        />
        <span className="lan-time">{formatDuration(totalDuration)}</span>
      </div>

      <div className="lan-volume-container">
        <button
          className="lan-btn"
          onClick={toggleMute}
          aria-label={muted || volume === 0 ? 'Activar sonido' : 'Silenciar'}
          title={muted || volume === 0 ? 'Activar sonido' : 'Silenciar'}
        >
          {muted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
        <div className="lan-volume-slider-wrapper">
          <input
            type="range"
            className="lan-volume-slider"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={handleVolumeChange}
            aria-label="Volumen"
            aria-orientation="vertical"
          />
        </div>
      </div>
    </div>
  )
}
