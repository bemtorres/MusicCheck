import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import type { Toast } from '@/state/LibraryContext'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'

const TOAST_STYLES = {
  success: {
    icon: CheckCircle2,
    container: 'border-approved/30 bg-ink-800',
    iconClass: 'text-approved',
  },
  error: {
    icon: AlertCircle,
    container: 'border-danger/30 bg-ink-800',
    iconClass: 'text-danger',
  },
  info: {
    icon: Info,
    container: 'border-accent/30 bg-ink-800',
    iconClass: 'text-accent',
  },
} as const

function ToastCard({ toast }: { toast: Toast }) {
  const { dismissToast } = useLibrary()
  const { t } = useI18n()
  const style = TOAST_STYLES[toast.kind]
  const Icon = style.icon

  return (
    <div
      className={`animate-slide-up flex w-[340px] items-start gap-2.5 rounded-xl border px-3.5 py-3 shadow-2xl shadow-black/50 ${style.container}`}
      role="status"
    >
      <Icon className={`mt-0.5 size-4 shrink-0 ${style.iconClass}`} />
      <p className="flex-1 text-[12.5px] leading-relaxed text-mist-200">{toast.message}</p>
      <button
        type="button"
        className="rounded p-0.5 text-mist-500 transition hover:text-mist-200"
        onClick={() => dismissToast(toast.id)}
        aria-label={t('Cerrar notificación')}
      >
        <X className="size-3.5" />
      </button>
    </div>
  )
}

export function ToastViewport() {
  const { toasts } = useLibrary()

  if (toasts.length === 0) return null

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex flex-col gap-2">
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto">
          <ToastCard toast={toast} />
        </div>
      ))}
    </div>
  )
}
