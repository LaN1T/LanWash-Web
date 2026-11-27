// Свободное время записи — те же правила, что на сервере (domain/booking.go) и в Android (BookingAvailability):
// слоты каждые 15 минут с 8:00, услуги должны закончиться до 22:00, пост — первый свободный из всех постов мойки.
// Сервер принимает только такие слоты, поэтому другое время экран не предлагает.
import type { AppSnapshot, Service, Wash } from '../api/types'
import { atTime } from './time'

export const FIRST_SLOT_HOUR = 8
export const CLOSING_HOUR = 22

export function availablePost(snapshot: AppSnapshot, wash: Wash, startAt: number, durationMinutes: number) {
  const endAt = startAt + durationMinutes * 60_000
  for (let post = 1; post <= wash.posts; post++) {
    const busy = snapshot.appointments.some((booking) => booking.washId === wash.id && booking.post === post && booking.status !== 'CANCELLED' &&
      startAt < booking.startAt + booking.durationMinutes * 60_000 && booking.startAt < endAt)
    if (!busy) return post
  }
  return 0
}

/** Ровно одна основная услуга, все включены и принадлежат мойке. */
export function selectServices(services: Service[], washId: string, serviceIds: string[]) {
  const unique = new Set(serviceIds)
  const selected = services.filter((service) => unique.has(service.id) && service.washId === washId && service.enabled)
  const valid = selected.filter((service) => !service.extra).length === 1 && selected.length === unique.size
  return { selected, valid }
}

export function durationOf(services: Pick<Service, 'durationMinutes'>[]) {
  return services.reduce((sum, service) => sum + service.durationMinutes, 0)
}

/** Начала свободных слотов в день `day` (`ГГГГ-ММ-ДД` по Москве). */
export function availableSlots(snapshot: AppSnapshot, washId: string, day: string, serviceIds: string[], now = Date.now()) {
  const wash = snapshot.washes.find((item) => item.id === washId)
  if (!wash || wash.published === false || !wash.open) return []
  const { selected, valid } = selectServices(snapshot.services, washId, serviceIds)
  if (!valid) return []
  const duration = durationOf(selected)
  const closesAt = atTime(day, CLOSING_HOUR)
  const slots: number[] = []
  for (let quarter = 0; quarter < (CLOSING_HOUR - FIRST_SLOT_HOUR) * 4; quarter++) {
    const start = atTime(day, FIRST_SLOT_HOUR + Math.floor(quarter / 4), (quarter % 4) * 15)
    if (start > now && start + duration * 60_000 <= closesAt && availablePost(snapshot, wash, start, duration) !== 0) slots.push(start)
  }
  return slots
}
