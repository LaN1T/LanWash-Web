import { useCallback, useRef, useState } from 'react'
import { useAuth } from '../auth/AuthContext'

/**
 * Действие с сервером: блокирует повторное нажатие, показывает ошибку текстом сервера и после успеха
 * обновляет снимок. Возвращает true, если действие выполнено.
 */
export function useAction() {
  const { refresh } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const busy = useRef(false)

  const run = useCallback(async (action: () => Promise<unknown>, options: { refresh?: boolean; fallback?: string } = {}) => {
    if (busy.current) return false
    busy.current = true
    setLoading(true)
    setError('')
    try {
      await action()
      if (options.refresh !== false) await refresh()
      return true
    } catch (cause) {
      setError(cause instanceof Error && cause.message ? cause.message : options.fallback ?? 'Не удалось выполнить действие. Попробуйте ещё раз.')
      // Данные могли измениться (409, 410): обновляем, чтобы экран показал актуальное состояние.
      if (options.refresh !== false) void refresh()
      return false
    } finally {
      busy.current = false
      setLoading(false)
    }
  }, [refresh])

  return { run, loading, error, setError }
}
