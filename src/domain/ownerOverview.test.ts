import { describe, expect, it } from 'vitest'
import type { AppSnapshot, Appointment, AppointmentStatus, Employee, EmployeeAvailability, Wash } from '../api/types'
import { atTime } from './time'
import { ownerRevenue, ownerRevenueSeries, ownerWashDay, staffShiftSummary } from './ownerOverview'

const day = '2026-12-01'
const now = atTime(day, 12, 30)
const wash: Wash = {
  id: 'wash', ownerId: 'owner', name: 'LanWash на Ленина', address: '', latitude: 0, longitude: 0,
  posts: 4, freePosts: 4, rating: 5, reviewCount: 0, distanceKm: 0, hours: '08:00–22:00', published: true,
  open: true, logoPath: null, description: '', coverPath: null,
}

function snapshot(overrides: Partial<AppSnapshot> = {}): AppSnapshot {
  return {
    users: [], washes: [wash], services: [], cars: [], appointments: [], bonusLots: [], operations: [], rules: [],
    washApplications: [], complaints: [], employees: [], receiptClaims: [], subscriptions: [], networks: [], reviews: [],
    subscriptionPlans: [], currentUserId: null, ...overrides,
  }
}

function booking(id: string, startAt: number, overrides: Partial<Appointment> = {}): Appointment {
  return {
    id, userId: 'client', washId: wash.id, carId: 'car', serviceIds: [], startAt, durationMinutes: 60,
    total: 800, bonusSpend: 0, cashback: 0, status: 'EXPECTED', post: 1, completedAt: null, serviceQuotes: [],
    carTitle: 'Kia Rio', carPlate: 'А123ВС', carRegion: '77', subscriptionId: null, loyaltyRulesQuote: null,
    arrivedAt: null, cancelReason: '', walkIn: false, ...overrides,
  }
}

function completed(id: string, completedAt: number, overrides: Partial<Appointment> = {}) {
  return booking(id, completedAt - 60 * 60_000, { status: 'COMPLETED' as AppointmentStatus, completedAt, ...overrides })
}

describe('owner wash day', () => {
  it('explains each post with its current visit and the next booking', () => {
    const result = ownerWashDay(snapshot({
      appointments: [
        booking('arrived', atTime(day, 11), { post: 1, arrivedAt: atTime(day, 11, 5) }),
        booking('reserved', atTime(day, 12, 20), { post: 2 }),
        booking('next', atTime(day, 14), { post: 3 }),
        booking('other-wash', atTime(day, 14), { washId: 'other', post: 4 }),
      ],
    }), wash.id, now)
    expect(result.posts.map((post) => post.status)).toEqual(['IN_BOX', 'BOOKED', 'FREE', 'FREE'])
    expect(result.posts[0].current?.id).toBe('arrived')
    expect(result.posts[1].current?.id).toBe('reserved')
    expect(result.posts[2].next?.id).toBe('next')
    expect(result.freePosts).toBe(2)
  })

  it('does not let a no-show or walk-in hold a post and keeps arrivals visible until payment', () => {
    const result = ownerWashDay(snapshot({
      appointments: [
        booking('late', atTime(day, 11), { post: 1 }),
        booking('walk-in', atTime(day, 11), { post: 2, walkIn: true, arrivedAt: atTime(day, 11) }),
        booking('arrived-yesterday', atTime('2026-11-30', 23), { post: 3, arrivedAt: atTime('2026-11-30', 23) }),
      ],
    }), wash.id, now)
    expect(result.posts[0].status).toBe('FREE')
    expect(result.posts[1].status).toBe('FREE')
    expect(result.posts[2].status).toBe('IN_BOX')
    expect(result.upcoming.map((item) => item.id)).not.toContain('late')
  })

  it('sorts upcoming bookings and excludes cancelled and already arrived visits', () => {
    const result = ownerWashDay(snapshot({
      appointments: [
        booking('second', atTime(day, 15)),
        booking('first', atTime(day, 13)),
        booking('arrived', atTime(day, 12, 20), { arrivedAt: atTime(day, 12, 20) }),
        booking('cancelled', atTime(day, 14), { status: 'CANCELLED', cancelReason: 'NO_SHOW' }),
        booking('tomorrow', atTime('2026-12-02', 13)),
      ],
    }), wash.id, now)
    expect(result.upcoming.map((item) => item.id)).toEqual(['first', 'second'])
  })
})

describe('owner revenue', () => {
  it('compares equal periods and counts completed visits including subscriptions', () => {
    const result = ownerRevenue(snapshot({
      appointments: [
        completed('paid', now - 24 * 60 * 60_000, { bonusSpend: 100 }),
        completed('subscription', now - 2 * 24 * 60 * 60_000, { userId: 'client-2', subscriptionId: 'sub' }),
        completed('previous', now - 8 * 24 * 60 * 60_000, { total: 500 }),
        completed('too-old', now - 15 * 24 * 60 * 60_000, { total: 1000 }),
      ],
    }), 'owner', now, 7)
    expect(result.revenue).toBe(700)
    expect(result.previousRevenue).toBe(500)
    expect(result.trend).toBe(40)
    expect(result.visits).toBe(2)
    expect(result.averageCheck).toBe(700)
    expect(result.clients).toBe(2)
  })

  it('does not invent a trend or average check without data', () => {
    const result = ownerRevenue(snapshot(), 'owner', now, 30)
    expect(result.trend).toBeNull()
    expect(result.averageCheck).toBe(0)
    expect(result.visits).toBe(0)
  })
})

describe('staff shift summary', () => {
  const employee = (id: string): Employee => ({ id, ownerId: 'owner', washId: wash.id, name: id, position: 'Мойщик', active: true, phone: '', userId: id, temporaryPassword: '' })
  const shift = (employeeId: string, startMinute: number | null, endMinute: number | null, overrides: Partial<EmployeeAvailability> = {}): EmployeeAvailability => ({
    employeeId, day: atTime(day, 0), status: 'AVAILABLE', startMinute, endMinute, note: '', updatedAt: 0, updatedBy: 'owner', ...overrides,
  })

  it('separates current and future shifts using wash-local time', () => {
    const result = staffShiftSummary([employee('Текущая'), employee('Поздняя'), employee('Выходной')], [
      shift('Текущая', 9 * 60, 18 * 60), shift('Поздняя', 14 * 60, 20 * 60), shift('Выходной', null, null, { status: 'UNAVAILABLE' }),
    ], now)
    expect(result.working.map((item) => item.id)).toEqual(['Текущая'])
    expect(result.later.map((item) => item.id)).toEqual(['Поздняя'])
    expect(result.scheduled).toBe(2)
  })

  it('supports all-day shifts and ignores former employees and other dates', () => {
    const active = employee('Весь день')
    const inactive = { ...employee('Уволен'), active: false }
    const result = staffShiftSummary([active, inactive], [shift(active.id, null, null), shift(inactive.id, null, null), shift(active.id, 9 * 60, 18 * 60, { day: atTime('2026-12-02', 0) })], now)
    expect(result.working.map((item) => item.id)).toEqual([active.id])
    expect(result.scheduled).toBe(1)
  })
})

describe('owner revenue series', () => {
  it('keeps every day and groups paid visits by Moscow calendar date', () => {
    const result = ownerRevenueSeries(snapshot({
      appointments: [
        completed('today', now, { bonusSpend: 100 }),
        completed('today-second', now - 60 * 60_000),
        completed('yesterday', now - 24 * 60 * 60_000, { total: 500 }),
        completed('other-owner', now, { washId: 'other' }),
      ],
    }), 'owner', now, 7)
    expect(result).toHaveLength(7)
    expect(result[6]).toMatchObject({ day, revenue: 1500, visits: 2 })
    expect(result[5]).toMatchObject({ day: '2026-11-30', revenue: 500, visits: 1 })
    expect(result[0].revenue).toBe(0)
  })

  it('does not include visits before the selected period or in the future', () => {
    const result = ownerRevenueSeries(snapshot({
      appointments: [completed('old', now - 31 * 24 * 60 * 60_000), completed('future', now + 24 * 60 * 60_000)],
    }), 'owner', now, 30)
    expect(result).toHaveLength(30)
    expect(result.reduce((sum, item) => sum + item.visits, 0)).toBe(0)
  })
})
