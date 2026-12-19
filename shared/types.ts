/**
 * Tipos compartidos entre el Main Process, el Preload y el Renderer.
 * Este archivo no debe importar APIs de Node ni de Electron.
 */

export type SongStatus = 'pending' | 'approved' | 'needs_work' | 'rejected'

export type StatusFilter = SongStatus | 'all'

export const SONG_STATUSES: readonly SongStatus[] = [
  'pending',
  'approved',
  'needs_work',
  'rejected',
]

export const CHECKLIST_KEYS = [
  'lyrics_ok',
  'vocals_ok',
  'beat_ok',
  'mix_ok',
  'master_ok',
] as const

export type ChecklistKey = (typeof CHECKLIST_KEYS)[number]

export type Checklist = Record<ChecklistKey, boolean>

export const EMPTY_CHECKLIST: Checklist = {
  lyrics_ok: false,
  vocals_ok: false,
  beat_ok: false,
  mix_ok: false,
  master_ok: false,
}

export interface Artist {
  id: number
  name: string
  vocal_range: string
  genre: string
  contact_info: string
  notes: string
  created_at: string
}

export interface ArtistWithCount extends Artist {
  song_count: number
}

export interface ArtistPatch {
  name?: string
  vocal_range?: string
  genre?: string
  contact_info?: string
  notes?: string
}

export interface Song {
  id: number
  artist_id: number
  artist_name: string
  title: string
  metadata: SongMetadata
  file_path: string
  file_name: string
  duration_sec: number
  bitrate_kbps: number | null
  format: string
  status: SongStatus
  score: number | null
  lyrics: string
  producer_notes: string
  checklist: Checklist
  cover_path: string | null
  missing: boolean
  created_at: string
  updated_at: string
}

export interface SongMetadata {
  album: string
  album_artist: string
  genre: string
  year: number | null
  track_number: number | null
  disc_number: number | null
  composer: string
  comment: string
}

export interface SongPatch {
  title?: string
  metadata?: SongMetadata
  status?: SongStatus
  score?: number | null
  lyrics?: string
  producer_notes?: string
  checklist?: Checklist
  artist_id?: number
}

export interface HistoryEntry {
  id: number
  song_id: number
  song_title: string
  action: string
  created_at: string
}

export interface SongFilter {
  includeWeb?: boolean
  rootPath: string | null
  status: StatusFilter
  artistId: number | null
  search: string
  format?: string | null
  genre?: string
  minDurationSec?: number | null
  maxDurationSec?: number | null
  minBitrateKbps?: number | null
  maxBitrateKbps?: number | null
  minScore?: number | null
  hasLyrics?: boolean | null
  missing?: boolean | null
}

export interface Root {
  id: number
  path: string
  name: string
  added_at: string
  last_scan_at: string | null
  song_count: number
}

export interface Playlist {
  id: number
  name: string
  created_at: string
  updated_at: string
  song_count: number
}

export interface LibraryStats {
  total: number
  pending: number
  approved: number
  needs_work: number
  rejected: number
  missing: number
}

export type ScanPhase = 'discovering' | 'analyzing' | 'finalizing' | 'done'

export interface ScanProgress {
  rootPath: string
  phase: ScanPhase
  processed: number
  total: number
  added: number
  updated: number
  currentFile: string | null
}

export interface ScanError {
  filePath: string
  message: string
}

export interface ScanResult {
  rootPath: string
  cancelled: boolean
  discovered: number
  added: number
  updated: number
  moved: number
  missing: number
  errors: ScanError[]
  durationMs: number
}

export type ToastKind = 'success' | 'error' | 'info'

export interface AppInfo {
  version: string
  platform: string
  databasePath: string
}

export interface BackupResult {
  path: string
  songs: number
  artists: number
  playlists: number
  roots: number
  includesCovers: boolean
}

/**
 * Estado de reproducción que el Renderer comparte con el Main para mantener
 * actualizado el icono de la bandeja del sistema.
 */
export interface TrayState {
  title: string | null
  artist: string | null
  isPlaying: boolean
  hasTrack: boolean
}

export type TrayCommand = 'play-pause' | 'next' | 'previous'

export interface WindowState {
  maximized: boolean
}

export interface AppearanceState {
  theme: string
  effects: string
}
