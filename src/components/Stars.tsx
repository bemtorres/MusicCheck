import { Star } from 'lucide-react'
import { useI18n } from '@/i18n'

interface StarsProps {
  value: number | null
  onChange?: (value: number | null) => void
  size?: 'sm' | 'md'
}

export function Stars({ value, onChange, size = 'sm' }: StarsProps) {
  const { t } = useI18n()
  const iconSize = size === 'sm' ? 'size-3.5' : 'size-[22px]'
  const interactive = Boolean(onChange)

  return (
    <div
      className="flex items-center gap-0.5"
      onClick={(event) => event.stopPropagation()}
      aria-label={value ? t('{value} de 5 estrellas', { value }) : t('Sin puntuar')}
    >
      {[1, 2, 3, 4, 5].map((rating) => {
        const active = value !== null && rating <= value
        const star = (
          <Star
            className={`${iconSize} transition ${
              active ? 'text-warn' : 'text-ink-500'
            } ${interactive ? 'hover:scale-110' : ''}`}
            fill={active ? 'currentColor' : 'none'}
            strokeWidth={1.6}
          />
        )

        if (!onChange) return <span key={rating}>{star}</span>

        return (
          <button
            key={rating}
            type="button"
            className="rounded p-0.5 outline-none transition focus-visible:ring-1 focus-visible:ring-accent/60"
            aria-label={t('Puntuar {rating} de 5', { rating })}
            title={
              value === rating
                ? t('Quitar puntaje')
                : t('Puntuar {rating}/5', { rating })
            }
            onClick={() => onChange(value === rating ? null : rating)}
          >
            {star}
          </button>
        )
      })}
    </div>
  )
}
