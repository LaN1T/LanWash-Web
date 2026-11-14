import { useCallback, useEffect, useState } from 'react'
import { readJson, readStorage, writeStorage } from '../../utils/storage'

// Избранные мойки — только id в localStorage, отдельно для каждого аккаунта (как в Android): на общем компьютере
// у второго клиента свой список. Прежний общий список забирает первый вошедший аккаунт.
const legacyKey = 'lanwash.favorite-washes'
const changeEvent = 'lanwash:favorites'

const keyFor = (userId: string) => `${legacyKey}.${userId}`
const isIdList = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string')

function read(userId: string): string[] {
  if (readStorage(keyFor(userId)) === null && readStorage(legacyKey) !== null) {
    writeStorage(keyFor(userId), JSON.stringify(readJson(legacyKey, [], isIdList)))
    writeStorage(legacyKey, null)
  }
  return readJson(keyFor(userId), [], isIdList)
}

export function useFavorites(userId: string) {
  const [ids, setIds] = useState(() => new Set(read(userId)))

  useEffect(() => {
    setIds(new Set(read(userId)))
    // Список меняют карта и карточка мойки, а также другие вкладки.
    const sync = () => setIds(new Set(read(userId)))
    const onStorage = (event: StorageEvent) => { if (event.key === null || event.key === keyFor(userId)) sync() }
    window.addEventListener(changeEvent, sync)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(changeEvent, sync)
      window.removeEventListener('storage', onStorage)
    }
  }, [userId])

  /** Переключает мойку и возвращает, в избранном ли она теперь. */
  const toggle = useCallback((washId: string) => {
    const current = read(userId)
    const added = !current.includes(washId)
    writeStorage(keyFor(userId), JSON.stringify(added ? [...current, washId] : current.filter((id) => id !== washId)))
    window.dispatchEvent(new Event(changeEvent))
    return added
  }, [userId])

  return { ids, toggle }
}
