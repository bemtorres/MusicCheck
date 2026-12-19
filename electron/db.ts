import { validLink, type YouTubeLink } from '../shared/youtube'
import fs from 'node:fs'
import path from 'node:path'
import Database from 'better-sqlite3'
import {
  CHECKLIST_KEYS,
  EMPTY_CHECKLIST,
  SONG_STATUSES,
  type Artist,
  type ArtistPatch,
  type ArtistWithCount,
  type Checklist,
  type LibraryStats,
  type Playlist,
  type Root,
  type Song,
  type SongMetadata,
  type HistoryEntry,
  type SongFilter,
  type SongPatch,
  type SongStatus,
} from '../shared/types'

type Db = Database.Database

let database: Db | null = null
let databasePath = ''

interface ArtistRow {
  id: number
  name: string
  vocal_range: string
  genre: string
  contact_info: string
  notes: string
  created_at: string
}

interface SongRow {
  id: number
  artist_id: number
  artist_name: string
  title: string
  metadata_json: string
  file_path: string
  file_name: string
  duration_sec: number
  bitrate_kbps: number | null
  format: string
  status: SongStatus
  score: number | null
  lyrics: string
  producer_notes: string
  checklist_json: string
  cover_path: string | null
  missing: number
  created_at: string
  updated_at: string
}

interface RootRow {
  id: number
  path: string
  name: string
  added_at: string
  last_scan_at: string | null
}

interface PlaylistRow {
  id: number
  name: string
  created_at: string
  updated_at: string
  song_count?: number
}

const DEFAULT_CHECKLIST_JSON =
  '{"lyrics_ok":false,"vocals_ok":false,"beat_ok":false,"mix_ok":false,"master_ok":false}'

function nowIso(): string {
  return new Date().toISOString()
}

function withTrailingSeparator(targetPath: string): string {
  return targetPath.endsWith(path.sep) ? targetPath : targetPath + path.sep
}

function prefixForQuery(rootPath: string): string {
  return withTrailingSeparator(path.resolve(rootPath)).toLowerCase()
}

function parseChecklist(raw: string): Checklist {
  try {
    const parsed = JSON.parse(raw) as Partial<Record<string, unknown>>
    const checklist = { ...EMPTY_CHECKLIST }
    for (const key of CHECKLIST_KEYS) {
      checklist[key] = Boolean(parsed?.[key])
    }
    return checklist
  } catch {
    return { ...EMPTY_CHECKLIST }
  }
}

function normalizeChecklist(input: Checklist): Checklist {
  const checklist = { ...EMPTY_CHECKLIST }
  for (const key of CHECKLIST_KEYS) {
    checklist[key] = Boolean(input?.[key])
  }
  return checklist
}

function mapSong(row: SongRow): Song {
  return {
    id: row.id,
    artist_id: row.artist_id,
    artist_name: row.artist_name,
    title: row.title,
    metadata: parseSongMetadata(row.metadata_json),
    file_path: row.file_path,
    file_name: row.file_name,
    duration_sec: Number(row.duration_sec) || 0,
    bitrate_kbps: row.bitrate_kbps === null ? null : Number(row.bitrate_kbps),
    format: row.format,
    status: row.status,
    score: row.score === null ? null : Number(row.score),
    lyrics: row.lyrics,
    producer_notes: row.producer_notes,
    checklist: parseChecklist(row.checklist_json),
    cover_path: row.cover_path ?? null,
    missing: row.missing === 1,
    created_at: row.created_at,
    updated_at: row.updated_at,
  }
}

const EMPTY_SONG_METADATA: SongMetadata = {
  album: '', album_artist: '', genre: '', year: null,
  track_number: null, disc_number: null, composer: '', comment: '',
}

function parseSongMetadata(raw: string | undefined): SongMetadata {
  try {
    const value = JSON.parse(raw || '{}') as Partial<SongMetadata>
    return {
      album: typeof value.album === 'string' ? value.album : '',
      album_artist: typeof value.album_artist === 'string' ? value.album_artist : '',
      genre: typeof value.genre === 'string' ? value.genre : '',
      year: typeof value.year === 'number' && Number.isInteger(value.year) ? value.year : null,
      track_number: typeof value.track_number === 'number' && Number.isInteger(value.track_number) ? value.track_number : null,
      disc_number: typeof value.disc_number === 'number' && Number.isInteger(value.disc_number) ? value.disc_number : null,
      composer: typeof value.composer === 'string' ? value.composer : '',
      comment: typeof value.comment === 'string' ? value.comment : '',
    }
  } catch {
    return { ...EMPTY_SONG_METADATA }
  }
}

function mapArtist(row: ArtistRow): Artist {
  return {
    id: row.id,
    name: row.name,
    vocal_range: row.vocal_range,
    genre: row.genre,
    contact_info: row.contact_info,
    notes: row.notes,
    created_at: row.created_at,
  }
}

/* -------------------------------------------------------------------------- */
/*                              Inicialización                                */
/* -------------------------------------------------------------------------- */

export function initDatabase(userDataPath: string): void {
  if (database) return

  fs.mkdirSync(userDataPath, { recursive: true })
  databasePath = path.join(userDataPath, 'musiccheck.db')
  database = new Database(databasePath)

  database.pragma('journal_mode = WAL')
  database.pragma('synchronous = NORMAL')
  database.pragma('foreign_keys = ON')
  database.pragma('busy_timeout = 5000')

  migrate(database)
  migrateYouTubeLinks()
}

export function getDatabasePath(): string {
  return databasePath
}

/**
 * Carpeta donde se cachean las carátulas extraídas de los archivos. Vive junto
 * a la base de datos para que todo el estado local quede en el mismo lugar.
 */
export function getCoversDirectory(): string {
  if (!databasePath) {
    throw new Error('La base de datos no ha sido inicializada')
  }
  return path.join(path.dirname(databasePath), 'covers')
}

export function getDb(): Db {
  if (!database) {
    throw new Error('La base de datos no ha sido inicializada')
  }
  return database
}

export function closeDatabase(): void {
  if (database) {
    database.close()
    database = null
  }
}

function migrate(db: Db): void {
  const version = db.pragma('user_version', { simple: true }) as number

  if (version < 1) {
    db.transaction(() => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS artists (
          id           INTEGER PRIMARY KEY AUTOINCREMENT,
          name         TEXT NOT NULL COLLATE NOCASE UNIQUE,
          vocal_range  TEXT NOT NULL DEFAULT '',
          genre        TEXT NOT NULL DEFAULT '',
          contact_info TEXT NOT NULL DEFAULT '',
          notes        TEXT NOT NULL DEFAULT '',
          created_at   TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS songs (
          id             INTEGER PRIMARY KEY AUTOINCREMENT,
          artist_id      INTEGER NOT NULL REFERENCES artists(id) ON DELETE RESTRICT,
          title          TEXT NOT NULL,
          file_path      TEXT NOT NULL UNIQUE,
          file_name      TEXT NOT NULL,
          duration_sec   REAL NOT NULL DEFAULT 0,
          bitrate_kbps   INTEGER,
          format         TEXT NOT NULL DEFAULT '',
          status         TEXT NOT NULL DEFAULT 'pending'
                         CHECK (status IN ('pending','approved','needs_work','rejected')),
          score          INTEGER CHECK (score IS NULL OR (score BETWEEN 1 AND 5)),
          lyrics         TEXT NOT NULL DEFAULT '',
          producer_notes TEXT NOT NULL DEFAULT '',
          checklist_json TEXT NOT NULL DEFAULT '${DEFAULT_CHECKLIST_JSON}',
          missing        INTEGER NOT NULL DEFAULT 0 CHECK (missing IN (0,1)),
          fingerprint    TEXT,
          created_at     TEXT NOT NULL,
          updated_at     TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_songs_artist      ON songs(artist_id);
        CREATE INDEX IF NOT EXISTS idx_songs_status      ON songs(status);
        CREATE INDEX IF NOT EXISTS idx_songs_missing     ON songs(missing);
        CREATE INDEX IF NOT EXISTS idx_songs_fingerprint ON songs(fingerprint);

        CREATE TABLE IF NOT EXISTS roots (
          id           INTEGER PRIMARY KEY AUTOINCREMENT,
          path         TEXT NOT NULL UNIQUE,
          name         TEXT NOT NULL,
          added_at     TEXT NOT NULL,
          last_scan_at TEXT
        );

        CREATE TABLE IF NOT EXISTS settings (
          key   TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `)
      db.pragma('user_version = 1')
    })()
  }

  if (version < 2) {
    db.transaction(() => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS playlists (
          id         INTEGER PRIMARY KEY AUTOINCREMENT,
          name       TEXT NOT NULL COLLATE NOCASE UNIQUE,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS playlist_items (
          playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
          song_id     INTEGER NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
          position    INTEGER NOT NULL,
          added_at    TEXT NOT NULL,
          PRIMARY KEY (playlist_id, song_id)
        );

        CREATE INDEX IF NOT EXISTS idx_playlist_items_order
          ON playlist_items(playlist_id, position);
        CREATE INDEX IF NOT EXISTS idx_playlist_items_song
          ON playlist_items(song_id);
      `)
      db.pragma('user_version = 2')
    })()
  }

  if (version < 3) {
    db.transaction(() => {
      // Ruta del archivo de carátula cacheado en disco (userData/covers).
      // Se guarda aparte para no inflar la base de datos ni las respuestas IPC.
      db.exec('ALTER TABLE songs ADD COLUMN cover_path TEXT')
      db.pragma('user_version = 3')
    })()
  }

  if (version < 4) {
    db.transaction(() => {
      db.exec("ALTER TABLE songs ADD COLUMN metadata_json TEXT NOT NULL DEFAULT '{}'")
      db.pragma('user_version = 4')
    })()
  }

  if (version < 5) {
    db.transaction(() => {
      db.exec(`
        CREATE TABLE IF NOT EXISTS song_history (
          id            INTEGER PRIMARY KEY AUTOINCREMENT,
          song_id       INTEGER NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
          song_title    TEXT NOT NULL,
          action        TEXT NOT NULL,
          snapshot_json TEXT NOT NULL,
          created_at    TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_song_history_song ON song_history(song_id, created_at DESC);
      `)
      db.pragma('user_version = 5')
    })()
  }
}

/* -------------------------------------------------------------------------- */
/*                                Carpetas                                    */
/* -------------------------------------------------------------------------- */

function rootSongCount(rootPath: string): number {
  const row = getDb()
    .prepare('SELECT COUNT(*) AS count FROM songs WHERE instr(lower(file_path), ?) = 1')
    .get(prefixForQuery(rootPath)) as { count: number }
  return row.count
}

function toRoot(row: RootRow): Root {
  return {
    id: row.id,
    path: row.path,
    name: row.name,
    added_at: row.added_at,
    last_scan_at: row.last_scan_at,
    song_count: rootSongCount(row.path),
  }
}

export function listRoots(): Root[] {
  const rows = getDb()
    .prepare('SELECT * FROM roots ORDER BY added_at ASC')
    .all() as RootRow[]
  return rows.map(toRoot)
}

export function getActiveRoot(): Root | null {
  const db = getDb()
  const setting = db
    .prepare("SELECT value FROM settings WHERE key = 'active_root'")
    .get() as { value: string } | undefined

  let row: RootRow | undefined
  if (setting?.value) {
    row = db
      .prepare('SELECT * FROM roots WHERE lower(path) = lower(?)')
      .get(setting.value) as RootRow | undefined
  }

  if (!row) {
    row = db.prepare('SELECT * FROM roots ORDER BY added_at ASC LIMIT 1').get() as
      | RootRow
      | undefined
  }

  return row ? toRoot(row) : null
}

export function addRoot(rootPath: string): Root {
  const db = getDb()
  const resolved = path.resolve(rootPath)

  const existing = db
    .prepare('SELECT * FROM roots WHERE lower(path) = lower(?)')
    .get(resolved) as RootRow | undefined

  if (existing) return toRoot(existing)

  const info = db
    .prepare('INSERT INTO roots (path, name, added_at) VALUES (?, ?, ?)')
    .run(resolved, path.basename(resolved) || resolved, nowIso())

  const row = db
    .prepare('SELECT * FROM roots WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as RootRow
  return toRoot(row)
}

export function setActiveRoot(rootPath: string): void {
  getDb()
    .prepare(
      "INSERT INTO settings (key, value) VALUES ('active_root', ?) " +
        'ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    )
    .run(path.resolve(rootPath))
}

export function touchRootScan(rootPath: string): void {
  getDb()
    .prepare('UPDATE roots SET last_scan_at = ? WHERE lower(path) = lower(?)')
    .run(nowIso(), path.resolve(rootPath))
}

export function listRootPaths(): string[] {
  const rows = getDb().prepare('SELECT path FROM roots').all() as { path: string }[]
  return rows.map((row) => row.path)
}

/* -------------------------------------------------------------------------- */
/*                                 Artistas                                   */
/* -------------------------------------------------------------------------- */

export function listArtists(rootPath: string | null, includeWeb = false): ArtistWithCount[] {
  const prefix = rootPath ? prefixForQuery(rootPath) : null

  const sql = `
    SELECT a.*, COUNT(s.id) AS song_count
    FROM artists a
    JOIN songs s ON s.artist_id = a.id
      AND ${catalogScope(rootPath, includeWeb)}
    GROUP BY a.id
    ORDER BY a.name COLLATE NOCASE ASC
  `

  const rows = getDb()
    .prepare(sql)
    .all(prefix ? { prefix } : {}) as (ArtistRow & { song_count: number })[]

  return rows.map((row) => ({ ...mapArtist(row), song_count: row.song_count }))
}

export function getArtist(artistId: number): ArtistWithCount | null {
  const row = getDb()
    .prepare(
      `SELECT a.*, COUNT(s.id) AS song_count
       FROM artists a
       LEFT JOIN songs s ON s.artist_id = a.id
       WHERE a.id = ?
       GROUP BY a.id`,
    )
    .get(artistId) as (ArtistRow & { song_count: number }) | undefined

  return row ? { ...mapArtist(row), song_count: row.song_count } : null
}

export function upsertArtistByName(rawName: string): number {
  const db = getDb()
  const name = rawName.trim() || 'Artista desconocido'

  const inserted = db
    .prepare(
      `INSERT INTO artists (name, created_at) VALUES (?, ?)
       ON CONFLICT(name) DO NOTHING
       RETURNING id`,
    )
    .get(name, nowIso()) as { id: number } | undefined

  if (inserted) return inserted.id

  const existing = db
    .prepare('SELECT id FROM artists WHERE name = ?')
    .get(name) as { id: number } | undefined

  if (!existing) throw new Error(`No se pudo crear el artista "${name}"`)
  return existing.id
}

export function updateArtist(artistId: number, patch: ArtistPatch): ArtistWithCount {
  const db = getDb()
  const existing = getArtist(artistId)
  if (!existing) throw new Error('Artista no encontrado')

  const sets: string[] = []
  const values: unknown[] = []

  if (patch.name !== undefined) {
    const name = String(patch.name).trim()
    if (!name) throw new Error('El nombre del artista no puede estar vacío')
    sets.push('name = ?')
    values.push(name)
  }

  const textFields: Array<[keyof ArtistPatch, string]> = [
    ['vocal_range', 'vocal_range'],
    ['genre', 'genre'],
    ['contact_info', 'contact_info'],
    ['notes', 'notes'],
  ]

  for (const [key, column] of textFields) {
    const value = patch[key]
    if (value !== undefined) {
      sets.push(`${column} = ?`)
      values.push(String(value))
    }
  }

  if (sets.length > 0) {
    try {
      db.prepare(`UPDATE artists SET ${sets.join(', ')} WHERE id = ?`).run(...values, artistId)
    } catch (error) {
      if ((error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new Error('Ya existe un artista con ese nombre')
      }
      throw error
    }
  }

  return getArtist(artistId)!
}

/* -------------------------------------------------------------------------- */
/*                                  Listas                                    */
/* -------------------------------------------------------------------------- */

function mapPlaylist(row: PlaylistRow): Playlist {
  return {
    id: row.id,
    name: row.name,
    created_at: row.created_at,
    updated_at: row.updated_at,
    song_count: Number(row.song_count ?? 0),
  }
}

function assertPlaylistName(rawName: string): string {
  const name = rawName.trim()
  if (!name) throw new Error('El nombre de la lista no puede estar vacío')
  if (name.length > 80) throw new Error('El nombre de la lista es demasiado largo')
  return name
}

function playlistUniqueError(error: unknown): never {
  if ((error as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
    throw new Error('Ya existe una lista con ese nombre')
  }
  throw error
}

export function listPlaylists(): Playlist[] {
  const rows = getDb()
    .prepare(
      `SELECT p.*, COUNT(pi.song_id) AS song_count
       FROM playlists p
       LEFT JOIN playlist_items pi ON pi.playlist_id = p.id
       GROUP BY p.id
       ORDER BY p.name COLLATE NOCASE ASC`,
    )
    .all() as PlaylistRow[]

  return rows.map(mapPlaylist)
}

export function getPlaylist(playlistId: number): Playlist | null {
  const row = getDb()
    .prepare(
      `SELECT p.*, COUNT(pi.song_id) AS song_count
       FROM playlists p
       LEFT JOIN playlist_items pi ON pi.playlist_id = p.id
       WHERE p.id = ?
       GROUP BY p.id`,
    )
    .get(playlistId) as PlaylistRow | undefined

  return row ? mapPlaylist(row) : null
}

export function createPlaylist(rawName: string): Playlist {
  const name = assertPlaylistName(rawName)
  const timestamp = nowIso()

  try {
    const info = getDb()
      .prepare('INSERT INTO playlists (name, created_at, updated_at) VALUES (?, ?, ?)')
      .run(name, timestamp, timestamp)
    return getPlaylist(Number(info.lastInsertRowid))!
  } catch (error) {
    playlistUniqueError(error)
  }
}

export function renamePlaylist(playlistId: number, rawName: string): Playlist {
  const name = assertPlaylistName(rawName)
  if (!getPlaylist(playlistId)) throw new Error('Lista no encontrada')

  try {
    getDb()
      .prepare('UPDATE playlists SET name = ?, updated_at = ? WHERE id = ?')
      .run(name, nowIso(), playlistId)
  } catch (error) {
    playlistUniqueError(error)
  }

  return getPlaylist(playlistId)!
}

export function deletePlaylist(playlistId: number): void {
  if (!getPlaylist(playlistId)) throw new Error('Lista no encontrada')
  getDb().prepare('DELETE FROM playlists WHERE id = ?').run(playlistId)
}

export function listPlaylistSongs(playlistId: number): Song[] {
  if (!getPlaylist(playlistId)) throw new Error('Lista no encontrada')

  const rows = getDb()
    .prepare(
      `SELECT s.*, a.name AS artist_name
       FROM playlist_items pi
       JOIN songs s ON s.id = pi.song_id
       JOIN artists a ON a.id = s.artist_id
       WHERE pi.playlist_id = ?
       ORDER BY pi.position ASC, pi.added_at ASC`,
    )
    .all(playlistId) as SongRow[]

  return rows.map(mapSong)
}

export function addSongToPlaylist(playlistId: number, songId: number): boolean {
  const db = getDb()
  if (!getPlaylist(playlistId)) throw new Error('Lista no encontrada')

  const song = db.prepare('SELECT id FROM songs WHERE id = ?').get(songId)
  if (!song) throw new Error('Canción no encontrada')

  const info = db
    .prepare(
      `INSERT OR IGNORE INTO playlist_items (playlist_id, song_id, position, added_at)
       SELECT ?, ?, COALESCE(MAX(position), -1) + 1, ?
       FROM playlist_items
       WHERE playlist_id = ?`,
    )
    .run(playlistId, songId, nowIso(), playlistId)

  if (info.changes > 0) {
    db.prepare('UPDATE playlists SET updated_at = ? WHERE id = ?').run(nowIso(), playlistId)
    return true
  }

  return false
}

export function removeSongFromPlaylist(playlistId: number, songId: number): void {
  const db = getDb()
  if (!getPlaylist(playlistId)) throw new Error('Lista no encontrada')

  db.transaction(() => {
    db.prepare('DELETE FROM playlist_items WHERE playlist_id = ? AND song_id = ?').run(
      playlistId,
      songId,
    )

    // Compacta posiciones para que el orden persistido siempre sea 0..n-1.
    const rows = db
      .prepare('SELECT song_id FROM playlist_items WHERE playlist_id = ? ORDER BY position ASC')
      .all(playlistId) as { song_id: number }[]

    const updatePosition = db.prepare(
      'UPDATE playlist_items SET position = ? WHERE playlist_id = ? AND song_id = ?',
    )
    rows.forEach((row, index) => updatePosition.run(index, playlistId, row.song_id))

    db.prepare('UPDATE playlists SET updated_at = ? WHERE id = ?').run(nowIso(), playlistId)
  })()
}

/**
 * Persiste el orden completo de una lista. El renderer envía todos los ids
 * visibles en su orden actual; se valida que coincidan exactamente con la BD
 * para evitar corromper el orden si otra acción cambió la lista entre medias.
 */
export function reorderPlaylist(playlistId: number, songIds: number[]): void {
  const db = getDb()
  if (!getPlaylist(playlistId)) throw new Error('Lista no encontrada')

  const currentRows = db
    .prepare('SELECT song_id FROM playlist_items WHERE playlist_id = ? ORDER BY position ASC')
    .all(playlistId) as { song_id: number }[]
  const currentIds = currentRows.map((row) => row.song_id)

  const requested = new Set(songIds)
  if (
    songIds.length !== currentIds.length ||
    requested.size !== songIds.length ||
    currentIds.some((id) => !requested.has(id))
  ) {
    throw new Error('La lista cambió. Vuelve a intentarlo.')
  }

  const updatePosition = db.prepare(
    'UPDATE playlist_items SET position = ? WHERE playlist_id = ? AND song_id = ?',
  )

  db.transaction(() => {
    songIds.forEach((songId, position) => updatePosition.run(position, playlistId, songId))
    db.prepare('UPDATE playlists SET updated_at = ? WHERE id = ?').run(nowIso(), playlistId)
  })()
}

export function getSongPlaylistIds(songId: number): number[] {
  const rows = getDb()
    .prepare(
      `SELECT pi.playlist_id
       FROM playlist_items pi
       WHERE pi.song_id = ?
       ORDER BY pi.playlist_id ASC`,
    )
    .all(songId) as { playlist_id: number }[]

  return rows.map((row) => row.playlist_id)
}

/* -------------------------------------------------------------------------- */
/*                                  Canciones                                 */
/* -------------------------------------------------------------------------- */

export function saveWebLink(link: YouTubeLink): Song {
  const db = getDb()
  const url = link.kind === 'playlist'
    ? 'https://www.youtube.com/playlist?list=' + link.id
    : 'https://www.youtube.com/watch?v=' + link.id
  const previous = db.prepare('SELECT id FROM songs WHERE file_path = ?').get(url) as { id: number } | undefined
  if (previous) return getSong(previous.id)!
  const artist = upsertArtistByName('YouTube')
  const now = nowIso()
  const result = db.prepare(`INSERT INTO songs
    (artist_id, title, file_path, file_name, format, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'WEB', ?, ?)`).run(artist, link.title, url, link.id, now, now)
  return getSong(Number(result.lastInsertRowid))!
}

function migrateYouTubeLinks() {
  const db = getDb()
  const rows = db.prepare("SELECT key, value FROM settings WHERE key GLOB 'youtube:video:*' OR key GLOB 'youtube:playlist:*'").all() as { key: string; value: string }[]
  db.transaction(() => {
    for (const row of rows) {
      let link: YouTubeLink
      try { link = JSON.parse(row.value) } catch { continue }
      if (!validLink(link)) continue
      saveWebLink(link)
      db.prepare('DELETE FROM settings WHERE key = ?').run(row.key)
    }
  })()
}

// Los videos son globales. El escáner solo gestiona rutas del disco.
function catalogScope(root: string | null, includeWeb: boolean) {
  if (!root) return includeWeb ? "s.format = 'WEB'" : "s.format <> 'WEB'"
  const local = 'instr(lower(s.file_path), @prefix) = 1'
  return includeWeb ? '(' + local + " OR s.format = 'WEB')" : local
}

export function listSongs(filter: SongFilter): Song[] {
  const where: string[] = []
  const params: Record<string, string | number> = {}

  if (!filter.rootPath) where.push(catalogScope(null, !!filter.includeWeb))
  if (filter.rootPath) {
    where.push(catalogScope(filter.rootPath, !!filter.includeWeb))
    params.prefix = prefixForQuery(filter.rootPath)
  }

  if (filter.status !== 'all') {
    where.push('s.status = @status')
    params.status = filter.status
  }

  if (filter.artistId !== null) {
    where.push('s.artist_id = @artistId')
    params.artistId = filter.artistId
  }

  if (filter.format) {
    where.push('upper(s.format) = @format')
    params.format = filter.format.toUpperCase()
  }
  if (filter.genre?.trim()) {
    where.push("lower(s.metadata_json) LIKE @genre")
    params.genre = `%${filter.genre.trim().toLowerCase()}%`
  }
  if (filter.minDurationSec != null) {
    where.push('s.duration_sec >= @minDurationSec')
    params.minDurationSec = filter.minDurationSec
  }
  if (filter.maxDurationSec != null) {
    where.push('s.duration_sec <= @maxDurationSec')
    params.maxDurationSec = filter.maxDurationSec
  }
  if (filter.minBitrateKbps != null) {
    where.push('s.bitrate_kbps >= @minBitrateKbps')
    params.minBitrateKbps = filter.minBitrateKbps
  }
  if (filter.maxBitrateKbps != null) {
    where.push('s.bitrate_kbps <= @maxBitrateKbps')
    params.maxBitrateKbps = filter.maxBitrateKbps
  }
  if (filter.minScore != null) {
    where.push('s.score >= @minScore')
    params.minScore = filter.minScore
  }
  if (filter.hasLyrics != null) where.push(filter.hasLyrics ? "length(trim(s.lyrics)) > 0" : "length(trim(s.lyrics)) = 0")
  if (filter.missing != null) {
    where.push('s.missing = @missing')
    params.missing = filter.missing ? 1 : 0
  }

  const search = filter.search.trim().toLowerCase()
  if (search) {
    where.push(
      '(lower(s.title) LIKE @search OR lower(s.lyrics) LIKE @search ' +
        'OR lower(s.producer_notes) LIKE @search OR lower(a.name) LIKE @search ' +
        'OR lower(s.metadata_json) LIKE @search)',
    )
    params.search = `%${search}%`
  }

  const sql = `
    SELECT s.*, a.name AS artist_name
    FROM songs s
    JOIN artists a ON a.id = s.artist_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY s.missing ASC, a.name COLLATE NOCASE ASC, s.title COLLATE NOCASE ASC
  `

  const rows = getDb().prepare(sql).all(params) as SongRow[]
  return rows.map(mapSong)
}

export function getSong(songId: number): Song | null {
  const row = getDb()
    .prepare(
      `SELECT s.*, a.name AS artist_name
       FROM songs s
       JOIN artists a ON a.id = s.artist_id
       WHERE s.id = ?`,
    )
    .get(songId) as SongRow | undefined

  return row ? mapSong(row) : null
}

export function getSongFilePath(songId: number): string | null {
  const row = getDb()
    .prepare("SELECT file_path FROM songs WHERE id = ? AND format <> 'WEB'")
    .get(songId) as { file_path: string } | undefined
  return row?.file_path ?? null
}

export function updateSong(songId: number, patch: SongPatch): Song {
  const db = getDb()
  const existing = getSong(songId)
  if (!existing) throw new Error('Canción no encontrada')

  const sets: string[] = []
  const values: unknown[] = []

  if (patch.title !== undefined) {
    const title = String(patch.title).trim()
    if (!title) throw new Error('El título no puede estar vacío')
    sets.push('title = ?')
    values.push(title)
  }

  if (patch.metadata !== undefined) {
    const metadata = parseSongMetadata(JSON.stringify(patch.metadata))
    if (metadata.year !== null && (metadata.year < 0 || metadata.year > 9999)) {
      throw new Error('El año no es válido')
    }
    for (const value of [metadata.track_number, metadata.disc_number]) {
      if (value !== null && (value < 1 || value > 9999)) {
        throw new Error('La numeración no es válida')
      }
    }
    sets.push('metadata_json = ?')
    values.push(JSON.stringify(metadata))
  }

  if (patch.status !== undefined) {
    if (!SONG_STATUSES.includes(patch.status)) {
      throw new Error('Estado de canción no válido')
    }
    sets.push('status = ?')
    values.push(patch.status)
  }

  if (patch.score !== undefined) {
    if (patch.score !== null) {
      if (!Number.isInteger(patch.score) || patch.score < 1 || patch.score > 5) {
        throw new Error('El puntaje debe ser un entero entre 1 y 5')
      }
      sets.push('score = ?')
      values.push(patch.score)
    } else {
      sets.push('score = NULL')
    }
  }

  if (patch.lyrics !== undefined) {
    sets.push('lyrics = ?')
    values.push(String(patch.lyrics))
  }

  if (patch.producer_notes !== undefined) {
    sets.push('producer_notes = ?')
    values.push(String(patch.producer_notes))
  }

  if (patch.checklist !== undefined) {
    sets.push('checklist_json = ?')
    values.push(JSON.stringify(normalizeChecklist(patch.checklist)))
  }

  if (patch.artist_id !== undefined) {
    if (!Number.isInteger(patch.artist_id)) throw new Error('Artista no válido')
    const artist = db.prepare('SELECT id FROM artists WHERE id = ?').get(patch.artist_id)
    if (!artist) throw new Error('Artista no encontrado')
    sets.push('artist_id = ?')
    values.push(patch.artist_id)
  }

  if (sets.length === 0) return existing

  recordSongHistory(existing, patch.metadata ? 'Edición de metadatos' : 'Edición de canción')

  sets.push('updated_at = ?')
  values.push(nowIso())

  db.prepare(`UPDATE songs SET ${sets.join(', ')} WHERE id = ?`).run(...values, songId)
  return getSong(songId)!
}

function recordSongHistory(song: Song, action: string): void {
  const db = getDb()
  db.prepare(
    `INSERT INTO song_history (song_id, song_title, action, snapshot_json, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(song.id, song.title, action, JSON.stringify(song), nowIso())
  db.prepare(
    `DELETE FROM song_history WHERE song_id = ? AND id NOT IN
      (SELECT id FROM song_history WHERE song_id = ? ORDER BY id DESC LIMIT 50)`,
  ).run(song.id, song.id)
}

export function listSongHistory(songId: number): HistoryEntry[] {
  return getDb().prepare(
    `SELECT id, song_id, song_title, action, created_at
     FROM song_history WHERE song_id = ? ORDER BY id DESC LIMIT 50`,
  ).all(songId) as HistoryEntry[]
}

export function undoSong(songId: number): Song {
  const db = getDb()
  const row = db.prepare(
    'SELECT id, snapshot_json FROM song_history WHERE song_id = ? ORDER BY id DESC LIMIT 1',
  ).get(songId) as { id: number; snapshot_json: string } | undefined
  if (!row) throw new Error('No hay cambios para deshacer')

  const snapshot = JSON.parse(row.snapshot_json) as Song
  db.transaction(() => {
    db.prepare(
      `UPDATE songs SET artist_id = ?, title = ?, metadata_json = ?, status = ?, score = ?,
       lyrics = ?, producer_notes = ?, checklist_json = ?, cover_path = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      snapshot.artist_id, snapshot.title, JSON.stringify(snapshot.metadata), snapshot.status,
      snapshot.score, snapshot.lyrics, snapshot.producer_notes, JSON.stringify(snapshot.checklist),
      snapshot.cover_path, nowIso(), songId,
    )
    db.prepare('DELETE FROM song_history WHERE id = ?').run(row.id)
  })()

  const restored = getSong(songId)
  if (!restored) throw new Error('Canción no encontrada después de deshacer')
  return restored
}

export function updateSongCover(songId: number, coverPath: string | null): Song {
  const song = getSong(songId)
  if (!song) throw new Error('Canción no encontrada')
  recordSongHistory(song, coverPath ? 'Cambio de carátula' : 'Eliminación de carátula')
  getDb().prepare('UPDATE songs SET cover_path = ?, updated_at = ? WHERE id = ?').run(coverPath, nowIso(), songId)
  const updated = getSong(songId)
  if (!updated) throw new Error('Canción no encontrada después de actualizar la carátula')
  return updated
}

export function getStats(rootPath: string | null, includeWeb = false): LibraryStats {
  const prefix = rootPath ? prefixForQuery(rootPath) : null
  const params = prefix ? { prefix } : {}

  const row = getDb()
    .prepare(
      `SELECT
         COUNT(*) AS total,
         COALESCE(SUM(CASE WHEN status = 'pending'    THEN 1 ELSE 0 END), 0) AS pending,
         COALESCE(SUM(CASE WHEN status = 'approved'   THEN 1 ELSE 0 END), 0) AS approved,
         COALESCE(SUM(CASE WHEN status = 'needs_work' THEN 1 ELSE 0 END), 0) AS needs_work,
         COALESCE(SUM(CASE WHEN status = 'rejected'   THEN 1 ELSE 0 END), 0) AS rejected,
         COALESCE(SUM(CASE WHEN missing = 1           THEN 1 ELSE 0 END), 0) AS missing
       FROM songs s WHERE ${catalogScope(rootPath, includeWeb)}`,
    )
    .get(params) as LibraryStats

  return {
    total: Number(row.total) || 0,
    pending: Number(row.pending) || 0,
    approved: Number(row.approved) || 0,
    needs_work: Number(row.needs_work) || 0,
    rejected: Number(row.rejected) || 0,
    missing: Number(row.missing) || 0,
  }
}

/* -------------------------------------------------------------------------- */
/*                          Operaciones del escáner                           */
/* -------------------------------------------------------------------------- */

export interface ExistingSongRef {
  id: number
  file_path: string
  file_name: string
}

export function findSongByPath(filePath: string): ExistingSongRef | null {
  const row = getDb()
    .prepare('SELECT id, file_path, file_name FROM songs WHERE lower(file_path) = lower(?)')
    .get(filePath) as ExistingSongRef | undefined
  return row ?? null
}

export function findSongsByFingerprint(
  fingerprint: string,
  fileName: string,
): ExistingSongRef[] {
  return getDb()
    .prepare(
      `SELECT id, file_path, file_name
       FROM songs
       WHERE fingerprint = ? AND lower(file_name) = lower(?)
       ORDER BY missing DESC, updated_at ASC`,
    )
    .all(fingerprint, fileName) as ExistingSongRef[]
}

export function insertSong(input: {
  artistId: number
  title: string
  metadata: SongMetadata
  filePath: string
  fileName: string
  durationSec: number
  bitrateKbps: number | null
  format: string
  fingerprint: string
  coverPath: string | null
}): number {
  const timestamp = nowIso()
  const info = getDb()
    .prepare(
      `INSERT INTO songs (
         artist_id, title, metadata_json, file_path, file_name, duration_sec, bitrate_kbps, format,
         status, score, lyrics, producer_notes, checklist_json, cover_path, missing,
         fingerprint, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, '', '', ?, ?, 0, ?, ?, ?)`,
    )
    .run(
      input.artistId,
      input.title,
      JSON.stringify(input.metadata),
      input.filePath,
      input.fileName,
      input.durationSec,
      input.bitrateKbps,
      input.format,
      DEFAULT_CHECKLIST_JSON,
      input.coverPath,
      input.fingerprint,
      timestamp,
      timestamp,
    )

  return Number(info.lastInsertRowid)
}

export function refreshSongFromDisk(input: {
  id: number
  filePath: string
  fileName: string
  durationSec: number
  bitrateKbps: number | null
  format: string
  fingerprint: string
  coverPath: string | null
}): void {
  getDb()
    .prepare(
      `UPDATE songs SET
         file_path = ?,
         file_name = ?,
         duration_sec = ?,
         bitrate_kbps = ?,
         format = ?,
         fingerprint = ?,
         cover_path = ?,
         missing = 0,
         updated_at = ?
       WHERE id = ?`,
    )
    .run(
      input.filePath,
      input.fileName,
      input.durationSec,
      input.bitrateKbps,
      input.format,
      input.fingerprint,
      input.coverPath,
      nowIso(),
      input.id,
    )
}

export function replaceSeenSongs(songIds: number[]): void {
  const db = getDb()
  db.exec('CREATE TEMP TABLE IF NOT EXISTS _scan_seen (id INTEGER PRIMARY KEY)')
  db.exec('DELETE FROM _scan_seen')
  const insert = db.prepare('INSERT OR IGNORE INTO _scan_seen (id) VALUES (?)')
  db.transaction((ids: number[]) => {
    for (const id of ids) insert.run(id)
  })(songIds)
}

export function markMissingUnderRoot(rootPath: string): number {
  const info = getDb()
    .prepare(
      `UPDATE songs
       SET missing = 1, updated_at = ?
       WHERE missing = 0
         AND instr(lower(file_path), ?) = 1
         AND id NOT IN (SELECT id FROM _scan_seen)`,
    )
    .run(nowIso(), prefixForQuery(rootPath))
  return info.changes
}

export function clearScanSeenTable(): void {
  getDb().exec('DELETE FROM _scan_seen')
}
