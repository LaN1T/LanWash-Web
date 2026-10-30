import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import '@fontsource/material-symbols-rounded'
import './styles.css'

const sharedTheme = new URLSearchParams(window.location.search).get('theme')
if (sharedTheme === 'light' || sharedTheme === 'dark') localStorage.setItem('lanwash.theme', sharedTheme)
document.documentElement.dataset.theme = localStorage.getItem('lanwash.theme') || 'system'
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode><App /></StrictMode>,
)
