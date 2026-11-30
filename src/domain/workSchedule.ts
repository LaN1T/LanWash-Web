import type { AvailabilityStatus } from '../api/types'
import { DAY_MILLIS, dayKey, startOfDay } from './time'

export function startOfWeek(time: number) {
  const day = startOfDay(time)
  const weekday = new Date(day + 3 * 60 * 60_000).getUTCDay()
  return day - ((weekday + 6) % 7) * DAY_MILLIS
}

export function weekDayKeys(monday: number) {
  return Array.from({ length: 7 }, (_, index) => dayKey(monday + index * DAY_MILLIS + 3 * 60 * 60_000))
}

function formatMinutes(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export function formatShift(shift: { status: AvailabilityStatus; startMinute?: number | null; endMinute?: number | null } | undefined) {
  if (!shift) return 'Не задано'
  if (shift.status === 'UNAVAILABLE') return 'Выходной'
  if (shift.startMinute == null || shift.endMinute == null) return 'Весь день'
  return `${formatMinutes(shift.startMinute)}–${formatMinutes(shift.endMinute)}`
}

export function validateShiftMinutes(start: number, end: number) {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > 24 * 60) return 'Укажите время в пределах одних суток'
  return start < end ? '' : 'Начало смены должно быть раньше конца'
}
