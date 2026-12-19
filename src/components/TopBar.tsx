import { Folder, Loader2, Settings2 } from 'lucide-react'
import { formatCount } from '@/lib/format'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import { BandSession } from './BandSession'
import { LanSessionButton } from '@/components/LanSessionButton'
import { WindowControls } from '@/components/WindowControls'

export function TopBar() {
  const { activeRoot, isScanning, scanProgress, stats } = useLibrary()
  const { t } = useI18n()

  const scanLabel = (() => {
    if (!scanProgress) return t('Escaneando…')
    if (scanProgress.phase === 'discovering') return t('Buscando archivos de audio…')
    if (scanProgress.phase === 'finalizing') return t('Cerrando escaneo…')
    if (scanProgress.total > 0) {
      return t('Analizando {processed}/{total}', {
        processed: formatCount(scanProgress.processed),
        total: formatCount(scanProgress.total),
      })
    }
    return t('Escaneando…')
  })()

  return (
    <header className="neon-panel window-drag-region flex h-[52px] shrink-0 items-center border-b border-ink-700 bg-ink-900/80">
      <div className="window-no-drag flex w-[272px] shrink-0 items-center gap-2.5 border-r border-ink-700 px-4">
        <div className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 48 48" className="size-7" fill="none">
            <defs>
              <linearGradient id="musiccheck-wave-gradient" x1="7" y1="24" x2="41" y2="24" gradientUnits="userSpaceOnUse">
                <stop stopColor="var(--mc-accent-2)" />
                <stop offset="0.52" stopColor="var(--mc-warn)" />
                <stop offset="1" stopColor="var(--mc-accent)" />
              </linearGradient>
            </defs>
            <rect x="2" y="2" width="44" height="44" rx="13" stroke="currentColor" strokeWidth="2.5" />
            <path d="M7 26h8l4-11 6 21 6-16 4 6h6" stroke="url(#musiccheck-wave-gradient)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div className="min-w-0">
          <h1 className="brand-title text-[15px] font-bold leading-tight tracking-tight text-mist-100">
            MusicCheck
          </h1>
          <p className="brand-descriptor text-[8.5px] font-semibold uppercase tracking-[0.16em] text-mist-500">
            Catalog · Manage · Studio
          </p>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 items-center justify-between gap-4 px-4">
        <div className="flex min-w-0 items-center gap-2 text-[12px] text-mist-500">
          <Folder className="size-3.5 shrink-0 text-mist-600" />
          <span className="truncate" title={activeRoot?.path}>
            {activeRoot?.path ?? t('Sin carpeta seleccionada')}
          </span>
        </div>

        <div className="window-no-drag flex shrink-0 items-center gap-2">
          {isScanning ? (
            <span className="hidden items-center gap-1.5 rounded-full border border-accent/20 bg-accent/5 px-2.5 py-1 text-[11px] text-accent sm:flex">
              <Loader2 className="size-3 animate-spin" />
              {scanLabel}
            </span>
          ) : null}

          {stats ? (
            <span className="hidden items-center gap-1.5 text-[11px] text-mist-500 md:flex">
              <span className="size-1.5 rounded-full bg-warn" />
              {t('{count} pendientes', { count: formatCount(stats.pending) })}
            </span>
          ) : null}

          <BandSession />
          <LanSessionButton />
          <button
            type="button"
            className="toolbar-button gap-1.5 py-1 pl-2 pr-2"
            onClick={() => void window.musiccheck.openSettings()}
            title={t('Abrir ajustes')}
            aria-label={t('Abrir ajustes')}
          >
            <Settings2 className="size-3.5 text-accent" />
            <span className="hidden lg:inline">{t('Ajustes')}</span>
          </button>
          <WindowControls />
        </div>
      </div>
    </header>
  )
}
