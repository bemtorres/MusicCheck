import { useState, useEffect, useRef } from 'react'
import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react'
import { useSyncedAudio } from '../hooks/useSyncedAudio'
import { formatDuration } from '../utils/format'

interface PlayerProps {
  src: string
  targetPosition: number
  targetPlaying: boolean
  duration: number
  onPositionChange: (pos: number) => void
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
  onPositionChange,
  onEnded,
  onPlayPause,
  onNext,
  onPrev,
}: PlayerProps) {
  const [volume, setVolume] = useState(0.8)
  const [muted, setMuted] = useState(false)
  const [showVolume, setShowVolume] = useState(false)
  const [dragging, setDragging] = useState(false)
  const volumeRef = useRef<HTMLDivElement>(null)

  const { error, audioRef: _audioRef } = useSyncedAudio({
    src,
    targetPosition,
    targetPlaying,
    onTimeUpdate: (pos) => {
      if (!dragging) onPositionChange(pos)
    },
    onEnded,
  })

  // Suppress unused variable warning - _audioRef is used in JSX
  void _audioRef

  // Handle volume slider outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (volumeRef.current && !volumeRef.current.contains(e.target as Node)) {
        setShowVolume(false)
      }
    }
    document.addEventListener('click', handleClick)
    return () => document.removeEventListener('click', handleClick)
  }, [])

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const pos = Number(e.target.value)
    setDragging(true)
    onPositionChange(pos)
  }

  const handleSeekEnd = () => {
    setDragging(false)
  }

  const toggleMute = () => {
    setMuted(!muted)
  }

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const vol = Number(e.target.value)
    setVolume(vol)
    setMuted(vol === 0)
  }

  return (
    <div className="lan-player" style={{ '--vol': volume } as React.CSSProperties}>
      {error && (
        <div className="lan-player-error" onClick={() => _audioRef.current?.play()}>
          {error} — tap to retry
        </div>
      )}

      <div className="lan-player-controls">
        <button className="lan-btn" onClick={onPrev} aria-label="Previous">
          <SkipBack size={24} />
        </button>

        <button className="lan-btn lan-btn-main" onClick={onPlayPause} aria-label={targetPlaying ? 'Pause' : 'Play'}>
          {targetPlaying ? <Pause size={32} /> : <Play size={32} />}
        </button>

        <button className="lan-btn" onClick={onNext} aria-label="Next">
          <SkipForward size={24} />
        </button>
      </div>

      <div className="lan-progress-container">
        <span className="lan-time">{formatDuration(targetPosition)}</span>
        <input
          type="range"
          className="lan-slider"
          min={0}
          max={duration || 1}
          step={0.1}
          value={dragging ? undefined : targetPosition}
          onChange={handleSeek}
          onMouseDown={() => setDragging(true)}
          onMouseUp={handleSeekEnd}
          onTouchEnd={handleSeekEnd}
          aria-label="Seek"
        />
        <span className="lan-time">{formatDuration(duration)}</span>
      </div>

      <div className="lan-volume-container" ref={volumeRef}>
        <button className="lan-btn" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
          {muted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
        </button>
        {showVolume && (
          <div className="lan-volume-slider-wrapper">
            <input
              type="range"
              className="lan-volume-slider"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={handleVolumeChange}
              aria-label="Volume"
              aria-orientation="vertical"
            />
          </div>
        )}
      </div>
    </div>
  )
}