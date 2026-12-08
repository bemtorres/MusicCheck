/**
 * Convierte una ruta absoluta en una URL del protocolo `media://` registrado
 * en el Main Process. Chromium nunca recibe una ruta `file://`.
 */
export function toMediaUrl(filePath: string): string {
  return `media://local/${encodeURIComponent(filePath)}`
}

/**
 * URL para las carátulas cacheadas. El Main solo acepta el nombre de archivo
 * dentro de su carpeta de portadas (media://cover/<hash>.<ext>).
 */
export function toCoverUrl(filePath: string): string {
  const fileName = filePath.split(/[\\/]/).pop() ?? filePath
  return `media://cover/${encodeURIComponent(fileName)}`
}
