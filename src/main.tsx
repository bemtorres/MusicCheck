import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { initI18n, I18nProvider } from '@/i18n'
import { initAppearance } from '@/lib/theme'
import './index.css'

// Se aplican antes del primer render para evitar destellos y parpadeos de texto.
initAppearance()
initI18n()

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('No se encontró el elemento #root')

createRoot(rootElement).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
)
