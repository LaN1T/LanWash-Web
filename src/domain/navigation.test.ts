import { describe, expect, it } from 'vitest'
import { authRedirectPath } from './navigation'
import { scheduleWashDayPath, scheduleWashDaySelection } from './scheduleNavigation'

describe('authentication redirects', () => {
  it('routes every role from the sign-in page to its workspace', () => {
    expect(authRedirectPath('/', 'CLIENT')).toBe('/washes')
    expect(authRedirectPath('/business', 'OWNER')).toBe('/owner')
    expect(authRedirectPath('/business', 'EMPLOYEE')).toBe('/employee')
    expect(authRedirectPath('/business', 'ADMIN')).toBe('/admin/applications')
  })

  it('does not redirect deep links or public application pages', () => {
    expect(authRedirectPath('/owner', 'OWNER')).toBeNull()
    expect(authRedirectPath('/business/apply', 'OWNER')).toBeNull()
    expect(authRedirectPath('/business/applications', 'OWNER')).toBeNull()
  })
})

describe('schedule deep links', () => {
  it('opens the requested wash and day and escapes query values', () => {
    expect(scheduleWashDayPath('wash/1?', '2026-12-01')).toBe('/owner/schedule?wash=wash%2F1%3F&day=2026-12-01')
    expect(scheduleWashDayPath('wash', '2026-12-01', true)).toBe('/owner/schedule?section=staff&wash=wash&day=2026-12-01')
  })

  it('accepts only an accessible wash and a real calendar day', () => {
    const params = new URLSearchParams('wash=other&day=2026-02-30')
    expect(scheduleWashDaySelection(params, ['wash-1', 'wash-2'], null, '2026-12-01')).toEqual({ washId: 'wash-1', day: '2026-12-01' })
    expect(scheduleWashDaySelection(new URLSearchParams('wash=wash-2&day=2026-12-03'), ['wash-1', 'wash-2'], 'wash-1', '2026-12-01')).toEqual({ washId: 'wash-2', day: '2026-12-03' })
  })
})
