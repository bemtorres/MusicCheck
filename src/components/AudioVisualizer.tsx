import { useEffect, useRef, type RefObject } from 'react'

interface AudioVisualizerProps {
  analyserRef: RefObject<AnalyserNode | null>
  active: boolean
  mode?: 'bars' | 'mirror' | 'blocks'
  onDoubleClick?: () => void
}

function rgba(color: string, alpha: number): string {
  const value = color.trim()
  const hex = value.replace('#', '')
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    const red = Number.parseInt(hex.slice(0, 2), 16)
    const green = Number.parseInt(hex.slice(2, 4), 16)
    const blue = Number.parseInt(hex.slice(4, 6), 16)
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`
  }
  return value || `rgba(255, 174, 43, ${alpha})`
}

export function AudioVisualizer({ analyserRef, active, mode, onDoubleClick }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const frameRef = useRef<number | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (!context) return

    const resize = () => {
      const bounds = canvas.getBoundingClientRect()
      const ratio = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.max(1, Math.floor(bounds.width * ratio))
      canvas.height = Math.max(1, Math.floor(bounds.height * ratio))
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
    }

    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)

    const draw = () => {
      const bounds = canvas.getBoundingClientRect()
      const width = bounds.width
      const height = bounds.height
      const analyser = analyserRef.current
      const frequency = analyser ? new Uint8Array(analyser.frequencyBinCount) : null
      const waveform = analyser ? new Uint8Array(analyser.fftSize) : null
      const styles = getComputedStyle(document.documentElement)

      const accent = styles.getPropertyValue('--color-accent').trim() || '#ffae2b'
      const accent2 = styles.getPropertyValue('--color-accent-2').trim() || accent
      const ink950 = styles.getPropertyValue('--color-ink-950').trim() || '#15110e'
      const mist100 = styles.getPropertyValue('--color-mist-100').trim() || '#fff8ef'

      // Tokens opcionales definidos por la skin activa para el SPECTRUM
      const barStyle = mode ?? (styles.getPropertyValue('--mc-skin-spectrum-style').trim() || 'bars')
      const barStart = styles.getPropertyValue('--mc-skin-spectrum-start').trim() || accent2
      const barMid = styles.getPropertyValue('--mc-skin-spectrum-mid').trim() || accent
      const barEnd = styles.getPropertyValue('--mc-skin-spectrum-end').trim() || barStart
      const waveColor = styles.getPropertyValue('--mc-skin-spectrum-wave').trim() || mist100
      const bgOverride = styles.getPropertyValue('--mc-skin-spectrum-bg').trim()
      const gridColor = styles.getPropertyValue('--mc-skin-spectrum-grid').trim()
      const glowEnabled = styles.getPropertyValue('--mc-skin-spectrum-glow').trim() !== '0'

      if (analyser && frequency && waveform) {
        analyser.getByteFrequencyData(frequency)
        analyser.getByteTimeDomainData(waveform)
      }

      context.clearRect(0, 0, width, height)
      if (bgOverride) {
        context.fillStyle = bgOverride
        context.fillRect(0, 0, width, height)
      } else {
        const background = context.createLinearGradient(0, 0, width, height)
        background.addColorStop(0, rgba(barMid, 0.14))
        background.addColorStop(0.48, rgba(ink950, 0.72))
        background.addColorStop(1, rgba(barStart, 0.12))
        context.fillStyle = background
        context.fillRect(0, 0, width, height)
      }

      context.strokeStyle = gridColor || rgba(mist100, 0.08)
      context.lineWidth = 1
      for (let line = 1; line < 4; line += 1) {
        const y = (height / 4) * line
        context.beginPath()
        context.moveTo(0, y)
        context.lineTo(width, y)
        context.stroke()
      }

      if (frequency) {
        const hasSignal = frequency.some((sample) => sample > 2)
        const bars = barStyle === 'blocks' ? Math.min(36, frequency.length) : Math.min(64, frequency.length)
        const gap = barStyle === 'blocks' ? 3 : 2
        const barWidth = Math.max(1, (width - gap * (bars - 1)) / bars)
        const barGradient = context.createLinearGradient(0, height, 0, 0)
        barGradient.addColorStop(0, barStart)
        barGradient.addColorStop(0.55, barMid)
        barGradient.addColorStop(1, barEnd)
        context.fillStyle = barGradient

        if (active && glowEnabled) {
          context.shadowColor = rgba(barMid, 0.55)
          context.shadowBlur = 6
        }

        for (let index = 0; index < bars; index += 1) {
          const sample = frequency[Math.floor((index / bars) * frequency.length)] ?? 0
          const fallback = 10 + 12 * Math.abs(Math.sin(performance.now() / 220 + index * 0.48))
          const energy = active
            ? Math.pow((hasSignal ? sample : fallback) / 255, 0.72)
            : 0.08
          const barHeight = Math.max(3, energy * (height * 0.76))
          const x = index * (barWidth + gap)
          context.globalAlpha = active ? 0.84 : 0.2

          if (barStyle === 'blocks') {
            const blockSize = Math.max(3, Math.min(6, barWidth * 0.8))
            const blockStep = blockSize + 2
            const count = Math.max(1, Math.floor(barHeight / blockStep))
            for (let b = 0; b < count; b += 1) {
              const y = height - 4 - (b + 1) * blockStep + 2
              context.fillRect(x, y, barWidth, blockSize)
            }
          } else if (barStyle === 'mirror') {
            const half = barHeight * 0.5
            const centerY = height * 0.5
            context.fillRect(x, centerY - half, barWidth, half * 2)
          } else {
            context.fillRect(x, height - barHeight - 4, barWidth, barHeight)
          }
        }
        context.globalAlpha = 1
        context.shadowBlur = 0
      }

      if (waveform) {
        context.beginPath()
        context.strokeStyle = active ? rgba(waveColor, 0.92) : rgba(waveColor, 0.25)
        context.shadowColor = active && glowEnabled ? rgba(barMid, 0.8) : 'transparent'
        context.shadowBlur = active && glowEnabled ? 8 : 0
        context.lineWidth = 1.4
        for (let index = 0; index < waveform.length; index += 1) {
          const x = (index / (waveform.length - 1)) * width
          const y = height * 0.52 + ((waveform[index] ?? 128) - 128) * (height * 0.0022)
          if (index === 0) context.moveTo(x, y)
          else context.lineTo(x, y)
        }
        context.stroke()
        context.shadowBlur = 0
      }

      frameRef.current = requestAnimationFrame(draw)
    }

    frameRef.current = requestAnimationFrame(draw)
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
      observer.disconnect()
    }
  }, [active, analyserRef, mode])

  return (
    <div className="audio-visualizer" aria-label="Visualización de audio. Doble clic para cambiar estilo" role="img" onDoubleClick={onDoubleClick}>
      <canvas ref={canvasRef} />
      <span className="audio-visualizer-badge">SPECTRUM</span>
    </div>
  )
}
