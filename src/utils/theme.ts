import { writeStorage } from './storage'

export type ThemeMode = 'light' | 'system' | 'dark'

export function themePreference(): ThemeMode {
  const saved = document.documentElement.dataset.themePreference
  return saved === 'system' || saved === 'dark' || saved === 'light' ? saved : 'light'
}

/** Тема «Как на устройстве» меняется вместе с системной на любом экране, а не только в открытом профиле. */
export function watchSystemTheme() {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (themePreference() === 'system') setThemeMode('system')
  })
}

export function setThemeMode(mode: ThemeMode) {
  const dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.dataset.themePreference = mode
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  writeStorage('lanwash.theme', mode)
  const domain = window.location.hostname.endsWith('lanwash.ru') ? ';domain=.lanwash.ru' : ''
  const secure = window.location.protocol === 'https:' ? ';Secure' : ''
  document.cookie = `lanwash.theme=${mode};path=/;max-age=31536000;SameSite=Lax${domain}${secure}`
}
