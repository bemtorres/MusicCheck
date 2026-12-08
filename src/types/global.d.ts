import type { MusicCheckApi } from '../../shared/api'

declare global {
  interface Window {
    musiccheck: MusicCheckApi
  }
}

export {}
