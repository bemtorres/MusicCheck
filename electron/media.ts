import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'
import { protocol, session } from 'electron'
import { getCoversDirectory, listRootPaths } from './db'

const AUDIO_MIME_TYPES: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
}

const COVER_MIME_TYPES: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif',
}

const ALLOWED_EXTENSIONS = new Set(Object.keys(AUDIO_MIME_TYPES))

/**
 * Chromium trata `media://` como un origen distinto al de la app (`file://` o
 * `http://localhost`). Cuando el <audio> se conecta a Web Audio
 * (`MediaElementAudioSourceNode`), un recurso cross-origin sin CORS produce
 * silencio aunque el elemento avance. Estas cabeceras permiten que el audio
 * sea "CORS-clean" y suene a través del ecualizador/visualizador.
 */
const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Range, If-Range, Content-Type',
  'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges, Last-Modified',
}

/**
 * Debe ejecutarse ANTES de `app.whenReady()`.
 * Registrar `media` como scheme estándar/seguro permite que Chromium lo trate
 * como un origen de confianza y evita "Not allowed to load local resource".
 */
export function registerMediaScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'media',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        stream: true,
        bypassCSP: true,
        corsEnabled: true,
      },
    },
    {
      scheme: 'skin',
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        corsEnabled: true,
      },
    },
  ])
}

function isInsideAnyRoot(filePath: string): boolean {
  const target = path.resolve(filePath)
  const roots = listRootPaths()

  return roots.some((rootPath) => {
    const relative = path.relative(path.resolve(rootPath), target)
    return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
  })
}

function parseRange(
  header: string,
  size: number,
): { start: number; end: number } | 'invalid' | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match) return null

  const [, rawStart, rawEnd] = match
  if (!rawStart && !rawEnd) return 'invalid'

  let start: number
  let end: number

  if (!rawStart) {
    // Rango sufijo: bytes=-500
    const suffixLength = Number(rawEnd)
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return 'invalid'
    start = Math.max(0, size - suffixLength)
    end = size - 1
  } else {
    start = Number(rawStart)
    end = rawEnd ? Number(rawEnd) : size - 1
  }

  if (!Number.isFinite(start) || !Number.isFinite(end)) return 'invalid'
  if (start < 0 || start >= size || start > end) return 'invalid'

  return { start, end: Math.min(end, size - 1) }
}

async function buildFileResponse(
  request: Request,
  filePath: string,
  contentType: string,
  cacheControl: string,
): Promise<Response> {
  const fileInfo = await stat(filePath)
  if (!fileInfo.isFile()) {
    return new Response('Archivo no encontrado', { status: 404, headers: CORS_HEADERS })
  }

  const size = fileInfo.size
  const rangeHeader = request.headers.get('range')
  const range = rangeHeader ? parseRange(rangeHeader, size) : null

  if (range === 'invalid') {
    return new Response(null, {
      status: 416,
      headers: { ...CORS_HEADERS, 'Content-Range': `bytes */${size}` },
    })
  }

  const start = range ? range.start : 0
  const end = range ? range.end : Math.max(0, size - 1)
  const status = range ? 206 : 200

  const headers: Record<string, string> = {
    ...CORS_HEADERS,
    'Content-Type': contentType,
    'Content-Length': String(size === 0 ? 0 : end - start + 1),
    'Accept-Ranges': 'bytes',
    'Cache-Control': cacheControl,
    'Last-Modified': fileInfo.mtime.toUTCString(),
  }

  if (range) {
    headers['Content-Range'] = `bytes ${start}-${end}/${size}`
  }

  if (request.method === 'HEAD' || size === 0) {
    return new Response(null, { status, headers })
  }

  const stream = createReadStream(filePath, { start, end })
  const body = Readable.toWeb(stream) as unknown as ReadableStream<Uint8Array>
  return new Response(body, { status, headers })
}

/**
 * Sirve audio local con soporte de HTTP Range (necesario para hacer seek) y
 * las carátulas cacheadas en `userData/covers`.
 * Formatos: `media://local/<ruta-absoluta-codificada>` y
 * `media://cover/<nombre-de-archivo>`.
 */
export function registerMediaProtocol(): void {
  session.defaultSession.protocol.handle('media', async (request) => {
    try {
      const url = new URL(request.url)

      // Respuesta a preflight CORS (el elemento <audio> con crossOrigin puede
      // enviar Range, que no es una cabecera "safelisted").
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS })
      }

      // Carátulas cacheadas: media://cover/<hash>.<ext>. Solo se sirve el
      // contenido de userData/covers, nunca rutas arbitrarias.
      if (url.hostname === 'cover') {
        const encodedName = url.pathname.replace(/^\/+/, '')
        if (!encodedName) return new Response('Carátula requerida', { status: 400 })

        let fileName: string
        try {
          fileName = decodeURIComponent(encodedName)
        } catch {
          return new Response('Carátula mal codificada', { status: 400 })
        }

        if (fileName.includes('\0') || fileName !== path.basename(fileName)) {
          return new Response('Carátula no válida', { status: 400 })
        }

        const mime = COVER_MIME_TYPES[path.extname(fileName).toLowerCase()]
        if (!mime) return new Response('Formato de imagen no soportado', { status: 403 })

        return await buildFileResponse(
          request,
          path.join(getCoversDirectory(), fileName),
          mime,
          'public, max-age=31536000, immutable',
        )
      }

      if (url.hostname !== 'local') {
        return new Response('Origen no permitido', { status: 403 })
      }

      const encodedPath = url.pathname.replace(/^\/+/, '')
      if (!encodedPath) return new Response('Ruta requerida', { status: 400 })

      let filePath: string
      try {
        filePath = decodeURIComponent(encodedPath)
      } catch {
        return new Response('Ruta mal codificada', { status: 400 })
      }

      if (filePath.includes('\0') || !path.isAbsolute(filePath)) {
        return new Response('Ruta no válida', { status: 400 })
      }

      const resolvedPath = path.resolve(filePath)
      const extension = path.extname(resolvedPath).toLowerCase()

      if (!ALLOWED_EXTENSIONS.has(extension)) {
        return new Response('Formato no soportado', { status: 403 })
      }

      if (!isInsideAnyRoot(resolvedPath)) {
        return new Response('Acceso fuera de la biblioteca', { status: 403 })
      }

      return await buildFileResponse(
        request,
        resolvedPath,
        AUDIO_MIME_TYPES[extension] ?? 'application/octet-stream',
        'no-store',
      )
    } catch (error) {
      console.error('[media] error sirviendo archivo:', error)
      return new Response('Error interno de reproducción', { status: 500 })
    }
  })
}
