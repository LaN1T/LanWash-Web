import { useCallback, useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { AvailabilityStatus, Employee, ScheduleResponse } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import ArrowForward from '../../components/icons/ArrowForward'
import ArrowLeft from '../../components/icons/ArrowLeft'
import CalendarDays from '../../components/icons/CalendarDays'
import { Button, EmptyState, ErrorMessage, Field, PageLoading, useToast } from '../../components/ui'
import { atTime, DAY_MILLIS, dayKey, fullDate, plural } from '../../domain/time'
import { formatShift, startOfWeek, validateShiftMinutes, weekDayKeys } from '../../domain/workSchedule'
import { useNow } from '../../hooks/useNow'

const shortDateFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: '2-digit', month: '2-digit' })
const weekdayFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', weekday: 'short' })
const periodText = (start: number) => `${shortDateFormat.format(start)}–${shortDateFormat.format(start + 6 * DAY_MILLIS)}`

function inputTime(minutes: number | null, fallback: string) {
  if (minutes === null) return fallback
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

function minutes(value: string) {
  const [hours, rest] = value.split(':').map(Number)
  return hours * 60 + rest
}

export default function StaffSchedule({ washId, initialDay }: { washId: string; initialDay?: string }) {
  const { currentUser } = useSession()
  const toast = useToast()
  const now = useNow()
  const today = dayKey(now)
  const [anchor, setAnchor] = useState(startOfWeek(initialDay ? atTime(initialDay, 12) : now))
  const days = weekDayKeys(anchor)
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<{ employeeId: string; day: string } | null>(null)
  const [status, setStatus] = useState<AvailabilityStatus>('AVAILABLE')
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('18:00')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const from = days[0]
  const to = days[6]
  const load = useCallback(async () => {
    if (!washId) return
    setLoading(true)
    setError('')
    try {
      setSchedule(await api.schedule(washId, from, to))
    } catch (cause) {
      setSchedule(null)
      setError(cause instanceof Error ? cause.message : 'Не удалось загрузить график команды')
    } finally {
      setLoading(false)
    }
  }, [washId, from, to])

  useEffect(() => { void load() }, [load])
  useEffect(() => { setSelected(null) }, [washId])

  function shiftWeeks(offset: number) {
    setAnchor((current) => current + offset * 7 * DAY_MILLIS)
    setSelected(null)
    setSaveError('')
  }

  function selectDay(employee: Employee, day: string) {
    const current = schedule?.availability.find((item) => item.employeeId === employee.id && item.day === atTime(day, 0))
    setSelected({ employeeId: employee.id, day })
    setStatus(current?.status ?? 'AVAILABLE')
    setStart(inputTime(current?.startMinute ?? null, '09:00'))
    setEnd(inputTime(current?.endMinute ?? null, '18:00'))
    setNote(current?.note ?? '')
    setSaveError('')
  }

  const selectedEmployee = schedule?.employees.find((employee) => employee.id === selected?.employeeId)
  const selectedCurrent = schedule?.availability.find((item) => item.employeeId === selected?.employeeId && item.day === atTime(selected?.day ?? from, 0))
  const shiftCount = schedule?.availability.filter((item) => item.status === 'AVAILABLE').length ?? 0

  async function save() {
    if (!selected) return
    const startMinute = status === 'AVAILABLE' ? minutes(start) : null
    const endMinute = status === 'AVAILABLE' ? minutes(end) : null
    const validation = status === 'AVAILABLE' ? validateShiftMinutes(startMinute ?? 0, endMinute ?? 0) : ''
    if (validation) {
      setSaveError(validation)
      return
    }
    setSaving(true)
    setSaveError('')
    try {
      await api.setAvailability(selected.employeeId, selected.day, status, note, startMinute, endMinute)
      await load()
      toast(status === 'AVAILABLE' ? 'Смена сохранена' : 'Выходной сохранён')
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Не удалось сохранить смену')
    } finally {
      setSaving(false)
    }
  }

  async function reset() {
    if (!selected) return
    setSaving(true)
    setSaveError('')
    try {
      await api.deleteAvailability(selected.employeeId, selected.day)
      setStatus('AVAILABLE')
      setStart('09:00')
      setEnd('18:00')
      setNote('')
      await load()
      toast('Настройка дня сброшена')
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : 'Не удалось сбросить настройку')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="staff-schedule" aria-label="Недельный график команды">
      <div className="schedule-toolbar staff-schedule-toolbar">
        <div className="staff-schedule-summary"><strong>{schedule?.employees.length ?? 0} {plural(schedule?.employees.length ?? 0, 'сотрудник', 'сотрудника', 'сотрудников')}</strong><span>{shiftCount} {plural(shiftCount, 'смена', 'смены', 'смен')} на неделю</span></div>
        <div className="schedule-period">
          <span className="schedule-period-neighbor">{periodText(anchor - 7 * DAY_MILLIS)}</span>
          <button type="button" className="icon-button" aria-label="Предыдущая неделя" onClick={() => shiftWeeks(-1)}><ArrowLeft size={20} /></button>
          <Button variant="ghost" className="schedule-period-current" onClick={() => { setAnchor(startOfWeek(now)); setSelected(null) }}>{periodText(anchor)}</Button>
          <button type="button" className="icon-button" aria-label="Следующая неделя" onClick={() => shiftWeeks(1)}><ArrowForward size={20} /></button>
          <span className="schedule-period-neighbor">{periodText(anchor + 7 * DAY_MILLIS)}</span>
        </div>
      </div>

      <ErrorMessage>{error}</ErrorMessage>
      {loading ? <PageLoading /> : schedule && schedule.employees.length === 0 ? (
        <div className="surface"><EmptyState icon={<CalendarDays size={30} />} title="В команде пока никого нет">Добавьте сотрудников в карточке мойки, чтобы составить недельный график.</EmptyState></div>
      ) : schedule && (
        <>
          <div className="surface staff-week-scroll">
            <div className="staff-week" role="grid" aria-label={`График команды на ${periodText(anchor)}`}>
              <div className="staff-week-row" role="row">
                <div className="staff-week-corner" role="columnheader">Сотрудник</div>
                {days.map((day) => <div className={`staff-week-day ${day === today ? 'today' : ''}`} role="columnheader" key={day}><span>{weekdayFormat.format(atTime(day, 12))}</span><strong>{day.slice(8, 10)}.{day.slice(5, 7)}</strong></div>)}
              </div>
              {schedule.employees.map((employee) => {
                const canEdit = currentUser.role !== 'EMPLOYEE' || employee.userId === currentUser.id
                return <div className="staff-week-row" role="row" key={employee.id}>
                  <div className="staff-week-person" role="rowheader"><strong>{employee.name}</strong><span>{employee.position}</span>{currentUser.role === 'EMPLOYEE' && canEdit && <small>Ваш график</small>}</div>
                  {days.map((day) => {
                    const current = schedule.availability.find((item) => item.employeeId === employee.id && item.day === atTime(day, 0))
                    const isSelected = selected?.employeeId === employee.id && selected.day === day
                    const tone = current?.status === 'AVAILABLE' ? 'working' : current?.status === 'UNAVAILABLE' ? 'off' : 'unset'
                    return <button type="button" role="gridcell" key={day} disabled={!canEdit} className={`staff-shift-cell ${tone} ${isSelected ? 'selected' : ''} ${day === today ? 'today' : ''}`}
                      aria-label={`${employee.name}, ${fullDate(atTime(day, 12))}: ${formatShift(current)}${canEdit ? '. Изменить' : ''}`} aria-pressed={isSelected}
                      title={current?.note || formatShift(current)} onClick={() => selectDay(employee, day)}>
                      <span>{formatShift(current)}</span>{current?.note && <small>{current.note}</small>}
                    </button>
                  })}
                </div>
              })}
            </div>
          </div>

          {selected && selectedEmployee && (
            <section className="surface staff-shift-editor" aria-label="Настройка смены">
              <div className="staff-shift-editor-heading"><div><h2>{selectedEmployee.name}</h2><p>{fullDate(atTime(selected.day, 12))}</p></div><Button variant="ghost" onClick={() => setSelected(null)}>Закрыть</Button></div>
              <div className="segmented staff-shift-status" role="group" aria-label="Статус дня">
                <button type="button" className={status === 'AVAILABLE' ? 'active' : ''} aria-pressed={status === 'AVAILABLE'} onClick={() => setStatus('AVAILABLE')}>Работает</button>
                <button type="button" className={status === 'UNAVAILABLE' ? 'active' : ''} aria-pressed={status === 'UNAVAILABLE'} onClick={() => setStatus('UNAVAILABLE')}>Выходной</button>
              </div>
              {status === 'AVAILABLE' && <div className="staff-shift-times"><Field label="Начало смены" type="time" step={900} value={start} onChange={(event) => setStart(event.target.value)} /><Field label="Конец смены" type="time" step={900} value={end} onChange={(event) => setEnd(event.target.value)} /></div>}
              <Field label="Комментарий" value={note} maxLength={200} onChange={(event) => setNote(event.target.value)} placeholder="Например, обед с 13:00 до 14:00" />
              <ErrorMessage>{saveError}</ErrorMessage>
              <div className="staff-shift-actions"><Button loading={saving} onClick={() => void save()}>Сохранить день</Button>{selectedCurrent && <Button variant="ghost" disabled={saving} onClick={() => void reset()}>Сбросить настройку</Button>}</div>
            </section>
          )}
        </>
      )}
    </section>
  )
}
