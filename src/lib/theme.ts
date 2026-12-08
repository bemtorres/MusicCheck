export type ThemeId = 'dark' | 'light' | 'neon' | 'aurora' | 'sunset'
export type EffectsId = 'none' | 'breath' | 'rainbow'

export interface ThemeDefinition {
  id: ThemeId
  label: string
  description: string
  swatches: [string, string, string]
}

export const THEMES: ThemeDefinition[] = [
  {
    id: 'dark',
    label: 'Estudio',
    description: 'Oscuro clásico, cian y grafito',
    swatches: ['#0f1115', '#22d3ee', '#e9ecf3'],
  },
  {
    id: 'light',
    label: 'Claro',
    description: 'Luz de día para salas iluminadas',
    swatches: ['#f4f6fa', '#0891b2', '#151922'],
  },
  {
    id: 'neon',
    label: 'Neón',
    description: 'Cian y magenta sobre negro',
    swatches: ['#07060f', '#22d3ee', '#e879f9'],
  },
  {
    id: 'aurora',
    label: 'Aurora',
    description: 'Verde jade y violeta frío',
    swatches: ['#07110f', '#2dd4bf', '#818cf8'],
  },
  {
    id: 'sunset',
    label: 'Atardecer',
    description: 'Ámbar cálido y rosa intenso',
    swatches: ['#140d11', '#fb923c', '#e879f9'],
  },
]

export const EFFECTS: Array<{ id: EffectsId; label: string; hint: string }> = [
  { id: 'none', label: 'Suave', hint: 'Sin animación' },
  { id: 'breath', label: 'Respiración', hint: 'Glow que late' },
  { id: 'rainbow', label: 'Arcoíris', hint: 'Borde neón animado' },
]

const THEME_KEY = 'musiccheck.theme'
const EFFECTS_KEY = 'musiccheck.effects'

function isThemeId(value: string | null): value is ThemeId {
  return THEMES.some((theme) => theme.id === value)
}

function isEffectsId(value: string | null): value is EffectsId {
  return EFFECTS.some((effect) => effect.id === value)
}

export function getStoredTheme(): ThemeId {
  try {
    const stored = window.localStorage.getItem(THEME_KEY)
    return isThemeId(stored) ? stored : 'dark'
  } catch {
    return 'dark'
  }
}

export function getStoredEffects(): EffectsId {
  try {
    const stored = window.localStorage.getItem(EFFECTS_KEY)
    return isEffectsId(stored) ? stored : 'none'
  } catch {
    return 'none'
  }
}

export function applyAppearance(theme: ThemeId, effects: EffectsId): void {
  const root = document.documentElement
  root.dataset.theme = theme
  root.dataset.effects = effects
}

export function saveAppearance(theme: ThemeId, effects: EffectsId): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme)
    window.localStorage.setItem(EFFECTS_KEY, effects)
  } catch {
    // El tema sigue aplicado en memoria aunque el almacenamiento no esté disponible.
  }
}

/** Aplica el tema guardado antes del primer render para evitar destellos. */
export function initAppearance(): void {
  applyAppearance(getStoredTheme(), getStoredEffects())
}
