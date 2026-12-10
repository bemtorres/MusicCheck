import { useEffect, useRef, useState, useCallback } from 'react'

interface UseSyncedAudioOptions {
  src: string
  targetPosition: number
  targetPlaying: boolean
  onTimeUpdate: (position: number) => void
  onEnded: () => void
}

/**
 * Mantiene un <audio> local sincronizado con el host. El elemento solo se
 * recrea cuando cambia `src`; los callbacks se guardan en refs para que un
 * re-render (o mover el slider) no reinicie la reproducción.
 */
export function useSyncedAudio({
  src,
  targetPosition,
  targetPlaying,
  onTimeUpdate,
  onEnded,
}: UseSyncedAudioOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const onTimeUpdateRef = useRef(onTimeUpdate)
  const onEndedRef = useRef(onEnded)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    onTimeUpdateRef.current = onTimeUpdate
  }, [onTimeUpdate])

  useEffect(() => {
    onEndedRef.current = onEnded
  }, [onEnded])

  // Crear el elemento de audio (solo al cambiar de canción).
  useEffect(() => {
    if (!src) {
      audioRef.current?.pause()
      audioRef.current = null
      setDuration(0)
      setBuffered(0)
      setError(null)
      return
    }

    const audio = new Audio()
    audio.crossOrigin = 'anonymous'
    audio.preload = 'auto'
    audio.src = src
    // Algunos navegadores móviles requieren que el elemento esté en el DOM.
    audio.style.display = 'none'
    document.body.appendChild(audio)
    audioRef.current = audio

    setDuration(0)
    setBuffered(0)
    setError(null)

    const handleLoadedMetadata = () => setDuration(audio.duration)
    const handleTimeUpdate = () => onTimeUpdateRef.current(audio.currentTime)
    const handleProgress = () => {
      if (audio.buffered.length > 0) {
        setBuffered(audio.buffered.end(audio.buffered.length - 1))
      }
    }
    const handleEnded = () => onEndedRef.current()
    const handlePlaying = () => setError(null)
    const handleError = () => setError(audio.error?.message ?? 'No se pudo cargar el audio')

    audio.addEventListener('loadedmetadata', handleLoadedMetadata)
    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('progress', handleProgress)
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('playing', handlePlaying)
    audio.addEventListener('error', handleError)

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata)
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('progress', handleProgress)
      audio.removeEventListener('ended', handleEnded)
      audio.removeEventListener('playing', handlePlaying)
      audio.removeEventListener('error', handleError)
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      audio.remove()
      if (audioRef.current === audio) audioRef.current = null
    }
  }, [src])

  // Sincronizar con el estado del host.
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !src) return

    const canSeek = audio.readyState >= 1
    const positionDiff = Math.abs(audio.currentTime - targetPosition)
    const threshold = targetPlaying ? 1.2 : 0.4

    if (targetPlaying) {
      if (audio.paused) {
        if (canSeek) audio.currentTime = targetPosition
        audio.play().catch((e) => {
          console.warn('[LAN Client] Autoplay prevented', e)
          setError('Tocá para reproducir')
        })
      } else if (canSeek && positionDiff > threshold) {
        audio.currentTime = targetPosition
      }
    } else if (!audio.paused) {
      audio.pause()
    } else if (canSeek && positionDiff > threshold) {
      audio.currentTime = targetPosition
    }
  }, [src, targetPosition, targetPlaying])

  const seek = useCallback((position: number) => {
    const audio = audioRef.current
    if (!audio) return
    const max = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : position
    audio.currentTime = Math.max(0, Math.min(position, max))
    onTimeUpdateRef.current(audio.currentTime)
  }, [])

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
