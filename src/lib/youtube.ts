import { useSyncExternalStore } from 'react'

const key = 'musiccheck.youtube'
function subscribe(update: () => void) {
  window.addEventListener('storage', update)
  window.addEventListener(key, update)
  return () => {
    window.removeEventListener('storage', update)
    window.removeEventListener(key, update)
  }
}

export function useYouTubeEnabled() {
  return useSyncExternalStore(subscribe, () => localStorage.getItem(key) === '1')
}

export function enableYouTube(enabled: boolean) {
  localStorage.setItem(key, enabled ? '1' : '0')
  window.dispatchEvent(new Event(key))
}
