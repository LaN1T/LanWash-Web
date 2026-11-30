import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { api, ApiError, apiBase, setCsrfToken } from '../api/client'
import type { AppSnapshot, AuthResponse, User } from '../api/types'
import { readStorage, writeStorage } from '../utils/storage'
import { clearClaimTokens } from '../utils/applications'

/** Какому приложению принадлежит вход: клиентам или мойкам (владелец, сотрудник, администратор). */
export type AppKind = 'client' | 'business'

type Status = 'loading' | 'offline' | 'authenticated' | 'unauthenticated'

type AuthContextValue = {
  status: Status
  snapshot: AppSnapshot | null
  currentUser: User | null
  /** Ошибка фонового обновления: данные на экране могут быть устаревшими. */
  error: string | null
  login: (app: AppKind, phone: string, password: string, userId?: string) => Promise<User[] | null>
  register: (name: string, phone: string, password: string) => Promise<void>
  logout: () => Promise<void>
  /** Обновить снимок после изменения. Ошибку обновления показывает общий баннер, а не вызывающий экран. */
  refresh: () => Promise<void>
  retry: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

/** Событие окна при выходе и истечении сессии: экраны стирают то, что держали в памяти (выданные пароли и т. п.). */
export const signedOutEvent = 'lanwash:signed-out'

// Опрос, как в Android (RefreshPolicy): раз в 30 секунд, пока вкладка видна; после ошибок подряд —
// 1, 2, 4 минуты и потолок 5 минут, со случайным укорочением до 25 %, чтобы клиенты не приходили к поднявшемуся
// серверу одновременно.
const INTERVAL = 30_000
const MAX_BACKOFF = 5 * 60_000

export function refreshDelay(failures: number, random = Math.random()) {
  if (failures <= 0) return INTERVAL
  const capped = Math.min(INTERVAL * 2 ** Math.min(failures, 10), MAX_BACKOFF)
  return Math.round(capped * (0.75 + 0.25 * Math.min(Math.max(random, 0), 1)))
}

// Раньше токен сессии и полный снимок аккаунта лежали в localStorage, где их мог прочитать любой скрипт страницы.
// Теперь сессия — в HttpOnly-cookie. Старый токен закрываем на сервере и стираем вместе со снимком.
const legacyTokenKey = 'lanwash.session'
const legacySnapshotKey = 'lanwash.snapshot'

async function dropLegacySession() {
  const token = readStorage(legacyTokenKey)
  writeStorage(legacySnapshotKey, null)
  if (!token) return
  writeStorage(legacyTokenKey, null)
  try {
    await fetch(`${apiBase}/v1/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' })
  } catch {
    // Без сети старый токен истечёт сам: сессия живёт 90 дней с последнего запроса.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null)
  const [sessionUser, setSessionUser] = useState<User | null>(null)
  const [error, setError] = useState<string | null>(null)
  const etag = useRef<string | null>(null)
  const failures = useRef(0)
  const lastLoad = useRef(0)
  // Обновления идут по одному: запрос после изменения ждёт уже начатый опрос и выполняется после него,
  // чтобы ответ, начатый до изменения, не затёр свежие данные.
  const queue = useRef<Promise<void>>(Promise.resolve())
  const pending = useRef(0)
  const generation = useRef(0)

  const reset = useCallback(() => {
    window.dispatchEvent(new Event(signedOutEvent))
    clearClaimTokens()
    generation.current++
    etag.current = null
    failures.current = 0
    setCsrfToken(null)
    setSnapshot(null)
    setSessionUser(null)
    setError(null)
    setStatus('unauthenticated')
  }, [])

  const load = useCallback(async () => {
    const started = generation.current
    try {
      const result = await api.snapshot(etag.current)
      if (started !== generation.current) return
      lastLoad.current = Date.now()
      failures.current = 0
      setError(null)
      // 304: данные не изменились — состояние не трогаем, экран не перерисовывается.
      if (result) {
        etag.current = result.etag
        setSnapshot(result.snapshot)
      }
      setStatus('authenticated')
    } catch (cause) {
      if (started !== generation.current) return
      if (cause instanceof ApiError && cause.status === 401) {
        reset()
        return
      }
      failures.current++
      setError(cause instanceof Error ? cause.message : 'Не удалось обновить данные')
      setStatus((current) => (current === 'loading' ? 'offline' : current))
    }
  }, [reset])

  const refresh = useCallback(() => {
    pending.current++
    const next = queue.current.then(load).finally(() => { pending.current-- })
    queue.current = next
    return next
  }, [load])

  const start = useCallback(async () => {
    setStatus('loading')
    setError(null)
    await dropLegacySession()
    try {
      const session = await api.session()
      setCsrfToken(session.csrfToken)
      setSessionUser(session.user)
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        reset()
        return
      }
      setError(cause instanceof Error ? cause.message : 'Не удалось подключиться к серверу')
      setStatus('offline')
      return
    }
    await refresh()
  }, [refresh, reset])

  useEffect(() => { void start() }, [start])

  // Опрос только пока вкладка видна. Вернулись во вкладку — обновляем сразу.
  useEffect(() => {
    if (status !== 'authenticated') return
    let timer = 0
    let stopped = false
    const schedule = () => {
      window.clearTimeout(timer)
      if (stopped || document.visibilityState !== 'visible') return
      timer = window.setTimeout(tick, refreshDelay(failures.current))
    }
    const tick = async () => {
      // Опрос не встаёт в очередь за обновлением после изменения: оно и так принесёт свежие данные.
      if (pending.current === 0) await refresh()
      schedule()
    }
    const wake = () => {
      if (document.visibilityState !== 'visible') {
        window.clearTimeout(timer)
        return
      }
      if (Date.now() - lastLoad.current > 5_000) void tick()
      else schedule()
    }
    schedule()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('focus', wake)
    window.addEventListener('online', wake)
    return () => {
      stopped = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('focus', wake)
      window.removeEventListener('online', wake)
    }
  }, [status, refresh])

  const finish = useCallback(async (response: AuthResponse) => {
    generation.current++
    etag.current = null
    failures.current = 0
    setCsrfToken(response.csrfToken)
    setSessionUser(response.user ?? null)
    setStatus('loading')
    await refresh()
  }, [refresh])

  const login = useCallback(async (app: AppKind, phone: string, password: string, userId?: string) => {
    const response = await api.login(app, phone, password, userId)
    if (!response.user) return response.accounts ?? []
    await finish(response)
    return null
  }, [finish])

  const register = useCallback(async (name: string, phone: string, password: string) => {
    await finish(await api.register(name, phone, password))
  }, [finish])

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } catch (cause) {
      // Сессия уже закрыта или сервер недоступен: локально всё равно выходим. Cookie без сети сервер не сотрёт,
      // но и токен из неё страница не читает — следующая загрузка спросит сервер заново.
      if (!(cause instanceof ApiError)) setError(cause instanceof Error ? cause.message : null)
    } finally {
      reset()
    }
  }, [reset])

  const value = useMemo<AuthContextValue>(() => ({
    status,
    snapshot,
    currentUser: (snapshot && snapshot.users.find((user) => user.id === snapshot.currentUserId)) ?? sessionUser,
    error,
    login,
    register,
    logout,
    refresh,
    retry: () => { void (status === 'authenticated' ? refresh() : start()) },
  }), [status, snapshot, sessionUser, error, login, register, logout, refresh, start])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}

/** Снимок и пользователь для экранов внутри приложения: там они всегда есть. */
export function useSession() {
  const auth = useAuth()
  if (!auth.snapshot || !auth.currentUser) throw new Error('useSession must be used after sign-in')
  return { ...auth, snapshot: auth.snapshot, currentUser: auth.currentUser }
}
