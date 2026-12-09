import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react'
import {
  AlertTriangle,
  Disc3,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  SlidersHorizontal,
} from 'lucide-react'
import { errorMessage, formatBitrate, formatDuration } from '@/lib/format'
import { toMediaUrl } from '@/lib/media'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import { CoverArt } from '@/components/CoverArt'
import { Equalizer, type EqualizerState } from '@/components/Equalizer'
import { createEqualizerGraph, updateEqualizerGains, getStoredEqualizer } from '@/lib/equalizer'

function readInitialVolume(): number {
  const stored = window.localStorage.getItem('musiccheck.volume')
  if (stored === null) return 0.8
  const parsed = Number(stored)
  if (!Number.isFinite(parsed)) return 0.8
  return Math.min(1, Math.max(0, parsed))
}

export function Player() {
  const { track, queue, playSong, playSignal } = useLibrary()
  const { t } = useI18n()

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const trackRef = useRef(track)
  const previousVolumeRef = useRef(0.8)

  // Web Audio API refs
  const audioContextRef = useRef<AudioContext | null>(null)
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null)
  const gainNodeRef = useRef<GainNode | null>(null)
  const eqFiltersRef = useRef<BiquadFilterNode[] | null>(null)
  const audioGraphInitializedRef = useRef(false)

  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(readInitialVolume)
  const [playbackError, setPlaybackError] = useState<string | null>(null)
  const [showEqualizer, setShowEqualizer] = useState(false)
  const [eqState, setEqState] = useState<EqualizerState>(getStoredEqualizer)

  const trackId = track?.id ?? null
  const trackPath = track?.file_path ?? null
  const trackMissing = track?.missing ?? false

  // Inicializar AudioContext y grafo de audio
  const initializeAudioGraph = useCallback(() => {
    if (audioGraphInitializedRef.current || !audioRef.current) return

    try {
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)()
      audioContextRef.current = audioContext

      // Crear nodo de ganancia para control de volumen
      const gainNode = audioContext.createGain()
      gainNodeRef.current = gainNode

      // Conectar elemento de audio al AudioContext
      const sourceNode = audioContext.createMediaElementSource(audioRef.current)
      sourceNodeRef.current = sourceNode

      // Crear ecualizador si está habilitado
      if (eqState.enabled) {
        const { input, output, filters } = createEqualizerGraph(audioContext, eqState.gains)
        eqFiltersRef.current = filters
        sourceNode.connect(input)
        output.connect(gainNode)
      } else {
        sourceNode.connect(gainNode)
      }

      // Conectar a la salida de audio
      gainNode.connect(audioContext.destination)
      gainNode.gain.value = volume

      audioGraphInitializedRef.current = true
    } catch (error) {
      console.warn('[Player] No se pudo inicializar Web Audio API:', error)
      // Fallback: usar volumen nativo del elemento audio
      if (audioRef.current) {
        audioRef.current.volume = volume
      }
    }
  }, [eqState.enabled, eqState.gains, volume])

  // Actualizar ganancia de volumen
  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = volume
    } else if (audioRef.current) {
      // Fallback si no hay AudioContext
      audioRef.current.volume = volume
    }
    window.localStorage.setItem('musiccheck.volume', String(volume))
    if (volume > 0) previousVolumeRef.current = volume
  }, [volume])

  // Actualizar ecualizador cuando cambia el estado
  useEffect(() => {
    if (!eqFiltersRef.current || !audioContextRef.current) return

    if (eqState.enabled && eqFiltersRef.current.length === 0) {
      // Recrear grafo con ecualizador
      if (sourceNodeRef.current && gainNodeRef.current) {
        sourceNodeRef.current.disconnect()
        gainNodeRef.current.disconnect()

        const { input, output, filters } = createEqualizerGraph(audioContextRef.current, eqState.gains)
        eqFiltersRef.current = filters
        sourceNodeRef.current.connect(input)
        output.connect(gainNodeRef.current)
        gainNodeRef.current.connect(audioContextRef.current.destination)
      }
    } else if (!eqState.enabled && eqFiltersRef.current.length > 0) {
      // Quitar ecualizador
      if (sourceNodeRef.current && gainNodeRef.current) {
        sourceNodeRef.current.disconnect()
        gainNodeRef.current.disconnect()
        eqFiltersRef.current.forEach((f) => f.disconnect())
        eqFiltersRef.current = []
        sourceNodeRef.current.connect(gainNodeRef.current)
        gainNodeRef.current.connect(audioContextRef.current.destination)
      }
    } else if (eqState.enabled) {
      // Actualizar ganancias existentes
      updateEqualizerGains(eqFiltersRef.current, eqState.gains)
    }
  }, [eqState.enabled, eqState.gains])

  // Manejar cambios de pista
  useEffect(() => {
    trackRef.current = track
  }, [track])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    // Pausar y resetear
    audio.pause()
    audio.currentTime = 0
    setIsPlaying(false)
    setCurrentTime(0)
    setPlaybackError(null)

    // Limpiar grafo de audio anterior si existe
    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect()
      sourceNodeRef.current = null
    }
    if (gainNodeRef.current) {
      gainNodeRef.current.disconnect()
      gainNodeRef.current = null
    }
    if (eqFiltersRef.current) {
      eqFiltersRef.current.forEach((f) => f.disconnect())
      eqFiltersRef.current = null
    }
    audioGraphInitializedRef.current = false

    if (!trackId || !trackPath || trackMissing) {
      audio.removeAttribute('src')
      audio.load()
      setDuration(track?.duration_sec ?? 0)
      return
    }

    audio.src = toMediaUrl(trackPath)
    audio.load()
    setDuration(track?.duration_sec ?? 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId, trackPath, trackMissing])

  // Inicializar grafo de audio cuando el elemento está listo
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const handleCanPlay = () => {
      initializeAudioGraph()
      audio.removeEventListener('canplay', handleCanPlay)
    }

    if (audio.readyState >= 2) { // HAVE_CURRENT_DATA
      initializeAudioGraph()
    } else {
      audio.addEventListener('canplay', handleCanPlay)
    }

    return () => audio.removeEventListener('canplay', handleCanPlay)
  }, [initializeAudioGraph])

  // Resumir AudioContext si está suspendido (política de autoplay)
  const resumeAudioContext = useCallback(async () => {
    if (audioContextRef.current?.state === 'suspended') {
      await audioContextRef.current.resume()
    }
  }, [])

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current
    const current = trackRef.current
    if (!audio || !current || current.missing) return

    await resumeAudioContext()

    if (audio.paused) {
      void audio.play().catch((error) => setPlaybackError(errorMessage(error)))
    } else {
      audio.pause()
    }
  }, [resumeAudioContext])

  const goToOffset = useCallback(
    (offset: 1 | -1) => {
      if (queue.length === 0) return
      const index = queue.findIndex((song) => song.id === trackRef.current?.id)
      const nextIndex =
        index === -1
          ? offset > 0
            ? 0
            : queue.length - 1
          : (index + offset + queue.length) % queue.length
      playSong(queue[nextIndex])
    },
    [playSong, queue],
  )

  const goNext = useCallback(() => goToOffset(1), [goToOffset])
  const goPrevious = useCallback(() => goToOffset(-1), [goToOffset])

  useEffect(() => {
    if (playSignal === 0) return
    const audio = audioRef.current
    const current = trackRef.current
    if (!audio || !current || current.missing) return
    void resumeAudioContext().then(() => {
      audio.play().catch((error) => setPlaybackError(errorMessage(error)))
    })
  }, [playSignal, resumeAudioContext])

  // Mantiene la bandeja del sistema sincronizada
  useEffect(() => {
    void window.musiccheck
      .updateTrayState({
        title: track?.title ?? null,
        artist: track?.artist_name ?? null,
        isPlaying,
        hasTrack: Boolean(track) && !trackMissing,
      })
      .catch(() => {})
  }, [track?.id, track?.title, track?.artist_name, trackMissing, isPlaying])

  useEffect(() => {
    return window.musiccheck.onTrayCommand((command) => {
      if (command === 'play-pause') {
        togglePlay()
      } else if (command === 'next') {
        goNext()
      } else {
        goPrevious()
      }
    })
  }, [goNext, goPrevious, togglePlay])

  const handleSeek = (event: ChangeEvent<HTMLInputElement>) => {
    const value = Number(event.target.value)
    const audio = audioRef.current
    if (audio) audio.currentTime = value
    setCurrentTime(value)
  }

  const handleEnded = () => {
    setIsPlaying(false)
    const index = queue.findIndex((song) => song.id === trackRef.current?.id)
    if (index >= 0 && index < queue.length - 1) {
      playSong(queue[index + 1])
    }
  }

  const toggleMute = () => {
    if (volume > 0) {
      setVolume(0)
    } else {
      setVolume(previousVolumeRef.current || 0.8)
    }
  }

  const handleEqStateChange = useCallback((newState: EqualizerState) => {
    setEqState(newState)
  }, [])

  // Atajos globales
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return

      if (event.code === 'Space') {
        event.preventDefault()
        togglePlay()
      } else if (event.ctrlKey && event.key === 'ArrowRight') {
        event.preventDefault()
        goNext()
      } else if (event.ctrlKey && event.key === 'ArrowLeft') {
        event.preventDefault()
        goPrevious()
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [goNext, goPrevious, togglePlay])

  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0
  const progressMax = safeDuration || track?.duration_sec || 0
  const canPlay = Boolean(track) && !trackMissing
  const disabledTransport = !canPlay || playbackError !== null

  return (
    <div className="shrink-0 border-t border-ink-700 bg-ink-900/95 px-4 py-3 backdrop-blur neon-panel">
      <audio
        ref={audioRef}
        preload="metadata"
        className="hidden"
        onTimeUpdate={(event) => {
          const audio = event.currentTarget
          setCurrentTime(audio.currentTime)
          if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration)
        }}
        onLoadedMetadata={(event) => {
          if (Number.isFinite(event.currentTarget.duration)) {
            setDuration(event.currentTarget.duration)
          }
        }}
        onPlay={() => {
          setIsPlaying(true)
          setPlaybackError(null)
        }}
        onPause={() => setIsPlaying(false)}
        onEnded={handleEnded}
        onError={() => {
          if (trackRef.current) {
            setPlaybackError(t('No se pudo reproducir el archivo. Revisa que siga en disco.'))
          }
        }}
      />

      <div className="flex items-center gap-3">
        <CoverArt
          coverPath={track?.cover_path}
          alt={track ? t('Portada de {title}', { title: track.title }) : ''}
          className="size-10 rounded-lg border border-ink-600"
          fallback={
            isPlaying ? (
              <Disc3 className="size-5 animate-[spin_9s_linear_infinite] text-accent/80" />
            ) : (
              <Music2 className="size-4 text-mist-500" />
            )
          }
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-[12.5px] font-semibold text-mist-100">
              {track?.title ?? t('Sin pista seleccionada')}
            </p>
            {trackMissing ? (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-danger/10 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-danger">
                <AlertTriangle className="size-2.5" />
                {t('Ausente')}
              </span>
            ) : null}
          </div>
          <p className="truncate text-[10.5px] text-mist-500">
            {playbackError ? (
              <span className="text-danger">{playbackError}</span>
            ) : track ? (
              <>
                {track.artist_name}
                <span className="mx-1 text-mist-600">·</span>
                {track.format}
                {track.bitrate_kbps ? (
                  <>
                    <span className="mx-1 text-mist-600">·</span>
                    {formatBitrate(track.bitrate_kbps)}
                  </>
                ) : null}
              </>
            ) : (
              t('Selecciona un tema y pulsa reproducir')
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            className="icon-button"
            onClick={goPrevious}
            disabled={queue.length === 0}
            aria-label={t('Tema anterior')}
            title={t('Anterior (Ctrl+←)')}
          >
            <SkipBack className="size-4" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            disabled={disabledTransport}
            className="flex size-9 items-center justify-center rounded-full bg-accent text-ink-950 shadow-lg shadow-accent/20 transition hover:bg-accent/90 disabled:pointer-events-none disabled:opacity-40"
            aria-label={isPlaying ? t('Pausar') : t('Reproducir')}
            title={isPlaying ? t('Pausar (Espacio)') : t('Reproducir (Espacio)')}
          >
            {isPlaying ? (
              <Pause className="size-4 fill-current" />
            ) : (
              <Play className="ml-0.5 size-4 fill-current" />
            )}
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={goNext}
            disabled={queue.length === 0}
            aria-label={t('Tema siguiente')}
            title={t('Siguiente (Ctrl+→)')}
          >
            <SkipForward className="size-4" />
          </button>
        </div>

        <div className="hidden shrink-0 items-center gap-1.5 xl:flex">
          <button
            type="button"
            className="icon-button"
            onClick={toggleMute}
            aria-label={volume > 0 ? t('Silenciar') : t('Activar sonido')}
            title={volume > 0 ? t('Silenciar') : t('Activar sonido')}
          >
            {volume > 0 ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(event) => setVolume(Number(event.target.value))}
            className="h-1.5 w-20 cursor-pointer accent-accent"
            aria-label={t('Volumen')}
          />
        </div>

        {/* Botón de ecualizador */}
        <div className="hidden shrink-0 items-center gap-1 xl:flex">
          <button
            type="button"
            className={`icon-button ${eqState.enabled ? 'text-accent' : ''}`}
            onClick={() => setShowEqualizer(!showEqualizer)}
            aria-label={t('Ecualizador')}
            title={t('Ecualizador')}
            aria-expanded={showEqualizer}
          >
            <SlidersHorizontal className="size-4" />
          </button>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2.5">
        <span className="w-9 shrink-0 text-right text-[10px] tabular-nums text-mist-500">
          {formatDuration(currentTime)}
        </span>
        <input
          type="range"
          min={0}
          max={Math.max(progressMax, 0.1)}
          step={0.1}
          value={Math.min(currentTime, progressMax || 0)}
          onChange={handleSeek}
          disabled={!canPlay || playbackError !== null || progressMax === 0}
          className="h-1.5 min-w-0 flex-1 cursor-pointer accent-accent disabled:cursor-default disabled:opacity-40"
          aria-label={t('Progreso de la pista')}
        />
        <span className="w-9 shrink-0 text-[10px] tabular-nums text-mist-500">
          {formatDuration(progressMax)}
        </span>
      </div>

      {/* Panel de ecualizador expandible */}
      {showEqualizer && (
        <div className="mt-3 animate-slide-down border-t border-ink-700 pt-3">
          <Equalizer onChange={handleEqStateChange} compact />
        </div>
      )}
    </div>
  )
}