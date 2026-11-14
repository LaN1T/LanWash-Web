// localStorage может быть недоступен (приватный режим, запрет данных сайта) — тогда приложение работает дальше,
// а выбор живёт до закрытия вкладки. Личные данные и токены здесь не хранятся.
export function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Без хранилища выбор действует до закрытия вкладки.
  }
}

export function readJson<T>(key: string, fallback: T, valid: (value: unknown) => value is T): T {
  try {
    const value: unknown = JSON.parse(readStorage(key) ?? 'null')
    return valid(value) ? value : fallback
  } catch {
    return fallback
  }
}
