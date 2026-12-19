import { YouTubeIcon } from './YouTubeIcon'
import { useEffect, useRef, useState } from 'react'
import { Maximize, Minus, Plus, X } from 'lucide-react'
import { embedUrl, parseYouTube, type YouTubeLink } from '@shared/youtube'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'

export function YouTubeLinks({ close }: { close: () => void }) {
  const { refreshLibrary, playSong, selectPlaylist } = useLibrary()
  const { t } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    return () => node.close()
  }, [])

  async function update(link: YouTubeLink) {
    setBusy(true)
    setError('')
    try {
      const song = await window.musiccheck.addYouTubeLink(link)
      selectPlaylist(null)
      await refreshLibrary()
      playSong(song)
      close()
    } catch {
      setError('No se pudo guardar el cambio')
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog ref={dialog} data-youtube aria-label="YouTube" onCancel={close}
      style={{ width: 620 }}
      className="m-auto overflow-hidden rounded-2xl border border-ink-600 bg-ink-900 text-mist-100 shadow-2xl backdrop:bg-black/75">
      <header className="flex items-center gap-3 border-b border-ink-700 px-4 py-3">
        <YouTubeIcon className="size-6 shrink-0" />
        <h2 className="flex-1 truncate text-sm font-semibold">YouTube</h2>
        <button className="icon-button" title={t('Cerrar')} onClick={close}><X size={18} /></button>
      </header>
      <section className="p-5">
        <form className="space-y-3" onSubmit={event => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          const link = parseYouTube(String(data.get('url')), String(data.get('title')))
          if (link) void update(link)
          else setError('Introduce un enlace de video o lista de YouTube válido.')
        }}>
          <label className="block text-xs text-mist-300">{t('Enlace de video o lista')}
            <input autoFocus required name="url" className="field-compact mt-2" placeholder="https://www.youtube.com/…" />
          </label>
          <div className="flex gap-2">
            <input name="title" maxLength={150} className="field-compact min-w-0" placeholder={t('Nombre opcional')} />
            <button disabled={busy} className="toolbar-button shrink-0"><Plus size={15} />{t('Guardar y abrir')}</button>
          </div>
        </form>
      </section>
      {error && <p role="alert" className="px-5 pb-4 text-xs text-danger">{t(error)}</p>}
    </dialog>
  )
}

export function YouTubePlayer() {
  const { video, setVideo, notify } = useLibrary()
  const { t } = useI18n()
  const frame = useRef<HTMLIFrameElement>(null)
  const [zoom, setZoom] = useState(100)
  if (!video) return null

  return (
    <section data-video-dock aria-label="YouTube" className="shrink-0 border-t border-ink-700 bg-ink-900">
      <div className="flex items-center gap-1 px-3 py-1.5">
        <YouTubeIcon className="size-5 shrink-0" />
        <span className="mx-2 flex-1 truncate text-xs font-medium text-mist-200" title={video.title}>
          {video.title}
        </span>
        <button className="icon-button" title="Zoom −" disabled={zoom <= 80} onClick={() => setZoom(zoom - 10)}><Minus size={16} /></button>
        <button className="toolbar-button tabular-nums" title="100%" onClick={() => setZoom(100)}>{zoom}%</button>
        <button className="icon-button" title="Zoom +" disabled={zoom >= 150} onClick={() => setZoom(zoom + 10)}><Plus size={16} /></button>
        <button className="icon-button" title={t('Pantalla completa')}
          onClick={() => frame.current?.requestFullscreen().catch(() => notify(t('Pantalla completa no disponible'), 'error'))}>
          <Maximize size={17} />
        </button>
        <button className="icon-button" title={t('Cerrar')} onClick={() => setVideo(null)}><X size={17} /></button>
      </div>
      <div className="bg-black" style={{ height: `calc(max(250px, 30vh) * ${zoom / 100})` }}>
        <iframe ref={frame} title={video.title} src={embedUrl(video)} allowFullScreen
          allow="encrypted-media; picture-in-picture" className="block h-full w-full border-0" />
      </div>
    </section>
  )
}
