import type { SongStatus } from '@shared/types'
import { STATUS_META } from '@/lib/status'
import { useI18n } from '@/i18n'

export function StatusBadge({ status }: { status: SongStatus }) {
  const { t } = useI18n()
  const meta = STATUS_META[status]

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badge}`}
    >
      <span className={`size-1.5 rounded-full ${meta.dot}`} />
      {t(meta.label)}
    </span>
  )
}

export function MissingBadge() {
  const { t } = useI18n()
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-danger/30 bg-danger/10 px-2 py-0.5 text-[10.5px] font-medium text-danger">
      {t('Ausente')}
    </span>
  )
}
