import { StrictMode } from 'react'
import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import SettingsApp from './SettingsApp'
import { initI18n, I18nProvider } from '@/i18n'
import { applyAppearance, initAppearance, saveAppearance, type EffectsId, type ThemeId } from '@/lib/theme'
import './index.css'

// Se aplican antes del primer render para evitar destellos y parpadeos de texto.
initAppearance()
initI18n()

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('No se encontró el elemento #root')

const isSettingsWindow = new URLSearchParams(window.location.search).get('window') === 'settings'

function AppearanceBridge() {
  useEffect(() => {
    return window.musiccheck.onAppearanceChanged((state) => {
      const theme = state.theme as ThemeId
      const effects = state.effects as EffectsId
      applyAppearance(theme, effects)
      saveAppearance(theme, effects)
    })
  }, [])
  return null
}

createRoot(rootElement).render(
  <StrictMode>
    <I18nProvider>
      <AppearanceBridge />
      {isSettingsWindow ? <SettingsApp /> : <App />}
    </I18nProvider>
  </StrictMode>,
)
