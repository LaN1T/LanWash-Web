import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearClaimTokens, forgetClaimToken, readSavedApplications, rememberApplication } from './applications'

function storage() {
  const values = new Map<string, string>()
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) },
  }
}

const local = storage()
const session = storage()

describe('application claim tokens', () => {
  beforeEach(() => {
    local.values.clear()
    session.values.clear()
    vi.stubGlobal('localStorage', local)
    vi.stubGlobal('sessionStorage', session)
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-30T12:00:00Z'))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('keeps the application id locally and the one-time token only in sessionStorage', () => {
    rememberApplication('application-1', 'secret-claim')
    expect(local.values.get('lanwash.wash-applications')).not.toContain('secret-claim')
    expect(readSavedApplications()).toEqual([{ id: 'application-1', claimToken: 'secret-claim' }])
  })

  it('forgets and clears tokens without deleting application ids', () => {
    rememberApplication('application-1', 'secret-claim')
    forgetClaimToken('application-1')
    expect(readSavedApplications()).toEqual([{ id: 'application-1' }])
    rememberApplication('application-1', 'new-claim')
    clearClaimTokens()
    expect(readSavedApplications()).toEqual([{ id: 'application-1' }])
  })

  it('migrates a legacy token out of localStorage', () => {
    local.values.set('lanwash.wash-applications', JSON.stringify([{ id: 'application-1', claimToken: 'legacy-secret' }]))
    expect(readSavedApplications()[0].claimToken).toBe('legacy-secret')
    expect(local.values.get('lanwash.wash-applications')).not.toContain('legacy-secret')
    expect(session.values.get('lanwash.wash-claims')).toContain('legacy-secret')
  })

  it('drops a token after seven days', () => {
    rememberApplication('application-1', 'secret-claim')
    vi.setSystemTime(new Date('2026-12-08T12:00:00Z'))
    expect(readSavedApplications()).toEqual([{ id: 'application-1' }])
  })
})
