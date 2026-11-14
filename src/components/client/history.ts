import { useCallback, useRef, useState } from 'react'
import type { HistoryPage } from '../../api/types'

/**
 * История старше снимка по кнопке «Показать раньше», как OlderHistory в Android. Снимок содержит последний год,
 * более старое подгружается страницами и живёт, пока экран открыт.
 */
export function useOlderHistory<T>(load: (before: number) => Promise<HistoryPage<T>>) {
  const [items, setItems] = useState<T[]>([])
  const [loading, setLoading] = useState(false)
  const [exhausted, setExhausted] = useState(false)
  const [error, setError] = useState('')
  const cursor = useRef<number | null>(null)
  const busy = useRef(false)

  /**
   * Следующая страница. Первая — от самой старой записи на экране; граница включается (+1 мс), чтобы не потерять
   * записи с тем же временем, дубли экран убирает по id.
   */
  const loadMore = useCallback(async (oldestShown: number) => {
    if (busy.current || exhausted) return
    busy.current = true
    setLoading(true)
    setError('')
    try {
      const page = await load(cursor.current ?? oldestShown + 1)
      setItems((current) => [...current, ...page.items])
      cursor.current = page.next
      if (page.next === null || page.items.length === 0) setExhausted(true)
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : 'Не удалось загрузить историю')
    } finally {
      busy.current = false
      setLoading(false)
    }
  }, [load, exhausted])

  return { items, loading, exhausted, error, loadMore }
}
