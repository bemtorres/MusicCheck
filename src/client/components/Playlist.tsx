import { useState } from 'react'
import { Music2, PlayCircle, PauseCircle, Plus, Check, Mic2 } from 'lucide-react'
import type { LanRequest, LanSessionMode, LanSong } from '../types'
import { formatDuration } from '../utils/format'

interface PlaylistProps {
  songs: LanSong[]
  currentIndex: number
  playing: boolean
  position: number
  duration: number
  onSelect: (index: number) => void
  coverUrl?: string
  mode?: LanSessionMode
  requests?: LanRequest[]
}

export function Playlist({
  songs,
  currentIndex,
  playing,
  position,
  duration,
  onSelect,
  coverUrl,
  mode = 'live',
  requests = [],
}: PlaylistProps) {
  const [expanded, setExpanded] = useState(false)

  const currentSong = songs[currentIndex]
  const requestMode = mode === 'requests'

  return (
    <div className="lan-playlist">
      {/* Current track header */}
      <div className="lan-current-track" onClick={() => setExpanded(!expanded)}>
        <div className="lan-current-cover">
          {coverUrl ? (
            <img src={coverUrl} alt="" loading="lazy" />
          ) : (
            <Music2 size={32} className="lan-no-cover" />
          )}
        </div>
        <div className="lan-current-info">
          <div className="lan-current-title">{currentSong?.title ?? 'No track'}</div>
          <div className="lan-current-artist">{currentSong?.artist ?? 'Unknown artist'}</div>
          <div className="lan-current-progress">
            <div
              className="lan-current-bar"
              style={{ width: duration > 0 ? `${(position / duration) * 100}%` : 0 }}
            />
          </div>
        </div>
        <button className="lan-expand-btn" aria-label={expanded ? 'Collapse' : 'Expand'}>
          {expanded ? '⌃' : '⌄'}
        </button>
      </div>

      {/* Expanded playlist */}
      {expanded && songs.length > 0 && (
        <ul className="lan-song-list" role="list">
          {songs.map((song, index) => {
            const request = requests.find((item) => item.songId === song.id)
            return (
              <li
                key={song.id}
                className={`lan-song-item ${index === currentIndex ? 'playing' : ''}`}
                onClick={() => onSelect(index)}
              >
                <div className="lan-song-index">
                  {index === currentIndex && playing ? (
                    <PauseCircle size={18} className="lan-playing-indicator" />
                  ) : index === currentIndex ? (
                    <PlayCircle size={18} className="lan-paused-indicator" />
                  ) : (
                    <span className="lan-track-number">{index + 1}</span>
                  )}
                </div>
                <div className="lan-song-info">
                  <div className="lan-song-title">{song.title}</div>
                  <div className="lan-song-artist">{song.artist}</div>
                </div>
                {requestMode ? (
                  <div
                    className={`lan-request-badge ${request ? 'requested' : ''}`}
                    title={request ? `${request.voters.length} voto(s)` : 'Pedir este tema'}
                  >
                    {request ? <Check size={16} /> : <Plus size={16} />}
                    {request ? request.voters.length : ''}
                  </div>
                ) : (
                  <div className="lan-song-duration">
                    {song.lyrics?.trim() ? (
                      <Mic2 size={12} className="lan-song-mic" aria-label="Tiene letra" />
                    ) : null}
                    {formatDuration(song.duration)}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}