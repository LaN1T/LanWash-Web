import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import { initAnalytics } from './analytics'
import { watchSystemTheme } from './utils/theme'
import './styles.css'

registerSW({ immediate: true })
initAnalytics()
watchSystemTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode><App /></StrictMode>,
)
