import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { app, BrowserWindow, protocol } from 'electron'
import {
  sanitizeAssetSource,
  sanitizeImageUrl,
  sanitizeSkinId,
  sanitizeSkinManifest,
  sanitizeSkinTheme,
  type InstalledSkin,
  type SkinManifest,
  type SkinSavePayload,
  type SkinTheme,
} from '../shared/skins'

const SKIN_BUNDLE_FORMAT = 'musiccheck-skin-v1'
const MAX_BUNDLE_BYTES = 25 * 1024 * 1024
const MAX_ASSET_BYTES = 12 * 1024 * 1024

const ASSET_MIME_TYPES: Record<string, string> = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.woff2': 'font/woff2',
}

interface SkinBundleEnvelope {
  format: typeof SKIN_BUNDLE_FORMAT
  manifest: SkinManifest
  theme: SkinTheme
  assets?: Record<string, string>
}

interface SkinMetaFile {
  source: 'local' | 'marketplace'
  installedAt: string
}

interface RemoteWallpaperCache {
  url: string
  fileName: string
  etag?: string
  lastModified?: string
  version: number
}

const MIME_TO_EXT: Record<string, string> = {
  'image/webp': '.webp',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/gif': '.gif',
  'image/avif': '.avif',
}

export function getSkinsDirectory(): string {
  return path.join(app.getPath('userData'), 'skins')
}

function getActiveSkinStatePath(): string {
  return path.join(getSkinsDirectory(), '_active.json')
}

function getSkinDir(skinId: string): string {
  const safeId = sanitizeSkinId(skinId)
  return path.join(getSkinsDirectory(), safeId)
}

function isInsideDir(baseDir: string, candidatePath: string): boolean {
  const rel = path.relative(path.resolve(baseDir), path.resolve(candidatePath))
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel)
}

function readJsonFile<T>(filePath: string): T | null {
  try {
    if (!fs.existsSync(filePath)) return null
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T
  } catch {
    return null
  }
}

function loadInstalledSkin(skinId: string): InstalledSkin | null {
  const safeId = sanitizeSkinId(skinId)
  const dir = getSkinDir(safeId)
  const rawManifest = readJsonFile<unknown>(path.join(dir, 'manifest.json'))
  const rawTheme = readJsonFile<unknown>(path.join(dir, 'theme.json'))
  if (!rawManifest || !rawTheme) return null

  const manifest = sanitizeSkinManifest(rawManifest)
  manifest.id = safeId
  const theme = sanitizeSkinTheme(rawTheme)
  const meta = readJsonFile<SkinMetaFile>(path.join(dir, '_meta.json'))
  const remoteCache = readJsonFile<RemoteWallpaperCache>(path.join(dir, '_remote-cache.json'))

  return {
    manifest,
    theme,
    source: meta?.source === 'marketplace' ? 'marketplace' : 'local',
    installedAt: meta?.installedAt ?? new Date().toISOString(),
    assetBaseUrl: `skin://${safeId}`,
    wallpaperVersion: remoteCache?.version,
  }
}

export function listInstalledSkins(): InstalledSkin[] {
  const root = getSkinsDirectory()
  if (!fs.existsSync(root)) return []

  const entries = fs.readdirSync(root, { withFileTypes: true })
  const skins: InstalledSkin[] = []

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('_')) continue
    const skin = loadInstalledSkin(entry.name)
    if (skin) skins.push(skin)
  }

  return skins.sort((a, b) => b.installedAt.localeCompare(a.installedAt))
}

export function getActiveSkinId(): string | null {
  const state = readJsonFile<{ activeSkinId?: unknown }>(getActiveSkinStatePath())
  return typeof state?.activeSkinId === 'string' && state.activeSkinId.trim()
    ? sanitizeSkinId(state.activeSkinId)
    : null
}

export function getActiveSkin(): InstalledSkin | null {
  const activeId = getActiveSkinId()
  if (!activeId) return null
  return loadInstalledSkin(activeId)
}

export function setActiveSkinId(skinId: string | null): InstalledSkin | null {
  const root = getSkinsDirectory()
  fs.mkdirSync(root, { recursive: true })

  if (!skinId) {
    fs.writeFileSync(getActiveSkinStatePath(), JSON.stringify({ activeSkinId: null }, null, 2), 'utf8')
    return null
  }

  const skin = loadInstalledSkin(skinId)
  if (!skin) {
    throw new Error(`La skin "${skinId}" no está instalada.`)
  }

  fs.writeFileSync(
    getActiveSkinStatePath(),
    JSON.stringify({ activeSkinId: skin.manifest.id }, null, 2),
    'utf8',
  )
  return skin
}

export function saveSkinPackage(payload: SkinSavePayload): InstalledSkin {
  const manifest = sanitizeSkinManifest(payload.manifest)
  const theme = sanitizeSkinTheme(payload.theme)
  const dir = getSkinDir(manifest.id)
  const assetsDir = path.join(dir, 'assets')

  fs.mkdirSync(assetsDir, { recursive: true })

  // Si el usuario seleccionó una nueva imagen local en el Studio, la copiamos a assets/
  if (payload.wallpaperFilePath && typeof payload.wallpaperFilePath === 'string') {
    const resolvedSource = path.resolve(payload.wallpaperFilePath)
    if (fs.existsSync(resolvedSource)) {
      const ext = path.extname(resolvedSource).toLowerCase()
      if (ASSET_MIME_TYPES[ext] && ext !== '.woff2') {
        const stats = fs.statSync(resolvedSource)
        if (stats.size <= MAX_ASSET_BYTES) {
          const targetName = `wallpaper${ext}`
          const targetPath = path.join(assetsDir, targetName)
          if (resolvedSource !== targetPath) {
            fs.copyFileSync(resolvedSource, targetPath)
          }
          theme.background.source = `assets/${targetName}`
        }
      }
    }
  }

  const meta: SkinMetaFile = {
    source: 'local',
    installedAt: new Date().toISOString(),
  }

  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8')
  fs.writeFileSync(path.join(dir, 'theme.json'), JSON.stringify(theme, null, 2), 'utf8')
  fs.writeFileSync(path.join(dir, '_meta.json'), JSON.stringify(meta, null, 2), 'utf8')

  return loadInstalledSkin(manifest.id)!
}

export function deleteInstalledSkin(skinId: string): void {
  const safeId = sanitizeSkinId(skinId)
  const dir = getSkinDir(safeId)
  if (getActiveSkinId() === safeId) {
    setActiveSkinId(null)
  }
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

export function exportSkinToFile(skinId: string, destinationPath: string): { path: string } {
  const skin = loadInstalledSkin(skinId)
  if (!skin) {
    throw new Error(`No se encontró la skin "${skinId}".`)
  }

  const dir = getSkinDir(skin.manifest.id)
  const assetsDir = path.join(dir, 'assets')
  const assets: Record<string, string> = {}

  if (fs.existsSync(assetsDir)) {
    for (const fileName of fs.readdirSync(assetsDir)) {
      const fullPath = path.join(assetsDir, fileName)
      const ext = path.extname(fileName).toLowerCase()
      if (!ASSET_MIME_TYPES[ext]) continue
      const stats = fs.statSync(fullPath)
      if (!stats.isFile() || stats.size > MAX_ASSET_BYTES) continue
      const relKey = sanitizeAssetSource(`assets/${fileName}`)
      if (!relKey) continue
      assets[relKey] = fs.readFileSync(fullPath).toString('base64')
    }
  }

  const bundle: SkinBundleEnvelope = {
    format: SKIN_BUNDLE_FORMAT,
    manifest: skin.manifest,
    theme: skin.theme,
    assets,
  }

  const jsonBuffer = Buffer.from(JSON.stringify(bundle), 'utf8')
  const compressed = zlib.gzipSync(jsonBuffer, { level: 6 })
  fs.writeFileSync(destinationPath, compressed)
  return { path: destinationPath }
}

export function importSkinFromFile(filePath: string): InstalledSkin {
  const stats = fs.statSync(filePath)
  if (!stats.isFile() || stats.size > MAX_BUNDLE_BYTES) {
    throw new Error('El archivo de skin supera el límite permitido (25 MB).')
  }

  const rawBuffer = fs.readFileSync(filePath)
  // Soporta paquetes .mcskin comprimidos con gzip o JSON plano
  const isGzip = rawBuffer.length >= 2 && rawBuffer[0] === 0x1f && rawBuffer[1] === 0x8b
  const text = (isGzip ? zlib.gunzipSync(rawBuffer) : rawBuffer).toString('utf8')
  const parsed = JSON.parse(text) as Record<string, unknown>

  let manifest: SkinManifest
  let theme: SkinTheme
  let assets: Record<string, string> = {}

  if (parsed.format === SKIN_BUNDLE_FORMAT && parsed.manifest && parsed.theme) {
    manifest = sanitizeSkinManifest(parsed.manifest)
    theme = sanitizeSkinTheme(parsed.theme)
    if (parsed.assets && typeof parsed.assets === 'object' && !Array.isArray(parsed.assets)) {
      assets = parsed.assets as Record<string, string>
    }
  } else if (parsed.manifest && parsed.theme) {
    manifest = sanitizeSkinManifest(parsed.manifest)
    theme = sanitizeSkinTheme(parsed.theme)
  } else {
    // Archivo theme.json directo
    const baseName = path.basename(filePath, path.extname(filePath))
    manifest = sanitizeSkinManifest({
      id: `imported.${baseName}`,
      name: baseName,
      author: 'Importado',
      description: 'Importado desde archivo JSON',
    })
    theme = sanitizeSkinTheme(parsed)
  }

  const dir = getSkinDir(manifest.id)
  const assetsDir = path.join(dir, 'assets')
  fs.mkdirSync(assetsDir, { recursive: true })

  for (const [rawKey, base64Data] of Object.entries(assets)) {
    if (typeof base64Data !== 'string') continue
    const safeKey = sanitizeAssetSource(rawKey)
    if (!safeKey) continue
    const fileName = path.basename(safeKey)
    const ext = path.extname(fileName).toLowerCase()
    if (!ASSET_MIME_TYPES[ext]) continue
    const targetPath = path.join(assetsDir, fileName)
    if (!isInsideDir(assetsDir, targetPath)) continue
    const data = Buffer.from(base64Data, 'base64')
    if (data.length > MAX_ASSET_BYTES) continue
    fs.writeFileSync(targetPath, data)
  }

  const meta: SkinMetaFile = {
    source: 'local',
    installedAt: new Date().toISOString(),
  }

  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8')
  fs.writeFileSync(path.join(dir, 'theme.json'), JSON.stringify(theme, null, 2), 'utf8')
  fs.writeFileSync(path.join(dir, '_meta.json'), JSON.stringify(meta, null, 2), 'utf8')

  return loadInstalledSkin(manifest.id)!
}

export function readWallpaperPreviewDataUrl(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase()
  const mime = ASSET_MIME_TYPES[ext]
  if (!mime || ext === '.woff2') {
    throw new Error('Formato de imagen no soportado.')
  }
  const stats = fs.statSync(filePath)
  if (stats.size > MAX_ASSET_BYTES) {
    throw new Error('La imagen supera el máximo de 12 MB.')
  }
  const base64 = fs.readFileSync(filePath).toString('base64')
  return `data:${mime};base64,${base64}`
}

/**
 * Descarga y cachea una imagen de fondo remota (`background.sourceUrl`) en
 * `userData/skins/<skin-id>/assets/`.
 * - Si ya existe en caché para la misma URL, envía `If-None-Match` / `If-Modified-Since`
 *   para no volver a descargarla si no cambió (`304 Not Modified`).
 * - Si el servidor entrega una imagen nueva (`200 OK`), la guarda primero en un
 *   archivo temporal `.tmp` y luego la reemplaza de forma atómica.
 */
export async function syncRemoteWallpaper(
  skinId: string,
): Promise<{ skin: InstalledSkin; updated: boolean } | null> {
  const safeId = sanitizeSkinId(skinId)
  const skin = loadInstalledSkin(safeId)
  if (!skin) return null

  const sourceUrl = sanitizeImageUrl(skin.theme.background.sourceUrl)
  if (!sourceUrl) return { skin, updated: false }

  const dir = getSkinDir(safeId)
  const assetsDir = path.join(dir, 'assets')
  const cachePath = path.join(dir, '_remote-cache.json')
  fs.mkdirSync(assetsDir, { recursive: true })

  const cache = readJsonFile<RemoteWallpaperCache>(cachePath)
  const cachedFileExists =
    Boolean(cache?.fileName) &&
    cache?.url === sourceUrl &&
    fs.existsSync(path.join(assetsDir, cache.fileName))

  const headers: Record<string, string> = {
    'User-Agent': 'MusicCheck-SkinCache/1.0',
  }
  if (cachedFileExists && cache) {
    if (cache.etag) headers['If-None-Match'] = cache.etag
    if (cache.lastModified) headers['If-Modified-Since'] = cache.lastModified
  }

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    const response = await fetch(sourceUrl, { headers, signal: controller.signal })
    clearTimeout(timeout)

    // No hubo cambios en la imagen remota: reutilizamos el archivo local en caché.
    if (response.status === 304 && cachedFileExists && cache) {
      const expectedSource = `assets/${cache.fileName}`
      if (skin.theme.background.source !== expectedSource || skin.theme.background.type !== 'image') {
        skin.theme.background.type = 'image'
        skin.theme.background.source = expectedSource
        fs.writeFileSync(path.join(dir, 'theme.json'), JSON.stringify(skin.theme, null, 2), 'utf8')
      }
      return { skin: loadInstalledSkin(safeId)!, updated: false }
    }

    if (!response.ok) {
      return { skin, updated: false }
    }

    const rawMime = (response.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()
    const urlExt = path.extname(new URL(sourceUrl).pathname).toLowerCase()
    const ext = MIME_TO_EXT[rawMime] ?? (ASSET_MIME_TYPES[urlExt] && urlExt !== '.woff2' ? urlExt : null)
    if (!ext) {
      return { skin, updated: false }
    }

    const arrayBuffer = await response.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    if (buffer.length === 0 || buffer.length > MAX_ASSET_BYTES) {
      return { skin, updated: false }
    }

    const fileName = `remote-wallpaper${ext}`
    const targetPath = path.join(assetsDir, fileName)
    const tempPath = path.join(assetsDir, `${fileName}.${Date.now()}.tmp`)

    // Guardamos en archivo temporal y luego reemplazamos de forma atómica.
    fs.writeFileSync(tempPath, buffer)
    fs.renameSync(tempPath, targetPath)

    // Limpia versiones anteriores si cambió la extensión
    if (cache?.fileName && cache.fileName !== fileName) {
      const oldPath = path.join(assetsDir, cache.fileName)
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath)
        } catch {
          /* ignorar */
        }
      }
    }

    const nextCache: RemoteWallpaperCache = {
      url: sourceUrl,
      fileName,
      etag: response.headers.get('etag') ?? undefined,
      lastModified: response.headers.get('last-modified') ?? undefined,
      version: Date.now(),
    }
    fs.writeFileSync(cachePath, JSON.stringify(nextCache, null, 2), 'utf8')

    skin.theme.background.type = 'image'
    skin.theme.background.source = `assets/${fileName}`
    fs.writeFileSync(path.join(dir, 'theme.json'), JSON.stringify(skin.theme, null, 2), 'utf8')

    return { skin: loadInstalledSkin(safeId)!, updated: true }
  } catch (error) {
    console.warn('[skins] No se pudo sincronizar wallpaper remoto (usando caché local si existe):', error)
    return { skin, updated: false }
  }
}

export function hasCachedRemoteWallpaper(skin: InstalledSkin): boolean {
  const sourceUrl = sanitizeImageUrl(skin.theme.background.sourceUrl)
  if (!sourceUrl) return true
  const dir = getSkinDir(skin.manifest.id)
  const cache = readJsonFile<RemoteWallpaperCache>(path.join(dir, '_remote-cache.json'))
  return (
    Boolean(cache?.fileName) &&
    cache?.url === sourceUrl &&
    fs.existsSync(path.join(dir, 'assets', cache.fileName))
  )
}

/**
 * Aplica transparencia nativa del sistema operativo (Windows Aero Acrylic / Mica
 * o macOS Vibrancy) a las ventanas de MusicCheck según la skin activa.
 */
export function applyWindowMaterialToWindow(
  window: BrowserWindow,
  skin: InstalledSkin | null,
): void {
  if (window.isDestroyed()) return
  const material = skin?.theme.glass.windowMaterial ?? 'none'

  try {
    if (process.platform === 'win32') {
      if (material !== 'none') {
        window.setBackgroundColor('#00000000')
        window.setBackgroundMaterial(material)
      } else {
        window.setBackgroundMaterial('none')
        window.setBackgroundColor('#0d0b09')
      }
    } else if (process.platform === 'darwin') {
      window.setVibrancy(material !== 'none' ? 'under-window' : null)
    }
  } catch (error) {
    console.warn('[skins] No se pudo aplicar backgroundMaterial:', error)
  }
}

export function applyWindowMaterialToAllWindows(skin: InstalledSkin | null): void {
  for (const win of BrowserWindow.getAllWindows()) {
    // Excluir el mini widget flotante si no es la ventana principal/ajustes
    if (win.isDestroyed()) continue
    const url = win.webContents.getURL()
    if (url.includes('window=widget')) continue
    applyWindowMaterialToWindow(win, skin)
  }
}

/**
 * Protocolo seguro `skin://<skin-id>/assets/<archivo>`.
 * Sirve únicamente imágenes y fuentes declaradas dentro de `userData/skins/<id>/assets/`.
 */
export function registerSkinProtocol(): void {
  protocol.handle('skin', (request) => {
    try {
      const url = new URL(request.url)
      const skinId = sanitizeSkinId(decodeURIComponent(url.hostname))
      const relPath = decodeURIComponent(url.pathname).replace(/^\/+/, '')
      const safeRel = sanitizeAssetSource(relPath)
      if (!safeRel) {
        return new Response('Recurso no permitido', { status: 403 })
      }

      const assetsDir = path.join(getSkinDir(skinId), 'assets')
      const filePath = path.join(assetsDir, path.basename(safeRel))
      if (!isInsideDir(assetsDir, filePath) || !fs.existsSync(filePath)) {
        return new Response('Recurso no encontrado', { status: 404 })
      }

      const ext = path.extname(filePath).toLowerCase()
      const contentType = ASSET_MIME_TYPES[ext]
      if (!contentType) {
        return new Response('Tipo de archivo no permitido', { status: 415 })
      }

      const data = fs.readFileSync(filePath)
      return new Response(data, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=3600',
        },
      })
    } catch {
      return new Response('Solicitud inválida', { status: 400 })
    }
  })
}
