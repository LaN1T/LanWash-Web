import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import '@fontsource/material-symbols-rounded'
import './styles.css'

document.documentElement.dataset.theme = localStorage.getItem('lanwash.theme') || 'system'
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode><App /></StrictMode>,
)
