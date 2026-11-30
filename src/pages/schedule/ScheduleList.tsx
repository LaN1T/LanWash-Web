import type { Appointment, ScheduleResponse } from '../../api/types'
import { appointmentStatusTitle } from '../../api/types'
import { StatusPill } from '../../components/ui'
import { clockTime, dayMonthTime } from '../../domain/time'
import { isNoShow } from '../../domain/scheduleStatus'
import { duration, money } from '../../utils/format'

export default function ScheduleList({ schedule, appointments, onSelect }: { schedule: ScheduleResponse; appointments: Appointment[]; onSelect: (appointment: Appointment) => void }) {
  if (appointments.length === 0) return <div className="surface note-block">На этот день записей нет.</div>
  const sorted = [...appointments].sort((a, b) => a.startAt - b.startAt)
  return (
    <div className="surface schedule-appointments-list">
      {sorted.map((appointment) => {
        const user = schedule.users.find((item) => item.id === appointment.userId)
        return (
          <button type="button" className={`schedule-list-row ${appointment.status.toLowerCase()}`} key={appointment.id} onClick={() => onSelect(appointment)}>
            <span className="schedule-list-time"><strong>{clockTime(appointment.startAt)}</strong><small>{duration(appointment.durationMinutes)}</small></span>
            <span className="schedule-list-main">
              <span className="schedule-list-title"><strong>{user?.name ?? 'Клиент'}</strong><StatusPill tone={isNoShow(appointment) ? 'error' : appointment.status === 'COMPLETED' ? 'success' : appointment.status === 'EXPECTED' ? 'warning' : 'neutral'}>{isNoShow(appointment) ? 'Неявка' : appointmentStatusTitle[appointment.status]}</StatusPill></span>
              <small>{appointment.carTitle} {appointment.carPlate} · пост {appointment.post}</small>
              <small>{appointment.serviceQuotes.map((service) => service.name).join(', ') || 'Услуги мойки'} · {dayMonthTime(appointment.startAt)}</small>
            </span>
            <b>{money(appointment.total)}</b>
          </button>
        )
      })}
    </div>
  )
}
