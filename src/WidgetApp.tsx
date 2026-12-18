import { useEffect, useRef, useState } from 'react'
import { Music2, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react'
import { motion } from 'motion/react'
import type { TrayState } from '@shared/types'
import { useI18n } from '@/i18n'

const EMPTY_STATE: TrayState = {
  title: null,
  artist: null,
  isPlaying: false,
  hasTrack: false,
}

export default function WidgetApp() {
  const { t } = useI18n()
  const [state, setState] = useState<TrayState>(EMPTY_STATE)
  const dragPointRef = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    let active = true
    void window.musiccheck.getWidgetState().then((currentState) => {
      if (active) setState(currentState)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => window.musiccheck.onWidgetState(setState), [])

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return
    dragPointRef.current = { x: event.screenX, y: event.screenY }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const previous = dragPointRef.current
    if (!previous) return
    const deltaX = event.screenX - previous.x
    const deltaY = event.screenY - previous.y
    if (deltaX === 0 && deltaY === 0) return
    dragPointRef.current = { x: event.screenX, y: event.screenY }
    void window.musiccheck.moveWidget(deltaX, deltaY)
  }

  const stopDragging = () => {
    dragPointRef.current = null
  }

  return (
    <motion.div className="external-audio-widget" title={state.title ?? t('Sin pista seleccionada')} aria-label={state.title ?? t('Sin pista seleccionada')} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={stopDragging} onPointerCancel={stopDragging} onDoubleClick={() => void window.musiccheck.restoreMainWindow()} initial={{ opacity: 0, scale: 0.92, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 300, damping: 24 }}>
      <div className="external-audio-cover">
        {state.isPlaying ? <span className="external-audio-pulse" /> : <Music2 className="size-4" />}
      </div>
      <div className="external-audio-compact-meta" aria-hidden="true">
        <span>{state.title ?? t('Sin pista seleccionada')}</span>
        <span> · {state.artist ?? t('Artista desconocido')}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11.5px] font-semibold text-mist-100">{state.title ?? t('Sin pista seleccionada')}</p>
        <p className="truncate text-[9.5px] text-mist-500">{state.artist ?? t('MusicCheck')}</p>
      </div>
      <div className={`external-audio-spectrum ${state.isPlaying ? 'is-active' : ''}`} aria-label={t('Espectro de audio')}>
        {Array.from({ length: 9 }, (_, index) => <span key={index} style={{ animationDelay: `${index * 70}ms` }} />)}
      </div>
      <button type="button" className="external-audio-button" onClick={() => void window.musiccheck.widgetCommand('previous')} onDoubleClick={(event) => event.stopPropagation()} title={t('Tema anterior')} aria-label={t('Tema anterior')}><SkipBack className="size-3.5" /></button>
      <button type="button" className="external-audio-play" onClick={() => void window.musiccheck.widgetCommand('play-pause')} onDoubleClick={(event) => event.stopPropagation()} title={state.isPlaying ? t('Pausar') : t('Reproducir')} aria-label={state.isPlaying ? t('Pausar') : t('Reproducir')} disabled={!state.hasTrack}>{state.isPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5 fill-current" />}</button>
      <button type="button" className="external-audio-button" onClick={() => void window.musiccheck.widgetCommand('next')} onDoubleClick={(event) => event.stopPropagation()} title={t('Tema siguiente')} aria-label={t('Tema siguiente')}><SkipForward className="size-3.5" /></button>
      <button type="button" className="external-audio-button external-audio-close" onClick={() => void window.musiccheck.closeWidget()} onDoubleClick={(event) => event.stopPropagation()} title={t('Cerrar visor')} aria-label={t('Cerrar visor')}><X className="size-3.5" /></button>
    </motion.div>
  )
}
