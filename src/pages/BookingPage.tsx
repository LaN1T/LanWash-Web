import { useEffect, useMemo, useState } from 'react'
import ArrowLeft from '../components/icons/ArrowLeft'
import CalendarDays from '../components/icons/CalendarDays'
import Car from '../components/icons/Car'
import Check from '../components/icons/Check'
import Droplets from '../components/icons/Droplets'
import Gift from '../components/icons/Gift'
import MapPin from '../components/icons/MapPin'
import Payments from '../components/icons/Payments'
import Plus from '../components/icons/Plus'
import QrCode from '../components/icons/QrCode'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { api } from '../api/client'
import type { Appointment } from '../api/types'
import { availableSlots, dayLabel, durationOf, nextDays, slotAt, timeText } from '../utils/booking'
import { formatDateTime, money, number } from '../utils/format'
import { Button, ErrorMessage } from '../components/ui'
import QrDialog from '../components/QrDialog'

export default function BookingPage() {
  const { washId = '' } = useParams()
  const { snapshot, currentUser, refresh } = useAuth()
  const navigate = useNavigate()
  const wash = snapshot?.washes.find((item) => item.id === washId)
  const services = snapshot?.services.filter((item) => item.washId === washId && item.enabled) ?? []
  const base = services.filter((item) => !item.extra)
  const extras = services.filter((item) => item.extra)
  const cars = (snapshot?.cars.filter((item) => item.userId === currentUser?.id) ?? []).sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
  const [step, setStep] = useState(0)
  const [carId, setCarId] = useState(cars[0]?.id ?? '')
  const [serviceId, setServiceId] = useState(base[0]?.id ?? '')
  const [extraIds, setExtraIds] = useState<string[]>([])
  const days = useMemo(() => nextDays(), [])
  const [day, setDay] = useState(days[0])
  const [startAt, setStartAt] = useState(0)
  const [showMoreSlots, setShowMoreSlots] = useState(false)
  const [useBonuses, setUseBonuses] = useState(false)
  const [bonusSpend, setBonusSpend] = useState(0)
  const [subscriptionId, setSubscriptionId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [created, setCreated] = useState<Appointment | null>(null)
  const [showQr, setShowQr] = useState(false)
  const serviceIds = useMemo(() => serviceId ? [serviceId, ...extraIds] : [], [serviceId, extraIds])
  const selected = services.filter((item) => serviceIds.includes(item.id))
  const total = selected.reduce((sum, item) => sum + item.price, 0)
  const minutes = durationOf(selected)
  const slots = useMemo(() => snapshot ? availableSlots(snapshot, washId, day, serviceIds) : [], [snapshot, washId, day, serviceIds])
  const visibleSlots = showMoreSlots ? slots : slots.slice(0, 6)
  const slotGroups = [
    { title: 'Утро', slots: visibleSlots.filter((slot) => slotAt(day, 12) > slot) },
    { title: 'День', slots: visibleSlots.filter((slot) => slot >= slotAt(day, 12) && slot < slotAt(day, 17)) },
    { title: 'Вечер', slots: visibleSlots.filter((slot) => slot >= slotAt(day, 17)) },
  ].filter((group) => group.slots.length > 0)
  const ownerWashes = snapshot?.washes.filter((item) => item.ownerId === wash?.ownerId) ?? []
  const balance = snapshot?.bonusLots.filter((lot) => lot.userId === currentUser?.id && lot.ownerId === wash?.ownerId && lot.expiresAt > Date.now()).reduce((sum, lot) => sum + lot.remaining, 0) ?? 0
  const reserved = snapshot?.appointments.filter((item) => item.userId === currentUser?.id && item.status === 'EXPECTED' && ownerWashes.some((ownerWash) => ownerWash.id === item.washId)).reduce((sum, item) => sum + item.bonusSpend, 0) ?? 0
  const available = Math.max(0, balance - reserved)
  const rules = snapshot?.rules.find((item) => item.ownerId === wash?.ownerId)
  const maxSpend = Math.min(available, total * (rules?.maxSpendPercent ?? 0) / 100)
  const subscriptions = snapshot?.subscriptions.filter((item) => item.userId === currentUser?.id && item.ownerId === wash?.ownerId && item.expiresAt > Date.now() && item.remainingVisits > 0 && total <= item.maxVisitTotal && extraIds.length === 0) ?? []
  const appliedBonuses = useBonuses && !subscriptionId ? Math.min(bonusSpend, maxSpend) : 0
  const payable = subscriptionId ? 0 : total - appliedBonuses
  const cashback = payable * (rules?.cashbackPercent ?? 0) / 100

  useEffect(() => { if (!carId && cars[0]) setCarId(cars[0].id) }, [cars, carId])
  useEffect(() => { if (!serviceId && base[0]) setServiceId(base[0].id) }, [serviceId, base])
  useEffect(() => { if (!slots.includes(startAt)) setStartAt(slots[0] ?? 0) }, [slots, startAt])
  useEffect(() => { if (subscriptionId && (extraIds.length > 0 || !subscriptions.some((item) => item.id === subscriptionId))) setSubscriptionId('') }, [extraIds, subscriptions, subscriptionId])

  async function submit() {
    if (!carId || !startAt || loading) return
    setLoading(true)
    setError('')
    try {
      let appointment = await api.createAppointment(washId, carId, serviceIds, startAt, appliedBonuses)
      if (subscriptionId) appointment = await api.useSubscription(appointment.id, subscriptionId)
      await refresh()
      setCreated(appointment)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось создать запись')
      await refresh().catch(() => undefined)
    } finally { setLoading(false) }
  }

  if (!wash) return <div className="page"><ErrorMessage>Мойка не найдена.</ErrorMessage></div>

  if (created) {
    return (
      <div className="page booking-success">
        <span className="success-check"><Check size={52} /></span>
        <h1>Вы записаны</h1>
        <p>{formatDateTime(created.startAt)}</p>
        <section className="surface booking-summary">
          <div className="summary-row"><MapPin size={21} /><span><strong>{wash.name}</strong><small>{wash.address}</small></span></div>
          <div className="summary-row"><Car size={21} /><span><strong>{created.carTitle}</strong><small>{created.carPlate} {created.carRegion}</small></span></div>
          <div className="summary-row"><Droplets size={21} /><span><strong>{created.serviceQuotes.map((item) => item.name).join(' + ')}</strong><small>{minutes} минут</small></span></div>
          <div className="summary-row"><Payments size={21} /><span><strong>{created.subscriptionId ? 'Оплачено абонементом' : money(total - created.bonusSpend)}</strong><small>{created.bonusSpend ? `Зарезервировано ${created.bonusSpend} бонусов` : 'Оплата на мойке'}</small></span></div>
        </section>
        <Button onClick={() => setShowQr(true)}><QrCode size={20} />Показать QR для кассы</Button>
        <div className="success-actions"><Button variant="secondary" onClick={() => navigate('/visits')}>Мои записи</Button><Button variant="ghost" onClick={() => navigate('/washes')}>На карту</Button></div>
        {showQr && <QrDialog name={wash.name} payload={`lanwash:booking:${created.id}`} onClose={() => setShowQr(false)} />}
      </div>
    )
  }

  return (
    <div className="page booking-page">
      <Link to={`/washes/${wash.id}`} className="back-link" onClick={(event) => { if (step) { event.preventDefault(); setStep(0) } }}><ArrowLeft size={20} />{step ? 'Назад к услугам' : wash.name}</Link>
      <header className="page-header"><h1>{step ? 'Проверка и оплата' : 'Что и когда'}</h1><p>{wash.name} · шаг {step + 1} из 2</p><div className="booking-progress"><i className="active" /><i className={step ? 'active' : ''} /></div></header>
      <ErrorMessage>{error}</ErrorMessage>
      {!step ? (
        <div className="booking-layout">
          <div className="booking-form">
            <section className="section-block"><h2>Автомобиль</h2><div className="booking-cars">{cars.map((car) => <button className={`booking-car ${carId === car.id ? 'selected' : ''}`} key={car.id} onClick={() => setCarId(car.id)}><Car size={22} /><strong>{car.brand} {car.model}</strong><span>{car.plate} {car.region}</span></button>)}<Link className="booking-car add-car" to="/profile"><Plus size={22} /><strong>{cars.length ? 'Добавить' : 'Добавить автомобиль'}</strong></Link></div></section>
            <section className="section-block"><h2>Основная услуга</h2><div className="booking-services">{base.map((service) => <button className={`booking-service ${serviceId === service.id ? 'selected' : ''}`} key={service.id} onClick={() => setServiceId(service.id)}><span><strong>{service.name}</strong><small>{service.durationMinutes} мин{service.description ? ` · ${service.description}` : ''}</small></span><b>{money(service.price)}</b></button>)}</div></section>
            {extras.length > 0 && <section className="section-block"><h2>Дополнительно</h2><div className="surface group-list">{extras.map((service) => <label className="extra-service" key={service.id}><span><strong>{service.name}</strong><small>+{money(service.price)} · +{service.durationMinutes} мин</small></span><input type="checkbox" checked={extraIds.includes(service.id)} onChange={(event) => setExtraIds(event.target.checked ? [...extraIds, service.id] : extraIds.filter((id) => id !== service.id))} /></label>)}</div></section>}
            <section className="section-block"><h2>День и время</h2><div className="booking-days">{days.map((candidate, index) => { const availableDay = snapshot ? availableSlots(snapshot, washId, candidate, serviceIds).length > 0 : false; return <button className={day === candidate ? 'selected' : ''} key={candidate} onClick={() => setDay(candidate)}><span>{dayLabel(candidate, index)}</span><strong>{slotAt(candidate, 12) && new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: 'numeric' }).format(slotAt(candidate, 12))}</strong><i className={availableDay ? 'has-slots' : ''} /></button> })}</div>{slotGroups.map((group) => <div className="slot-group" key={group.title}><h3>{group.title}</h3><div className="booking-slots">{group.slots.map((slot) => <button className={startAt === slot ? 'selected' : ''} key={slot} onClick={() => setStartAt(slot)}>{timeText(slot)}</button>)}</div></div>)}{!slots.length && <p className="muted">На этот день свободного времени нет. Выберите другую дату.</p>}{slots.length > 6 && <button className="more-slots" onClick={() => setShowMoreSlots(!showMoreSlots)}>{showMoreSlots ? 'Меньше времени' : `Больше времени · ещё ${slots.length - 6}`}</button>}<p className="booking-hint">Свободный пост будет назначен автоматически</p></section>
          </div>
          <aside className="surface booking-live-summary"><h2>Ваша запись</h2><p>{wash.name}</p><strong>{money(total)}</strong><span>{minutes} минут{startAt ? ` · ${formatDateTime(startAt)}` : ''}</span><Button disabled={!carId || !serviceId || !startAt} onClick={() => setStep(1)}>Продолжить</Button></aside>
        </div>
      ) : (
        <div className="booking-confirm">
          <section className="surface booking-summary">
            <div className="summary-row"><CalendarDays size={21} /><span><strong>{formatDateTime(startAt)}</strong><small>{minutes} минут, до {timeText(startAt + minutes * 60_000)}</small></span></div>
            <div className="summary-row"><MapPin size={21} /><span><strong>{wash.name}</strong><small>{wash.address}</small></span></div>
            <div className="summary-row"><Car size={21} /><span><strong>{cars.find((car) => car.id === carId)?.brand} {cars.find((car) => car.id === carId)?.model}</strong><small>{cars.find((car) => car.id === carId)?.plate} {cars.find((car) => car.id === carId)?.region}</small></span></div>
          </section>
          {subscriptions.length > 0 && <section className="section-block"><h2>Абонемент</h2><div className="booking-services">{subscriptions.map((subscription) => <button className={`booking-service ${subscriptionId === subscription.id ? 'selected' : ''}`} key={subscription.id} onClick={() => setSubscriptionId(subscriptionId === subscription.id ? '' : subscription.id)}><span><strong>{subscription.title}</strong><small>Осталось {subscription.remainingVisits} посещений · до {formatDateTime(subscription.expiresAt)}</small></span><b>0 ₽</b></button>)}</div></section>}
          {!subscriptionId && maxSpend > 0 && <section className="surface bonus-spend"><label><Gift size={22} /><span><strong>Списать до {number(maxSpend)} бонусов</strong><small>Доступно {available} · до {rules?.maxSpendPercent}% чека</small></span><input type="checkbox" checked={useBonuses} onChange={(event) => { setUseBonuses(event.target.checked); setBonusSpend(event.target.checked ? maxSpend : 0) }} /></label>{useBonuses && <><input className="bonus-slider" type="range" min={0} max={maxSpend} value={appliedBonuses} onChange={(event) => setBonusSpend(Number(event.target.value))} /><p>Списываем {appliedBonuses} бонусов</p></>}</section>}
          <section className="surface calculation"><h2>Расчёт</h2>{selected.map((service) => <div key={service.id}><span>{service.name}</span><b>{money(service.price)}</b></div>)}{appliedBonuses > 0 && <div className="success-text"><span>Бонусами</span><b>−{number(appliedBonuses)}</b></div>}{subscriptionId && <div className="success-text"><span>Абонемент</span><b>Применён</b></div>}<div className="calculation-total"><span>К оплате на месте</span><b>{money(payable)}</b></div>{cashback > 0 && <p className="success-text">Вернём {cashback} бонусов после оплаты</p>}</section>
          <p className="booking-hint">Напомним за 2 часа до визита</p>
          <Button className="confirm-booking" loading={loading} disabled={!startAt} onClick={submit}>Записаться на {new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'Europe/Moscow' }).format(startAt)} {timeText(startAt)} · {money(payable)}</Button>
        </div>
      )}
    </div>
  )
}
