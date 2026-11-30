import type { Appointment } from '../api/types'

export function isNoShow(appointment: Appointment) {
  return appointment.status === 'CANCELLED' && appointment.cancelReason === 'NO_SHOW'
}
