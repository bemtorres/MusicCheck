import { StrictMode } from 'react'
import { useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import SettingsApp from './SettingsApp'
import WidgetApp from './WidgetApp'
import { initI18n, I18nProvider } from '@/i18n'
import { applyAppearance, initAppearance, saveAppearance, type EffectsId, type ThemeId } from '@/lib/theme'
import { applySkinToDocument, cacheActiveSkin, initCachedSkin } from '@/lib/skin-engine'
import { initReactBits } from '@/lib/reactbits'
import './index.css'

// Se aplican antes del primer render para evitar destellos y parpadeos de texto.
initAppearance()
initCachedSkin()
initReactBits()
initI18n()

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('No se encontró el elemento #root')

const isSettingsWindow = new URLSearchParams(window.location.search).get('window') === 'settings'
const isWidgetWindow = new URLSearchParams(window.location.search).get('window') === 'widget'

function AppearanceBridge() {
  useEffect(() => {
    const offAppearance = window.musiccheck.onAppearanceChanged((state) => {
      const theme = state.theme as ThemeId
      const effects = state.effects as EffectsId
      applyAppearance(theme, effects)
      saveAppearance(theme, effects)
    })

    const offSkin = window.musiccheck.onSkinChanged((skin) => {
      applySkinToDocument(skin)
      cacheActiveSkin(skin)
    })

    // Sincroniza la skin activa real desde Electron al arrancar.
    void window.musiccheck
      .getActiveSkin()
      .then((skin) => {
        if (skin) {
          applySkinToDocument(skin)
          cacheActiveSkin(skin)
        }
      })
      .catch(() => {
        /* fallback a caché local */
      })

    return () => {
      offAppearance()
      offSkin()
    }
  }, [])
  return null
}

createRoot(rootElement).render(
  <StrictMode>
    <I18nProvider>
      <AppearanceBridge />
      {isWidgetWindow ? <WidgetApp /> : isSettingsWindow ? <SettingsApp /> : <App />}
    </I18nProvider>
  </StrictMode>,
)
