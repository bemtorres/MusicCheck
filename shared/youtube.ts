export interface YouTubeLink {
  kind: 'video' | 'playlist'
  id: string
  title: string
}

export function validLink(link: YouTubeLink): boolean {
  return !!link && typeof link.title === 'string' && link.title.length <= 150 &&
    typeof link.id === 'string' && (link.kind === 'video'
      ? /^[\w-]{11}$/.test(link.id)
      : link.kind === 'playlist' && /^[\w-]{2,128}$/.test(link.id))
}

export function parseYouTube(input: string, title: string): YouTubeLink | null {
  let url: URL
  try {
    const raw = input.trim()
    url = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw)
  } catch {
    return null
  }
  if (url.username || url.password || url.port) return null
  const host = url.hostname.replace(/^www\./, '')
  const [, route, value] = url.pathname.split('/')
  let video = ''
  if (host === 'youtu.be') video = route
  else if (['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'].includes(host)) {
    if (route === 'watch') video = url.searchParams.get('v') ?? ''
    else if (['embed', 'shorts', 'live'].includes(route) && value !== 'videoseries') video = value
    else if (route !== 'playlist' && route !== 'embed') return null
  } else return null

  const id = video || url.searchParams.get('list') || ''
  const link: YouTubeLink = { kind: video ? 'video' : 'playlist', id, title: title.trim() || id }
  return validLink(link) ? link : null
}

export function embedUrl(link: YouTubeLink) {
  if (!validLink(link)) throw new Error('Invalid YouTube link')
  return 'https://www.youtube-nocookie.com/embed/' +
    (link.kind === 'video' ? link.id : 'videoseries?list=' + link.id)
}
