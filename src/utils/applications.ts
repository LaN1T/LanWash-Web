import { readStorage, writeStorage } from './storage'

// id заявок можно восстановить позже на этом устройстве. Одноразовый claimToken живёт только в этой вкладке
// и не дольше 7 дней, сам временный пароль — только в памяти страницы.

export type SavedApplication = { id: string; claimToken?: string }
type ClaimRecord = { token: string; at: number }

const storageKey = 'lanwash.wash-applications'
const claimsKey = 'lanwash.wash-claims'
const claimLifetime = 7 * 24 * 60 * 60 * 1000

function readClaims(): Record<string, ClaimRecord> {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(claimsKey) ?? '{}')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    const now = Date.now()
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).flatMap(([id, raw]) => {
      const record = raw as Partial<ClaimRecord>
      return typeof record.token === 'string' && record.token && typeof record.at === 'number' && now - record.at < claimLifetime ? [[id, { token: record.token, at: record.at }]] : []
    }))
  } catch {
    return {}
  }
}

function writeClaims(claims: Record<string, ClaimRecord>) {
  try {
    sessionStorage.setItem(claimsKey, JSON.stringify(claims))
  } catch {
    // Без sessionStorage токен остаётся только в памяти текущей страницы.
  }
}

export function readSavedApplications(): SavedApplication[] {
  const claims = readClaims()
  try {
    const value: unknown = JSON.parse(readStorage(storageKey) || '[]')
    if (!Array.isArray(value)) return []
    let legacyTokens = false
    const applications = value.flatMap((item: unknown): SavedApplication[] => {
      if (typeof item === 'string') return [{ id: item, ...(claims[item] ? { claimToken: claims[item].token } : {}) }]
      if (!item || typeof item !== 'object') return []
      const { id, claimToken } = item as { id?: unknown; claimToken?: unknown }
      if (typeof id !== 'string') return []
      if (typeof claimToken === 'string' && claimToken) {
        legacyTokens = true
        if (!claims[id]) claims[id] = { token: claimToken, at: Date.now() }
      }
      return [{ id, ...(claims[id] ? { claimToken: claims[id].token } : {}) }]
    })
    if (legacyTokens) {
      writeStorage(storageKey, JSON.stringify(applications.map(({ id }) => ({ id }))))
      writeClaims(claims)
    }
    return applications
  } catch {
    return []
  }
}

export function savedApplicationIds() {
  return readSavedApplications().map((item) => item.id)
}

export function rememberApplication(id: string, claimToken?: string) {
  const list = readSavedApplications().filter((item) => item.id !== id)
  writeStorage(storageKey, JSON.stringify([...list.map(({ id: itemId }) => ({ id: itemId })), { id }]))
  if (claimToken) {
    const claims = readClaims()
    claims[id] = { token: claimToken, at: Date.now() }
    writeClaims(claims)
  }
}

export function forgetClaimToken(id: string) {
  const claims = readClaims()
  delete claims[id]
  writeClaims(claims)
}

export function clearClaimTokens() {
  try {
    sessionStorage.removeItem(claimsKey)
  } catch {
    // Хранилище недоступно — очищать нечего.
  }
}
