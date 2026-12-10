import { ArrowRight, FolderOpen, Layers3, Radio } from 'lucide-react'
import { useI18n } from '@/i18n'
import { useLibrary } from '@/state/LibraryContext'

export function StudioBanner() {
  const { t } = useI18n()
  const { activeRoot, openFolder } = useLibrary()

  return (
    <section className="studio-banner shrink-0 border-b border-ink-700 px-4 py-2.5 lg:px-5" aria-label={t('Resumen de MusicCheck')}>
      <div className="flex min-w-0 items-center gap-3">
        <div className="studio-banner-mark" aria-hidden="true">
          <svg viewBox="0 0 48 48" className="size-6" fill="none">
            <path d="M7 26h8l4-11 6 21 6-16 4 6h6" stroke="url(#banner-wave-gradient)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <defs>
              <linearGradient id="banner-wave-gradient" x1="7" y1="24" x2="41" y2="24" gradientUnits="userSpaceOnUse">
                <stop stopColor="var(--mc-accent-2)" />
                <stop offset="0.52" stopColor="var(--mc-warn)" />
                <stop offset="1" stopColor="var(--mc-accent)" />
              </linearGradient>
            </defs>
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h2 className="truncate text-[13px] font-bold tracking-tight text-mist-100">{t('Tu estudio, en orden.')}</h2>
            <p className="hidden truncate text-[11px] text-mist-400 md:block">{t('Escanea, evalúa, organiza y comparte tu catálogo musical.')}</p>
          </div>
          <div className="mt-1 hidden items-center gap-3 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-mist-600 sm:flex">
            <span className="inline-flex items-center gap-1"><FolderOpen className="size-3 text-accent" />{t('Catálogo local')}</span>
            <span className="inline-flex items-center gap-1"><Layers3 className="size-3 text-warn" />{t('Revisión y listas')}</span>
            <span className="inline-flex items-center gap-1"><Radio className="size-3 text-approved" />{t('Sesiones LAN')}</span>
          </div>
        </div>
        {!activeRoot ? (
          <button type="button" onClick={() => void openFolder()} className="banner-action">
            {t('Abrir carpeta')} <ArrowRight className="size-3.5" />
          </button>
        ) : null}
      </div>
    </section>
  )
}
