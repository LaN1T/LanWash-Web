import type { AppSnapshot, Service } from '../api/types'

export function moscowDay(timestamp = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow', year: 'numeric', month: '2-digit', day: '2-digit' }).format(timestamp)
}

export function nextDays(count = 7) {
  const first = moscowDay()
  return Array.from({ length: count }, (_, index) => moscowDay(Date.parse(`${first}T12:00:00+03:00`) + index * 86_400_000))
}

export function slotAt(day: string, hour: number) {
  return Date.parse(`${day}T${String(hour).padStart(2, '0')}:00:00+03:00`)
}

export function durationOf(services: Service[]) {
  return services.reduce((sum, service) => sum + service.durationMinutes, 0)
}

function availablePost(snapshot: AppSnapshot, washId: string, startAt: number, durationMinutes: number) {
  const wash = snapshot.washes.find((item) => item.id === washId)!
  const endAt = startAt + durationMinutes * 60_000
  const onlinePosts = Math.max(1, wash.posts - 1)
  return Array.from({ length: onlinePosts }, (_, index) => index + 1).some((post) =>
    snapshot.appointments.every((booking) => booking.washId !== washId || booking.post !== post || booking.status === 'CANCELLED' || startAt >= booking.startAt + booking.durationMinutes * 60_000 || booking.startAt >= endAt),
  )
}

function workingWindow(hours: string, day: string) {
  const match = hours.match(/^(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})$/)
  if (!match) return [slotAt(day, 8), slotAt(day, 22)]
  const [, openHour, openMinute, closeHour, closeMinute] = match.map(Number)
  const openAt = slotAt(day, openHour) + openMinute * 60_000
  const closesAt = slotAt(day, closeHour) + closeMinute * 60_000
  return closesAt > openAt ? [openAt, closesAt] : [slotAt(day, 8), slotAt(day, 22)]
}

export function availableSlots(snapshot: AppSnapshot, washId: string, day: string, serviceIds: string[], now = Date.now()) {
  const wash = snapshot.washes.find((item) => item.id === washId)
  if (!wash?.open) return []
  const selected = snapshot.services.filter((item) => serviceIds.includes(item.id) && item.washId === washId && item.enabled)
  if (selected.filter((item) => !item.extra).length !== 1 || selected.length !== new Set(serviceIds).size) return []
  const duration = durationOf(selected) * 60_000
  const [openAt, closesAt] = workingWindow(wash.hours, day)
  const slots: number[] = []
  for (let start = openAt; start < closesAt; start += 15 * 60_000) {
    const end = start + duration
    if (start <= now || end > closesAt) continue
    if (availablePost(snapshot, washId, start, durationOf(selected))) slots.push(start)
  }
  return slots
}

export function timeText(timestamp: number) {
  return new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', hour: '2-digit', minute: '2-digit' }).format(timestamp)
}

export function dayLabel(day: string, index: number) {
  if (index === 0) return 'Сегодня'
  if (index === 1) return 'Завтра'
  return new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', weekday: 'short' }).format(slotAt(day, 12)).replace('.', '')
}
