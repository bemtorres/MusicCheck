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
import type { LanHostState } from '@shared/lan-protocol'
import { errorMessage, formatBitrate, formatDuration } from '@/lib/format'
import { toMediaUrl } from '@/lib/media'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import { CoverArt } from '@/components/CoverArt'
import { Equalizer, type EqualizerState } from '@/components/Equalizer'
import { createEqualizerGraph, updateEqualizerGains, getStoredEqualizer, saveEqualizer } from '@/lib/equalizer'
import { getStoredRhythmEnabled, saveRhythmEnabled } from '@/lib/rhythm'
import { AudioVisualizer } from '@/components/AudioVisualizer'

function readInitialVolume(): number {
  const stored = window.localStorage.getItem('musiccheck.volume')
  if (stored === null) return 0.8
  const parsed = Number(stored)
  if (!Number.isFinite(parsed)) return 0.8
  return Math.min(1, Math.max(0, parsed))
}

export function Player() {
  const { track, queue, playSong, playSignal, video } = useLibrary()
  const { t } = useI18n()

  const audioRef = useRef<HTMLAudioElement | null>(null)
  useEffect(() => {
    if (video) audioRef.current?.pause()
  }, [video])
  const trackRef = useRef(track)
  const queueRef = useRef(queue)
  const previousVolumeRef = useRef(0.8)
  const lastLanPlaylistSignatureRef = useRef('')
  const lastLanReportRef = useRef(0)

  // Web Audio API refs
  const audioContextRef = useRef<AudioContext | null>(null)
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null)
  const gainNodeRef = useRef<GainNode | null>(null)
  const eqFiltersRef = useRef<BiquadFilterNode[]>([])
  const analyserRef = useRef<AnalyserNode | null>(null)
  const audioGraphInitializedRef = useRef(false)

  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(readInitialVolume)
  const [playbackError, setPlaybackError] = useState<string | null>(null)
  const [showEqualizer, setShowEqualizer] = useState(false)
  const [eqState, setEqState] = useState<EqualizerState>(getStoredEqualizer)
  const [rhythmEnabled, setRhythmEnabled] = useState(getStoredRhythmEnabled)
  const [visualizerMode, setVisualizerMode] = useState<'bars' | 'mirror' | 'blocks'>(() => {
    const value = window.localStorage.getItem('musiccheck.spectrum-mode')
    return value === 'mirror' || value === 'blocks' ? value : 'bars'
  })

  const trackId = track?.id ?? null
  const trackPath = track?.format === 'WEB' ? null : track?.file_path ?? null
  const trackMissing = track?.missing ?? false

  // Inicializar AudioContext y grafo de audio (una sola vez por elemento audio).
  // IMPORTANTE: no recrear MediaElementSource para el mismo <audio>.
  // Debe llamarse desde un gesto de usuario para que el AudioContext no quede suspendido
  // (un AudioContext suspendido puede dejar el <audio> mudo y/o sin avanzar).
  const initializeAudioGraph = useCallback(() => {
    if (audioGraphInitializedRef.current || !audioRef.current) return false

    let audioContext: AudioContext | null = null
    try {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioContextCtor) throw new Error('AudioContext unavailable')
      audioContext = new AudioContextCtor()
      audioContextRef.current = audioContext

      const gainNode = audioContext.createGain()
      gainNode.gain.value = volume
      gainNodeRef.current = gainNode

      const sourceNode = audioContext.createMediaElementSource(audioRef.current)
      sourceNodeRef.current = sourceNode

      // El volumen lo controla el GainNode; el elemento debe quedar a 1 para
      // no atenuar dos veces la señal.
      audioRef.current.volume = 1

      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 64
      analyser.smoothingTimeConstant = 0.82
      analyserRef.current = analyser

      // source -> (eq?) -> analyser -> gain -> destination
      if (eqState.enabled) {
        const { input, output, filters } = createEqualizerGraph(audioContext, eqState.gains)
        eqFiltersRef.current = filters
        sourceNode.connect(input)
        output.connect(analyser)
      } else {
        eqFiltersRef.current = []
        sourceNode.connect(analyser)
      }

      analyser.connect(gainNode)
      gainNode.connect(audioContext.destination)

      audioGraphInitializedRef.current = true

      if (audioContext.state === 'suspended') {
        void audioContext.resume().catch(() => {})
      }
      return true
    } catch (error) {
      console.warn('[Player] No se pudo inicializar Web Audio API:', error)
      // Si fall? despu?s de crear MediaElementSource, NO podemos volver al audio nativo:
      // el elemento queda capturado. Intentamos al menos conectarlo al destino.
      if (sourceNodeRef.current && audioContext) {
        try {
          try { sourceNodeRef.current.disconnect() } catch { /* noop */ }
          sourceNodeRef.current.connect(audioContext.destination)
          audioGraphInitializedRef.current = true
          if (audioContext.state === 'suspended') {
            void audioContext.resume().catch(() => {})
          }
          return true
        } catch {
          // sin rescate posible
        }
      }
      // Fallback total (no se cre? source): audio nativo.
      audioGraphInitializedRef.current = false
      if (audioRef.current) audioRef.current.volume = volume
      return false
    }
  }, [eqState.enabled, eqState.gains, volume])

  // Actualizar ganancia de volumen
  useEffect(() => {
    if (gainNodeRef.current) {
      gainNodeRef.current.gain.value = volume
    } else if (audioRef.current) {
      audioRef.current.volume = volume
    }
    window.localStorage.setItem('musiccheck.volume', String(volume))
    if (volume > 0) previousVolumeRef.current = volume
  }, [volume])

  // Sincronizar ecualizador desde Ajustes/otras vistas
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'musiccheck.equalizer' && event.newValue) {
        try {
          setEqState(JSON.parse(event.newValue) as EqualizerState)
        } catch {
          // ignorar
        }
      }
    }
    const handleCustom = (event: Event) => {
      const detail = (event as CustomEvent<EqualizerState>).detail
      if (detail) setEqState(detail)
    }
    window.addEventListener('storage', handleStorage)
    window.addEventListener('musiccheck-equalizer-change', handleCustom as EventListener)
    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('musiccheck-equalizer-change', handleCustom as EventListener)
    }
  }, [])

  // Sincronizar visualizador de ritmo
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'musiccheck.rhythm') {
        setRhythmEnabled(event.newValue === '1')
      }
    }
    const handleCustom = (event: Event) => {
      const detail = (event as CustomEvent<boolean>).detail
      setRhythmEnabled(Boolean(detail))
    }
    window.addEventListener('storage', handleStorage)
    window.addEventListener('musiccheck-rhythm-change', handleCustom as EventListener)
    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('musiccheck-rhythm-change', handleCustom as EventListener)
    }
  }, [])

  // Actualizar ecualizador cuando cambia el estado (sin recrear source node)
  useEffect(() => {
    const audioContext = audioContextRef.current
    const source = sourceNodeRef.current
    const analyser = analyserRef.current
    const gain = gainNodeRef.current
    if (!audioContext || !source || !analyser || !gain) return

    const hasFilters = eqFiltersRef.current.length > 0

    const connectDirect = () => {
      try { source.disconnect() } catch { /* noop */ }
      try { analyser.disconnect() } catch { /* noop */ }
      eqFiltersRef.current.forEach((f) => { try { f.disconnect() } catch { /* noop */ } })
      eqFiltersRef.current = []
      source.connect(analyser)
      analyser.connect(gain)
      // gain ya est? conectado al destination
    }

    if (!eqState.enabled) {
      if (hasFilters) connectDirect()
      return
    }

    if (!hasFilters) {
      try { source.disconnect() } catch { /* noop */ }
      try { analyser.disconnect() } catch { /* noop */ }
      const { input, output, filters } = createEqualizerGraph(audioContext, eqState.gains)
      eqFiltersRef.current = filters
      source.connect(input)
      output.connect(analyser)
      analyser.connect(gain)
      return
    }

    updateEqualizerGains(eqFiltersRef.current, eqState.gains)
  }, [eqState.enabled, eqState.gains])

  // Manejar cambios de pista
  useEffect(() => {
    trackRef.current = track
  }, [track])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    // Pausar y resetear (NO destruir el grafo: MediaElementSource no se puede recrear).
    audio.pause()
    audio.currentTime = 0
    setIsPlaying(false)
    setCurrentTime(0)
    setPlaybackError(null)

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

  // Inicializar/reanudar grafo de audio cuando el elemento est? listo.
  // No crear aqu? por defecto: se crea en gesto de reproducci?n para evitar
  // AudioContext suspendido (audio mudo / progreso detenido).
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const handleCanPlay = () => {
      if (audioContextRef.current?.state === 'suspended') {
        void audioContextRef.current.resume().catch(() => {})
      }
    }

    audio.addEventListener('canplay', handleCanPlay)
    return () => audio.removeEventListener('canplay', handleCanPlay)
  }, [])


  // Red de seguridad: si el AudioContext qued? suspendido, reanudar en cualquier gesto.
  useEffect(() => {
    const resume = () => {
      const ctx = audioContextRef.current
      if (ctx?.state === 'suspended') {
        void ctx.resume().catch(() => {})
      }
    }
    window.addEventListener('pointerdown', resume, true)
    window.addEventListener('keydown', resume, true)
    return () => {
      window.removeEventListener('pointerdown', resume, true)
      window.removeEventListener('keydown', resume, true)
    }
  }, [])
  // Web Audio solo se necesita para el ecualizador o el visualizador. Mientras
  // ambos estén apagados usamos el audio nativo del <audio>: es más robusto y
  // evita que un AudioContext suspendido deje la canción muda.
  const graphRequested = eqState.enabled || rhythmEnabled

  const ensureAudioGraph = useCallback(async () => {
    if (graphRequested && !audioGraphInitializedRef.current) {
      initializeAudioGraph()
    }
    const ctx = audioContextRef.current
    if (ctx && ctx.state !== 'running') {
      try {
        await ctx.resume()
      } catch {
        // Si no se puede reanudar, no bloqueamos la reproducción.
      }
    }
  }, [graphRequested, initializeAudioGraph])

  // Si el usuario activa el ecualizador o el visualizador, crear el grafo.
  useEffect(() => {
    if (!eqState.enabled && !rhythmEnabled) return
    if (!audioRef.current) return
    if (!audioGraphInitializedRef.current) {
      initializeAudioGraph()
    }
    const ctx = audioContextRef.current
    if (ctx?.state === 'suspended') void ctx.resume().catch(() => {})
  }, [eqState.enabled, rhythmEnabled, initializeAudioGraph])

  const togglePlay = useCallback(async () => {
    const audio = audioRef.current
    const current = trackRef.current
    if (!audio || !current || current.missing) return

    if (current.format === 'WEB') return playSong(current)
    await ensureAudioGraph()

    if (audio.paused) {
      setPlaybackError(null)

      // Si hubo un error previo o el elemento no llegó a cargar metadatos,
      // recargamos la fuente antes de reintentar. Esto evita quedar bloqueado
      // después de cambiar rápidamente de pista o de reanudar el dispositivo.
      if (!audio.currentSrc || audio.readyState === 0) {
        audio.src = toMediaUrl(current.file_path)
        audio.load()
      }

      try {
        await audio.play()
      } catch (error) {
        setPlaybackError(errorMessage(error))
      }
    } else {
      audio.pause()
    }
  }, [ensureAudioGraph, playSong])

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

  /* -------------------------- Puente host LAN ---------------------------- */

  useEffect(() => {
    queueRef.current = queue.filter(song => song.format !== 'WEB')
  }, [queue])

  // Comparte la cola visible del host (más el tema actual si quedó fuera por
  // algún filtro) para que los índices de los clientes coincidan.
  const syncLanPlaylist = useCallback(() => {
    const currentQueue = queueRef.current
    const current = trackRef.current
    const shareSongs =
      current && current.format !== 'WEB' && !currentQueue.some((song) => song.id === current.id)
        ? [...currentQueue, current]
        : currentQueue
    if (shareSongs.length === 0) return

    const signature = shareSongs.map((song) => song.id).join(',')
    if (signature === lastLanPlaylistSignatureRef.current) return
    lastLanPlaylistSignatureRef.current = signature
    void window.musiccheck.lanSetPlaylist(shareSongs).catch(() => {})
  }, [])

  useEffect(() => {
    syncLanPlaylist()
  }, [queue, track, syncLanPlaylist])

  useEffect(() => {
    const handler = () => {
      // La sesión acaba de arrancar: forzar un refresco aunque la cola no cambie.
      lastLanPlaylistSignatureRef.current = ''
      syncLanPlaylist()
    }
    window.addEventListener('musiccheck-lan-started', handler)
    return () => window.removeEventListener('musiccheck-lan-started', handler)
  }, [syncLanPlaylist])

  const reportLanState = useCallback(() => {
    const audio = audioRef.current
    const current = trackRef.current
    if (!audio || !current || current.format === 'WEB') return

    const currentQueue = queueRef.current
    const index = currentQueue.findIndex((song) => song.id === current.id)
    const state: LanHostState = {
      position: audio.currentTime || 0,
      playing: !audio.paused,
      index: index >= 0 ? index : 0,
      songId: current.id,
      duration:
        Number.isFinite(audio.duration) && audio.duration > 0
          ? audio.duration
          : current.duration_sec,
    }
    void window.musiccheck.lanUpdateState(state).catch(() => {})
  }, [])

  const reportLanStateThrottled = useCallback(() => {
    const now = Date.now()
    if (now - lastLanReportRef.current < 500) return
    lastLanReportRef.current = now
    reportLanState()
  }, [reportLanState])

  // Cualquier cambio de pista o de play/pausa se refleja al instante.
  useEffect(() => {
    reportLanState()
  }, [isPlaying, trackId, reportLanState])

  // El ensayo usa la posición real aunque el cliente LAN web esté apagado.
  const [bandActive, setBandActive] = useState(false)
  useEffect(() => window.musiccheck.onBandSelect(playSong), [playSong])
  useEffect(() => {
    void window.musiccheck.bandStatus().then(({ info }) => setBandActive(!!info))
    return window.musiccheck.onBandChange(info => setBandActive(!!info))
  }, [])
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !bandActive) return
    const report = () => window.musiccheck.bandPosition({
      songId: trackPath && !trackMissing ? trackId : null,
      playing: !audio.paused && !audio.ended && audio.readyState >= 3,
      positionSec: audio.currentTime || 0,
    })
    report()
    const events = ['playing', 'pause', 'seeked', 'waiting', 'ended']
    events.forEach(event => audio.addEventListener(event, report))
    const timer = window.setInterval(report, 750)
    const unsubscribe = window.musiccheck.onBandControl(command => {
      const current = trackRef.current
      if (!current || command.songId !== current.id || current.missing || current.format === 'WEB') return
      if (command.action === 'pause') {
        audio.pause()
      } else if (command.action === 'play') {
        setPlaybackError(null)
        void ensureAudioGraph().then(() => {
          if (trackRef.current?.id === command.songId && audio.paused) return audio.play()
        }).catch(error => setPlaybackError(errorMessage(error)))
        return
      } else if (command.action === 'seek' || command.action === 'skip') {
        const target = command.action === 'seek' ? command.positionSec : audio.currentTime + command.seconds
        const duration = Number.isFinite(audio.duration) ? audio.duration : current.duration_sec
        if (!Number.isFinite(target) || duration <= 0) return
        audio.currentTime = Math.max(0, Math.min(target, duration))
        setCurrentTime(audio.currentTime)
      }
      report()
      reportLanState()
    })
    return () => {
      unsubscribe()
      window.clearInterval(timer)
      events.forEach(event => audio.removeEventListener(event, report))
    }
  }, [bandActive, trackId, trackMissing, trackPath, ensureAudioGraph, reportLanState])

  // Controles enviados por los clientes de la sesión LAN.
  useEffect(() => {
    return window.musiccheck.onLanControl((control) => {
      const audio = audioRef.current
      const current = trackRef.current
      if (!audio) return

      if (control.action === 'play') {
        if (!current) {
          const first = queueRef.current.find((song) => !song.missing)
          if (first) playSong(first)
          else reportLanState()
          return
        }
        if (current.missing || current.format === 'WEB') {
          reportLanState()
          return
        }
        void ensureAudioGraph()
          .then(() => audio.play())
          .then(() => reportLanState())
          .catch((error) => setPlaybackError(errorMessage(error)))
      } else if (control.action === 'pause') {
        audio.pause()
        reportLanState()
      } else if (control.action === 'seek') {
        const target = typeof control.position === 'number' ? control.position : 0
        if (Number.isFinite(target)) {
          const max =
            Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : target
          audio.currentTime = Math.max(0, Math.min(target, max))
          setCurrentTime(audio.currentTime)
          reportLanState()
        }
      } else if (control.action === 'select') {
        const currentQueue = queueRef.current
        const song = typeof control.index === 'number' ? currentQueue[control.index] : undefined
        if (!song || song.missing) {
          reportLanState()
          return
        }

        if (current?.id === song.id) {
          audio.currentTime = 0
          void ensureAudioGraph()
            .then(() => audio.play())
            .catch((error) => setPlaybackError(errorMessage(error)))
        } else {
          playSong(song)
        }
      } else if (control.action === 'next') {
        goNext()
      } else if (control.action === 'prev') {
        goPrevious()
      }
    })
  }, [ensureAudioGraph, goNext, goPrevious, playSong, reportLanState])

  useEffect(() => {
    if (playSignal === 0 || trackRef.current?.format === 'WEB') return
    const audio = audioRef.current
    const current = trackRef.current
    if (!audio || !current || current.missing) return
    void (async () => {
      await ensureAudioGraph()
      setPlaybackError(null)
      try {
        await audio.play()
      } catch (error) {
        setPlaybackError(errorMessage(error))
      }
    })()
  }, [playSignal, ensureAudioGraph])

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
    reportLanState()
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

  const handleEqualizerToggle = (enabled: boolean) => {
    const nextState = { ...eqState, enabled }
    setEqState(nextState)
    saveEqualizer(nextState)
    window.dispatchEvent(new CustomEvent('musiccheck-equalizer-change', { detail: nextState }))
    setShowEqualizer(enabled)
  }

  const handleRhythmChange = (enabled: boolean) => {
    setRhythmEnabled(enabled)
    saveRhythmEnabled(enabled)
    window.dispatchEvent(new CustomEvent('musiccheck-rhythm-change', { detail: enabled }))
  }

  const cycleVisualizerMode = () => {
    const next = visualizerMode === 'bars' ? 'mirror' : visualizerMode === 'mirror' ? 'blocks' : 'bars'
    setVisualizerMode(next)
    window.localStorage.setItem('musiccheck.spectrum-mode', next)
  }

  // Atajos globales
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return

      if (document.querySelector('dialog[open], [data-video-dock]')) return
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
  const disabledTransport = !canPlay

  return (
    <div hidden={!!video} className="audio-player-widget neon-panel">
      {/* crossOrigin es necesario para que Web Audio (ecualizador/visualizador)
          no silencie el audio: fuerza una petición CORS a media:// (ver electron/media.ts). */}
      <audio
        ref={audioRef}
        preload="metadata"
        crossOrigin="anonymous"
        className="hidden"
        onTimeUpdate={(event) => {
          const audio = event.currentTarget
          setCurrentTime(audio.currentTime)
          if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration)
          reportLanStateThrottled()
        }}
        onLoadedMetadata={(event) => {
          if (Number.isFinite(event.currentTarget.duration)) {
            setDuration(event.currentTarget.duration)
          }
        }}
        onPlay={(event) => {
          if (video) {
            event.currentTarget.pause()
            return
          }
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

      <div className="widget-detail-content flex items-center gap-3">
        <CoverArt
          youtube={track?.format === 'WEB'}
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

      {/* Visualización de audio */}
      {track?.format === 'WEB' ? (
        <button className="toolbar-button mt-2" onClick={togglePlay}>▶ YouTube · WEB</button>
      ) : <>
      {rhythmEnabled ? (
        <div className="widget-detail-content"><AudioVisualizer analyserRef={analyserRef} active={isPlaying} mode={visualizerMode} onDoubleClick={cycleVisualizerMode} /></div>
      ) : null}

      <div className="widget-detail-content mt-2 flex items-center gap-2.5">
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

      </>}
      <div className="widget-detail-content mt-3 flex items-center gap-4 border-t border-ink-700 pt-2.5">
        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-mist-300">
          <input
            type="checkbox"
            checked={rhythmEnabled}
            onChange={(event) => handleRhythmChange(event.target.checked)}
            className="size-4 cursor-pointer accent-accent"
          />
          <span>Spectrum</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-mist-300">
          <input
            type="checkbox"
            checked={eqState.enabled}
            onChange={(event) => handleEqualizerToggle(event.target.checked)}
            className="size-4 cursor-pointer accent-accent"
          />
          <span>{t('Ecualizador')}</span>
        </label>
      </div>

      {/* Panel de ecualizador expandible */}
      {showEqualizer && (
        <div className="widget-detail-content mt-3 animate-slide-down border-t border-ink-700 pt-3">
          <Equalizer onChange={handleEqStateChange} compact />
        </div>
      )}
    </div>
  )
}
