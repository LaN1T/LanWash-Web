import { useState } from 'react'
import { api } from '../../api/client'
import type { Appointment, Car, ManagedClientResponse, ScheduleResponse, User } from '../../api/types'
import { Button, Dialog, ErrorMessage, Field } from '../../components/ui'
import Select from '../../components/Select'
import PhoneField from '../../components/PhoneField'
import CheckCircle from '../../components/icons/CheckCircle'
import { atTime, clockTime, dayMonthTime } from '../../domain/time'
import { isNoShow } from '../../domain/scheduleStatus'
import { isValidPhone, normalizePhone } from '../../domain/validation'
import { postAvailable, suggestPost } from '../../domain/postAssignment'
import { phoneDigits } from '../../utils/phone'
import { isValidPlate, normalizePlate, validRegionCodes } from '../../utils/cars'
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
  const [phone, setPhone] = useState(phoneDigits(existingUser?.phone ?? ''))
  const [cars, setCars] = useState<Car[]>(appointment ? schedule.cars.filter((car) => car.userId === appointment.userId) : [])
  const [carId, setCarId] = useState(appointment?.carId ?? '')
  const [serviceIds, setServiceIds] = useState<string[]>(appointment?.serviceIds ?? schedule.services.filter((service) => !service.extra && service.enabled).slice(0, 1).map((service) => service.id))
  const [hour, setHour] = useState(Number(clockTime(initialStart).slice(0, 2)))
  const [minute, setMinute] = useState(Number(clockTime(initialStart).slice(3, 5)))
  const [post, setPost] = useState(appointment?.post ?? 1)
  const [postMode, setPostMode] = useState<'auto' | 'manual'>(appointment ? 'manual' : 'auto')
  const [newClient, setNewClient] = useState(false)
  const [clientName, setClientName] = useState('')
  const [carBrand, setCarBrand] = useState('')
  const [carModel, setCarModel] = useState('')
  const [carPlate, setCarPlate] = useState('')
  const [carRegion, setCarRegion] = useState('')
  const [pendingClient, setPendingClient] = useState<ManagedClientResponse | null>(null)
  const [createdClient, setCreatedClient] = useState<ManagedClientResponse | null>(null)
  const [createdPost, setCreatedPost] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)
  const [lookupLoading, setLookupLoading] = useState(false)
  const [error, setError] = useState('')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const startAt = atTime(day, hour, minute)
  const selectedServices = schedule.services.filter((service) => serviceIds.includes(service.id))
  const total = selectedServices.reduce((sum, service) => sum + service.price, 0)
  const durationMinutes = selectedServices.reduce((sum, service) => sum + service.durationMinutes, 0)
  const bookingDuration = appointment?.durationMinutes ?? durationMinutes
  const suggestedPost = suggestPost(schedule.appointments, schedule.wash.posts, startAt, bookingDuration, appointment?.id)
  const postIsAvailable = postMode === 'auto' ? suggestedPost !== null : postAvailable(schedule.appointments, post, startAt, bookingDuration, appointment?.id)
  const newClientReady = clientName.trim().length >= 2 && carBrand.trim().length >= 2 && carModel.trim().length >= 2 && isValidPlate(carPlate) && validRegionCodes.has(carRegion)
  const mainServices = schedule.services.filter((service) => !service.extra && service.enabled)
  const extraServices = schedule.services.filter((service) => service.extra && service.enabled)

  function changePhone(value: string) {
    setPhone(value)
    setClient(null)
    setCars([])
    setCarId('')
    setNewClient(false)
    setPendingClient(null)
    setError('')
  }

  async function lookup() {
    if (!isValidPhone(phone)) {
      setError('Введите номер телефона полностью')
      return
    }
    setLookupLoading(true)
    setError('')
    try {
      const result = await api.scheduleClient(schedule.wash.id, normalizePhone(phone))
      setPendingClient(null)
      if (!result.user) {
        setClient(null)
        setCars([])
        setCarId('')
        setNewClient(true)
        return
      }
      setNewClient(false)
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
    if (!ready) {
      setError('Заполните данные клиента, автомобиля, услуги и выберите свободное время')
      return
    }
    setLoading(true)
    setError('')
    try {
      let created: ManagedClientResponse | null = null
      let clientId = client?.id ?? ''
      let selectedCarId = carId
      if (newClient) {
        created = await api.createManagedClient(schedule.wash.id, {
          name: clientName.trim(), phone: normalizePhone(phone), brand: carBrand.trim(), model: carModel.trim(),
          plate: normalizePlate(carPlate), region: carRegion,
        })
        clientId = created.user.id
        selectedCarId = created.cars[0]?.id ?? ''
        setPendingClient(created)
        setClient(created.user)
        setCars(created.cars)
        setCarId(selectedCarId)
        setNewClient(false)
      }
      const saved = appointment
        ? await api.rescheduleAppointment(appointment.id, startAt, postMode === 'auto' ? 0 : post)
        : await api.createManagedAppointment(schedule.wash.id, { clientId, carId: selectedCarId, serviceIds, startAt, post: postMode === 'auto' ? 0 : post })
      await onSaved()
      const account = created ?? pendingClient
      if (account) {
        setCreatedClient(account)
        setCreatedPost(saved.post)
      } else onClose()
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

  const ready = (appointment ? true : Boolean((client || newClient) && (carId || (newClient && newClientReady)) && serviceIds.length > 0 && durationMinutes > 0)) && postIsAvailable

  if (createdClient) {
    return (
      <Dialog title="Запись создана" description="Гостевая запись сохранена в расписании" onClose={onClose}>
        <div className="new-client-success">
          <CheckCircle size={34} />
          <strong>{createdClient.user.name}</strong>
          <div className="new-client-booking">
            <span><small>Дата и время</small><strong>{dayMonthTime(startAt)}</strong></span>
            <span><small>Пост</small><strong>{createdPost ?? '—'}</strong></span>
            <span><small>Телефон</small><strong>{formatPhone(createdClient.user.phone)}</strong></span>
            <span><small>Автомобиль</small><strong>{createdClient.cars[0] ? `${createdClient.cars[0].brand} ${createdClient.cars[0].model} · ${createdClient.cars[0].plate}` : '—'}</strong></span>
            <span><small>Услуги</small><strong>{selectedServices.map((service) => service.name).join(', ')}</strong></span>
            <span><small>Сумма</small><strong>{money(total)}</strong></span>
          </div>
          <Button onClick={onClose}>Готово</Button>
        </div>
      </Dialog>
    )
  }

  return (
    <Dialog wide title={appointment ? 'Запись на мойку' : 'Новая запись'} description={appointment ? dayMonthTime(appointment.startAt) : 'Найдите клиента по телефону или добавьте нового'} onClose={onClose} locked={loading}>
      <div className="dialog-body appointment-form">
        {appointment && client && (
          <div className="appointment-client-summary"><strong>{client.name}</strong><span>{formatPhone(client.phone)} · {appointment.carTitle} {appointment.carPlate}</span></div>
        )}
        {appointment && isNoShow(appointment) && <div className="appointment-no-show"><strong>Отменена: неявка</strong><span>Клиент не приехал в течение 20 минут после начала записи.</span></div>}
        {!appointment && (
          <>
            <div className="client-lookup-row">
              <PhoneField label="Телефон клиента" name="clientPhone" value={phone} onChange={changePhone} autoComplete="off" disabled={lookupLoading || loading} eagerPrefix />
              <Button variant="secondary" loading={lookupLoading} onClick={() => void lookup()}>Найти</Button>
            </div>
            {client && <div className="appointment-client-summary"><strong>{client.name}</strong><span>{formatPhone(client.phone)}</span></div>}
            {newClient && (
              <section className="appointment-new-client">
                <strong>Новый клиент</strong>
                <p>Аккаунт с этим номером не найден. Укажите имя и данные автомобиля — будет создана гостевая запись без аккаунта и пароля.</p>
                <Field label="Имя и фамилия" name="clientName" value={clientName} onChange={(event) => setClientName(event.target.value.slice(0, 60))} autoComplete="off" placeholder="Например, Анна Смирнова" />
                <div className="appointment-car-grid">
                  <Field label="Марка" name="carBrand" value={carBrand} onChange={(event) => setCarBrand(event.target.value.slice(0, 50))} autoComplete="off" placeholder="Kia" />
                  <Field label="Модель" name="carModel" value={carModel} onChange={(event) => setCarModel(event.target.value.slice(0, 50))} autoComplete="off" placeholder="Rio" />
                  <Field label="Госномер" name="carPlate" value={carPlate} onChange={(event) => setCarPlate(normalizePlate(event.target.value).slice(0, 7))} autoComplete="off" placeholder="А000АА" />
                  <Field label="Регион" name="carRegion" value={carRegion} onChange={(event) => setCarRegion(event.target.value.replace(/\D/g, '').slice(0, 3))} inputMode="numeric" autoComplete="off" placeholder="77" />
                </div>
              </section>
            )}
            {client && (
              <label className="field"><span className="field-label">Автомобиль</span><Select aria-label="Автомобиль" className="schedule-select" value={carId} onChange={setCarId} options={[{ value: '', label: 'Выберите автомобиль', disabled: true }, ...cars.map((car) => ({ value: car.id, label: `${car.brand} ${car.model} · ${car.plate} ${car.region}` }))]} /></label>
            )}
          </>
        )}

        <div className="schedule-form-grid">
          <label className="field"><span className="field-label">Часы</span><Select aria-label="Часы" className="schedule-select" value={hour} onChange={(value) => setHour(Number(value))} options={Array.from({ length: 14 }, (_, index) => 8 + index).map((value) => ({ value, label: String(value).padStart(2, '0') }))} /></label>
          <label className="field"><span className="field-label">Минуты</span><Select aria-label="Минуты" className="schedule-select" value={minute} onChange={(value) => setMinute(Number(value))} options={[0, 15, 30, 45].map((value) => ({ value, label: String(value).padStart(2, '0') }))} /></label>
          <label className="field"><span className="field-label">Пост</span><Select aria-label="Пост" className="schedule-select" value={postMode === 'auto' ? 'auto' : String(post)} onChange={(value) => { if (value === 'auto') setPostMode('auto'); else { setPostMode('manual'); setPost(Number(value)) } }} options={[
            { value: 'auto', label: suggestedPost ? `Авто · пост ${suggestedPost}` : 'Автоматически · нет свободных', disabled: suggestedPost === null },
            ...Array.from({ length: schedule.wash.posts }, (_, index) => index + 1).map((value) => ({ value: String(value), label: `Пост ${value}${postAvailable(schedule.appointments, value, startAt, bookingDuration, appointment?.id) ? '' : ' · занят'}`, disabled: !postAvailable(schedule.appointments, value, startAt, bookingDuration, appointment?.id) })),
          ]} /></label>
        </div>
        <p className={`appointment-post-hint ${!postIsAvailable ? 'unavailable' : ''}`} aria-live="polite">{postMode === 'auto' ? (suggestedPost ? 'Назначим первый свободный пост на это время' : 'На это время свободных постов нет') : postIsAvailable ? 'Пост свободен в выбранное время' : 'Выберите другое время или автоподбор'}</p>

        {!appointment && (
          <div className="appointment-services">
            <span className="field-label">Основная услуга</span>
            {mainServices.map((service) => <label className="schedule-check" key={service.id}><input type="radio" name="mainService" checked={serviceIds.includes(service.id)} onChange={() => toggleService(service.id, false)} /><span>{service.name}</span><strong>{money(service.price)}</strong></label>)}
            {extraServices.length > 0 && <span className="field-label">Дополнительно</span>}
            {extraServices.map((service) => <label className="schedule-check" key={service.id}><input type="checkbox" checked={serviceIds.includes(service.id)} onChange={() => toggleService(service.id, true)} /><span>{service.name}</span><strong>{money(service.price)}</strong></label>)}
          </div>
        )}
        {!appointment && selectedServices.length > 0 && <p className="appointment-total"><span>{duration(durationMinutes)}</span><strong>{money(total)}</strong></p>}
        {appointment && <p className="appointment-total"><span>{duration(appointment.durationMinutes)} · {postMode === 'auto' ? 'пост автоматически' : `пост ${post}`}</span><strong>{money(appointment.total)}</strong></p>}
        {startAt + bookingDuration * 60_000 > atTime(day, 22) && <p className="field-error-text">Услуги не помещаются до закрытия в 22:00.</p>}
        <ErrorMessage>{error}</ErrorMessage>
        {confirmCancel ? (
          <div className="cancel-booking-confirm"><p>Запись будет отменена, пост освободится. Клиент увидит отмену в приложении.</p><Button variant="danger" loading={loading} onClick={() => void cancel()}>Подтвердить отмену</Button><Button variant="ghost" onClick={() => setConfirmCancel(false)}>Назад</Button></div>
        ) : (
          <div className="dialog-actions appointment-dialog-actions">
            {appointment?.status === 'EXPECTED' && <Button variant="danger" disabled={loading} onClick={() => setConfirmCancel(true)}>Отменить запись</Button>}
            {(!appointment || appointment.status === 'EXPECTED') && <Button loading={loading} disabled={!ready || startAt + bookingDuration * 60_000 > atTime(day, 22)} onClick={() => void submit()}>{appointment ? 'Перенести запись' : 'Создать запись'}</Button>}
            {appointment && appointment.status !== 'EXPECTED' && <span className="muted">Изменять можно только ожидающие записи.</span>}
          </div>
        )}
      </div>
    </Dialog>
  )
}
