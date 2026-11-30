import { useState } from 'react'
import { api } from '../../api/client'
import type { Appointment, Car, ScheduleResponse, User } from '../../api/types'
import { Button, Dialog, ErrorMessage, Field } from '../../components/ui'
import { atTime, clockTime, dayMonthTime } from '../../domain/time'
import { isNoShow } from '../../domain/scheduleStatus'
import { useNow } from '../../hooks/useNow'
import { duration, formatPhone, money } from '../../utils/format'

type Props = {
  schedule: ScheduleResponse
  day: string
  appointment?: Appointment
  onClose: () => void
  onSaved: () => Promise<void>
}

export default function AppointmentDialog({ schedule, day, appointment, onClose, onSaved }: Props) {
  const now = useNow()
  const initialStart = appointment?.startAt ?? Math.min(Math.max(atTime(day, 9), Math.ceil((now + 15 * 60_000) / 900_000) * 900_000), atTime(day, 21, 45))
  const existingUser = appointment ? schedule.users.find((user) => user.id === appointment.userId) ?? null : null
  const [client, setClient] = useState<User | null>(existingUser)
  const [phone, setPhone] = useState(existingUser?.phone ?? '')
  const [cars, setCars] = useState<Car[]>(appointment ? schedule.cars.filter((car) => car.userId === appointment.userId) : [])
  const [carId, setCarId] = useState(appointment?.carId ?? '')
  const [serviceIds, setServiceIds] = useState<string[]>(appointment?.serviceIds ?? schedule.services.filter((service) => !service.extra && service.enabled).slice(0, 1).map((service) => service.id))
  const [hour, setHour] = useState(Number(clockTime(initialStart).slice(0, 2)))
  const [minute, setMinute] = useState(Number(clockTime(initialStart).slice(3, 5)))
  const [post, setPost] = useState(appointment?.post ?? 1)
  const [loading, setLoading] = useState(false)
  const [lookupLoading, setLookupLoading] = useState(false)
  const [error, setError] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const startAt = atTime(day, hour, minute)
  const selectedServices = schedule.services.filter((service) => serviceIds.includes(service.id))
  const total = selectedServices.reduce((sum, service) => sum + service.price, 0)
  const durationMinutes = selectedServices.reduce((sum, service) => sum + service.durationMinutes, 0)
  const mainServices = schedule.services.filter((service) => !service.extra && service.enabled)
  const extraServices = schedule.services.filter((service) => service.extra && service.enabled)

  async function lookup() {
    setLookupLoading(true)
    setError('')
    try {
      const result = await api.scheduleClient(schedule.wash.id, phone)
      if (!result.user) {
        setClient(null)
        setCars([])
        setCarId('')
        setError('Клиент с таким номером не зарегистрирован. Попросите его сначала создать аккаунт и добавить автомобиль.')
        return
      }
      setClient(result.user)
      setCars(result.cars)
      setCarId(result.cars.find((car) => car.isDefault)?.id ?? result.cars[0]?.id ?? '')
      if (result.cars.length === 0) setError('У клиента нет автомобиля. Попросите добавить его в приложении.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось найти клиента')
    } finally {
      setLookupLoading(false)
    }
  }

  function toggleService(serviceId: string, extra: boolean) {
    if (extra) {
      setServiceIds((current) => current.includes(serviceId) ? current.filter((id) => id !== serviceId) : [...current, serviceId])
    } else {
      setServiceIds((current) => [serviceId, ...current.filter((id) => schedule.services.find((service) => service.id === id)?.extra)])
    }
  }

  async function submit() {
    setLoading(true)
    setError('')
    try {
      if (appointment) await api.rescheduleAppointment(appointment.id, startAt, post)
      else if (client) await api.createManagedAppointment(schedule.wash.id, { clientId: client.id, carId, serviceIds, startAt, post })
      await onSaved()
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось сохранить запись')
    } finally {
      setLoading(false)
    }
  }

  async function cancel() {
    if (!appointment) return
    setLoading(true)
    setError('')
    try {
      await api.cancelAppointment(appointment.id)
      await onSaved()
      onClose()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось отменить запись')
    } finally {
      setLoading(false)
    }
  }

  const ready = appointment ? true : Boolean(client && carId && serviceIds.length > 0 && durationMinutes > 0)
  return (
    <Dialog wide title={appointment ? 'Запись на мойку' : 'Новая запись'} description={appointment ? dayMonthTime(appointment.startAt) : 'Для зарегистрированного клиента и его автомобиля'} onClose={onClose} locked={loading}>
      <div className="dialog-body appointment-form">
        {appointment && client && (
          <div className="appointment-client-summary"><strong>{client.name}</strong><span>{formatPhone(client.phone)} · {appointment.carTitle} {appointment.carPlate}</span></div>
        )}
        {appointment && isNoShow(appointment) && <div className="appointment-no-show"><strong>Отменена: неявка</strong><span>Клиент не приехал в течение 20 минут после начала записи.</span></div>}
        {!appointment && (
          <>
            <div className="client-lookup-row">
              <Field label="Телефон клиента" name="clientPhone" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+7 900 000-00-00" autoComplete="off" />
              <Button variant="secondary" loading={lookupLoading} onClick={() => void lookup()}>Найти</Button>
            </div>
            {client && <div className="appointment-client-summary"><strong>{client.name}</strong><span>{formatPhone(client.phone)}</span></div>}
            {client && (
              <label className="field"><span className="field-label">Автомобиль</span><select className="schedule-select" value={carId} onChange={(event) => setCarId(event.target.value)}>
                <option value="">Выберите автомобиль</option>
                {cars.map((car) => <option value={car.id} key={car.id}>{car.brand} {car.model} · {car.plate} {car.region}</option>)}
              </select></label>
            )}
          </>
        )}

        <div className="schedule-form-grid">
          <label className="field"><span className="field-label">Часы</span><select className="schedule-select" value={hour} onChange={(event) => setHour(Number(event.target.value))}>
            {Array.from({ length: 14 }, (_, index) => 8 + index).map((value) => <option key={value} value={value}>{String(value).padStart(2, '0')}</option>)}
          </select></label>
          <label className="field"><span className="field-label">Минуты</span><select className="schedule-select" value={minute} onChange={(event) => setMinute(Number(event.target.value))}>
            {[0, 15, 30, 45].map((value) => <option key={value} value={value}>{String(value).padStart(2, '0')}</option>)}
          </select></label>
          <label className="field"><span className="field-label">Пост</span><select className="schedule-select" value={post} onChange={(event) => setPost(Number(event.target.value))}>
            {Array.from({ length: schedule.wash.posts }, (_, index) => index + 1).map((value) => <option key={value} value={value}>Пост {value}</option>)}
          </select></label>
        </div>

        {!appointment && (
          <div className="appointment-services">
            <span className="field-label">Основная услуга</span>
            {mainServices.map((service) => <label className="schedule-check" key={service.id}><input type="radio" name="mainService" checked={serviceIds.includes(service.id)} onChange={() => toggleService(service.id, false)} />{service.name} · {money(service.price)}</label>)}
            {extraServices.length > 0 && <span className="field-label">Дополнительно</span>}
            {extraServices.map((service) => <label className="schedule-check" key={service.id}><input type="checkbox" checked={serviceIds.includes(service.id)} onChange={() => toggleService(service.id, true)} />{service.name} · {money(service.price)}</label>)}
          </div>
        )}
        {!appointment && selectedServices.length > 0 && <p className="appointment-total">{duration(durationMinutes)} · {money(total)}</p>}
        {appointment && <p className="appointment-total">{duration(appointment.durationMinutes)} · {money(appointment.total)} · пост {appointment.post}</p>}
        {startAt + durationMinutes * 60_000 > atTime(day, 22) && <p className="field-error-text">Услуги не помещаются до закрытия в 22:00.</p>}
        <ErrorMessage>{error}</ErrorMessage>
        {confirmCancel ? (
          <div className="cancel-booking-confirm"><p>Запись будет отменена, пост освободится. Клиент увидит отмену в приложении.</p><Button variant="danger" loading={loading} onClick={() => void cancel()}>Подтвердить отмену</Button><Button variant="ghost" onClick={() => setConfirmCancel(false)}>Назад</Button></div>
        ) : (
          <div className="dialog-actions appointment-dialog-actions">
            {appointment?.status === 'EXPECTED' && <Button variant="danger" disabled={loading} onClick={() => setConfirmCancel(true)}>Отменить запись</Button>}
            {(!appointment || appointment.status === 'EXPECTED') && <Button loading={loading} disabled={!ready || startAt + durationMinutes * 60_000 > atTime(day, 22)} onClick={() => void submit()}>{appointment ? 'Перенести запись' : 'Создать запись'}</Button>}
            {appointment && appointment.status !== 'EXPECTED' && <span className="muted">Изменять можно только ожидающие записи.</span>}
          </div>
        )}
      </div>
    </Dialog>
  )
}
