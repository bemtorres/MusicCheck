/** Bandas del ecualizador (frecuencias centrales en Hz) */
export const EQ_BANDS: readonly number[] = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const

/** Rango de ganancia en dB */
export const EQ_GAIN_MIN = -12
export const EQ_GAIN_MAX = 12
export const EQ_GAIN_DEFAULT = 0

/** Clave de localStorage para el estado del ecualizador */
const EQ_STORAGE_KEY = 'musiccheck.equalizer'

/** Estado persistido del ecualizador */
export interface EqualizerState {
  enabled: boolean
  gains: Record<number, number>
  preset: EqualizerPresetId
}

/** Presets predefinidos */
export type EqualizerPresetId =
  | 'flat'
  | 'bass-boost'
  | 'treble-boost'
  | 'vocal'
  | 'rock'
  | 'electronic'
  | 'classical'
  | 'pop'
  | 'custom'

export interface EqualizerPreset {
  id: EqualizerPresetId
  label: string
  gains: Record<number, number>
}

/** Presets integrados */
export const EQ_PRESETS: EqualizerPreset[] = [
  {
    id: 'flat',
    label: 'Plano',
    gains: Object.fromEntries(EQ_BANDS.map((f) => [f, 0])),
  },
  {
    id: 'bass-boost',
    label: 'Refuerzo de graves',
    gains: { 32: 6, 64: 4, 125: 2, 250: 1, 500: 0, 1000: 0, 2000: 0, 4000: 0, 8000: 0, 16000: 0 },
  },
  {
    id: 'treble-boost',
    label: 'Refuerzo de agudos',
    gains: { 32: 0, 64: 0, 125: 0, 250: 0, 500: 0, 1000: 0, 2000: 1, 4000: 2, 8000: 4, 16000: 6 },
  },
  {
    id: 'vocal',
    label: 'Voz',
    gains: { 32: -2, 64: -1, 125: 0, 250: 1, 500: 2, 1000: 3, 2000: 4, 4000: 2, 8000: 0, 16000: -2 },
  },
  {
    id: 'rock',
    label: 'Rock',
    gains: { 32: 3, 64: 2, 125: 1, 250: 0, 500: -1, 1000: 0, 2000: 1, 4000: 2, 8000: 3, 16000: 2 },
  },
  {
    id: 'electronic',
    label: 'Electrónica',
    gains: { 32: 4, 64: 3, 125: 1, 250: 0, 500: -1, 1000: 0, 2000: 1, 4000: 2, 8000: 3, 16000: 2 },
  },
  {
    id: 'classical',
    label: 'Clásica',
    gains: { 32: 1, 64: 1, 125: 0, 250: 0, 500: 0, 1000: 0, 2000: 0, 4000: 1, 8000: 2, 16000: 2 },
  },
  {
    id: 'pop',
    label: 'Pop',
    gains: { 32: 2, 64: 1, 125: 0, 250: 0, 500: 1, 1000: 2, 2000: 3, 4000: 2, 8000: 1, 16000: 0 },
  },
  {
    id: 'custom',
    label: 'Personalizado',
    gains: Object.fromEntries(EQ_BANDS.map((f) => [f, 0])),
  },
]

/** Obtiene el estado guardado del ecualizador */
export function getStoredEqualizer(): EqualizerState {
  try {
    const stored = window.localStorage.getItem(EQ_STORAGE_KEY)
    if (!stored) return getDefaultEqualizerState()
    const parsed = JSON.parse(stored) as Partial<EqualizerState>
    return {
      enabled: parsed.enabled ?? false,
      gains: parsed.gains ?? Object.fromEntries(EQ_BANDS.map((f) => [f, 0])),
      preset: parsed.preset ?? 'flat',
    }
  } catch {
    return getDefaultEqualizerState()
  }
}

/** Estado por defecto */
function getDefaultEqualizerState(): EqualizerState {
  return {
    enabled: false,
    gains: Object.fromEntries(EQ_BANDS.map((f) => [f, 0])),
    preset: 'flat',
  }
}

/** Guarda el estado del ecualizador */
export function saveEqualizer(state: EqualizerState): void {
  try {
    window.localStorage.setItem(EQ_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignorar errores de almacenamiento
  }
}

/** Crea el grafo de audio del ecualizador */
export function createEqualizerGraph(
  audioContext: AudioContext,
  gains: Record<number, number>,
): { input: AudioNode; output: AudioNode; filters: BiquadFilterNode[] } {
  const filters = EQ_BANDS.map((frequency) => {
    const filter = audioContext.createBiquadFilter()
    filter.type = 'peaking'
    filter.frequency.value = frequency
    filter.Q.value = 1.4 // Factor de calidad estándar para ecualizadores gráficos
    filter.gain.value = gains[frequency] ?? 0
    return filter
  })

  // Conectar filtros en serie
  for (let i = 0; i < filters.length - 1; i++) {
    filters[i].connect(filters[i + 1])
  }

  return {
    input: filters[0],
    output: filters[filters.length - 1],
    filters,
  }
}

/** Actualiza las ganancias de los filtros existentes */
export function updateEqualizerGains(filters: BiquadFilterNode[], gains: Record<number, number>): void {
  EQ_BANDS.forEach((frequency, index) => {
    const filter = filters[index]
    if (filter) {
      filter.gain.value = gains[frequency] ?? 0
    }
  })
}

/** Obtiene un preset por ID */
export function getPreset(id: EqualizerPresetId): EqualizerPreset {
  return EQ_PRESETS.find((p) => p.id === id) ?? EQ_PRESETS[0]
}

/** Verifica si el estado actual coincide con un preset */
export function findMatchingPreset(gains: Record<number, number>): EqualizerPresetId {
  for (const preset of EQ_PRESETS) {
    if (preset.id === 'custom') continue
    let matches = true
    for (const frequency of EQ_BANDS) {
      if ((preset.gains[frequency] ?? 0) !== (gains[frequency] ?? 0)) {
        matches = false
        break
      }
    }
    if (matches) return preset.id
  }
  return 'custom'
}