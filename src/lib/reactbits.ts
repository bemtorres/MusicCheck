const REACTBITS_KEY = 'musiccheck.reactbits'

export function getReactBitsEnabled(): boolean {
  try {
    return window.localStorage.getItem(REACTBITS_KEY) !== '0'
  } catch {
    return true
  }
}

export function saveReactBitsEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(REACTBITS_KEY, enabled ? '1' : '0')
  } catch {
    // La animación sigue funcionando aunque no exista almacenamiento.
  }
  document.documentElement.dataset.reactbits = enabled ? 'on' : 'off'
}

export function initReactBits(): void {
  document.documentElement.dataset.reactbits = getReactBitsEnabled() ? 'on' : 'off'
}
