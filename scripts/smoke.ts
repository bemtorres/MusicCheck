/**
 * Prueba de humo del núcleo (SQLite + escáner) sin arrancar la UI.
 *
 * Ejecutar con: npm run smoke
 * Genera WAVs reales en una carpeta temporal, escanea, edita, mueve y elimina
 * archivos para comprobar que las evaluaciones se conservan y que los archivos
 * ausentes se marcan sin borrar datos.
 */
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  addSongToPlaylist,
  closeDatabase,
  createPlaylist,
  deletePlaylist,
  getActiveRoot,
  getSongPlaylistIds,
  getStats,
  initDatabase,
  listArtists,
  listPlaylistSongs,
  listPlaylists,
  listRoots,
  listSongs,
  removeSongFromPlaylist,
  renamePlaylist,
  reorderPlaylist,
  updateArtist,
  updateSong,
} from '../electron/db'
import { scanLibrary } from '../electron/scanner'
import { exportBackup, importBackup } from '../electron/backup'

function writeWav(filePath: string, seconds: number, frequency = 440): void {
  const sampleRate = 44100
  const channels = 1
  const bitsPerSample = 16
  const frames = Math.floor(seconds * sampleRate)
  const bytesPerFrame = channels * (bitsPerSample / 8)
  const dataSize = frames * bytesPerFrame

  const buffer = Buffer.alloc(44 + dataSize)
  buffer.write('RIFF', 0, 'ascii')
  buffer.writeUInt32LE(36 + dataSize, 4)
  buffer.write('WAVE', 8, 'ascii')
  buffer.write('fmt ', 12, 'ascii')
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20) // PCM
  buffer.writeUInt16LE(channels, 22)
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * bytesPerFrame, 28)
  buffer.writeUInt16LE(bytesPerFrame, 32)
  buffer.writeUInt16LE(bitsPerSample, 34)
  buffer.write('data', 36, 'ascii')
  buffer.writeUInt32LE(dataSize, 40)

  for (let frame = 0; frame < frames; frame += 1) {
    const sample = Math.sin((2 * Math.PI * frequency * frame) / sampleRate) * 8000
    buffer.writeInt16LE(Math.round(sample), 44 + frame * bytesPerFrame)
  }

  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, buffer)
}

async function run(): Promise<void> {
  const baseDir = path.join(os.tmpdir(), 'musiccheck-smoke')
  fs.rmSync(baseDir, { recursive: true, force: true })

  const userData = path.join(baseDir, 'userdata')
  const library = path.join(baseDir, 'library')
  const alphaFile = path.join(library, 'Luna Valle', 'Album', 'tema-uno.wav')
  const betaFile = path.join(library, 'Kanto', 'Extras', 'tema-dos.wav')

  writeWav(alphaFile, 1.5, 440)
  writeWav(betaFile, 1.0, 660)
  fs.mkdirSync(path.join(library, 'Luna Valle', 'Album', 'subcarpeta ignorada'), { recursive: true })
  fs.writeFileSync(path.join(library, 'Luna Valle', 'Album', 'notas.txt'), 'no es audio')
  fs.writeFileSync(path.join(library, 'portada.png'), 'no es audio')

  initDatabase(userData)

  /* 1. Primer escaneo ------------------------------------------------------ */
  const first = await scanLibrary(library, new AbortController().signal)
  assert.equal(first.cancelled, false)
  assert.equal(first.discovered, 2, 'debe descubrir 2 WAV')
  assert.equal(first.added, 2, 'debe insertar 2 canciones')
  assert.equal(first.missing, 0)
  assert.equal(first.errors.length, 0, `errores inesperados: ${JSON.stringify(first.errors)}`)

  const songs = listSongs({ rootPath: library, status: 'all', artistId: null, search: '' })
  assert.equal(songs.length, 2)
  const alpha = songs.find((song) => song.file_name === 'tema-uno.wav')
  assert.ok(alpha, 'tema-uno debe existir')
  assert.equal(alpha.artist_name, 'Luna Valle')
  assert.equal(alpha.title, 'tema-uno')
  assert.ok(alpha.duration_sec > 1.4 && alpha.duration_sec < 1.6, `duración inesperada: ${alpha.duration_sec}`)
  assert.ok(alpha.bitrate_kbps && alpha.bitrate_kbps > 500, `bitrate inesperado: ${alpha.bitrate_kbps}`)
  assert.equal(alpha.format, 'WAV')

  const artists = listArtists(library)
  assert.equal(artists.length, 2)
  assert.deepEqual(
    artists.map((artist) => artist.name),
    ['Kanto', 'Luna Valle'],
  )

  const rootBefore = getActiveRoot()
  assert.ok(rootBefore, 'debe existir una raíz activa')
  assert.equal(rootBefore.path, path.resolve(library))
  assert.equal(getStats(library).total, 2)
  assert.equal(getStats(library).pending, 2)

  /* 2. Edición ------------------------------------------------------------- */
  const edited = updateSong(alpha.id, {
    status: 'approved',
    score: 5,
    lyrics: 'Luz de neón en la madrugada',
    producer_notes: 'Revisar respiración en el verso 2',
    checklist: {
      lyrics_ok: true,
      vocals_ok: true,
      beat_ok: true,
      mix_ok: true,
      master_ok: false,
    },
  })
  assert.equal(edited.status, 'approved')
  assert.equal(edited.score, 5)
  assert.equal(edited.checklist.master_ok, false)

  // La búsqueda cubre título, letra, notas y artista.
  const lyricsSearch = listSongs({ rootPath: library, status: 'all', artistId: null, search: 'neón' })
  assert.equal(lyricsSearch.length, 1)
  assert.equal(lyricsSearch[0].id, alpha.id)

  const approvedOnly = listSongs({ rootPath: library, status: 'approved', artistId: null, search: '' })
  assert.equal(approvedOnly.length, 1)
  assert.equal(getStats(library).approved, 1)

  const renamedArtist = updateArtist(alpha.artist_id, { name: 'Luna Valle Trio', genre: 'R&B' })
  assert.equal(renamedArtist.name, 'Luna Valle Trio')
  assert.equal(getStats(library).approved, 1)

  /* 3. Archivo movido ------------------------------------------------------ */
  const movedTarget = path.join(library, 'Luna Valle', 'Album', 'Masters', 'tema-uno.wav')
  fs.mkdirSync(path.dirname(movedTarget), { recursive: true })
  fs.renameSync(alphaFile, movedTarget)

  const second = await scanLibrary(library, new AbortController().signal)
  assert.equal(second.added, 0, 'un archivo movido no debe insertarse de nuevo')
  assert.equal(second.moved, 1, 'debe detectar el movimiento por fingerprint')
  assert.equal(second.missing, 0, 'no debe quedar nada ausente')
  assert.equal(second.errors.length, 0)

  const afterMove = listSongs({ rootPath: library, status: 'all', artistId: null, search: '' })
  const movedSong = afterMove.find((song) => song.id === alpha.id)
  assert.ok(movedSong, 'la ficha debe conservar el id')
  assert.equal(movedSong.file_path, path.resolve(movedTarget))
  assert.equal(movedSong.status, 'approved', 'el estado debe conservarse')
  assert.equal(movedSong.score, 5, 'el puntaje debe conservarse')
  assert.equal(movedSong.lyrics, 'Luz de neón en la madrugada')
  assert.equal(movedSong.producer_notes, 'Revisar respiración en el verso 2')
  assert.equal(movedSong.missing, false)

  /* 4. Archivo ausente ----------------------------------------------------- */
  fs.rmSync(movedTarget)
  const third = await scanLibrary(library, new AbortController().signal)
  assert.equal(third.added, 0)
  assert.equal(third.missing, 1, 'debe marcar 1 archivo ausente')

  const afterDelete = listSongs({ rootPath: library, status: 'all', artistId: null, search: '' })
  const missingSong = afterDelete.find((song) => song.id === alpha.id)
  assert.ok(missingSong, 'la ficha no se elimina')
  assert.equal(missingSong.missing, true)
  assert.equal(missingSong.lyrics, 'Luz de neón en la madrugada', 'la letra sobrevive a la ausencia')
  assert.equal(getStats(library).missing, 1)

  /* 5. Reaparición --------------------------------------------------------- */
  writeWav(movedTarget, 1.5, 440)
  const fourth = await scanLibrary(library, new AbortController().signal)
  assert.equal(fourth.missing, 0)
  const afterReturn = listSongs({ rootPath: library, status: 'all', artistId: null, search: '' })
  const returned = afterReturn.find((song) => song.id === alpha.id)
  assert.ok(returned)
  assert.equal(returned.missing, false)
  assert.equal(returned.status, 'approved')

  /* 6. Listas propias ------------------------------------------------------ */
  const beta = afterReturn.find((song) => song.file_name === 'tema-dos.wav')
  assert.ok(beta, 'tema-dos debe existir')

  const playlist = createPlaylist('EP orden')
  assert.equal(playlist.name, 'EP orden')
  assert.equal(playlist.song_count, 0)
  assert.equal(listPlaylists().length, 1)

  addSongToPlaylist(playlist.id, returned.id)
  addSongToPlaylist(playlist.id, beta.id)
  addSongToPlaylist(playlist.id, beta.id) // duplicado: debe ignorarse

  let ordered = listPlaylistSongs(playlist.id)
  assert.deepEqual(
    ordered.map((song) => song.id),
    [returned.id, beta.id],
    'el orden de inserción debe conservarse',
  )
  assert.equal(ordered[0].artist_name, 'Luna Valle Trio')
  assert.equal(listPlaylists()[0].song_count, 2)
  assert.deepEqual(getSongPlaylistIds(beta.id), [playlist.id])

  reorderPlaylist(playlist.id, [beta.id, returned.id])
  ordered = listPlaylistSongs(playlist.id)
  assert.deepEqual(
    ordered.map((song) => song.id),
    [beta.id, returned.id],
    'el orden manual debe persistir',
  )

  // Un orden incompleto se rechaza para no corromper la lista.
  assert.throws(() => reorderPlaylist(playlist.id, [beta.id]), /La lista cambió/)

  removeSongFromPlaylist(playlist.id, beta.id)
  ordered = listPlaylistSongs(playlist.id)
  assert.deepEqual(
    ordered.map((song) => song.id),
    [returned.id],
    'al quitar un tema la posición restante se compacta',
  )

  const renamed = renamePlaylist(playlist.id, 'EP final')
  assert.equal(renamed.name, 'EP final')
  assert.throws(() => createPlaylist('EP final'), /Ya existe una lista/)

  deletePlaylist(playlist.id)
  assert.equal(listPlaylists().length, 0)
  assert.deepEqual(getSongPlaylistIds(returned.id), [])

  /* 7. Backup -------------------------------------------------------------- */
  const backupPath = path.join(baseDir, 'exports', 'musiccheck-backup.json')
  const backupPlaylist = createPlaylist('Backup playlist')
  addSongToPlaylist(backupPlaylist.id, returned.id)
  const exported = await exportBackup(backupPath, 'smoke')
  assert.equal(exported.songs, 2)
  assert.equal(exported.playlists, 1)
  updateSong(returned.id, { status: 'rejected', producer_notes: 'cambio temporal' })
  const imported = await importBackup(backupPath)
  assert.equal(imported.songs, 2)
  assert.equal(imported.playlists, 1)
  const restored = listSongs({ rootPath: library, status: 'all', artistId: null, search: '' })
  assert.equal(restored.find((song) => song.id === returned.id)?.status, 'approved')
  assert.equal(listPlaylists()[0].name, 'Backup playlist')

  /* 8. Carpetas ------------------------------------------------------------ */
  const roots = listRoots()
  assert.equal(roots.length, 1)
  assert.equal(roots[0].song_count, 2)
  assert.equal(roots[0].last_scan_at !== null, true, 'last_scan_at debe actualizarse')

  closeDatabase()

  console.log(
    JSON.stringify(
      {
        ok: true,
        scans: [first, second, third, fourth].map((scan) => ({
          added: scan.added,
          updated: scan.updated,
          moved: scan.moved,
          missing: scan.missing,
          discovered: scan.discovered,
          durationMs: scan.durationMs,
        })),
        baseDir,
      },
      null,
      2,
    ),
  )
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
