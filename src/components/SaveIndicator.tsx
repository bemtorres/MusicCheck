import { AlertCircle, Check, Loader2, PencilLine, RotateCcw } from 'lucide-react'
import type { SaveState } from '@/hooks/useDebouncedSave'
import { useI18n } from '@/i18n'

interface SaveIndicatorProps {
  state: SaveState
  error: string | null
  onRetry: () => void
}

export function SaveIndicator({ state, error, onRetry }: SaveIndicatorProps) {
  const { t } = useI18n()
  if (state === 'error') {
    return (
      <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-danger" title={error ?? undefined}>
        <AlertCircle className="size-3.5 shrink-0" />
        <span className="truncate">{t('No se pudo guardar')}</span>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex shrink-0 items-center gap-1 rounded px-1 py-0.5 transition hover:bg-danger/10"
        >
          <RotateCcw className="size-3" />
          {t('Reintentar')}
        </button>
      </div>
    )
  }

  if (state === 'saving') {
    return (
      <span className="flex items-center gap-1.5 text-[11px] text-mist-400">
        <Loader2 className="size-3.5 animate-spin" />
        {t('Guardando…')}
      </span>
    )
  }

  if (state === 'pending') {
    return (
      <span className="flex items-center gap-1.5 text-[11px] text-warn">
        <PencilLine className="size-3.5" />
        {t('Cambios sin guardar')}
      </span>
    )
  }

  if (state === 'saved') {
    return (
      <span className="flex items-center gap-1.5 text-[11px] text-approved">
        <Check className="size-3.5" />
        {t('Guardado')}
      </span>
    )
  }

  return (
    <span className="flex items-center gap-1.5 text-[11px] text-mist-600">
      <span className="size-1.5 rounded-full bg-ink-500" />
      {t('Autoguardado activo')}
    </span>
  )
}
