import { readStorage, writeStorage } from './storage'

// Поданные с этого браузера заявки на подключение мойки: статус сервер отдаёт по id, поэтому id хранятся здесь,
// как на телефоне в «LanWash Бизнес» и на lanwash.ru (тот же ключ и формат). Одноразовый claimToken лежит рядом
// с id до выдачи временного пароля и удаляется, как только пароль получен или его уже нельзя получить.
// Сам пароль живёт только в памяти страницы.

export type SavedApplication = { id: string; claimToken?: string }

const storageKey = 'lanwash.wash-applications'

export function readSavedApplications(): SavedApplication[] {
  try {
    const value: unknown = JSON.parse(readStorage(storageKey) || '[]')
    if (!Array.isArray(value)) return []
    return value.flatMap((item: unknown): SavedApplication[] => {
      if (typeof item === 'string') return [{ id: item }]
      if (!item || typeof item !== 'object') return []
      const { id, claimToken } = item as { id?: unknown; claimToken?: unknown }
      if (typeof id !== 'string') return []
      return [typeof claimToken === 'string' && claimToken ? { id, claimToken } : { id }]
    })
  } catch {
    return []
  }
}

export function savedApplicationIds() {
  return readSavedApplications().map((item) => item.id)
}

export function rememberApplication(id: string, claimToken?: string) {
  const list = readSavedApplications().filter((item) => item.id !== id)
  writeStorage(storageKey, JSON.stringify([...list, claimToken ? { id, claimToken } : { id }]))
}

/** Пароль получен или его уже нельзя получить: токен больше не нужен. */
export function forgetClaimToken(id: string) {
  writeStorage(storageKey, JSON.stringify(readSavedApplications().map((item) => (item.id === id ? { id } : item))))
}
