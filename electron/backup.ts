import fs from 'node:fs'
import path from 'node:path'
import { getCoversDirectory, getDb, getDatabasePath } from './db'

const BACKUP_FORMAT = 'musiccheck-backup'
const BACKUP_VERSION = 1
const MAX_IMPORT_BYTES = 100 * 1024 * 1024
export const PROJECT_FILE_NAME = 'MusicCheck.mcheck'

export interface BackupResult {
  path: string
  songs: number
  artists: number
  playlists: number
  roots: number
  includesCovers: boolean
}

interface BackupPayload {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  appVersion: string
  tables: {
    settings: Array<{ key: string; value: string }>
    roots: Array<Record<string, unknown>>
    artists: Array<Record<string, unknown>>
    songs: Array<Record<string, unknown>>
    playlists: Array<Record<string, unknown>>
    playlistItems: Array<Record<string, unknown>>
    history: Array<Record<string, unknown>>
  }
}

function arrayTable(value: unknown, name: string): Array<Record<string, unknown>> {
  if (!Array.isArray(value) || value.length > 1_000_000) {
    throw new Error(`El backup tiene una tabla inválida: ${name}`)
  }
  return value as Array<Record<string, unknown>>
}

function stringField(row: Record<string, unknown>, key: string): string {
  if (typeof row[key] !== 'string') throw new Error(`El backup tiene un campo inválido: ${key}`)
  return row[key] as string
}

function numberField(row: Record<string, unknown>, key: string): number {
  if (typeof row[key] !== 'number' || !Number.isFinite(row[key])) {
    throw new Error(`El backup tiene un campo numérico inválido: ${key}`)
  }
  return row[key] as number
}

function snapshot(appVersion: string): BackupPayload {
  const db = getDb()
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    appVersion,
    tables: {
      settings: db.prepare('SELECT key, value FROM settings').all() as BackupPayload['tables']['settings'],
      roots: db.prepare('SELECT * FROM roots ORDER BY id').all() as Array<Record<string, unknown>>,
      artists: db.prepare('SELECT * FROM artists ORDER BY id').all() as Array<Record<string, unknown>>,
      songs: db.prepare('SELECT * FROM songs ORDER BY id').all() as Array<Record<string, unknown>>,
      playlists: db.prepare('SELECT * FROM playlists ORDER BY id').all() as Array<Record<string, unknown>>,
      playlistItems: db
        .prepare('SELECT * FROM playlist_items ORDER BY playlist_id, position')
        .all() as Array<Record<string, unknown>>,
      history: db
        .prepare('SELECT * FROM song_history ORDER BY id')
        .all() as Array<Record<string, unknown>>,
    },
  }
}

async function copyDirectory(source: string, targetDirectory: string): Promise<boolean> {
  if (!fs.existsSync(source)) return false
  await fs.promises.rm(targetDirectory, { recursive: true, force: true })
  await fs.promises.cp(source, targetDirectory, { recursive: true, force: true })
  return true
}

export async function exportBackup(targetPath: string, appVersion: string): Promise<BackupResult> {
  const payload = snapshot(appVersion)
  const absolutePath = path.resolve(targetPath)
  await fs.promises.mkdir(path.dirname(absolutePath), { recursive: true })

  const temporaryPath = `${absolutePath}.tmp-${process.pid}`
  await fs.promises.writeFile(temporaryPath, JSON.stringify(payload, null, 2), 'utf8')
  await fs.promises.rename(temporaryPath, absolutePath)

  const includesCovers = await copyDirectory(getCoversDirectory(), `${absolutePath}.covers`)
  return {
    path: absolutePath,
    songs: payload.tables.songs.length,
    artists: payload.tables.artists.length,
    playlists: payload.tables.playlists.length,
    roots: payload.tables.roots.length,
    includesCovers,
  }
}

export function getProjectFilePath(rootPath: string): string {
  return path.join(path.resolve(rootPath), PROJECT_FILE_NAME)
}

export async function saveProjectFile(rootPath: string, appVersion: string): Promise<BackupResult> {
  return exportBackup(getProjectFilePath(rootPath), appVersion)
}

function validatePayload(raw: unknown): BackupPayload {
  if (!raw || typeof raw !== 'object') throw new Error('El archivo no contiene un backup válido')
  const value = raw as Partial<BackupPayload>
  if (value.format !== BACKUP_FORMAT || value.version !== BACKUP_VERSION || !value.tables) {
    throw new Error('Formato de backup no compatible')
  }

  const tables = value.tables as Partial<BackupPayload['tables']>
  const settings = arrayTable(tables.settings, 'settings').map((row) => ({
    key: stringField(row, 'key'),
    value: stringField(row, 'value'),
  }))

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: typeof value.exportedAt === 'string' ? value.exportedAt : '',
    appVersion: typeof value.appVersion === 'string' ? value.appVersion : '',
    tables: {
      settings,
      roots: arrayTable(tables.roots, 'roots'),
      artists: arrayTable(tables.artists, 'artists'),
      songs: arrayTable(tables.songs, 'songs'),
      playlists: arrayTable(tables.playlists, 'playlists'),
      playlistItems: arrayTable(tables.playlistItems, 'playlistItems'),
      history: arrayTable(tables.history ?? [], 'history'),
    },
  }
}

export async function importBackup(sourcePath: string): Promise<BackupResult> {
  const absolutePath = path.resolve(sourcePath)
  const stat = await fs.promises.stat(absolutePath).catch(() => null)
  if (!stat?.isFile() || stat.size > MAX_IMPORT_BYTES) {
    throw new Error('El archivo de backup no existe o es demasiado grande')
  }

  const raw = JSON.parse(await fs.promises.readFile(absolutePath, 'utf8')) as unknown
  const payload = validatePayload(raw)
  const db = getDb()

  db.transaction(() => {
    db.exec('DELETE FROM song_history; DELETE FROM playlist_items; DELETE FROM playlists; DELETE FROM songs; DELETE FROM artists; DELETE FROM roots; DELETE FROM settings;')

    const insertSetting = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
    const insertRoot = db.prepare('INSERT INTO roots (id, path, name, added_at, last_scan_at) VALUES (?, ?, ?, ?, ?)')
    const insertArtist = db.prepare('INSERT INTO artists (id, name, vocal_range, genre, contact_info, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    const insertSong = db.prepare(`INSERT INTO songs (
      id, artist_id, title, file_path, file_name, duration_sec, bitrate_kbps, format,
      metadata_json,
      status, score, lyrics, producer_notes, checklist_json, missing, fingerprint,
      created_at, updated_at, cover_path
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    const insertPlaylist = db.prepare('INSERT INTO playlists (id, name, created_at, updated_at) VALUES (?, ?, ?, ?)')
    const insertItem = db.prepare('INSERT INTO playlist_items (playlist_id, song_id, position, added_at) VALUES (?, ?, ?, ?)')
    const insertHistory = db.prepare('INSERT INTO song_history (id, song_id, song_title, action, snapshot_json, created_at) VALUES (?, ?, ?, ?, ?, ?)')

    for (const row of payload.tables.settings) insertSetting.run(row.key, row.value)
    for (const row of payload.tables.roots) {
      insertRoot.run(numberField(row, 'id'), stringField(row, 'path'), stringField(row, 'name'), stringField(row, 'added_at'), row.last_scan_at ?? null)
    }
    for (const row of payload.tables.artists) {
      insertArtist.run(numberField(row, 'id'), stringField(row, 'name'), stringField(row, 'vocal_range'), stringField(row, 'genre'), stringField(row, 'contact_info'), stringField(row, 'notes'), stringField(row, 'created_at'))
    }
    for (const row of payload.tables.songs) {
      insertSong.run(
        numberField(row, 'id'), numberField(row, 'artist_id'), stringField(row, 'title'), stringField(row, 'file_path'),
        stringField(row, 'file_name'), numberField(row, 'duration_sec'), row.bitrate_kbps ?? null, stringField(row, 'format'), row.metadata_json ?? '{}',
        stringField(row, 'status'), row.score ?? null, stringField(row, 'lyrics'), stringField(row, 'producer_notes'),
        stringField(row, 'checklist_json'), numberField(row, 'missing'), row.fingerprint ?? null, stringField(row, 'created_at'),
        stringField(row, 'updated_at'), row.cover_path ?? null,
      )
    }
    for (const row of payload.tables.playlists) {
      insertPlaylist.run(numberField(row, 'id'), stringField(row, 'name'), stringField(row, 'created_at'), stringField(row, 'updated_at'))
    }
    for (const row of payload.tables.playlistItems) {
      insertItem.run(numberField(row, 'playlist_id'), numberField(row, 'song_id'), numberField(row, 'position'), stringField(row, 'added_at'))
    }
    for (const row of payload.tables.history) {
      insertHistory.run(numberField(row, 'id'), numberField(row, 'song_id'), stringField(row, 'song_title'), stringField(row, 'action'), stringField(row, 'snapshot_json'), stringField(row, 'created_at'))
    }
  })()

  const coversSource = `${absolutePath}.covers`
  let includesCovers = false
  if (fs.existsSync(coversSource)) {
    includesCovers = await copyDirectory(coversSource, getCoversDirectory())
  }

  return {
    path: absolutePath,
    songs: payload.tables.songs.length,
    artists: payload.tables.artists.length,
    playlists: payload.tables.playlists.length,
    roots: payload.tables.roots.length,
    includesCovers,
  }
}

export async function createAutomaticBackup(userDataPath: string): Promise<BackupResult> {
  const backupsDirectory = path.join(userDataPath, 'backups')
  await fs.promises.mkdir(backupsDirectory, { recursive: true })
  const stamp = new Date().toISOString().replace(/[.:]/g, '-')
  const backupPath = path.join(backupsDirectory, `musiccheck-${stamp}.json`)
  const result = await exportBackup(backupPath, 'automatic')

  const entries = (await fs.promises.readdir(backupsDirectory, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.startsWith('musiccheck-') && entry.name.endsWith('.json'))
    .sort((a, b) => b.name.localeCompare(a.name))
  for (const entry of entries.slice(10)) {
    await fs.promises.rm(path.join(backupsDirectory, entry.name), { force: true })
    await fs.promises.rm(`${path.join(backupsDirectory, entry.name)}.covers`, { recursive: true, force: true })
  }
  return result
}

export function getBackupDatabasePath(): string {
  return getDatabasePath()
}
