import type { Appointment } from '../api/types'

export function postAvailable(appointments: Appointment[], post: number, startAt: number, durationMinutes: number, excludeId?: string) {
  const endAt = startAt + durationMinutes * 60_000
  return !appointments.some((item) => item.id !== excludeId && item.post === post && item.status !== 'CANCELLED' &&
    startAt < item.startAt + item.durationMinutes * 60_000 && item.startAt < endAt)
}

export function suggestPost(appointments: Appointment[], posts: number, startAt: number, durationMinutes: number, excludeId?: string) {
  for (let post = 1; post <= posts; post++) {
    if (postAvailable(appointments, post, startAt, durationMinutes, excludeId)) return post
  }
  return null
}
