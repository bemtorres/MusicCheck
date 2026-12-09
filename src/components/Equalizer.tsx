import { useEffect, useState, useCallback } from 'react'
import { SlidersHorizontal, RotateCcw, Music, Zap } from 'lucide-react'
import { useI18n } from '@/i18n'
import {
  EQ_BANDS,
  EQ_GAIN_MIN,
  EQ_GAIN_MAX,
  EQ_PRESETS,
  EqualizerState,
  EqualizerPresetId,
  getStoredEqualizer,
  saveEqualizer,
  findMatchingPreset,
  getPreset,
} from '@/lib/equalizer'

// Re-export EqualizerState for consumers
export type { EqualizerState }

interface EqualizerProps {
  /** Callback cuando cambia el estado del ecualizador */
  onChange?: (state: EqualizerState) => void
  /** Si es true, muestra versión compacta para el panel de ajustes */
  compact?: boolean
}

export function Equalizer({ onChange, compact = false }: EqualizerProps) {
  const { t } = useI18n()
  const [state, setState] = useState<EqualizerState>(getStoredEqualizer)
  const [activePreset, setActivePreset] = useState<EqualizerPresetId>('flat')

  // Sincronizar con cambios en localStorage (desde otras pestañas/ventanas)
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'musiccheck.equalizer' && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as EqualizerState
          setState(parsed)
        } catch {}
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  // Sincronizar con cambios en el mismo documento (otros componentes)
  useEffect(() => {
    const handleCustomEvent = (event: CustomEvent<EqualizerState>) => {
      setState(event.detail)
    }
    window.addEventListener('musiccheck-equalizer-change', handleCustomEvent as EventListener)
    return () => window.removeEventListener('musiccheck-equalizer-change', handleCustomEvent as EventListener)
  }, [])

  // Inicializar preset activo basado en ganancias guardadas
  useEffect(() => {
    setActivePreset(findMatchingPreset(state.gains))
  }, [state.gains])

  // Notificar cambios al padre y guardar
  const updateState = useCallback(
    (newState: Partial<EqualizerState>) => {
      setState((prev) => {
        const next = { ...prev, ...newState }
        saveEqualizer(next)
        onChange?.(next)
        // Disparar evento personalizado para sincronizar otros componentes en el mismo documento
        window.dispatchEvent(new CustomEvent('musiccheck-equalizer-change', { detail: next }))
        return next
      })
    },
    [onChange],
  )

  // Alternar encendido/apagado
  const toggleEnabled = useCallback(() => {
    updateState({ enabled: !state.enabled })
  }, [state.enabled, updateState])

  // Cambiar ganancia de una banda
  const setBandGain = useCallback(
    (frequency: number, gain: number) => {
      const clampedGain = Math.max(EQ_GAIN_MIN, Math.min(EQ_GAIN_MAX, gain))
      updateState({
        gains: { ...state.gains, [frequency]: clampedGain },
        preset: 'custom',
      })
    },
    [state.gains, updateState],
  )

  // Aplicar preset
  const applyPreset = useCallback(
    (presetId: EqualizerPresetId) => {
      const preset = getPreset(presetId)
      updateState({
        gains: { ...preset.gains },
        preset: presetId,
        enabled: true,
      })
      setActivePreset(presetId)
    },
    [updateState],
  )

  // Resetear a plano
  const reset = useCallback(() => {
    applyPreset('flat')
  }, [applyPreset])

  if (compact) {
    return (
      <div className="equalizer-compact">
        <div className="flex items-center gap-2 mb-2">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={state.enabled}
              onChange={toggleEnabled}
              className="checkbox-accent"
            />
            <span className="text-[11px] font-medium text-mist-200">{t('Ecualizador')}</span>
          </label>
          {state.enabled && (
            <select
              value={activePreset}
              onChange={(e) => applyPreset(e.target.value as EqualizerPresetId)}
              className="text-[10px] px-1.5 py-0.5 rounded border-ink-600 bg-ink-800 text-mist-200"
              aria-label={t('Preset de ecualizador')}
            >
              {EQ_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {t(p.label)}
                </option>
              ))}
            </select>
          )}
        </div>
        {state.enabled && (
          <div className="flex items-end gap-1 h-24 px-1 overflow-x-auto pb-1">
            {EQ_BANDS.map((freq) => (
              <div key={freq} className="flex flex-col items-center gap-1 flex-shrink-0 w-7">
                <div className="flex h-16 w-7 items-center justify-center">
                  <input
                    type="range"
                    min={EQ_GAIN_MIN}
                    max={EQ_GAIN_MAX}
                    step={1}
                    value={state.gains[freq] ?? 0}
                    onChange={(e) => setBandGain(freq, Number(e.target.value))}
                    className="eq-range-vertical"
                    style={{ width: 64 }}
                    aria-label={t('{freq} Hz', { freq: freq >= 1000 ? `${freq / 1000}k` : freq })}
                  />
                </div>
                <span className="text-[8px] text-mist-500">
                  {freq >= 1000 ? `${freq / 1000}k` : freq}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  // Versión completa (para ventana dedicada o panel expandido)
  return (
    <div className="equalizer-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-mist-100">
          <SlidersHorizontal className="size-4 text-accent" />
          {t('Ecualizador de 10 bandas')}
        </h3>
        <div className="flex items-center gap-1.5">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={state.enabled}
              onChange={toggleEnabled}
              className="checkbox-accent"
            />
            <span className="text-sm font-medium text-mist-200">{t('Activar')}</span>
          </label>
          <button
            type="button"
            onClick={reset}
            disabled={activePreset === 'flat' && !state.enabled}
            className="icon-button text-mist-400 hover:text-mist-100 disabled:opacity-40"
            title={t('Resetear a plano')}
          >
            <RotateCcw className="size-4" />
          </button>
        </div>
      </div>

      {/* Selector de presets */}
      <div className="mb-4">
        <label className="block text-[11px] font-medium text-mist-400 mb-1.5">
          {t('Preset')}
        </label>
        <div className="flex flex-wrap gap-1.5">
          {EQ_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.id)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm transition ${
                activePreset === preset.id
                  ? 'border-accent/45 bg-accent/10 text-accent'
                  : 'border-ink-600 bg-ink-900/60 text-mist-300 hover:border-ink-500 hover:text-mist-100'
              }`}
            >
              {preset.id !== 'flat' && preset.id !== 'custom' && <Music className="size-3.5" />}
              {preset.id === 'custom' && <Zap className="size-3.5" />}
              <span>{t(preset.label)}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Controles de bandas */}
      <div className="flex items-end gap-1 h-40 px-1 overflow-x-auto pb-2">
        {EQ_BANDS.map((freq) => (
          <div key={freq} className="flex flex-col items-center gap-1.5 flex-shrink-0 w-10">
            <div className="flex h-28 w-10 items-center justify-center">
              <input
                type="range"
                min={EQ_GAIN_MIN}
                max={EQ_GAIN_MAX}
                step={1}
                value={state.gains[freq] ?? 0}
                onChange={(e) => setBandGain(freq, Number(e.target.value))}
                className="eq-range-vertical"
                style={{ width: 112 }}
                aria-label={t('{freq} Hz', { freq: freq >= 1000 ? `${freq / 1000}k` : freq })}
              />
            </div>
            <span className="text-[10px] font-mono text-mist-400">
              {freq >= 1000 ? `${freq / 1000}k` : freq}
            </span>
            <span className="text-[9px] text-mist-500 tabular-nums">
              {(state.gains[freq] ?? 0) > 0 ? '+' : ''}
              {state.gains[freq] ?? 0}
            </span>
          </div>
        ))}
      </div>

      {/* Valores de referencia dB */}
      <div className="flex items-center justify-between px-1 text-[9px] text-mist-600">
        <span>+12 dB</span>
        <span>0 dB</span>
        <span>-12 dB</span>
      </div>
    </div>
  )
}