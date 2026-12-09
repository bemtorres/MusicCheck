import { AudioLines, Folder, Loader2 } from 'lucide-react'
import { formatCount } from '@/lib/format'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import { SettingsMenu } from '@/components/SettingsMenu'
import { LanSessionButton } from '@/components/LanSessionButton'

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
    <header className="neon-panel flex h-[52px] shrink-0 items-center border-b border-ink-700 bg-ink-900/80">
      <div className="flex w-[272px] shrink-0 items-center gap-2.5 border-r border-ink-700 px-4">
        <div className="flex size-8 items-center justify-center rounded-lg bg-gradient-to-br from-accent/25 to-approved/15 ring-1 ring-accent/30">
          <AudioLines className="size-4 text-accent" />
        </div>
        <div className="min-w-0">
          <h1 className="brand-title text-[15px] font-semibold leading-tight tracking-tight text-mist-100">
            MusicCheck
          </h1>
          <p className="text-[9.5px] font-medium uppercase tracking-[0.18em] text-mist-600">
            Studio Catalog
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

        <div className="flex shrink-0 items-center gap-2">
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

          <LanSessionButton />
          <SettingsMenu />
        </div>
      </div>
    </header>
  )
}
