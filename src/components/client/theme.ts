import { setThemeMode, themePreference } from '../../utils/theme'
import type { ThemeMode } from '../../utils/theme'

let watching = false

/**
 * Тема из профиля. В режиме «Системная» тема дальше следует за устройством, пока открыта вкладка, —
 * и после ухода со страницы профиля.
 */
export function applyTheme(mode: ThemeMode) {
  try {
    setThemeMode(mode)
  } catch {
    // Хранилище недоступно (приватный режим): тема уже применена и действует до перезагрузки.
  }
  if (watching || typeof window.matchMedia !== 'function') return
  watching = true
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (themePreference() === 'system') applyTheme('system')
  })
}
