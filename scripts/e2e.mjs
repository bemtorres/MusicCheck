/**
 * Prueba end-to-end de la app empaquetada (build de producción).
 *
 * - Arranca Electron con una carpeta de usuario temporal.
 * - Se conecta por Chrome DevTools Protocol.
 * - Verifica preload/API, escaneo IPC, SQLite, autoguardado, reproducción con
 *   `media://`, progreso de escaneo y render de la UI.
 * - Guarda una captura en `scripts/artifacts/e2e.png`.
 *
 * Ejecutar con: npm run test:e2e
 */
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { WebSocket } from 'ws'

const rootDir = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const port = 9337
const customExe = process.env.MUSICCHECK_EXE ? path.resolve(process.env.MUSICCHECK_EXE) : null
const electronExe =
  customExe ??
  path.join(
    rootDir,
    'node_modules',
    'electron',
    'dist',
    process.platform === 'win32' ? 'electron.exe' : 'electron',
  )
const launchArgs = customExe
  ? [`--remote-debugging-port=${port}`]
  : [rootDir, `--remote-debugging-port=${port}`]
const youtubeOnly = process.argv.includes('--youtube')
const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), 'musiccheck-e2e-'))
const userData = path.join(baseDir, 'userdata')
const library = path.join(baseDir, 'library')
const artifactDir = path.join(rootDir, 'scripts', 'artifacts')
const screenshotPath = path.join(artifactDir, 'e2e.png')
const playlistScreenshotPath = path.join(artifactDir, 'e2e-playlist.png')
const themeScreenshotPath = path.join(artifactDir, 'e2e-theme.png')

fs.mkdirSync(userData)
fs.mkdirSync(artifactDir, { recursive: true })

function writeWav(filePath, seconds, frequency) {
  const sampleRate = 44100
  const frames = Math.floor(seconds * sampleRate)
  const dataSize = frames * 2
  const buffer = Buffer.alloc(44 + dataSize)
  buffer.write('RIFF', 0, 'ascii')
  buffer.writeUInt32LE(36 + dataSize, 4)
  buffer.write('WAVE', 8, 'ascii')
  buffer.write('fmt ', 12, 'ascii')
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(sampleRate, 24)
  buffer.writeUInt32LE(sampleRate * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36, 'ascii')
  buffer.writeUInt32LE(dataSize, 40)
  for (let frame = 0; frame < frames; frame += 1) {
    const sample = Math.sin((2 * Math.PI * frequency * frame) / sampleRate) * 7000
    buffer.writeInt16LE(Math.round(sample), 44 + frame * 2)
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, buffer)
}

// PNG 1x1 válido: se usa como carátula embebida para probar la extracción.
const COVER_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
)

function synchsafeSize(size) {
  return Buffer.from([
    (size >> 21) & 0x7f,
    (size >> 14) & 0x7f,
    (size >> 7) & 0x7f,
    size & 0x7f,
  ])
}

function id3Frame(id, payload) {
  const header = Buffer.alloc(10)
  header.write(id, 0, 'ascii')
  header.writeUInt32BE(payload.length, 4)
  return Buffer.concat([header, payload])
}

/** Inserta un chunk ID3v2 con una carátula APIC en un WAV RIFF. */
function embedCover(wavPath, cover) {
  const apic = Buffer.concat([
    Buffer.from([0]), // codificación ISO-8859-1
    Buffer.from('image/png', 'latin1'),
    Buffer.from([0]), // fin del MIME
    Buffer.from([3]), // tipo: portada frontal
    Buffer.from([0]), // descripción vacía
    cover,
  ])
  const frames = id3Frame('APIC', apic)
  const tag = Buffer.concat([
    Buffer.from('ID3'),
    Buffer.from([3, 0, 0]),
    synchsafeSize(frames.length),
    frames,
  ])

  const wav = fs.readFileSync(wavPath)
  const chunkHeader = Buffer.alloc(8)
  chunkHeader.write('id3 ', 0, 'ascii')
  chunkHeader.writeUInt32LE(tag.length, 4)
  const padding = tag.length % 2 === 0 ? Buffer.alloc(0) : Buffer.alloc(1)

  wav.writeUInt32LE(wav.readUInt32LE(4) + chunkHeader.length + tag.length + padding.length, 4)
  fs.writeFileSync(wavPath, Buffer.concat([wav, chunkHeader, tag, padding]))
}

writeWav(path.join(library, 'Luna Valle', 'Neon', '01 madrugada.wav'), 1.5, 440)
writeWav(path.join(library, 'Luna Valle', 'Neon', '02 despacio.wav'), 1.2, 523)
writeWav(path.join(library, 'Kanto', 'Sesion 4', 'vuelo.wav'), 1.0, 659)
embedCover(path.join(library, 'Luna Valle', 'Neon', '01 madrugada.wav'), COVER_PNG)
fs.writeFileSync(path.join(library, 'Luna Valle', 'Neon', 'notas.txt'), 'texto')

const selector = JSON.stringify(library)

// Cuando el propio runner se ejecuta con ELECTRON_RUN_AS_NODE=1 (para usar el
// Node embebido de Electron), la app hija debe arrancar como Electron normal.
const childEnv = {
  ...process.env,
  MUSICCHECK_USER_DATA: userData,
  ELECTRON_ENABLE_LOGGING: '1',
}
delete childEnv.ELECTRON_RUN_AS_NODE

const child = spawn(electronExe, launchArgs, {
  cwd: rootDir,
  env: childEnv,
  stdio: ['ignore', 'pipe', 'pipe'],
})

let childStderr = ''
let childStdout = ''
child.stderr.on('data', (chunk) => {
  childStderr += chunk.toString()
})
child.stdout.on('data', (chunk) => {
  childStdout += chunk.toString()
})

let ws
let nextId = 0
const pending = new Map()
const pageErrors = []
const consoleErrors = []
const consoleWarnings = []

function send(method, params = {}) {
  const id = ++nextId
  ws.send(JSON.stringify({ id, method, params }))
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id)
        reject(new Error(`Timeout esperando ${method}`))
      }
    }, 20000)
  })
}

async function evaluate(expression) {
  const response = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
    userGesture: true,
  })

  if (response.exceptionDetails) {
    const detail =
      response.exceptionDetails.exception?.description ??
      response.exceptionDetails.text ??
      'Error desconocido en el renderer'
    throw new Error(`Excepción al evaluar: ${detail}`)
  }

  return response.result?.value
}

async function waitFor(expression, label, timeoutMs = 15000) {
  const started = Date.now()
  let last = null
  while (Date.now() - started < timeoutMs) {
    try {
      last = await evaluate(expression)
      if (last) return last
    } catch (error) {
      // Durante una recarga el contexto de ejecución puede desaparecer.
      last = error instanceof Error ? error.message : String(error)
    }
    await new Promise((resolve) => setTimeout(resolve, 120))
  }
  throw new Error(`Timeout esperando ${label} (último valor: ${JSON.stringify(last)})`)
}

async function getDebugTarget() {
  const started = Date.now()
  while (Date.now() - started < 25000) {
    if (child.exitCode !== null) {
      throw new Error(`Electron terminó antes de arrancar (código ${child.exitCode})`)
    }
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`)
      const targets = await response.json()
      const page = targets.find(
        (target) => target.type === 'page' && !target.url.startsWith('devtools://'),
      )
      if (page?.webSocketDebuggerUrl) return page
    } catch {
      // El puerto aún no está listo.
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error('No se pudo conectar al puerto de depuración de Electron')
}

async function main() {
  assert.ok(fs.existsSync(electronExe), `No existe el binario de Electron: ${electronExe}`)

  const target = await getDebugTarget()
  ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    ws.onopen = resolve
    ws.onerror = () => reject(new Error('No se pudo abrir el WebSocket CDP'))
  })

  ws.onmessage = (event) => {
    const message = JSON.parse(event.data)
    if (message.id) {
      const entry = pending.get(message.id)
      if (!entry) return
      pending.delete(message.id)
      if (message.error) entry.reject(new Error(message.error.message))
      else entry.resolve(message.result ?? {})
      return
    }

    if (message.method === 'Runtime.exceptionThrown') {
      pageErrors.push(
        message.params.exceptionDetails?.exception?.description ??
          message.params.exceptionDetails?.text ??
          'Excepción desconocida',
      )
    }

    if (message.method === 'Runtime.consoleAPICalled') {
      const text = message.params.args
        .map((arg) => arg.value ?? arg.unserializableValue ?? arg.description ?? '')
        .join(' ')
      if (message.params.type === 'error') consoleErrors.push(text)
      if (message.params.type === 'warning') consoleWarnings.push(text)
    }

    if (message.method === 'Log.entryAdded') {
      const entry = message.params.entry
      if (entry.level === 'error') consoleErrors.push(`${entry.source}: ${entry.text}`)
      if (entry.level === 'warning') consoleWarnings.push(`${entry.source}: ${entry.text}`)
    }
  }

  await send('Runtime.enable')
  await send('Log.enable')
  await send('Page.enable')

  await waitFor('document.readyState === "complete"', 'carga del documento')
  await waitFor('Boolean(document.querySelector("h1"))', 'render de React')

  if (process.argv.includes('--band')) {
    await evaluate(`window.musiccheck.scanLibrary(${selector})`)
    await send('Page.reload', {ignoreCache:true})
    await waitFor("document.querySelectorAll('tbody tr').length === 3", 'catalog')
    await evaluate("document.querySelector('.onboarding-skip')?.click()")
    await evaluate("document.querySelector('[data-band-launch]').click()")
    await waitFor("!!document.querySelector('dialog[open] form')", 'director')
    await evaluate("document.querySelector('dialog form').requestSubmit()")
    await waitFor("!!document.querySelector('dialog img')", 'invitation')
    const {info} = await evaluate('window.musiccheck.bandStatus()')
    assert.equal(info.count,3)
    assert.equal(await evaluate("window.musiccheck.lanInfo().then(i=>i.active)"),false)
    const client = new WebSocket('ws://' + info.address + '/band')
    const inbox = []
    client.on('message', buf => inbox.push(JSON.parse(buf.toString())))
    client.on('error', err => console.error(err.message))
    try {
      await new Promise((resolve,reject) => {client.once('open',resolve); client.once('error',reject)})
      client.send(JSON.stringify({type:'band.join',version:1,supportsSelect:true,supportsTransport:true,name:'Camila',instrument:'Cantante',code:info.code}))
      await waitFor("document.querySelector('dialog')?.textContent.includes('Admitir')", 'pending')
      assert.deepEqual(inbox.map(m=>m.type),['band.pending'])
      const moduleButton = label => `[...document.querySelectorAll('dialog button[aria-pressed]')].find(b=>b.textContent.includes('${label}'))`
      assert.equal(await evaluate(moduleButton('Letra')+'.disabled'),true)
      await evaluate(moduleButton('Repertorio')+'.click()')
      await waitFor(moduleButton('Repertorio')+".getAttribute('aria-pressed')==='false'", 'individual modules')
      await evaluate("[...document.querySelectorAll('dialog button')].find(b=>b.textContent.includes('Admitir')).click()")
      await waitFor("document.querySelector('dialog')?.textContent.includes('En línea')", 'admission')
      await evaluate(moduleButton('Repertorio')+'.click()')
      await waitFor(moduleButton('Repertorio')+".getAttribute('aria-pressed')==='true'", 'live modules')
      const assign = value => evaluate(`(() => {
        const select = document.querySelector('[data-band-selector]')
        select.value = '${value}'
        select.dispatchEvent(new Event('change',{bubbles:true}))
      })()`)
      await assign('select')
      await waitFor("window.musiccheck.bandStatus().then(s=>s.info.members[0].canSelect && !s.info.members[0].canControl)", 'change tracks only')
      await assign('full')
      await waitFor("window.musiccheck.bandStatus().then(s=>s.info.members[0].canControl)", 'full player')
      const other = new WebSocket('ws://' + info.address + '/band')
      await new Promise((resolve,reject) => {other.once('open',resolve); other.once('error',reject)})
      other.send(JSON.stringify({type:'band.join',version:1,supportsSelect:true,supportsTransport:true,name:'Matías',instrument:'Baterista',code:info.code}))
      await waitFor("document.querySelectorAll('dialog tbody tr').length === 2", 'participant rows')
      assert.equal(await evaluate("document.querySelector('dialog tbody tr').textContent.includes('Matías')"),true)
      assert.equal(await evaluate("document.querySelector('dialog table').scrollWidth <= document.querySelector('dialog table').parentElement.clientWidth+1"), true)
      if (process.argv.includes('--capture-band')) {
        const clip = await evaluate("(() => {const {x,y,width,height}=document.querySelector('dialog').getBoundingClientRect(); return {x,y,width,height,scale:1}})()")
        const shot = await send('Page.captureScreenshot',{format:'png',clip})
        fs.writeFileSync(path.join(artifactDir,'band.png'),Buffer.from(shot.data,'base64'))
      }
      other.close()
      await evaluate("document.querySelector('dialog').close()")
      await evaluate("document.querySelector('main tbody tr').click()")
      await waitFor("!!document.querySelector('audio')?.src", 'song selected')
      for (let i=0;i<50 && !inbox.some(m=>m.type==='band.state' && m.songId);i++) await new Promise(resolve=>setTimeout(resolve,100))
      const snapshots = inbox.filter(m=>m.type==='band.snapshot')
      assert.deepEqual(snapshots[0].modules,['now'])
      const snapshot = snapshots.at(-1)
      assert.deepEqual(snapshot.modules,['now','setlist'])
      assert.equal(snapshot.songs.length,3)
      assert.deepEqual(Object.keys(snapshot.songs[0]).sort(),['artist','duration','id','title'])
      assert.ok(inbox.some(m=>m.type==='band.state' && m.songId===snapshot.songs[0].id))
      assert.equal(snapshot.canSelect,true)
      await evaluate("document.querySelector('audio').muted=true")
      assert.equal(snapshot.canControl,true)
      const control = action => client.send(JSON.stringify({type:'band.control',songId:snapshot.songs[0].id,...action}))
      await waitFor("document.querySelector('audio').readyState>=2", 'loaded')
      control({action:'seek',positionSec:0.45})
      await waitFor("Math.abs(document.querySelector('audio').currentTime - .45) < .05 && document.querySelector('audio').paused", 'remote seek while paused')
      control({action:'skip',seconds:-10})
      await waitFor("document.querySelector('audio').currentTime===0", 'remote rewind')
      control({action:'play'})
      await waitFor("!document.querySelector('audio').paused", 'remote play')
      control({action:'pause'})
      await waitFor("document.querySelector('audio').paused", 'remote pause')
      const target = snapshot.songs[1].id
      client.send(JSON.stringify({type:'band.select',songId:target}))
      for (let i=0;i<50 && !inbox.some(m=>m.type==='band.state' && m.songId===target && m.playing);i++) await new Promise(resolve=>setTimeout(resolve,100))
      assert.ok(inbox.some(m=>m.type==='band.state' && m.songId===target && m.playing), 'delegated song plays')
      await evaluate("window.musiccheck.bandCommand({action:'stop'})")
      assert.equal(await evaluate('window.musiccheck.bandStatus().then(s=>s.info)'), null)
      assert.deepEqual(pageErrors,[])
      console.log('Band desktop OK')
    } finally { client.terminate() }
    return
  }

  if (process.argv.includes('--sidebar')) {
    await evaluate("document.querySelector('.onboarding-skip')?.click()")
    assert.equal(await evaluate("!!document.querySelector('aside button[aria-controls=add-source]')"), false)
    await evaluate("localStorage.setItem('musiccheck.youtube','1'); window.dispatchEvent(new Event('storage'))")
    await waitFor("!!document.querySelector('aside button[aria-controls=add-source]')", 'add options')
    await evaluate("document.querySelector('button[aria-controls=add-source]').click()")
    await waitFor("document.querySelectorAll('#add-source button').length === 2", 'folder and YouTube')
    await evaluate("localStorage.removeItem('musiccheck.youtube'); window.dispatchEvent(new Event('storage'))")
    for (const name of ['Luna Valle', 'Kanto']) {
      await evaluate(`window.musiccheck.scanLibrary(${JSON.stringify(path.join(library, name))})`)
    }
    const folders = 'aside section:first-child nav button'
    for (const id of ['sidebar-playlists', 'sidebar-filters', 'sidebar-artists']) {
      await evaluate(`document.querySelector('button[aria-controls=${id}]').click()`)
      await waitFor(`document.getElementById('${id}').hidden`, id)
    }
    await send('Page.reload', { ignoreCache: true })
    await waitFor(`document.querySelectorAll('${folders}').length === 2`, 'both folders')
    assert.equal(await evaluate("document.querySelectorAll('aside button[aria-expanded=false]').length"), 3)
    await evaluate("document.querySelector('.onboarding-skip')?.click()")
    await evaluate(`[...document.querySelectorAll('${folders}')].find(b => b.textContent.includes('Luna Valle')).click()`)
    await waitFor(`document.querySelector('${folders}[aria-current=true]')?.textContent.includes('Luna Valle')`, 'switch folder')
    assert.equal(await evaluate("window.musiccheck.listRoots().then(rows => rows.length)"), 2)
    await evaluate("document.querySelector('button[aria-controls=sidebar-artists]').click()")
    await waitFor("!document.getElementById('sidebar-artists').hidden", 'expand artists')
    assert.equal(await evaluate("document.getElementById('sidebar-filters').hidden"), true)
    assert.deepEqual(pageErrors, [])
    console.log('Sidebar OK')
    return
  }

  if (youtubeOnly) {
    await send('Network.enable')
    await send('Network.setBlockedURLs', { urls: ['*youtube-nocookie.com*'] })
    const launcher = "[...document.querySelectorAll('aside button')].find(b => b.textContent.includes('YouTube'))"
    assert.equal(await evaluate('Boolean(' + launcher + ')'), false)
    await evaluate("document.querySelector('.onboarding-skip')?.click()")
    await evaluate("localStorage.setItem('musiccheck.youtube','1'); window.dispatchEvent(new Event('storage'))")
    const add = "document.querySelector('aside button[aria-controls=add-source]')"
    const openYouTube = async () => {
      await waitFor(add + ' != null', 'add source')
      await evaluate(add + '.click()')
      await waitFor(launcher + ' != null', 'YouTube')
      assert.equal(await evaluate("document.querySelectorAll('#add-source button').length"), 2)
      await evaluate(launcher + '.click()')
    }
    await openYouTube()
    await waitFor("!!document.querySelector('dialog[open] form')", 'form')
    const submit = url => evaluate(`(() => {
      const form = document.querySelector('dialog form')
      form.elements.url.value = ${JSON.stringify(url)}
      form.requestSubmit()
    })()`)
    await submit('https://youtube.com.example.org/watch?v=abcdefghijk')
    await waitFor("!!document.querySelector('dialog [role=alert]')", 'invalid link')
    await submit('https://youtu.be/abcdefghijk')
    await waitFor("!!document.querySelector('main [data-video-dock] iframe')", 'video')
    assert.equal(await evaluate("document.querySelector('main [data-video-dock] iframe').src"), 'https://www.youtube-nocookie.com/embed/abcdefghijk')
    assert.equal(await evaluate("!!document.querySelector('dialog[open]')"), false)
    assert.equal(await evaluate("Math.abs(document.querySelector('main').getBoundingClientRect().bottom - document.querySelector('[data-video-dock]').getBoundingClientRect().bottom) < 3"), true)
    await waitFor("document.querySelector('tbody tr svg[aria-label=YouTube]')?.getBoundingClientRect().width > 12", 'YouTube icon')
    const webSong = await evaluate(`window.musiccheck.listSongs({ rootPath: null, includeWeb: true, format: 'WEB' }).then(rows => rows[0])`)
    assert.equal(webSong.format, 'WEB')
    assert.equal(webSong.file_name, 'abcdefghijk')
    assert.equal(webSong.missing, false)
    await evaluate(`window.musiccheck.updateSong(${webSong.id}, {score: 4, producer_notes: 'web test'})`)
    const list = await evaluate("window.musiccheck.createPlaylist('Web test')")
    await evaluate(`window.musiccheck.addSongToPlaylist(${list.id}, ${webSong.id})`)
    assert.equal(await evaluate(`window.musiccheck.listPlaylistSongs(${list.id}).then(rows => rows[0].score)`), 4)
    await evaluate("document.querySelector('[data-video-dock] button:last-child').click()")
    await waitFor("!!document.querySelector('tbody tr')", 'catalog')
    await evaluate("document.querySelector('tbody tr').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))")
    await waitFor("!!document.querySelector('main [data-video-dock] iframe')", 'play from catalog')
    await openYouTube()
    await waitFor("!!document.querySelector('dialog form')", 'back')
    await submit('https://www.youtube.com/playlist?list=PL123456789')
    await waitFor("document.querySelector('main [data-video-dock] iframe')?.src.includes('videoseries?list=PL123456789')", 'playlist')
    await waitFor("document.querySelectorAll('tbody tr').length === 2", 'video and playlist in catalog')
    await openYouTube()
    await waitFor("!!document.querySelector('dialog form')", 'add only')
    assert.equal(await evaluate("!!document.querySelector('dialog h3')"), false)
    await evaluate("document.querySelector('dialog header button').click()")
    await evaluate("document.querySelector('[data-video-dock] button:last-child').click()")
    await evaluate("[...document.querySelectorAll('tbody tr')].find(row => row.textContent.includes('PL123456789')).dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))")
    await waitFor("document.querySelector('[data-video-dock] iframe')?.src.includes('videoseries?list=PL123456789')", 'reopen saved playlist')
    console.log('YouTube catalog OK')
    const height = await evaluate("document.querySelector('[data-video-dock] iframe').clientHeight")
    await evaluate("document.querySelector('[data-video-dock] button:nth-of-type(3)').click()")
    await waitFor("document.querySelector('[data-video-dock] iframe').clientHeight > " + height, 'zoom')
    await evaluate("document.querySelector('[data-video-dock] button:nth-of-type(4)').click()")
    await waitFor("document.fullscreenElement === document.querySelector('[data-video-dock] iframe')", 'fullscreen')
    await evaluate("void document.exitFullscreen()")
    await waitFor("!document.fullscreenElement", 'exit fullscreen')
    await evaluate("localStorage.removeItem('musiccheck.youtube'); window.dispatchEvent(new Event('storage'))")
    await waitFor("!document.querySelector('dialog[data-youtube], [data-video-dock]')", 'disabled')
    assert.deepEqual(pageErrors, [])
    console.log('YouTube OK')
    return
  }

  /* 1. Preload ------------------------------------------------------------- */
  const apiInfo = await evaluate(
    '({ type: typeof window.musiccheck, keys: Object.keys(window.musiccheck).sort() })',
  )
  assert.equal(apiInfo.type, 'object', 'contextBridge debe exponer window.musiccheck')
  assert.deepEqual(apiInfo.keys, [
    'addSongToPlaylist',
    'addYouTubeLink',
    'bandCommand',
    'bandPosition',
    'bandStatus',
    'cancelScan',
    'createPlaylist',
    'deletePlaylist',
    'getActiveRoot',
    'getAppInfo',
    'getSongPlaylists',
    'getStats',
    'lanInfo',
    'lanResolveRequest',
    'lanSetMode',
    'lanSetPlaylist',
    'lanStart',
    'lanStop',
    'lanUpdateState',
    'listArtists',
    'listPlaylistSongs',
    'listPlaylists',
    'listRoots',
    'listSongs',
    'onBandChange',
    'onBandControl',
    'onBandSelect',
    'onLanControl',
    'onLanSessionUpdate',
    'onScanProgress',
    'onTrayCommand',
    'removeSongFromPlaylist',
    'removeYouTubeLink',
    'renamePlaylist',
    'reorderPlaylist',
    'revealSong',
    'scanLibrary',
    'selectFolder',
    'setActiveRoot',
    'setLocale',
    'updateArtist',
    'updateSong',
    'updateTrayState',
  ])

  const appInfo = await evaluate('window.musiccheck.getAppInfo()')
  assert.equal(appInfo.version, '1.0.0')
  assert.ok(appInfo.databasePath.startsWith(userData), 'la DB debe vivir en el userData temporal')

  /* 1b. Bandeja del sistema ------------------------------------------------ */
  const tray = await evaluate(`(async () => {
    const unsubscribe = window.musiccheck.onTrayCommand(() => {})
    const subscribed = typeof unsubscribe === 'function'
    unsubscribe()

    await window.musiccheck.updateTrayState({
      title: '01 madrugada',
      artist: 'Luna Valle',
      isPlaying: false,
      hasTrack: true,
    })

    const rejected = await window.musiccheck.updateTrayState(null).then(
      () => false,
      () => true,
    )

    return { subscribed, rejected }
  })()`)
  assert.equal(tray.subscribed, true, 'debe poder suscribirse a los comandos de la bandeja')
  assert.equal(tray.rejected, true, 'el estado de la bandeja debe validarse en el Main')

  /* 2. Escaneo por IPC ----------------------------------------------------- */
  const scan = await evaluate(`window.musiccheck.scanLibrary(${selector})`)
  assert.equal(scan.cancelled, false)
  assert.equal(scan.discovered, 3)
  assert.equal(scan.added, 3)
  assert.equal(scan.missing, 0)
  assert.equal(scan.errors.length, 0, JSON.stringify(scan.errors))

  const songs = await evaluate(
    `window.musiccheck.listSongs({ rootPath: ${selector}, status: 'all', artistId: null, search: '' })`,
  )
  assert.equal(songs.length, 3)
  assert.deepEqual(
    [...new Set(songs.map((song) => song.artist_name))].sort(),
    ['Kanto', 'Luna Valle'],
  )
  assert.ok(songs.every((song) => song.format === 'WAV'))
  assert.ok(songs.every((song) => song.duration_sec > 0.9))

  const coverSong = songs.find((song) => song.file_name === '01 madrugada.wav')
  assert.ok(coverSong, 'debe existir la canción con carátula')
  assert.ok(coverSong.cover_path, 'la carátula embebida debe extraerse al escanear')
  assert.ok(fs.existsSync(coverSong.cover_path), 'la carátula debe cachearse en disco')
  assert.ok(
    path.resolve(coverSong.cover_path).startsWith(path.join(userData, 'covers')),
    'la carátula debe vivir en userData/covers',
  )
  assert.equal(
    songs.find((song) => song.file_name === 'vuelo.wav')?.cover_path ?? null,
    null,
    'sin carátula embebida el campo debe quedar vacío',
  )

  const artists = await evaluate(`window.musiccheck.listArtists(${selector})`)
  assert.equal(artists.length, 2)

  /* 3. Autoguardado vía IPC ------------------------------------------------ */
  const targetSong = songs.find((song) => song.file_name === '01 madrugada.wav')
  assert.ok(targetSong, 'debe existir 01 madrugada.wav')

  const updated = await evaluate(`window.musiccheck.updateSong(${targetSong.id}, {
    status: 'approved',
    score: 4,
    lyrics: 'Luz de neon en la madrugada',
    producer_notes: 'Subir un poco la voz en el coro',
    checklist: { lyrics_ok: true, vocals_ok: true, beat_ok: true, mix_ok: false, master_ok: false }
  })`)
  assert.equal(updated.status, 'approved')
  assert.equal(updated.score, 4)
  assert.equal(updated.checklist.mix_ok, false)

  const stats = await evaluate(`window.musiccheck.getStats(${selector})`)
  assert.equal(stats.total, 3)
  assert.equal(stats.approved, 1)

  /* 4. Protocolo media:// -------------------------------------------------- */
  const media = await evaluate(`(async () => {
    const url = 'media://local/' + encodeURIComponent(${JSON.stringify(targetSong.file_path)})
    const full = await fetch(url)
    const ranged = await fetch(url, { headers: { Range: 'bytes=0-99' } })
    const outside = await fetch('media://local/' + encodeURIComponent('C:\\\\Windows\\\\win.ini'))
    return {
      url,
      fullStatus: full.status,
      fullType: full.headers.get('content-type'),
      fullLength: Number(full.headers.get('content-length')),
      allowOrigin: full.headers.get('access-control-allow-origin'),
      rangeStatus: ranged.status,
      contentRange: ranged.headers.get('content-range'),
      outsideStatus: outside.status,
    }
  })()`)
  assert.equal(media.fullStatus, 200, 'media:// debe servir el archivo')
  assert.equal(media.fullType, 'audio/wav')
  assert.equal(media.allowOrigin, '*', 'media:// debe permitir CORS para Web Audio')
  assert.ok(media.fullLength > 44)
  assert.equal(media.rangeStatus, 206, 'debe soportar Range para hacer seek')
  assert.match(media.contentRange ?? '', /^bytes 0-99\/\d+$/)
  assert.equal(media.outsideStatus, 403, 'no debe servir archivos fuera de la biblioteca')

  const coverName = path.basename(coverSong.cover_path)
  const cover = await evaluate(`(async () => {
    const url = 'media://cover/' + encodeURIComponent(${JSON.stringify(coverName)})
    const ok = await fetch(url)
    const badType = await fetch('media://cover/' + encodeURIComponent('notas.txt'))
    const traversal = await fetch('media://cover/' + encodeURIComponent('../musiccheck.db'))
    const image = new Image()
    image.src = url
    const loaded = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), 5000)
      image.onload = () => { clearTimeout(timer); resolve(true) }
      image.onerror = () => { clearTimeout(timer); resolve(false) }
    })
    return {
      status: ok.status,
      type: ok.headers.get('content-type'),
      length: Number(ok.headers.get('content-length')),
      badTypeStatus: badType.status,
      traversalStatus: traversal.status,
      imageLoaded: loaded,
    }
  })()`)
  assert.equal(cover.status, 200, 'media://cover debe servir la carátula cacheada')
  assert.equal(cover.type, 'image/png')
  assert.equal(cover.length, COVER_PNG.length)
  assert.equal(cover.badTypeStatus, 403, 'solo se permiten extensiones de imagen')
  assert.equal(cover.traversalStatus, 400, 'no se puede escapar de la carpeta de carátulas')
  assert.equal(cover.imageLoaded, true, 'Chromium debe poder pintar media://cover')

  const playback = await evaluate(`(async () => {
    const audio = new Audio()
    // Igual que el reproductor real: sin crossOrigin, Chromium silencia el
    // audio al conectarlo a Web Audio (ecualizador/visualizador).
    audio.crossOrigin = 'anonymous'
    audio.src = 'media://local/' + encodeURIComponent(${JSON.stringify(targetSong.file_path)})
    audio.preload = 'metadata'
    audio.volume = 0
    document.body.appendChild(audio)
    const loaded = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), 8000)
      audio.onloadedmetadata = () => { clearTimeout(timer); resolve(true) }
      audio.onerror = () => { clearTimeout(timer); resolve(false) }
    })
    let played = false
    try {
      await audio.play()
      played = true
    } catch {
      played = false
    }
    audio.pause()
    audio.remove()
    return { loaded, played, duration: audio.duration }
  })()`)
  assert.equal(playback.loaded, true, 'Chromium debe cargar metadatos del protocolo media://')
  assert.ok(playback.duration > 1.4)
  assert.equal(playback.played, true, 'el autoplay debe estar permitido')

  // Regresión: el reproductor pasa el <audio> por Web Audio (ecualizador y
  // visualizador). Si `media://` no es CORS-clean, MediaElementAudioSourceNode
  // entrega silencio aunque el tema "avance". Medimos señal real en el grafo.
  const webAudio = await evaluate(`(async () => {
    const audio = new Audio()
    audio.crossOrigin = 'anonymous'
    audio.src = 'media://local/' + encodeURIComponent(${JSON.stringify(targetSong.file_path)})
    audio.preload = 'auto'
    document.body.appendChild(audio)
    const context = new AudioContext()
    const source = context.createMediaElementSource(audio)
    const analyser = context.createAnalyser()
    analyser.fftSize = 2048
    const mute = context.createGain()
    mute.gain.value = 0 // silencio audible durante el test, pero señal en el analizador
    source.connect(analyser)
    analyser.connect(mute)
    mute.connect(context.destination)
    try { await context.resume() } catch { /* la política de autoplay ya está relajada */ }
    let played = false
    try { await audio.play(); played = true } catch { played = false }
    await new Promise((resolve) => setTimeout(resolve, 1200))
    const data = new Float32Array(analyser.fftSize)
    analyser.getFloatTimeDomainData(data)
    let peak = 0
    for (const sample of data) peak = Math.max(peak, Math.abs(sample))
    const state = context.state
    audio.pause()
    audio.remove()
    await context.close()
    return { played, peak, state }
  })()`)
  assert.equal(webAudio.played, true, 'el test Web Audio debe poder reproducir')
  assert.equal(webAudio.state, 'running', 'el AudioContext debe estar activo')
  assert.ok(webAudio.peak > 0.0001, 'Web Audio debe recibir señal (sin silencio por CORS)')

  /* 4c. Sesión LAN: cliente estático, auth WS y puente host ---------------- */
  const lan = await evaluate(`(async () => {
    const songs = await window.musiccheck.listSongs({
      rootPath: ${selector},
      status: 'all',
      artistId: null,
      search: '',
    })
    await window.musiccheck.lanSetPlaylist(songs)
    return await window.musiccheck.lanStart()
  })()`)
  assert.ok(lan.port > 0, 'la sesión LAN debe tener puerto')
  assert.match(lan.code, /^\d{6}$/, 'el código LAN debe ser de 6 dígitos')
  assert.ok(lan.url.includes(`code=${lan.code}`), 'la URL del QR debe incluir el código')

  const lanOrigin = `http://127.0.0.1:${lan.port}`
  const lanInfoResponse = await fetch(`${lanOrigin}/lan/info`)
  assert.equal(lanInfoResponse.status, 200)
  const lanInfo = await lanInfoResponse.json()
  assert.equal(lanInfo.code, lan.code)
  assert.equal(lanInfo.playlist.length, 3)
  assert.ok(
    lanInfo.playlist.some((song) => song.lyrics?.includes('Luz de neon')),
    'la letra editada del host debe compartirse en /lan/info',
  )

  const clientResponse = await fetch(`${lanOrigin}/lan/client/?code=${lan.code}`)
  assert.equal(clientResponse.status, 200, 'el cliente LAN debe servirse')
  const clientHtml = await clientResponse.text()
  assert.ok(clientHtml.includes('id="root"'), 'el HTML del cliente debe montar React')
  const clientScriptPath = clientHtml.match(/src="([^"]+\.js)"/)?.[1]
  const clientStylePath = clientHtml.match(/href="([^"]+\.css)"/)?.[1]
  assert.ok(
    clientScriptPath?.startsWith('/lan/client/assets/'),
    'el HTML debe referenciar assets bajo /lan/client/',
  )
  const clientScript = await fetch(new URL(clientScriptPath, lanOrigin))
  assert.equal(clientScript.status, 200, 'el JS del cliente LAN debe servirse')
  assert.match(clientScript.headers.get('content-type') ?? '', /javascript/i)
  const clientStyle = await fetch(new URL(clientStylePath, lanOrigin))
  assert.equal(clientStyle.status, 200, 'el CSS del cliente LAN debe servirse')

  const audioRange = await fetch(`${lanOrigin}/lan/audio/${lanInfo.playlist[0].id}`, {
    headers: { Range: 'bytes=0-99' },
  })
  assert.equal(audioRange.status, 206, 'el audio LAN debe soportar Range')
  const coverSongLan = lanInfo.playlist.find((song) => song.coverUrl)
  if (coverSongLan) {
    const cover = await fetch(`${lanOrigin}/lan/cover/${coverSongLan.id}`)
    assert.equal(cover.status, 200, 'la carátula LAN debe servirse')
  }

  function waitForWsMessage(socket, predicate, label) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        socket.off('message', onMessage)
        reject(new Error(`Timeout esperando mensaje WS: ${label}`))
      }, 5000)
      const onMessage = (data) => {
        let message
        try {
          message = JSON.parse(data.toString())
        } catch {
          return
        }
        if (!predicate(message)) return
        clearTimeout(timer)
        socket.off('message', onMessage)
        resolve(message)
      }
      socket.on('message', onMessage)
    })
  }

  const lanSocket = new WebSocket(`ws://127.0.0.1:${lan.port}`)
  const welcome = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timeout esperando welcome LAN')), 5000)
    lanSocket.on('open', () => {
      lanSocket.send(
        JSON.stringify({ type: 'hello', version: 2, role: 'client', code: lan.code }),
      )
    })
    const onMessage = (data) => {
      const message = JSON.parse(data.toString())
      if (message.type === 'hello') return
      if (message.type === 'welcome') {
        clearTimeout(timer)
        lanSocket.off('message', onMessage)
        resolve(message)
      } else if (message.type === 'error') {
        clearTimeout(timer)
        lanSocket.off('message', onMessage)
        reject(new Error(message.message))
      }
    }
    lanSocket.on('message', onMessage)
    lanSocket.on('error', reject)
  })
  assert.equal(welcome.playlist.length, 3, 'el cliente debe recibir la cola del host')
  assert.ok(
    welcome.playlist.some((song) => song.lyrics?.includes('Luz de neon')),
    'el cliente debe recibir la letra para poder seguirla',
  )

  const hostStatePromise = waitForWsMessage(
    lanSocket,
    (message) => message.type === 'state' && message.playing === true,
    'estado del host',
  )
  await evaluate(`window.musiccheck.lanUpdateState({
    position: 0.75,
    playing: true,
    index: 0,
    songId: ${lanInfo.playlist[0].id},
    duration: ${lanInfo.playlist[0].duration},
  })`)
  const hostState = await hostStatePromise
  assert.equal(hostState.index, 0)
  assert.ok(hostState.position >= 0.75, 'el estado del host debe llegar a los clientes')

  await evaluate(`(() => {
    window.__lanControls = []
    window.__lanUnsub?.()
    window.__lanUnsub = window.musiccheck.onLanControl((control) => {
      window.__lanControls.push(control)
    })
    return true
  })()`)

  const pausedStatePromise = waitForWsMessage(
    lanSocket,
    (message) => message.type === 'state' && message.playing === false,
    'estado pausado',
  )
  lanSocket.send(JSON.stringify({ type: 'control', action: 'pause', serverTime: 0 }))
  const forwardedControl = await waitFor(
    `(window.__lanControls ?? []).some((control) => control.action === 'pause')
      ? window.__lanControls.find((control) => control.action === 'pause')
      : null`,
    'control del cliente hacia el host',
  )
  assert.equal(forwardedControl.action, 'pause')
  const pausedState = await pausedStatePromise
  assert.equal(pausedState.playing, false)

  /* 4d. Modo solicitudes: pedidos, votos y aprobación ----------------------- */
  await evaluate(`(() => {
    window.__lanSessionUpdates = []
    window.__lanSessionUnsub?.()
    window.__lanSessionUnsub = window.musiccheck.onLanSessionUpdate((update) => {
      window.__lanSessionUpdates.push(update)
    })
    return true
  })()`)

  const modeMessagePromise = waitForWsMessage(
    lanSocket,
    (message) => message.type === 'session-mode' && message.mode === 'requests',
    'cambio a modo solicitudes',
  )
  await evaluate(`window.musiccheck.lanSetMode('requests')`)
  const modeMessage = await modeMessagePromise
  assert.equal(modeMessage.mode, 'requests')

  const requestedSong = lanInfo.playlist[1]
  const requestsMessagePromise = waitForWsMessage(
    lanSocket,
    (message) =>
      message.type === 'requests' &&
      message.requests.some((request) => request.songId === requestedSong.id),
    'pedido del invitado',
  )
  lanSocket.send(JSON.stringify({ type: 'request', songId: requestedSong.id }))
  const requestsMessage = await requestsMessagePromise
  const firstRequest = requestsMessage.requests.find(
    (request) => request.songId === requestedSong.id,
  )
  assert.ok(firstRequest, 'el pedido debe llegar a la sala')
  assert.equal(firstRequest.requestedBy.startsWith('Invitado'), true)

  const sessionUpdate = await waitFor(
    `(window.__lanSessionUpdates ?? []).some((update) =>
      update.requests.some((request) => request.songId === ${requestedSong.id}))
      ? window.__lanSessionUpdates.find((update) =>
          update.requests.some((request) => request.songId === ${requestedSong.id}))
      : null`,
    'pedido en el panel del host',
  )
  assert.equal(sessionUpdate.mode, 'requests')

  // En modo solicitudes un invitado no puede cambiar la reproducción.
  const blockedPromise = waitForWsMessage(
    lanSocket,
    (message) => message.type === 'error',
    'control bloqueado en modo solicitudes',
  )
  lanSocket.send(JSON.stringify({ type: 'control', action: 'play', serverTime: 0 }))
  const blocked = await blockedPromise
  assert.match(blocked.message, /solicitudes/i)

  const approvedStatePromise = waitForWsMessage(
    lanSocket,
    (message) => message.type === 'state' && message.index === 1,
    'reproducción del pedido aprobado',
  )
  await evaluate(
    `window.musiccheck.lanResolveRequest(${JSON.stringify(firstRequest.id)}, 'play')`,
  )
  const approvedState = await approvedStatePromise
  assert.equal(approvedState.index, 1, 'aprobar un pedido debe saltar a ese tema')

  await evaluate(`window.musiccheck.lanSetMode('live')`)
  await evaluate(`(() => {
    window.__lanSessionUnsub?.()
    window.__lanSessionUnsub = null
    return true
  })()`)

  lanSocket.close()
  await evaluate(`(async () => {
    window.__lanUnsub?.()
    window.__lanUnsub = null
    await window.musiccheck.lanStop()
    return true
  })()`)

  /* 5. UI: recarga, filas, filtros y autosave ------------------------------ */
  await send('Page.reload', { ignoreCache: true })
  await waitFor('document.readyState === "complete" && Boolean(document.querySelector("h1"))', 'recarga')
  const rowCount = await waitFor(
    'document.querySelectorAll("tbody tr").length',
    'filas de la tabla',
  )
  assert.equal(rowCount, 3, 'la UI debe listar las 3 canciones tras recargar')

  const heading = await evaluate(
    'document.querySelector("h1")?.textContent?.trim() ?? ""',
  )
  assert.equal(heading, 'MusicCheck')

  // Selecciona el tema con evaluación y comprueba que el inspector lo muestra.
  const rowClicked = await evaluate(`(() => {
    const rows = [...document.querySelectorAll('tbody tr')]
    const row = rows.find((candidate) => candidate.textContent.includes('01 madrugada'))
    row?.click()
    return Boolean(row)
  })()`)
  assert.equal(rowClicked, true, 'debe existir la fila de 01 madrugada')
  const selectedTitle = await waitFor(
    'document.querySelector("h2")?.textContent?.trim() === "01 madrugada" ? "01 madrugada" : ""',
    'inspector con el tema seleccionado',
  )
  assert.equal(selectedTitle, '01 madrugada')

  // Cambia el estado desde la tarjeta "Por mejorar" y espera el autoguardado.
  const statusClicked = await evaluate(`(() => {
    const inspector = [...document.querySelectorAll('aside')].at(-1)
    const button = [...(inspector?.querySelectorAll('button') ?? [])].find((candidate) =>
      candidate.textContent.trim().startsWith('Por mejorar'),
    )
    button?.click()
    return Boolean(button)
  })()`)
  assert.equal(statusClicked, true, 'debe existir el botón de estado en el inspector')
  await waitFor(
    'document.body.innerText.includes("Guardado")',
    'indicador de autoguardado',
  )
  const afterUiEdit = await evaluate(
    `window.musiccheck.listSongs({ rootPath: ${selector}, status: 'needs_work', artistId: null, search: '' })`,
  )
  assert.equal(afterUiEdit.length, 1, 'el autoguardado debe persistir el nuevo estado')
  assert.equal(afterUiEdit[0].id, targetSong.id)
  assert.equal(afterUiEdit[0].producer_notes, 'Subir un poco la voz en el coro')

  // Buscador: filtra por letra.
  await evaluate(`(() => {
    const input = document.querySelector('input[type="search"]')
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    setter.call(input, 'neon')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  const filteredRows = await waitFor(
    'document.querySelectorAll("tbody tr").length === 1 ? 1 : 0',
    'búsqueda por letra',
  )
  assert.equal(filteredRows, 1)
  await evaluate(`(() => {
    const input = document.querySelector('input[type="search"]')
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
    setter.call(input, '')
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor('document.querySelectorAll("tbody tr").length === 3', 'limpiar búsqueda')

  // Re-escaneo desde la UI: valida IPC + eventos de progreso + toast.
  await evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find(
      (candidate) => candidate.textContent.trim() === 'Re-escanear',
    )
    button?.click()
    return Boolean(button)
  })()`)
  await waitFor(
    'document.body.innerText.includes("Escaneo completo")',
    'toast de escaneo completo',
    20000,
  )
  const rescanRows = await waitFor(
    'document.querySelectorAll("tbody tr").length === 3 ? 3 : 0',
    'filas tras re-escanear',
  )
  assert.equal(rescanRows, 3)

  /* 6. Copiar ruta (permiso de portapapeles) ------------------------------- */
  const copyClicked = await evaluate(`(() => {
    const button = document.querySelector('button[title="Copiar ruta"]')
    button?.click()
    return Boolean(button)
  })()`)
  assert.equal(copyClicked, true, 'debe existir el botón de copiar ruta')
  await waitFor(
    'Boolean(document.querySelector(\'button[title="Copiar ruta"] svg.lucide-check\'))',
    'confirmación de copia al portapapeles',
  )

  /* 7. Layout -------------------------------------------------------------- */
  const layout = await evaluate(`(() => {
    const grid = document.querySelector('#root > div > div')
    const styles = getComputedStyle(document.body)
    return {
      background: styles.backgroundColor,
      columns: grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').map((value) => Math.round(Number.parseFloat(value))) : [],
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
      player: Boolean(document.querySelector('audio')),
      backgroundImage: styles.backgroundImage,
    }
  })()`)
  assert.equal(layout.background, 'rgb(15, 17, 21)', 'el fondo debe ser #0f1115')
  assert.equal(layout.columns.length, 3)
  assert.equal(layout.columns[0], 272)
  assert.equal(layout.columns[2], 400)
  assert.ok(layout.overflowX <= 0, 'no debe haber scroll horizontal')
  assert.equal(layout.player, true, 'el reproductor debe estar montado')

  /* 8. Listas propias ------------------------------------------------------ */
  const secondSong = songs.find((song) => song.file_name === 'vuelo.wav')
  assert.ok(secondSong, 'debe existir vuelo.wav')
  const thirdSong = songs.find((song) => song.file_name === '02 despacio.wav')
  assert.ok(thirdSong, 'debe existir 02 despacio.wav')

  const playlist = await evaluate(`window.musiccheck.createPlaylist('Orden EP')`)
  await evaluate(`window.musiccheck.addSongToPlaylist(${playlist.id}, ${targetSong.id})`)
  await evaluate(`window.musiccheck.addSongToPlaylist(${playlist.id}, ${secondSong.id})`)

  await send('Page.reload', { ignoreCache: true })
  await waitFor('document.readyState === "complete" && Boolean(document.querySelector("h1"))', 'recarga')
  await waitFor('document.querySelectorAll("tbody tr").length === 3', 'catálogo tras recarga')

  const playlistOpened = await evaluate(`(() => {
    const button = [...document.querySelectorAll('aside button')].find((candidate) =>
      candidate.textContent.includes('Orden EP'),
    )
    button?.click()
    return Boolean(button)
  })()`)
  assert.equal(playlistOpened, true, 'la lista debe aparecer en la barra lateral')

  await waitFor(
    'document.querySelectorAll("tbody tr").length === 2 ? true : false',
    'temas de la lista',
  )
  const playlistOrder = await evaluate(`[...document.querySelectorAll('tbody tr')].map((row) => {
    const cells = [...row.querySelectorAll('td')]
    const titleCell = cells.find((cell) => cell.querySelector('span.truncate'))
    return titleCell?.querySelector('span.truncate')?.textContent?.trim() ?? row.innerText
  })`)
  assert.deepEqual(playlistOrder.slice(0, 2), ['01 madrugada', 'vuelo'])

  // Mueve el primero hacia abajo con los controles accesibles de la fila.
  const movedDown = await evaluate(`(() => {
    const button = document.querySelector('tbody tr button[title="Bajar"], tbody tr button[title="Move down"], tbody tr button[title="Mover para baixo"]')
    button?.click()
    return Boolean(button)
  })()`)
  assert.equal(movedDown, true, 'debe existir el control para bajar un tema')

  const reordered = await waitFor(
    `(async () => {
      const rows = await window.musiccheck.listPlaylistSongs(${playlist.id})
      return rows[0]?.file_name === 'vuelo.wav' ? rows.map((row) => row.file_name) : null
    })()`,
    'orden persistido tras mover el tema',
  )
  assert.deepEqual(reordered, ['vuelo.wav', '01 madrugada.wav'])

  const playlistScreenshot = await send('Page.captureScreenshot', { format: 'png' })
  fs.writeFileSync(playlistScreenshotPath, Buffer.from(playlistScreenshot.data, 'base64'))

  const backToCatalog = await evaluate(`(() => {
    const button = [...document.querySelectorAll('aside button')].find((candidate) =>
      candidate.textContent.includes('Catálogo completo'),
    )
    button?.click()
    return Boolean(button)
  })()`)
  assert.equal(backToCatalog, true)
  await waitFor('document.querySelectorAll("tbody tr").length === 3', 'vuelta al catálogo')

  /* 8b. Menú contextual ---------------------------------------------------- */
  const contextMenuOpened = await evaluate(`(() => {
    const row = [...document.querySelectorAll('tbody tr')].find((candidate) =>
      candidate.textContent.includes('02 despacio'),
    )
    if (!row) return false
    const rect = row.getBoundingClientRect()
    row.dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      view: window,
      button: 2,
      clientX: rect.left + 160,
      clientY: rect.top + 18,
    }))
    return true
  })()`)
  assert.equal(contextMenuOpened, true, 'debe existir la fila para el menú contextual')

  const menuText = await waitFor(
    `(() => {
      const menu = document.querySelector('[role="menu"]')
      if (!menu) return ''
      return menu.innerText.includes('Orden EP') ? menu.innerText : ''
    })()`,
    'menú contextual con listas',
  )
  assert.match(menuText, /Reproducir/)
  assert.match(menuText, /Copiar título/)
  assert.match(menuText, /Copiar artista/)
  assert.match(menuText, /Copiar ruta del archivo/)
  assert.match(menuText, /Mostrar en el explorador/)
  assert.match(menuText, /añadir a lista/i)
  assert.match(menuText, /Orden EP/, 'debe listar las listas existentes')

  const addedFromMenu = await waitFor(
    `(() => {
      const menu = document.querySelector('[role="menu"]')
      const button = [...(menu?.querySelectorAll('button') ?? [])].find((candidate) =>
        candidate.textContent.includes('Orden EP'),
      )
      if (!button) return false
      button.click()
      return true
    })()`,
    'opción de lista en el menú',
  )
  assert.equal(addedFromMenu, true)
  const membership = await waitFor(
    `(async () => {
      const ids = await window.musiccheck.getSongPlaylists(${thirdSong.id})
      return ids.includes(${playlist.id}) ? ids : null
    })()`,
    'añadir a lista desde el menú contextual',
  )
  assert.ok(membership.includes(playlist.id))

  const menuStillOpen = await evaluate(
    'Boolean(document.querySelector(\'[role="menu"]\'))',
  )
  assert.equal(menuStillOpen, true, 'el menú sigue abierto tras añadir a una lista')

  const copiedFromMenu = await evaluate(`(() => {
    const menu = document.querySelector('[role="menu"]')
    const button = [...(menu?.querySelectorAll('button') ?? [])].find((candidate) =>
      candidate.textContent.includes('Copiar título'),
    )
    button?.click()
    return Boolean(button)
  })()`)
  assert.equal(copiedFromMenu, true)
  await waitFor(
    'document.body.innerText.includes("Título copiado")',
    'confirmación de copia desde el menú',
  )
  await waitFor(
    '!document.querySelector(\'[role="menu"]\') ? true : false',
    'cierre del menú tras copiar',
  )

  /* 9. Captura ------------------------------------------------------------- */
  const screenshot = await send('Page.captureScreenshot', { format: 'png' })
  fs.writeFileSync(screenshotPath, Buffer.from(screenshot.data, 'base64'))

  /* 10. Ajustes del proyecto: idioma, temas y efectos neón ---------------- */
  const openSettings = `document.querySelector('[data-testid="settings-menu-button"]')?.click()`

  const settingsOpened = await evaluate(`(() => {
    const button = document.querySelector('[data-testid="settings-menu-button"]')
    button?.click()
    return Boolean(button)
  })()`)
  assert.equal(settingsOpened, true, 'debe existir el menú de ajustes del proyecto')

  /* 10a. Idioma: inglés y portugués, con persistencia ---------------------- */
  const choseEnglish = await evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find((candidate) =>
      candidate.textContent.includes('English'),
    )
    button?.click()
    return Boolean(button)
  })()`)
  assert.equal(choseEnglish, true, 'debe existir la opción English')

  // Espera a que la UI se re-renderice con el nuevo idioma.
  await waitFor(
    `document.documentElement.lang === 'en-US'`,
    'cambio de locale en documentElement',
    10000,
  )

  await waitFor(
    `document.body.innerText.includes('Appearance and language')`,
    'traducción al inglés (menú ajustes)',
    15000,
  )

  const englishState = await evaluate(`(() => {
    const text = document.body.innerText
    return {
      lang: document.documentElement.lang,
      stored: window.localStorage.getItem('musiccheck.locale'),
      translated: text.includes('Appearance and language'),
      spanish: text.includes('Carpetas'),
      snippet: text.slice(0, 500),
    }
  })()`)
  assert.equal(englishState.lang, 'en-US', JSON.stringify(englishState))
  assert.equal(englishState.stored, 'en', JSON.stringify(englishState))
  assert.equal(englishState.translated, true, JSON.stringify(englishState))

  await send('Page.reload', { ignoreCache: true })
  await waitFor(
    'document.readyState === "complete" && Boolean(document.querySelector("h1"))',
    'recarga de idioma',
  )
  const persistedLocale = await evaluate(`({
    lang: document.documentElement.lang,
    stored: window.localStorage.getItem('musiccheck.locale'),
    translated: document.body.innerText.includes('Settings'),
  })`)
  assert.equal(persistedLocale.lang, 'en-US')
  assert.equal(persistedLocale.stored, 'en')
  assert.equal(persistedLocale.translated, true, 'el idioma debe persistir tras recargar')

  // Portugués.
  await evaluate(openSettings)
  const chosePortuguese = await evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find((candidate) =>
      candidate.textContent.includes('Português'),
    )
    button?.click()
    return Boolean(button)
  })()`)
  assert.equal(chosePortuguese, true, 'debe existir la opción Português')

  await waitFor(
    `document.body.innerText.includes('Aparência e idioma')`,
    'traducción al portugués',
    15000,
  )

  const portugueseState = await evaluate(`({
    lang: document.documentElement.lang,
    stored: window.localStorage.getItem('musiccheck.locale'),
    translated: document.body.innerText.includes('Aparência e idioma'),
  })`)
  assert.equal(portugueseState.lang, 'pt-BR')
  assert.equal(portugueseState.stored, 'pt')
  assert.equal(portugueseState.translated, true, 'la interfaz debe mostrarse en portugués')

  // Vuelve al español: las comprobaciones restantes usan sus etiquetas.
  const choseSpanish = await evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find((candidate) =>
      candidate.textContent.includes('Español'),
    )
    button?.click()
    return Boolean(button)
  })()`)
  assert.equal(choseSpanish, true, 'debe existir la opción Español')

  await waitFor(
    `document.body.innerText.includes('Apariencia e idioma')`,
    'traducción al español',
    15000,
  )

  const spanishState = await evaluate(`({
    lang: document.documentElement.lang,
    stored: window.localStorage.getItem('musiccheck.locale'),
    translated: document.body.innerText.includes('Apariencia e idioma'),
  })`)
  assert.equal(spanishState.lang, 'es-ES')
  assert.equal(spanishState.stored, 'es')
  assert.equal(spanishState.translated, true, 'la interfaz debe volver al español')

  const noSqliteBadge = await evaluate(`!document.body.innerText.includes('SQLite local')`)
  assert.equal(noSqliteBadge, true, 'no debe mostrarse el indicador SQLite local')

  /* 10b. Temas y efectos neón --------------------------------------------- */
  const settingsOpen = await evaluate(
    `Boolean(document.querySelector('[role="dialog"][aria-label]'))`,
  )
  if (!settingsOpen) await evaluate(openSettings)

  const choseLight = await evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find((candidate) =>
      candidate.textContent.includes('Claro'),
    )
    button?.click()
    return Boolean(button)
  })()`)
  assert.equal(choseLight, true, 'debe existir el tema Claro')

  const lightState = await evaluate(`({
    theme: document.documentElement.dataset.theme,
    background: getComputedStyle(document.body).backgroundColor,
    stored: window.localStorage.getItem('musiccheck.theme'),
  })`)
  assert.equal(lightState.theme, 'light')
  assert.equal(lightState.background, 'rgb(238, 242, 248)', 'el tema claro debe pintar el fondo')
  assert.equal(lightState.stored, 'light')

  const choseRainbow = await evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find(
      (candidate) => candidate.textContent.trim() === 'Arcoíris',
    )
    button?.click()
    return Boolean(button)
  })()`)
  assert.equal(choseRainbow, true, 'debe existir el efecto Arcoíris')

  const rainbowState = await evaluate(`(() => {
    const panel = document.querySelector('main.neon-panel')
    const pseudo = panel ? getComputedStyle(panel, '::before') : null
    return {
      effects: document.documentElement.dataset.effects,
      animation: pseudo?.animationName ?? '',
      gradient: pseudo?.backgroundImage ?? '',
      stored: window.localStorage.getItem('musiccheck.effects'),
    }
  })()`)
  assert.equal(rainbowState.effects, 'rainbow')
  assert.equal(rainbowState.animation, 'mc-rainbow-slide', 'el borde neón debe animarse')
  assert.ok(rainbowState.gradient.includes('linear-gradient'), 'el borde debe usar un degradado')
  assert.equal(rainbowState.stored, 'rainbow')

  // Cierra el menú y guarda una captura del tema claro con borde arcoíris.
  await evaluate(openSettings)
  const themeScreenshot = await send('Page.captureScreenshot', { format: 'png' })
  fs.writeFileSync(themeScreenshotPath, Buffer.from(themeScreenshot.data, 'base64'))

  // Persistencia tras recargar.
  await send('Page.reload', { ignoreCache: true })
  await waitFor('document.readyState === "complete" && Boolean(document.querySelector("h1"))', 'recarga de tema')
  const persistedTheme = await evaluate(`({
    theme: document.documentElement.dataset.theme,
    effects: document.documentElement.dataset.effects,
    background: getComputedStyle(document.body).backgroundColor,
  })`)
  assert.equal(persistedTheme.theme, 'light')
  assert.equal(persistedTheme.effects, 'rainbow')
  assert.equal(persistedTheme.background, 'rgb(238, 242, 248)')

  // Restaura la apariencia por defecto.
  await evaluate(openSettings)
  await evaluate(`(() => {
    const themeButton = [...document.querySelectorAll('button')].find((candidate) =>
      candidate.textContent.includes('Estudio'),
    )
    themeButton?.click()
    const effectButton = [...document.querySelectorAll('button')].find(
      (candidate) => candidate.textContent.trim() === 'Suave',
    )
    effectButton?.click()
    return Boolean(themeButton && effectButton)
  })()`)
  await evaluate(openSettings)
  const restoredTheme = await evaluate(`({
    theme: document.documentElement.dataset.theme,
    effects: document.documentElement.dataset.effects,
    background: getComputedStyle(document.body).backgroundColor,
  })`)
  assert.equal(restoredTheme.theme, 'dark')
  assert.equal(restoredTheme.effects, 'none')
  assert.equal(restoredTheme.background, 'rgb(15, 17, 21)')

  const fatalConsole = consoleErrors.filter(
    (text) =>
      !text.includes('Electron Security Warning') &&
      !text.includes('Autofill.enable') &&
      !text.includes('Autofill.setAddresses') &&
      // Las pruebas negativas de `media://` (fuera de la biblioteca y ruta de
      // carátula inválida) provocan 403/400 intencionales; Chromium los
      // registra como errores de red.
      !text.includes('403 (Forbidden)') &&
      !text.includes('400 (Bad Request)'),
  )
  assert.deepEqual(pageErrors, [], `excepciones en el renderer: ${pageErrors.join('\n')}`)
  assert.deepEqual(fatalConsole, [], `errores de consola: ${fatalConsole.join('\n')}`)

  console.log(
    JSON.stringify(
      {
        ok: true,
        appInfo,
        scan: {
          discovered: scan.discovered,
          added: scan.added,
          errors: scan.errors.length,
        },
        media: {
          ...media,
          cover: {
            status: cover.status,
            type: cover.type,
            imageLoaded: cover.imageLoaded,
          },
        },
        playback: { loaded: playback.loaded, played: playback.played },
        tray: { subscribed: tray.subscribed, rejected: tray.rejected },
        ui: {
          rows: rowCount,
          filteredRows,
          rescanRows,
          selectedTitle,
          contextMenu: /añadir a lista/i.test(menuText),
          playlistAddedFromMenu: membership.includes(playlist.id),
        },
        playlist: { order: reordered },
        appearance: {
          theme: persistedTheme.theme,
          effects: persistedTheme.effects,
          restored: restoredTheme,
        },
        warnings: consoleWarnings,
        screenshot: screenshotPath,
        playlistScreenshot: playlistScreenshotPath,
        themeScreenshot: themeScreenshotPath,
        userData,
      },
      null,
      2,
    ),
  )
}

main()
  .catch((error) => {
    console.error(error)
    if (childStderr.trim()) console.error('--- electron stderr ---\n' + childStderr.trim())
    if (childStdout.trim()) console.error('--- electron stdout ---\n' + childStdout.trim())
    process.exitCode = 1
  })
  .finally(() => {
    try {
      ws?.close()
    } catch {
      // ignora
    }
    if (child.exitCode === null) {
      if (process.platform === 'win32') {
        spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
      } else {
        child.kill('SIGTERM')
      }
    }
  })
