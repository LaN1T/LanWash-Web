import { useState } from 'react'
import Moon from './icons/Moon'
import Sun from './icons/Sun'
import { applyTheme } from './client/theme'

export default function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')

  function toggle() {
    const next = !dark
    setDark(next)
    applyTheme(next ? 'dark' : 'light')
  }

  return (
    <button type="button" className="app-theme-toggle" onClick={toggle} aria-label={dark ? 'Включить светлую тему' : 'Включить тёмную тему'}>
      {dark ? <Sun size={21} /> : <Moon size={21} />}
    </button>
  )
}
