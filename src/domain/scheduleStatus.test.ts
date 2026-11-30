import { describe, expect, it } from 'vitest'
import type { Appointment } from '../api/types'
import { isNoShow } from './scheduleStatus'

const appointment: Appointment = {
  id: 'booking', userId: 'client', washId: 'wash', carId: 'car', serviceIds: [], startAt: Date.parse('2026-11-30T10:00:00Z'),
  durationMinutes: 60, total: 800, bonusSpend: 0, cashback: 0, status: 'EXPECTED', post: 1, completedAt: null,
  serviceQuotes: [], carTitle: 'Kia Rio', carPlate: 'А123ВС', carRegion: '77', subscriptionId: null,
  loyaltyRulesQuote: null, arrivedAt: null, cancelReason: '', walkIn: false,
}

describe('no-show status', () => {
  it('keeps an expected visit expected during the twenty-minute window', () => {
    expect(isNoShow(appointment)).toBe(false)
  })

  it('recognizes a no-show after cancellation', () => {
    expect(isNoShow({ ...appointment, status: 'CANCELLED', cancelReason: 'NO_SHOW' })).toBe(true)
  })

  it('does not confuse a no-show with other cancellations', () => {
    expect(isNoShow({ ...appointment, status: 'CANCELLED', cancelReason: 'CLIENT' })).toBe(false)
    expect(isNoShow({ ...appointment, status: 'CANCELLED', cancelReason: 'WASH' })).toBe(false)
    expect(isNoShow({ ...appointment, status: 'COMPLETED', cancelReason: '' })).toBe(false)
  })
})
