import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import type { Appointment, ScheduleResponse } from '../../api/types'
import { appointmentStatusTitle } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import ArrowForward from '../../components/icons/ArrowForward'
import ArrowLeft from '../../components/icons/ArrowLeft'
import CalendarDays from '../../components/icons/CalendarDays'
import Plus from '../../components/icons/Plus'
import Storefront from '../../components/icons/Storefront'
import Select from '../../components/Select'
import { Button, EmptyState, ErrorMessage, PageLoading } from '../../components/ui'
import { atTime, clockTime, DAY_MILLIS, dayKey, plural, relativeDay, startOfDay } from '../../domain/time'
import { scheduleWashDaySelection } from '../../domain/scheduleNavigation'
import { useNow } from '../../hooks/useNow'
import AppointmentDialog from './AppointmentDialog'
import { bookingLayout } from './bookingLayout'
import ScheduleList from './ScheduleList'
import StaffSchedule from './StaffSchedule'
import '../../styles/schedule.css'

const HOUR_HEIGHT = 64
const START_HOUR = 8
const END_HOUR = 22
const weekdayFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', weekday: 'short' })
const shortDateFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: '2-digit', month: '2-digit' })
const periodText = (start: number) => `${shortDateFormat.format(start)}–${shortDateFormat.format(start + 13 * DAY_MILLIS)}`

export default function SchedulePage() {
  const { currentUser, snapshot, refresh } = useSession()
  const now = useNow()
  const today = dayKey(now)
  const [searchParams, setSearchParams] = useSearchParams()
  const washes = snapshot.washes.filter((wash) => currentUser.role !== 'EMPLOYEE' || wash.id === currentUser.washId)
  const washKey = washes.map((wash) => wash.id).join('|')
  const selection = scheduleWashDaySelection(searchParams, washes.map((wash) => wash.id), currentUser.washId, today)
  const [washId, setWashId] = useState(selection.washId)
  const [anchor, setAnchor] = useState(startOfDay(atTime(selection.day, 12)))
  const days = Array.from({ length: 14 }, (_, index) => dayKey(anchor + index * DAY_MILLIS + 3 * 60 * 60_000))
  const [selectedDay, setSelectedDay] = useState(selection.day)
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null)
  const [creating, setCreating] = useState(false)
  const [showCancelled, setShowCancelled] = useState(true)
  const section = searchParams.get('section') === 'staff' ? 'staff' : 'clients'
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => window.innerWidth < 700 ? 'list' : 'grid')
  const daysRef = useRef<HTMLDivElement>(null)
  const boardRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const next = scheduleWashDaySelection(searchParams, washes.map((wash) => wash.id), currentUser.washId, today)
    if (next.washId !== washId) setWashId(next.washId)
    if (searchParams.has('day') && next.day !== selectedDay) {
      setSelectedDay(next.day)
      setAnchor(startOfDay(atTime(next.day, 12)))
    }
  }, [searchParams, washKey, currentUser.washId, today])

  useEffect(() => {
    if (!washId) return
    setSearchParams((current) => {
      if (current.get('wash') === washId && current.get('day') === selectedDay) return current
      const params = new URLSearchParams(current)
      params.set('wash', washId)
      params.set('day', selectedDay)
      return params
    }, { replace: true })
  }, [washId, selectedDay, setSearchParams])

  const from = days[0]
  const to = days[days.length - 1]
  const load = useCallback(async () => {
    if (!washId || section === 'staff') {
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      setSchedule(await api.schedule(washId, from, to))
    } catch (cause) {
      setSchedule(null)
      setError(cause instanceof Error ? cause.message : 'Не удалось загрузить расписание')
    } finally {
      setLoading(false)
    }
  }, [washId, from, to, section])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    daysRef.current?.querySelector(`[data-day="${selectedDay}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduced ? 'auto' : 'smooth' })
  }, [selectedDay])

  useEffect(() => {
    if (!schedule || loading || !boardRef.current) return
    const appointments = schedule.appointments.filter((appointment) => dayKey(appointment.startAt) === selectedDay && appointment.status !== 'CANCELLED')
    const first = appointments.length ? Math.min(...appointments.map((appointment) => appointment.startAt)) : selectedDay === today ? now : atTime(selectedDay, START_HOUR)
    const target = selectedDay === today ? Math.min(first, now) : first
    const hour = Math.max(0, (target - atTime(selectedDay, START_HOUR)) / 3_600_000)
    boardRef.current.scrollTo({ top: Math.max(0, (hour - 1) * HOUR_HEIGHT), behavior: 'auto' })
  }, [selectedDay, schedule, loading])

  async function saved() {
    await Promise.all([load(), refresh()])
  }

  function changeSection(next: 'clients' | 'staff') {
    setSelectedAppointment(null)
    setCreating(false)
    setSearchParams((current) => {
      const params = new URLSearchParams(current)
      if (next === 'staff') params.set('section', 'staff')
      else params.delete('section')
      return params
    }, { replace: true })
  }

  function shift(daysCount: number) {
    const next = anchor + daysCount * DAY_MILLIS
    setAnchor(next)
    setSelectedDay(dayKey(next + 3 * 60 * 60_000))
  }

  function stepDay(offset: number) {
    const timestamp = atTime(selectedDay, 0) + offset * DAY_MILLIS
    const next = dayKey(timestamp + 3 * 60 * 60_000)
    setSelectedDay(next)
    if (next < from || next > to) setAnchor(startOfDay(timestamp))
  }

  if (washes.length === 0) {
    return <div className="page"><EmptyState icon={<CalendarDays size={30} />} title="Нет моек для расписания">{currentUser.role === 'OWNER' ? 'Сначала добавьте мойку и дождитесь её подключения.' : 'Администратор ещё не назначил мойку вашему аккаунту.'}</EmptyState>{currentUser.role === 'OWNER' && <Link className="button button-primary" to="/owner/apply">Добавить мойку</Link>}</div>
  }

  const dayAppointments = schedule?.appointments.filter((appointment) => dayKey(appointment.startAt) === selectedDay && (showCancelled || appointment.status !== 'CANCELLED')) ?? []
  const activeAppointments = dayAppointments.filter((appointment) => appointment.status !== 'CANCELLED')
  const cancelledAppointments = showCancelled ? dayAppointments.filter((appointment) => appointment.status === 'CANCELLED') : []
  return (
    <div className="page schedule-page">
      <header className="page-header page-header-row">
        <span><h1>{section === 'clients' ? 'Расписание' : 'График команды'}</h1><p>{section === 'clients' ? 'Записи клиентов и загрузка постов' : 'Кто и когда работает на этой неделе'}</p></span>
        {section === 'clients' && <Button variant="secondary" className="schedule-create-button" onClick={() => setCreating(true)} disabled={!schedule}><Plus size={19} />Записать клиента</Button>}
      </header>

      <div className="schedule-navigation">
        <div className="schedule-section-tabs" role="tablist" aria-label="Раздел расписания">
          <button type="button" role="tab" aria-selected={section === 'clients'} className={section === 'clients' ? 'active' : ''} onClick={() => changeSection('clients')}>Расписание</button>
          <button type="button" role="tab" aria-selected={section === 'staff'} className={section === 'staff' ? 'active' : ''} onClick={() => changeSection('staff')}>График</button>
        </div>
        <label className="schedule-wash-select"><span className="schedule-wash-label"><Storefront size={19} /><span>Мойка</span></span><Select aria-label="Мойка" className="schedule-wash-control" value={washId} disabled={currentUser.role === 'EMPLOYEE'} onChange={setWashId} options={washes.map((wash) => ({ value: wash.id, label: wash.name }))} /></label>
      </div>

      {section === 'clients' ? <>
      <div className="schedule-toolbar schedule-client-period">
        <div className="schedule-period">
          <span className="schedule-period-neighbor">{periodText(anchor - 14 * DAY_MILLIS)}</span>
          <button type="button" className="icon-button" aria-label="Предыдущие 14 дней" onClick={() => shift(-14)}><ArrowLeft size={20} /></button>
          <Button variant="ghost" className="schedule-period-current" onClick={() => { setAnchor(startOfDay(now)); setSelectedDay(today) }}>{periodText(anchor)}</Button>
          <button type="button" className="icon-button" aria-label="Следующие 14 дней" onClick={() => shift(14)}><ArrowForward size={20} /></button>
          <span className="schedule-period-neighbor">{periodText(anchor + 14 * DAY_MILLIS)}</span>
        </div>
      </div>

      <div className="schedule-days" role="group" aria-label="Дни расписания" ref={daysRef}>
        {days.map((day) => {
          const timestamp = atTime(day, 12)
          const count = schedule?.appointments.filter((appointment) => dayKey(appointment.startAt) === day).length ?? 0
          return (
            <button type="button" key={day} data-day={day} className={`${selectedDay === day ? 'selected' : ''} ${day === today ? 'today' : ''}`} aria-pressed={selectedDay === day} onClick={() => setSelectedDay(day)}>
              <small>{day === today ? 'Сегодня' : day === dayKey(now + DAY_MILLIS) ? 'Завтра' : weekdayFormat.format(timestamp)}</small><strong>{day.slice(8, 10)}</strong><span>{count} {plural(count, 'запись', 'записи', 'записей')}</span>
            </button>
          )
        })}
      </div>

      <ErrorMessage>{error}</ErrorMessage>
      {loading ? <PageLoading /> : schedule && (
        <>
          <section className="schedule-day-heading">
            <div className="schedule-day-title">
              <button type="button" className="icon-button" aria-label="Предыдущий день" onClick={() => stepDay(-1)}><ArrowLeft size={20} /></button>
              <div><h2>{relativeDay(atTime(selectedDay, 12), now)}</h2><p>{dayAppointments.length} {plural(dayAppointments.length, 'запись', 'записи', 'записей')} · {schedule.wash.posts} {plural(schedule.wash.posts, 'пост', 'поста', 'постов')}</p></div>
              <button type="button" className="icon-button" aria-label="Следующий день" onClick={() => stepDay(1)}><ArrowForward size={20} /></button>
            </div>
            <div className="schedule-view-options">
              <div className="segmented schedule-view-switch" role="group" aria-label="Вид записей">
                <button type="button" className={viewMode === 'grid' ? 'active' : ''} aria-pressed={viewMode === 'grid'} onClick={() => setViewMode('grid')}>Сетка</button>
                <button type="button" className={viewMode === 'list' ? 'active' : ''} aria-pressed={viewMode === 'list'} onClick={() => setViewMode('list')}>Список</button>
              </div>
              <label className={`schedule-cancelled-toggle ${showCancelled ? 'active' : ''}`}><input type="checkbox" checked={showCancelled} onChange={(event) => setShowCancelled(event.target.checked)} /><span>Показать отменённые</span></label>
            </div>
          </section>
          {cancelledAppointments.length > 0 && (
            <section className="schedule-no-shows">
              <h3>Отменённые и неявки</h3>
              <ScheduleList schedule={schedule} appointments={cancelledAppointments} onSelect={setSelectedAppointment} />
            </section>
          )}
          <div className="schedule-workspace">
            {viewMode === 'grid' ? (
            <section className="surface schedule-board" aria-label={`Расписание на ${selectedDay}`} ref={boardRef}>
              <div className="schedule-grid" style={{ minWidth: 72 + schedule.wash.posts * 230, gridTemplateColumns: `72px repeat(${schedule.wash.posts}, minmax(220px, 1fr))` }}>
                <div className="schedule-grid-corner">Время</div>
                {Array.from({ length: schedule.wash.posts }, (_, index) => <div className="schedule-post-heading" key={index}>Пост {index + 1}</div>)}
                <div className="schedule-time-axis">
                  {Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, index) => <span key={index} style={{ top: index * HOUR_HEIGHT - 8 }}>{String(START_HOUR + index).padStart(2, '0')}:00</span>)}
                </div>
                {Array.from({ length: schedule.wash.posts }, (_, index) => index + 1).map((post) => (
                  <div className="schedule-post-track" key={post}>
                    {Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, index) => <i className="schedule-hour-line" key={index} style={{ top: index * HOUR_HEIGHT }} />)}
                    {activeAppointments.filter((appointment) => appointment.post === post).map((appointment) => {
                      const start = Math.max(appointment.startAt, atTime(selectedDay, START_HOUR))
                      const end = Math.min(appointment.startAt + appointment.durationMinutes * 60_000, atTime(selectedDay, END_HOUR))
                      const user = schedule.users.find((item) => item.id === appointment.userId)
                      const layout = bookingLayout((end - start) / 60_000)
                      return (
                        <button type="button" key={appointment.id} className={`schedule-booking ${appointment.status.toLowerCase()} ${layout.compact ? 'compact' : ''}`}
                          style={{ top: (start - atTime(selectedDay, START_HOUR)) / 60_000 / 60 * HOUR_HEIGHT, height: Math.max(30, (end - start) / 60_000 / 60 * HOUR_HEIGHT - 4) }}
                          onClick={() => setSelectedAppointment(appointment)}
                          aria-label={`${appointmentStatusTitle[appointment.status]} ${clockTime(appointment.startAt)}, ${user?.name ?? 'Клиент'}, пост ${post}`}>
                          <strong>{clockTime(appointment.startAt)}–{clockTime(appointment.startAt + appointment.durationMinutes * 60_000)}</strong>
                          <span>{user?.name ?? 'Клиент'}</span>
                          {layout.showCar && <small>{appointment.carTitle} {appointment.carPlate}</small>}
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
              {dayAppointments.length === 0 && <p className="schedule-empty-note">На этот день записей нет. Нажмите «Записать клиента», чтобы добавить запись.</p>}
            </section>
            ) : <ScheduleList schedule={schedule} appointments={activeAppointments} onSelect={setSelectedAppointment} />}
          </div>
        </>
      )}
      </> : <StaffSchedule washId={washId} initialDay={selectedDay} />}
      {section === 'clients' && selectedAppointment && schedule && <AppointmentDialog schedule={schedule} day={dayKey(selectedAppointment.startAt)} appointment={selectedAppointment} onClose={() => setSelectedAppointment(null)} onSaved={saved} />}
      {section === 'clients' && creating && schedule && <AppointmentDialog schedule={schedule} day={selectedDay} onClose={() => setCreating(false)} onSaved={saved} />}
    </div>
  )
}
