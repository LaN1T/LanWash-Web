import { atTime, dayKey } from './time'

export function scheduleWashDayPath(washId: string, day: string, staff = false) {
  const params = new URLSearchParams()
  if (staff) params.set('section', 'staff')
  params.set('wash', washId)
  params.set('day', day)
  return `/owner/schedule?${params.toString()}`
}

function validDay(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const timestamp = atTime(value, 12)
  return Number.isFinite(timestamp) && dayKey(timestamp) === value
}

export function scheduleWashDaySelection(params: URLSearchParams, allowedWashIds: string[], fallbackWashId: string | null, today: string) {
  const requestedWash = params.get('wash')
  const fallback = fallbackWashId && allowedWashIds.includes(fallbackWashId) ? fallbackWashId : allowedWashIds[0] ?? ''
  const requestedDay = params.get('day')
  return {
    washId: requestedWash && allowedWashIds.includes(requestedWash) ? requestedWash : fallback,
    day: validDay(requestedDay) ? requestedDay : today,
  }
}
