import { useEffect, useRef, type RefObject } from 'react'

interface AudioVisualizerProps {
  analyserRef: RefObject<AnalyserNode | null>
  active: boolean
}

export function AudioVisualizer({ analyserRef, active }: AudioVisualizerProps) {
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

      context.clearRect(0, 0, width, height)
      const background = context.createLinearGradient(0, 0, width, height)
      background.addColorStop(0, 'rgba(255, 174, 43, 0.10)')
      background.addColorStop(0.48, 'rgba(21, 17, 14, 0.72)')
      background.addColorStop(1, 'rgba(255, 77, 61, 0.08)')
      context.fillStyle = background
      context.fillRect(0, 0, width, height)

      context.strokeStyle = 'rgba(255, 248, 239, 0.06)'
      context.lineWidth = 1
      for (let line = 1; line < 4; line += 1) {
        const y = (height / 4) * line
        context.beginPath()
        context.moveTo(0, y)
        context.lineTo(width, y)
        context.stroke()
      }

      if (frequency) {
        const bars = Math.min(64, frequency.length)
        const gap = 2
        const barWidth = Math.max(1, (width - gap * (bars - 1)) / bars)
        const barGradient = context.createLinearGradient(0, height, 0, 0)
        barGradient.addColorStop(0, '#ff3151')
        barGradient.addColorStop(0.55, '#ff8b36')
        barGradient.addColorStop(1, '#ffae2b')
        context.fillStyle = barGradient
        for (let index = 0; index < bars; index += 1) {
          const sample = frequency[Math.floor((index / bars) * frequency.length)] ?? 0
          const energy = active ? Math.pow(sample / 255, 0.72) : 0.08
          const barHeight = Math.max(3, energy * (height * 0.72))
          const x = index * (barWidth + gap)
          context.globalAlpha = active ? 0.72 : 0.18
          context.fillRect(x, height - barHeight - 4, barWidth, barHeight)
        }
        context.globalAlpha = 1
      }

      if (waveform) {
        context.beginPath()
        context.strokeStyle = active ? 'rgba(255, 248, 239, 0.9)' : 'rgba(255, 248, 239, 0.25)'
        context.shadowColor = active ? 'rgba(255, 139, 54, 0.8)' : 'transparent'
        context.shadowBlur = active ? 8 : 0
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
  }, [active, analyserRef])

  return (
    <div className="audio-visualizer" aria-label="Visualización de audio" role="img">
      <canvas ref={canvasRef} />
      <span className="audio-visualizer-badge">SPECTRUM</span>
    </div>
  )
}
