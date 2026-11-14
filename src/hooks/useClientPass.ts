import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import type { ClientPass } from '../api/types'

/**
 * Личный QR клиента на сегодня. Код вычисляет сервер из аккаунта, поэтому в Android и в браузере он одинаковый.
 * Хранится только в памяти: загружается при открытии, заново — после полуночи (validUntil) и при возврате во вкладку.
 * Просроченный код не показывается.
 */
export function useClientPass(enabled = true) {
  const [pass, setPass] = useState<ClientPass | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setPass(await api.clientPass())
    } catch (cause) {
      setPass(null)
      setError(cause instanceof Error ? cause.message : 'Не удалось получить QR')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    void load()
  }, [enabled, load])

  useEffect(() => {
    if (!enabled || !pass) return
    const expire = () => {
      if (Date.now() >= pass.validUntil) {
        setPass(null)
        void load()
      }
    }
    const timer = window.setTimeout(expire, Math.max(0, pass.validUntil - Date.now()) + 1_000)
    const onVisible = () => { if (document.visibilityState === 'visible') expire() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [enabled, pass, load])

  const valid = pass && Date.now() < pass.validUntil ? pass : null
  return { pass: valid, error, loading, reload: load }
}
