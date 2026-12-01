import { describe, expect, it } from 'vitest'
import type { Appointment, AppointmentStatus } from '../api/types'
import { atTime } from './time'
import { postAvailable, suggestPost } from './postAssignment'

const start = atTime('2026-12-01', 13)
function booking(id: string, post: number, hour: number, status: AppointmentStatus = 'EXPECTED'): Appointment {
  return { id, userId: 'client', washId: 'wash', carId: 'car', serviceIds: [], startAt: atTime('2026-12-01', hour), durationMinutes: 60,
    total: 800, bonusSpend: 0, cashback: 0, status, post, completedAt: null, serviceQuotes: [], carTitle: '', carPlate: '', carRegion: '',
    subscriptionId: null, loyaltyRulesQuote: null, arrivedAt: null, cancelReason: '', walkIn: false }
}

describe('post assignment', () => {
  it('suggests the first free post just like the server', () => {
    expect(suggestPost([booking('busy', 1, 13)], 2, start, 60)).toBe(2)
    expect(suggestPost([booking('first', 1, 12), booking('second', 2, 14)], 2, start, 60)).toBe(1)
  })

  it('allows adjacent bookings and ignores cancelled appointments', () => {
    expect(postAvailable([booking('before', 1, 12)], 1, start, 60)).toBe(true)
    expect(postAvailable([booking('cancelled', 1, 13, 'CANCELLED')], 1, start, 60)).toBe(true)
    expect(postAvailable([booking('busy', 1, 13, 'COMPLETED')], 1, start, 60)).toBe(false)
  })

  it('returns null when every post is occupied and excludes the edited booking', () => {
    const appointments = [booking('one', 1, 13), booking('two', 2, 13)]
    expect(suggestPost(appointments, 2, start, 60)).toBeNull()
    expect(suggestPost(appointments, 2, start, 60, 'one')).toBe(1)
  })
})
