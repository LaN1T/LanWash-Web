import { useState } from 'react'
import { Moon, Sun } from './Icon'

export default function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark' ||
    (document.documentElement.dataset.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches))

  function toggle() {
    const next = !dark
    setDark(next)
    const value = next ? 'dark' : 'light'
    document.documentElement.dataset.theme = value
    localStorage.setItem('lanwash.theme', value)
  }

  return (
    <button className="app-theme-toggle" onClick={toggle} aria-label={dark ? 'Включить светлую тему' : 'Включить тёмную тему'}>
      {dark ? <Sun size={21} /> : <Moon size={21} />}
    </button>
  )
}
