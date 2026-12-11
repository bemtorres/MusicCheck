import { createHash } from 'node:crypto'
import { access, mkdir, open, readdir, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parseFile } from 'music-metadata'
import type { ScanError, ScanProgress, ScanResult, SongMetadata } from '../shared/types'
import {
  addRoot,
  findSongByPath,
  findSongsByFingerprint,
  getCoversDirectory,
  insertSong,
  markMissingUnderRoot,
  refreshSongFromDisk,
  replaceSeenSongs,
  touchRootScan,
  upsertArtistByName,
} from './db'

const AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.flac', '.m4a', '.ogg'])

const COVER_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/bmp': '.bmp',
  'image/avif': '.avif',
}

const MAX_COVER_BYTES = 12 * 1024 * 1024

const IGNORED_DIRECTORIES = new Set([
  'node_modules',
  '$RECYCLE.BIN',
  'System Volume Information',
  'lost+found',
])

const PROGRESS_THROTTLE_MS = 80
const MAX_SCAN_ERRORS = 200

const EMPTY_SONG_METADATA: SongMetadata = {
  album: '', album_artist: '', genre: '', year: null,
  track_number: null, disc_number: null, composer: '', comment: '',
}

export class ScanCancelledError extends Error {
  constructor() {
    super('Escaneo cancelado')
    this.name = 'ScanCancelledError'
  }
}

function assertNotAborted(signal: AbortSignal): void {
  if (signal.aborted) throw new ScanCancelledError()
}

function pushError(errors: ScanError[], filePath: string, error: unknown): void {
  if (errors.length >= MAX_SCAN_ERRORS) return
  errors.push({
    filePath,
    message: error instanceof Error ? error.message : String(error),
  })
}

/**
 * Recorre la carpeta de forma iterativa (sin recursión) y devuelve las rutas
 * absolutas de los archivos de audio soportados.
 */
async function collectAudioFiles(
  rootPath: string,
  signal: AbortSignal,
  errors: ScanError[],
): Promise<string[]> {
  const files: string[] = []
  const pendingDirs: string[] = [rootPath]

  while (pendingDirs.length > 0) {
    assertNotAborted(signal)
    const currentDir = pendingDirs.pop()!

    let entries
    try {
      entries = await readdir(currentDir, { withFileTypes: true })
    } catch (error) {
      pushError(errors, currentDir, error)
      continue
    }

    for (const entry of entries) {
      const fullPath = path.join(currentDir, entry.name)

      if (entry.isDirectory()) {
        if (entry.name.startsWith('.') || IGNORED_DIRECTORIES.has(entry.name)) continue
        pendingDirs.push(fullPath)
        continue
      }

      // No seguimos symlinks: podrían apuntar fuera de la carpeta raíz o crear ciclos.
      if (!entry.isFile()) continue

      if (AUDIO_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        files.push(fullPath)
      }
    }
  }

  files.sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))
  return files
}

/**
 * Huella barata basada en tamaño + primeros/últimos 128 KiB. Permite reconocer
 * un archivo movido de carpeta sin leer canciones completas de varios GB.
 */
async function fingerprintFile(filePath: string, size: number): Promise<string> {
  const hash = createHash('sha1')
  hash.update(String(size))

  const chunkSize = 128 * 1024
  const handle = await open(filePath, 'r')

  try {
    const headLength = Math.min(chunkSize, size)
    const head = Buffer.alloc(headLength)
    if (headLength > 0) await handle.read(head, 0, headLength, 0)
    hash.update(head)

    if (size > chunkSize) {
      const tailLength = Math.min(chunkSize, size - chunkSize)
      const tail = Buffer.alloc(tailLength)
      await handle.read(tail, 0, tailLength, size - tailLength)
      hash.update(tail)
    }
  } finally {
    await handle.close()
  }

  return hash.digest('hex')
}

function fallbackArtist(rootPath: string, filePath: string): string {
  const relative = path.relative(rootPath, filePath)
  const segments = relative.split(path.sep)
  // Convención habitual del estudio: Root/Artista/Álbum/tema.mp3
  return segments.length >= 2 ? segments[0] : 'Artista desconocido'
}

/**
 * Guarda la carátula embebida en `userData/covers` con un nombre estable
 * (hash SHA-1 del propio binario), de modo que álbumes completos reutilicen
 * el mismo archivo y los re-escaneos no dupliquen imágenes.
 */
async function cacheEmbeddedCover(
  picture: { format?: string; data: Uint8Array } | undefined,
  coversDir: string,
): Promise<string | null> {
  if (!picture || picture.data.length === 0 || picture.data.length > MAX_COVER_BYTES) {
    return null
  }

  const mime = (picture.format ?? '').toLowerCase().split(';')[0].trim()
  const extension = COVER_EXTENSIONS[mime]
  if (!extension) return null

  const data = Buffer.from(picture.data)
  const hash = createHash('sha1').update(data).digest('hex')
  const target = path.join(coversDir, `${hash}${extension}`)

  try {
    await access(target)
  } catch {
    await mkdir(coversDir, { recursive: true })
    await writeFile(target, data)
  }

  return target
}

async function readTags(
  filePath: string,
  coversDir: string,
): Promise<{
  title: string
  artist: string
  durationSec: number
  bitrateKbps: number | null
  metadata: SongMetadata
  coverPath: string | null
  error: unknown | null
}> {
  const extension = path.extname(filePath).toLowerCase()
  const fallbackTitle = path.basename(filePath, extension)

  try {
    const metadata = await parseFile(filePath, { duration: true })
    const title = metadata.common.title?.trim()
    const artist =
      metadata.common.artist?.trim() ||
      metadata.common.albumArtist?.trim() ||
      metadata.common.artists?.find((name) => name.trim().length > 0)?.trim() ||
      ''

    const durationSec = metadata.format.duration
      ? Math.round(metadata.format.duration * 100) / 100
      : 0
    const bitrateKbps = metadata.format.bitrate
      ? Math.round(metadata.format.bitrate / 1000)
      : null

    const common = metadata.common
    const songMetadata: SongMetadata = {
      album: common.album?.trim() ?? '',
      album_artist: common.albumArtist?.trim() ?? '',
      genre: common.genres?.[0]?.trim() ?? '',
      year: common.year ?? null,
      track_number: common.trackNumber ?? null,
      disc_number: common.discNumber ?? null,
      composer: common.composers?.[0]?.trim() ?? '',
      comment: common.comments?.[0]?.text?.trim() ?? '',
    }

    let coverPath: string | null = null
    try {
      coverPath = await cacheEmbeddedCover(metadata.common.picture?.[0], coversDir)
    } catch {
      // Una carátula corrupta no debe invalidar el resto de metadatos.
      coverPath = null
    }

    return {
      title: title || fallbackTitle,
      artist,
      durationSec,
      bitrateKbps,
      metadata: songMetadata,
      coverPath,
      error: null,
    }
  } catch (error) {
    return {
      title: fallbackTitle,
      artist: '',
      durationSec: 0,
      bitrateKbps: null,
      metadata: { ...EMPTY_SONG_METADATA },
      coverPath: null,
      error,
    }
  }
}

/**
 * Sincroniza el contenido de una carpeta con SQLite.
 *
 * Reglas de preservación:
 *  - Mismo `file_path`  -> se refrescan metadatos técnicos y se conserva todo lo editado.
 *  - Mismo fingerprint + nombre y la ruta anterior ya no existe -> se considera movido.
 *  - Archivo nuevo      -> se inserta como `pending`.
 *  - Archivo ausente    -> `missing = 1` (nunca se borra la ficha ni las notas).
 */
export async function scanLibrary(
  rootFolder: string,
  signal: AbortSignal,
  onProgress?: (progress: ScanProgress) => void,
): Promise<ScanResult> {
  const startedAt = Date.now()
  const rootPath = path.resolve(rootFolder)
  const coversDir = getCoversDirectory()

  let rootInfo
  try {
    rootInfo = await stat(rootPath)
  } catch {
    throw new Error(`La carpeta no existe o no es accesible: ${rootPath}`)
  }
  if (!rootInfo.isDirectory()) {
    throw new Error(`La ruta no es una carpeta: ${rootPath}`)
  }

  addRoot(rootPath)

  const errors: ScanError[] = []
  let lastEmit = 0

  const emit = (progress: Omit<ScanProgress, 'rootPath'>, force = false): void => {
    if (!onProgress) return
    const timestamp = Date.now()
    if (!force && timestamp - lastEmit < PROGRESS_THROTTLE_MS) return
    lastEmit = timestamp
    onProgress({ rootPath, ...progress })
  }

  assertNotAborted(signal)
  emit(
    {
      phase: 'discovering',
      processed: 0,
      total: 0,
      added: 0,
      updated: 0,
      currentFile: null,
    },
    true,
  )

  const files = await collectAudioFiles(rootPath, signal, errors)
  const total = files.length

  let added = 0
  let updated = 0
  let moved = 0
  let processed = 0
  let cancelled = false
  const seenSongIds: number[] = []

  emit(
    {
      phase: 'analyzing',
      processed: 0,
      total,
      added,
      updated,
      currentFile: null,
    },
    true,
  )

  try {
    for (const filePath of files) {
      assertNotAborted(signal)
      processed += 1

      const fileName = path.basename(filePath)

      try {
        const fileInfo = await stat(filePath)
        if (!fileInfo.isFile()) continue

        const extension = path.extname(filePath).toLowerCase()
        const fingerprint = await fingerprintFile(filePath, fileInfo.size)
        const tags = await readTags(filePath, coversDir)

        if (tags.error) pushError(errors, filePath, tags.error)

        const format = extension.replace('.', '').toUpperCase()
        const artistName =
          tags.artist || fallbackArtist(rootPath, filePath) || 'Artista desconocido'

        const existingByPath = findSongByPath(filePath)

        if (existingByPath) {
          refreshSongFromDisk({
            id: existingByPath.id,
            filePath,
            fileName,
            durationSec: tags.durationSec,
            bitrateKbps: tags.bitrateKbps,
            format,
            fingerprint,
            coverPath: tags.coverPath,
          })
          seenSongIds.push(existingByPath.id)
          updated += 1
        } else {
          // ¿Se trata de un archivo movido? Solo si la ruta anterior ya no existe.
          let movedFrom: { id: number } | null = null
          for (const candidate of findSongsByFingerprint(fingerprint, fileName)) {
            try {
              await access(candidate.file_path)
              // La ruta antigua sigue existiendo: es una copia, no un movimiento.
            } catch {
              movedFrom = candidate
              break
            }
          }

          if (movedFrom) {
            refreshSongFromDisk({
              id: movedFrom.id,
              filePath,
              fileName,
              durationSec: tags.durationSec,
              bitrateKbps: tags.bitrateKbps,
              format,
              fingerprint,
              coverPath: tags.coverPath,
            })
            seenSongIds.push(movedFrom.id)
            moved += 1
            updated += 1
          } else {
            const artistId = upsertArtistByName(artistName)
            const songId = insertSong({
              artistId,
              title: tags.title,
              metadata: tags.metadata,
              filePath,
              fileName,
              durationSec: tags.durationSec,
              bitrateKbps: tags.bitrateKbps,
              format,
              fingerprint,
              coverPath: tags.coverPath,
            })
            seenSongIds.push(songId)
            added += 1
          }
        }
      } catch (error) {
        if (error instanceof ScanCancelledError) throw error
        pushError(errors, filePath, error)
      }

      emit({
        phase: 'analyzing',
        processed,
        total,
        added,
        updated,
        currentFile: fileName,
      })
    }
  } catch (error) {
    if (error instanceof ScanCancelledError) {
      cancelled = true
    } else {
      throw error
    }
  }

  emit(
    {
      phase: 'finalizing',
      processed,
      total,
      added,
      updated,
      currentFile: null,
    },
    true,
  )

  let missing = 0
  if (!cancelled) {
    replaceSeenSongs(seenSongIds)
    missing = markMissingUnderRoot(rootPath)
  }

  touchRootScan(rootPath)

  emit(
    {
      phase: 'done',
      processed,
      total,
      added,
      updated,
      currentFile: null,
    },
    true,
  )

  return {
    rootPath,
    cancelled,
    discovered: total,
    added,
    updated,
    moved,
    missing,
    errors,
    durationMs: Date.now() - startedAt,
  }
}
