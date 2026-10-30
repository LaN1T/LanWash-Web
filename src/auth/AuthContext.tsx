import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { api, ApiError, setApiToken } from '../api/client'
import type { AppSnapshot, AuthResponse, User } from '../api/types'

const tokenKey = 'lanwash.session'
const snapshotKey = 'lanwash.snapshot'

type AuthContextValue = {
  status: 'loading' | 'authenticated' | 'unauthenticated'
  snapshot: AppSnapshot | null
  currentUser: User | null
  error: string | null
  login: (phone: string, password: string, userId?: string) => Promise<User[] | null>
  register: (name: string, phone: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthContextValue['status']>('loading')
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)

  const clearSession = useCallback(() => {
    localStorage.removeItem(tokenKey)
    localStorage.removeItem(snapshotKey)
    setApiToken(null)
    setSnapshot(null)
    setStatus('unauthenticated')
  }, [])

  const refresh = useCallback(async () => {
    try {
      const next = await api.snapshot()
      localStorage.setItem(snapshotKey, JSON.stringify(next))
      setSnapshot(next)
      setStatus('authenticated')
      setError(null)
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) {
        clearSession()
        return
      }
      setError(cause instanceof Error ? cause.message : 'Не удалось обновить данные')
      setStatus((current) => (current === 'loading' ? 'unauthenticated' : current))
      throw cause
    }
  }, [clearSession])

  useEffect(() => {
    const token = localStorage.getItem(tokenKey)
    if (!token) {
      setStatus('unauthenticated')
      return
    }
    setApiToken(token)
    const cached = localStorage.getItem(snapshotKey)
    if (cached) {
      try {
        setSnapshot(JSON.parse(cached))
        setStatus('authenticated')
      } catch {
        localStorage.removeItem(snapshotKey)
      }
    }
    void refresh().catch(() => undefined)
  }, [refresh])

  useEffect(() => {
    if (status !== 'authenticated') return
    const update = () => {
      if (document.visibilityState === 'visible') void refresh().catch(() => undefined)
    }
    const interval = window.setInterval(update, 30_000)
    window.addEventListener('focus', update)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', update)
    }
  }, [status, refresh])

  const finish = async (response: AuthResponse) => {
    localStorage.setItem(tokenKey, response.token)
    setApiToken(response.token)
    await refresh()
  }

  const value = useMemo<AuthContextValue>(() => ({
    status,
    snapshot,
    currentUser: snapshot?.users.find((user) => user.id === snapshot.currentUserId) ?? null,
    error,
    async login(phone, password, userId) {
      const response = await api.login(phone, password, userId)
      if (!response.token) return response.accounts ?? []
      await finish(response)
      return null
    },
    async register(name, phone, password) {
      await finish(await api.register(name, phone, password))
    },
    async logout() {
      try {
        await api.logout()
      } finally {
        clearSession()
      }
    },
    refresh,
  }), [status, snapshot, error, refresh, clearSession])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
