import { useEffect, useRef, useState, useCallback } from 'react'

interface UseSyncedAudioOptions {
  src: string
  targetPosition: number
  targetPlaying: boolean
  onTimeUpdate: (position: number) => void
  onEnded: () => void
}

export function useSyncedAudio({
  src,
  targetPosition,
  targetPlaying,
  onTimeUpdate,
  onEnded,
}: UseSyncedAudioOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const syncTimeoutRef = useRef<number | undefined>(undefined)
  const lastReportedPosition = useRef(-1)
  const isSeeking = useRef(false)

  // Initialize audio element
  useEffect(() => {
    const audio = new Audio()
    audio.crossOrigin = 'anonymous'
    audio.preload = 'metadata'
    audio.src = src
    audioRef.current = audio

    const handleLoadedMetadata = () => setDuration(audio.duration)
    const handleTimeUpdate = () => {
      if (isSeeking.current) return
      onTimeUpdate(audio.currentTime)
      lastReportedPosition.current = audio.currentTime
    }
    const handleProgress = () => {
      if (audio.buffered.length > 0) {
        setBuffered(audio.buffered.end(audio.buffered.length - 1))
      }
    }
    const handleEnded = () => onEnded()
    const handleError = () => setError(audio.error?.message ?? 'Audio error')

    audio.addEventListener('loadedmetadata', handleLoadedMetadata)
    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('progress', handleProgress)
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('error', handleError)

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata)
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('progress', handleProgress)
      audio.removeEventListener('ended', handleEnded)
      audio.removeEventListener('error', handleError)
      audio.pause()
      audio.src = ''
    }
  }, [src, onTimeUpdate, onEnded])

  // Sync with host state
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    // Clear any pending sync
    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current)
    }

    const seekThreshold = 0.5 // seconds
    const positionDiff = Math.abs(audio.currentTime - targetPosition)

    if (targetPlaying) {
      if (!audio.paused) {
        // Already playing - check if we need to sync
        if (positionDiff > seekThreshold) {
          isSeeking.current = true
          audio.currentTime = targetPosition
          isSeeking.current = false
        }
      } else {
        // Need to start playing
        isSeeking.current = true
        audio.currentTime = targetPosition
        isSeeking.current = false
        audio.play().catch((e) => {
          console.warn('[LAN Client] Autoplay prevented', e)
          setError('Tap to play')
        })
      }
    } else {
      // Should be paused
      if (!audio.paused) {
        audio.pause()
      } else if (positionDiff > seekThreshold) {
        // Sync position even when paused
        isSeeking.current = true
        audio.currentTime = targetPosition
        isSeeking.current = false
      }
    }
  }, [targetPosition, targetPlaying, src])

  const seek = useCallback((position: number) => {
    const audio = audioRef.current
    if (!audio) return
    isSeeking.current = true
    audio.currentTime = Math.max(0, Math.min(position, audio.duration || position))
    isSeeking.current = false
    onTimeUpdate(audio.currentTime)
  }, [onTimeUpdate])

  const play = useCallback(() => audioRef.current?.play(), [])
  const pause = useCallback(() => audioRef.current?.pause(), [])

  return {
    audioRef,
    duration,
    buffered,
    error,
    seek,
    play,
    pause,
  }
}