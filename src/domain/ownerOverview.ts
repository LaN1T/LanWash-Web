import type { AppSnapshot, Appointment, Employee, EmployeeAvailability } from '../api/types'
import { NO_SHOW_MINUTES } from '../api/types'
import { completedVisits } from './loyalty'
import { DAY_MILLIS, dayKey, startOfDay } from './time'

export type OwnerPostStatus = 'FREE' | 'BOOKED' | 'IN_BOX'

export type OwnerPost = {
  post: number
  status: OwnerPostStatus
  current: Appointment | null
  next: Appointment | null
}

function currentForPost(appointments: Appointment[], post: number, now: number) {
  return appointments
    .filter((item) => item.post === post && item.status === 'EXPECTED' &&
      (item.arrivedAt != null || (now >= item.startAt && now < item.startAt + item.durationMinutes * 60_000 && now < item.startAt + NO_SHOW_MINUTES * 60_000)))
    .sort((a, b) => Number(b.arrivedAt != null) - Number(a.arrivedAt != null) || a.startAt - b.startAt)[0] ?? null
}

export function ownerWashDay(snapshot: AppSnapshot, washId: string, now: number) {
  const wash = snapshot.washes.find((item) => item.id === washId)
  const appointments = snapshot.appointments.filter((item) => item.washId === washId && !item.walkIn)
  const posts = Array.from({ length: wash?.posts ?? 0 }, (_, index) => {
    const current = currentForPost(appointments, index + 1, now)
    const next = appointments
      .filter((item) => item.post === index + 1 && item.status === 'EXPECTED' && item.arrivedAt == null && item.startAt > now)
      .sort((a, b) => a.startAt - b.startAt)[0] ?? null
    return { post: index + 1, status: current ? (current.arrivedAt != null ? 'IN_BOX' : 'BOOKED') : 'FREE', current, next } satisfies OwnerPost
  })
  const upcoming = appointments
    .filter((item) => item.status === 'EXPECTED' && item.arrivedAt == null && dayKey(item.startAt) === dayKey(now) && now < item.startAt + NO_SHOW_MINUTES * 60_000)
    .sort((a, b) => a.startAt - b.startAt)
  return { wash, posts, upcoming, freePosts: posts.filter((item) => item.status === 'FREE').length }
}

export function ownerRevenue(snapshot: AppSnapshot, ownerId: string, now: number, period: 7 | 30) {
  const cutoff = now - period * DAY_MILLIS
  const visits = completedVisits(snapshot).filter((item) => item.ownerId === ownerId && item.completedAt >= now - 2 * period * DAY_MILLIS && item.completedAt <= now)
  const current = visits.filter((item) => item.completedAt >= cutoff)
  const previous = visits.filter((item) => item.completedAt < cutoff)
  const revenue = current.reduce((sum, item) => sum + item.moneyPaid, 0)
  const previousRevenue = previous.reduce((sum, item) => sum + item.moneyPaid, 0)
  const paidVisits = current.filter((item) => item.moneyPaid > 0).length
  return {
    revenue,
    previousRevenue,
    trend: previousRevenue > 0 ? Math.round((revenue - previousRevenue) * 100 / previousRevenue) : null,
    visits: current.length,
    previousVisits: previous.length,
    averageCheck: paidVisits > 0 ? Math.floor(revenue / paidVisits) : 0,
    clients: new Set(current.map((item) => item.userId)).size,
  }
}

export function staffShiftSummary(employees: Employee[], availability: EmployeeAvailability[], now: number) {
  const active = employees.filter((item) => item.active)
  const minutes = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Moscow', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now).replace(':', ''))
  const currentMinutes = Math.floor(minutes / 100) * 60 + minutes % 100
  const shifts = availability.filter((shift) => shift.status === 'AVAILABLE' && dayKey(shift.day) === dayKey(now) && active.some((item) => item.id === shift.employeeId))
  const working = active.filter((employee) => shifts.some((shift) => shift.employeeId === employee.id &&
    ((shift.startMinute == null && shift.endMinute == null) || (shift.startMinute != null && shift.endMinute != null && shift.startMinute <= currentMinutes && currentMinutes < shift.endMinute))))
  const later = active.filter((employee) => shifts.some((shift) => shift.employeeId === employee.id && shift.startMinute != null && shift.startMinute > currentMinutes))
  return { working, later, scheduled: new Set(shifts.map((shift) => shift.employeeId)).size }
}

export function ownerRevenueSeries(snapshot: AppSnapshot, ownerId: string, now: number, period: 7 | 30) {
  const first = startOfDay(now) - (period - 1) * DAY_MILLIS
  const visits = completedVisits(snapshot).filter((item) => item.ownerId === ownerId && item.completedAt >= first && item.completedAt <= now)
  return Array.from({ length: period }, (_, index) => {
    const time = first + index * DAY_MILLIS + 12 * 60 * 60_000
    const day = dayKey(time)
    const items = visits.filter((item) => dayKey(item.completedAt) === day)
    return { day, time, revenue: items.reduce((sum, item) => sum + item.moneyPaid, 0), visits: items.length }
  })
}
