import { useEffect, useMemo, useRef, useState } from 'react'
import { Mic2 } from 'lucide-react'

interface LyricsProps {
  lyrics?: string
  position: number
  duration: number
  playing: boolean
  /** Solo se puede saltar a una línea cuando el invitado controla la reproducción. */
  canSeek?: boolean
  onSeek?: (position: number) => void
}

interface LyricLine {
  text: string
  time: number | null
  blank: boolean
}

const LRC_TAG = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g

/**
 * Acepta letra plana o formato LRC (`[01:23.45] texto`). Si hay tiempos,
 * la línea activa se calcula con ellos; si no, se reparte la letra a lo
 * largo de la duración del tema.
 */
function parseLyrics(raw: string): { lines: LyricLine[]; timed: boolean } {
  const rows = raw.replace(/\r\n?/g, '\n').split('\n')
  const parsed: LyricLine[] = []
  let timedCount = 0

  for (const row of rows) {
    const matches = [...row.matchAll(LRC_TAG)]
    const text = row.replace(/\[[^\]]*\]/g, '').trim()

    if (matches.length > 0) {
      for (const match of matches) {
        const minutes = Number(match[1])
        const seconds = Number(match[2])
        const fraction = match[3] ? Number(`0.${match[3]}`) : 0
        parsed.push({ text, time: minutes * 60 + seconds + fraction, blank: false })
        timedCount += 1
      }
    } else {
      parsed.push({ text, time: null, blank: text.length === 0 })
    }
  }

  if (timedCount >= 2) {
    return {
      lines: parsed
        .filter((line) => line.time !== null)
        .sort((a, b) => (a.time ?? 0) - (b.time ?? 0)),
      timed: true,
    }
  }

  return { lines: parsed, timed: false }
}

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(total / 60)
  return `${minutes}:${String(total % 60).padStart(2, '0')}`
}

export function Lyrics({
  lyrics,
  position,
  duration,
  playing,
  canSeek = false,
  onSeek,
}: LyricsProps) {
  const { lines, timed } = useMemo(() => parseLyrics(lyrics ?? ''), [lyrics])
  const nonBlankIndices = useMemo(
    () => lines.reduce<number[]>((acc, line, index) => {
      if (!line.blank) acc.push(index)
      return acc
    }, []),
    [lines],
  )

  // Reloj local: la posición del host llega cada ~500 ms; interpolamos entre
  // mensajes para que el resaltado avance de forma fluida.
  const baseRef = useRef({ position, at: Date.now() })
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    baseRef.current = { position, at: Date.now() }
    setNow(Date.now())
  }, [position, playing, lyrics])

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [playing])

  const elapsed = playing ? Math.max(0, (now - baseRef.current.at) / 1000) : 0
  const effective = Math.min(
    duration > 0 ? duration : Number.POSITIVE_INFINITY,
    Math.max(0, baseRef.current.position + elapsed),
  )

  const activeIndex = useMemo(() => {
    if (nonBlankIndices.length === 0) return -1

    if (timed) {
      let current = -1
      for (let index = 0; index < lines.length; index += 1) {
        const time = lines[index].time
        if (time !== null && time <= effective) current = index
        else if (time !== null && time > effective) break
      }
      return current >= 0 ? current : nonBlankIndices[0]
    }

    const progress = duration > 0 ? Math.min(1, effective / duration) : 0
    const target = Math.min(
      nonBlankIndices.length - 1,
      Math.floor(progress * nonBlankIndices.length),
    )
    return nonBlankIndices[Math.max(0, target)]
  }, [lines, timed, effective, duration, nonBlankIndices])

  const activeRef = useRef<HTMLLIElement | null>(null)

  useEffect(() => {
    if (activeIndex < 0) return
    activeRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [activeIndex])

  const seekable = Boolean(canSeek && onSeek && duration > 0)

  const seekToLine = (index: number) => {
    if (!seekable || !onSeek) return
    const line = lines[index]
    if (timed) {
      if (line.time !== null) onSeek(line.time)
      return
    }
    const order = nonBlankIndices.indexOf(index)
    if (order < 0) return
    onSeek((order / Math.max(1, nonBlankIndices.length)) * duration)
  }

  if (!lyrics || lyrics.trim().length === 0) {
    return (
      <div className="lan-lyrics-empty">
        <Mic2 size={36} />
        <p>Este tema todavía no tiene letra.</p>
        <span>El host puede cargarla desde el inspector del tema.</span>
      </div>
    )
  }

  return (
    <div className="lan-lyrics">
      <div className="lan-lyrics-head">
        <div>
          <span className="lan-lyrics-title">Letra</span>
          <span className="lan-lyrics-subtitle">
            {timed ? 'Sincronizada' : 'Seguimiento estimado'}
          </span>
        </div>
        {seekable && <span className="lan-lyrics-hint">Tocá una línea para saltar</span>}
      </div>

      <ol className="lan-lyrics-scroll" aria-label="Letra de la canción">
        {lines.map((line, index) => {
          if (line.blank) {
            return <li key={`blank-${index}`} className="lan-lyrics-gap" aria-hidden="true" />
          }

          const isActive = index === activeIndex
          return (
            <li
              key={`${index}-${line.time ?? 'plain'}`}
              ref={isActive ? activeRef : undefined}
              className={`lan-lyrics-line ${isActive ? 'active' : ''} ${
                seekable ? 'seekable' : ''
              }`}
              onClick={() => seekToLine(index)}
            >
              {timed && line.time !== null && (
                <span className="lan-lyrics-time">{formatTime(line.time)}</span>
              )}
              <span className="lan-lyrics-text">{line.text}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
