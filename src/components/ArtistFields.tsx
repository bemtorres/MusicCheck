import { VOCAL_RANGES } from '@/lib/status'
import { useI18n } from '@/i18n'

export interface ArtistDraft {
  name: string
  vocal_range: string
  genre: string
  contact_info: string
  notes: string
}

interface ArtistFieldsProps {
  value: ArtistDraft
  onChange: (patch: Partial<ArtistDraft>) => void
  idPrefix: string
  nameError?: string | null
}

export function ArtistFields({ value, onChange, idPrefix, nameError }: ArtistFieldsProps) {
  const { t } = useI18n()
  return (
    <div className="space-y-3.5">
      <div>
        <label htmlFor={`${idPrefix}-name`} className="panel-label mb-1.5 block">
          {t('Nombre artístico')}
        </label>
        <input
          id={`${idPrefix}-name`}
          className="field"
          value={value.name}
          onChange={(event) => onChange({ name: event.target.value })}
          placeholder={t('Ej. Luna Valle')}
          autoComplete="off"
        />
        {nameError ? <p className="mt-1 text-[11px] text-danger">{nameError}</p> : null}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${idPrefix}-range`} className="panel-label mb-1.5 block">
            {t('Rango vocal')}
          </label>
          <input
            id={`${idPrefix}-range`}
            className="field"
            list={`${idPrefix}-ranges`}
            value={value.vocal_range}
            onChange={(event) => onChange({ vocal_range: event.target.value })}
            placeholder={t('Ej. Mezzo-soprano')}
            autoComplete="off"
          />
          <datalist id={`${idPrefix}-ranges`}>
            {VOCAL_RANGES.map((range) => (
              <option key={range} value={range} label={t(range)} />
            ))}
          </datalist>
        </div>

        <div>
          <label htmlFor={`${idPrefix}-genre`} className="panel-label mb-1.5 block">
            {t('Género')}
          </label>
          <input
            id={`${idPrefix}-genre`}
            className="field"
            value={value.genre}
            onChange={(event) => onChange({ genre: event.target.value })}
            placeholder={t('R&B, pop, trap…')}
            autoComplete="off"
          />
        </div>
      </div>

      <div>
        <label htmlFor={`${idPrefix}-contact`} className="panel-label mb-1.5 block">
          {t('Contacto')}
        </label>
        <input
          id={`${idPrefix}-contact`}
          className="field"
          value={value.contact_info}
          onChange={(event) => onChange({ contact_info: event.target.value })}
          placeholder={t('WhatsApp, email, Instagram…')}
          autoComplete="off"
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-notes`} className="panel-label mb-1.5 block">
          {t('Notas de sesión')}
        </label>
        <textarea
          id={`${idPrefix}-notes`}
          className="field min-h-28 resize-y leading-relaxed"
          value={value.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
          placeholder={t('Preferencias de grabación, tonalidad, referencias, disponibilidad…')}
        />
      </div>
    </div>
  )
}
