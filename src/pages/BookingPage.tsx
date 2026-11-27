import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Appointment, Subscription } from '../api/types'
import { useAuth, useSession } from '../auth/AuthContext'
import { useAction } from '../hooks/useAction'
import { useNow } from '../hooks/useNow'
import { availableSlots, durationOf } from '../domain/availability'
import { availableBonusBalance, cashback, maxSpend, rulesFor } from '../domain/loyalty'
import { atTime, clockTime, dayKey, nextDays, relativeDayTime, untilText } from '../domain/time'
import { duration, money, number } from '../utils/format'
import { Button, EmptyState, ErrorMessage, SectionHeading } from '../components/ui'
import ArrowLeft from '../components/icons/ArrowLeft'
import CalendarDays from '../components/icons/CalendarDays'
import CardMembership from '../components/icons/CardMembership'
import Car from '../components/icons/Car'
import Check from '../components/icons/Check'
import CheckCircle from '../components/icons/CheckCircle'
import Droplets from '../components/icons/Droplets'
import Gift from '../components/icons/Gift'
import Info from '../components/icons/Info'
import LocalCarWash from '../components/icons/LocalCarWash'
import MapPin from '../components/icons/MapPin'
import Payments from '../components/icons/Payments'
import Plus from '../components/icons/Plus'
import QrCode from '../components/icons/QrCode'
import Sparkles from '../components/icons/Sparkles'
import Warning from '../components/icons/Warning'
import QrDialog from '../components/QrDialog'
import { AppointmentQrDetails, KeyValue, MissingHint, Note, RegistrationPlate } from '../components/client/parts'
import { amountToPay, availableSubscriptionVisits, bonuses, bookedServices, carTitle, coversVisit, dayNumber, shortDate, usableSubscriptions, washCount, weekdayShort } from '../components/client/format'
import AddCarDialog from '../components/client/AddCarDialog'
import '../styles/client.css'

/** Сколько предстоящих записей сервер разрешает держать одновременно (domain.MaxUpcomingBookings). */
const MAX_UPCOMING = 10

export default function BookingPage() {
  const { washId = '' } = useParams()
  const { snapshot, currentUser } = useSession()
  const { refresh } = useAuth()
  const now = useNow()
  const navigate = useNavigate()
  const location = useLocation()
  const wash = snapshot.washes.find((item) => item.id === washId)
  const cars = useMemo(() => snapshot.cars.filter((car) => car.userId === currentUser.id)
    .sort((a, b) => Number(b.isDefault) - Number(a.isDefault)), [snapshot, currentUser.id])
  const services = useMemo(() => snapshot.services.filter((service) => service.washId === washId && service.enabled), [snapshot, washId])
  const baseServices = useMemo(() => services.filter((service) => !service.extra), [services])
  const extras = useMemo(() => services.filter((service) => service.extra), [services])

  const requestedService = (location.state as { serviceId?: unknown } | null)?.serviceId
  const [step, setStep] = useState(0)
  const [carId, setCarId] = useState(() => cars[0]?.id ?? '')
  const [serviceId, setServiceId] = useState(() =>
    baseServices.find((service) => service.id === requestedService)?.id ?? baseServices[0]?.id ?? '')
  const [extraIds, setExtraIds] = useState<string[]>([])
  const today = dayKey(now)
  const days = useMemo(() => nextDays(7, atTime(today, 12)), [today])
  const [day, setDay] = useState(days[0])
  const [dayPicked, setDayPicked] = useState(false)
  const [startAt, setStartAt] = useState(0)
  const [useBonuses, setUseBonuses] = useState(false)
  const [bonusSpend, setBonusSpend] = useState(0)
  const [subscriptionId, setSubscriptionId] = useState('')
  const [addingCar, setAddingCar] = useState(false)
  const [created, setCreated] = useState<Appointment | null>(null)
  const [subscriptionError, setSubscriptionError] = useState('')
  const [showQr, setShowQr] = useState(false)
  const { run, loading, error } = useAction()

  const serviceIds = useMemo(() => [serviceId, ...extraIds].filter(Boolean), [serviceId, extraIds])
  const selectedServices = services.filter((service) => serviceIds.includes(service.id))
  const total = selectedServices.reduce((sum, service) => sum + service.price, 0)
  const minutes = durationOf(selectedServices)
  const slots = useMemo(() => availableSlots(snapshot, washId, day, serviceIds, now), [snapshot, washId, day, serviceIds, now])
  const dayHasSlots = useMemo(() => new Map(days.map((candidate) => [candidate, availableSlots(snapshot, washId, candidate, serviceIds, now).length > 0])),
    [snapshot, washId, days, serviceIds, now])

  useEffect(() => { if (!cars.some((car) => car.id === carId)) setCarId(cars[0]?.id ?? '') }, [cars, carId])
  useEffect(() => {
    if (!baseServices.some((service) => service.id === serviceId)) setServiceId(baseServices[0]?.id ?? '')
    setExtraIds((current) => {
      const next = current.filter((id) => extras.some((service) => service.id === id))
      return next.length === current.length ? current : next
    })
  }, [baseServices, extras, serviceId])
  useEffect(() => { if (!days.includes(day)) setDay(days[0]) }, [days, day])
  // Первый день с окнами и ближайшее время подставляются сами — человек их только поправляет.
  useEffect(() => {
    if (dayPicked || dayHasSlots.get(day)) return
    const first = days.find((candidate) => dayHasSlots.get(candidate))
    if (first) setDay(first)
  }, [dayHasSlots, day, days, dayPicked])
  useEffect(() => { if (!slots.includes(startAt)) setStartAt(slots[0] ?? 0) }, [slots, startAt])
  // Шаги — как отдельные экраны: каждый открывается с начала.
  useEffect(() => { window.scrollTo({ top: 0 }) }, [step, created])

  if (!wash) {
    return (
      <div className="page client-screen">
        <EmptyState icon={<LocalCarWash size={28} />} title="Мойка не найдена">Возможно, её сняли с карты. Выберите другую мойку.</EmptyState>
        <div className="center-actions"><Link className="button button-secondary" to="/washes">Все мойки</Link></div>
      </div>
    )
  }

  if (created) {
    const appointment = snapshot.appointments.find((item) => item.id === created.id) ?? created
    return (
      <BookingSuccess appointment={appointment} subscriptionError={subscriptionError} showQr={showQr} onQr={setShowQr}
        onVisits={() => navigate('/visits')} onMap={() => navigate('/washes')} />
    )
  }

  const selectedCar = cars.find((car) => car.id === carId)
  const rules = rulesFor(snapshot, wash.ownerId)
  const available = availableBonusBalance(snapshot, currentUser.id, wash.ownerId, now)
  const bonusLimit = maxSpend(total, available, rules)
  const singleBase = Boolean(serviceId) && extraIds.length === 0
  const subscriptions = usableSubscriptions(snapshot, currentUser.id, wash.ownerId, startAt || now, now)
  const eligible = subscriptions.filter((item) => coversVisit(item, total, singleBase))
  const subscription = eligible.find((item) => item.id === subscriptionId) ?? null
  const appliedBonuses = subscription || !useBonuses ? 0 : Math.min(Math.max(bonusSpend, 0), bonusLimit)
  const toPay = subscription ? 0 : total - appliedBonuses
  const earned = subscription ? 0 : cashback(total, appliedBonuses, rules)
  const upcomingCount = snapshot.appointments.filter((item) => item.userId === currentUser.id && item.status === 'EXPECTED').length
  const overlap = startAt > 0 && snapshot.appointments.some((item) => item.userId === currentUser.id && item.status === 'EXPECTED' &&
    startAt < item.startAt + item.durationMinutes * 60_000 && item.startAt < startAt + minutes * 60_000)
  const missing = [
    !selectedCar && 'машина',
    !baseServices.some((service) => service.id === serviceId) && 'услуга',
    !slots.includes(startAt) && 'время',
  ].filter((item): item is string => Boolean(item))
  const blocked = upcomingCount >= MAX_UPCOMING
    ? `У вас уже ${MAX_UPCOMING} предстоящих записей. Отмените ненужную, чтобы записаться снова`
    : overlap ? 'У вас уже есть запись на это время' : ''

  function back() {
    if (step > 0) setStep(0)
    else if (location.key !== 'default') navigate(-1)
    else navigate(`/washes/${washId}`)
  }

  function toggleBonuses(on: boolean) {
    setUseBonuses(on)
    if (on) setBonusSpend(bonusLimit)
  }

  async function submit() {
    if (missing.length > 0 || blocked || loading) return
    const chosen: Subscription | null = subscription
    const result: { booking?: Appointment } = {}
    const ok = await run(async () => {
      result.booking = await api.createAppointment(washId, carId, serviceIds, startAt, chosen ? 0 : appliedBonuses)
    }, { refresh: !chosen })
    if (!ok || !result.booking) {
      // Сервер мог отказать из-за изменившихся данных (время занято, бонусы истекли) — показываем актуальные.
      if (chosen) void refresh()
      return
    }
    let booking = result.booking
    if (chosen) {
      // Абонемент привязывается к уже созданной записи. Если сервер его не принял, запись остаётся с оплатой на месте.
      try {
        booking = await api.useSubscription(booking.id, chosen.id)
      } catch (cause) {
        setSubscriptionError(`Запись создана с оплатой на месте: ${cause instanceof Error ? cause.message : 'абонемент не применился'}. Выбрать абонемент можно в записях.`)
      }
      await refresh()
    }
    setCreated(booking)
  }

  return (
    <div className="page booking-page client-screen">
      <button type="button" className="back-link" onClick={back}><ArrowLeft size={20} />{step ? 'Назад к выбору' : wash.name}</button>
      <header className="page-header">
        <h1>{step === 0 ? 'Что и когда' : 'Проверка и оплата'}</h1>
        <p>{wash.name} · шаг {step + 1} из 2</p>
        <div className="booking-progress" aria-hidden="true"><i className="active" /><i className={step ? 'active' : ''} /></div>
      </header>
      <ErrorMessage>{error}</ErrorMessage>

      {step === 0 ? (
        <div className="booking-layout">
          <div className="booking-steps">
            <section className="section-block">
              <SectionHeading title="Автомобиль" />
              <div className="booking-cars" role="radiogroup" aria-label="Автомобиль">
                {cars.map((car) => (
                  <button type="button" role="radio" aria-checked={car.id === carId} key={car.id} disabled={loading}
                    className={`booking-car ${car.id === carId ? 'selected' : ''}`} onClick={() => setCarId(car.id)}>
                    <span className="booking-car-title"><strong>{carTitle(car)}</strong>{car.id === carId && <CheckCircle size={22} />}</span>
                    <RegistrationPlate plate={car.plate} region={car.region} />
                  </button>
                ))}
                <button type="button" className={`booking-car add-car ${cars.length ? '' : 'wide'}`} disabled={loading} onClick={() => setAddingCar(true)}>
                  <Plus size={22} /><strong>{cars.length ? 'Ещё машина' : 'Добавить машину'}</strong>
                </button>
              </div>
            </section>

            <section className="section-block">
              <SectionHeading title="Услуга" />
              {baseServices.length === 0 && <Note tone="warning" icon={<Info size={20} />}>У этой мойки пока нет услуг для записи</Note>}
              <div className="booking-services" role="radiogroup" aria-label="Услуга">
                {baseServices.map((service) => (
                  <button type="button" role="radio" aria-checked={service.id === serviceId} key={service.id} disabled={loading}
                    className={`booking-service ${service.id === serviceId ? 'selected' : ''}`} onClick={() => setServiceId(service.id)}>
                    <span className="radio-mark" aria-hidden="true" />
                    <span><strong>{service.name}</strong><small>{[duration(service.durationMinutes), service.description.trim()].filter(Boolean).join(' · ')}</small></span>
                    <b>{money(service.price)}</b>
                  </button>
                ))}
              </div>
            </section>

            {extras.length > 0 && (
              <section className="section-block">
                <SectionHeading title="Дополнительно" />
                <div className="surface group-list">
                  {extras.map((service) => (
                    <label className="extra-service" key={service.id}>
                      <span><strong>{service.name}</strong><small>+{money(service.price)} · +{duration(service.durationMinutes)}</small></span>
                      <input type="checkbox" checked={extraIds.includes(service.id)} disabled={loading}
                        onChange={(event) => setExtraIds(event.target.checked ? [...extraIds, service.id] : extraIds.filter((id) => id !== service.id))} />
                    </label>
                  ))}
                </div>
              </section>
            )}

            <section className="section-block">
              <SectionHeading title="Когда" />
              <div className="booking-days" role="radiogroup" aria-label="День">
                {days.map((candidate, index) => {
                  const noon = atTime(candidate, 12)
                  const label = index === 0 ? 'Сегодня' : index === 1 ? 'Завтра' : weekdayShort(noon)
                  const hasSlots = dayHasSlots.get(candidate) === true
                  return (
                    <button type="button" role="radio" aria-checked={candidate === day} key={candidate}
                      aria-label={`${label}, ${shortDate(noon)}${hasSlots ? '' : ', нет свободного времени'}`}
                      className={`${candidate === day ? 'selected' : ''} ${hasSlots ? 'has-slots' : ''}`}
                      onClick={() => { setDay(candidate); setDayPicked(true) }}>
                      <span>{label}</span><strong>{dayNumber(noon)}</strong><i />
                    </button>
                  )
                })}
              </div>
              {!wash.open && <Note tone="warning" icon={<Warning size={20} />}>Мойка сейчас недоступна для записи</Note>}
              {wash.open && slots.length === 0 && <Note icon={<CalendarDays size={20} />}>На этот день свободных окон нет — выберите день с зелёной точкой.</Note>}
              {slots.length > 0 && [
                { title: 'Утро', items: slots.filter((slot) => slot < atTime(day, 12)) },
                { title: 'День', items: slots.filter((slot) => slot >= atTime(day, 12) && slot < atTime(day, 18)) },
                { title: 'Вечер', items: slots.filter((slot) => slot >= atTime(day, 18)) },
              ].filter((group) => group.items.length > 0).map((group) => (
                <section className="booking-slot-group" key={group.title}>
                  <h3>{group.title}</h3>
                  <div className="booking-slots" role="radiogroup" aria-label={`${group.title}: время`}>
                    {group.items.map((slot) => (
                      <button type="button" role="radio" aria-checked={slot === startAt} key={slot} disabled={loading}
                        className={slot === startAt ? 'selected' : ''} onClick={() => setStartAt(slot)}>{clockTime(slot)}</button>
                    ))}
                  </div>
                </section>
              ))}
              <p className="booking-hint">Пост назначит мойка.</p>
            </section>
            {blocked && <Note tone="warning" icon={<Warning size={20} />}>{blocked}</Note>}
          </div>

          {/* На телефоне — панель внизу экрана, на широком экране — живая карточка итога рядом с выбором. */}
          <aside className="booking-bar" aria-label="Ваша запись">
            <div className="booking-bar-heading"><h2>Ваша запись</h2><p>{wash.name}</p></div>
            <div className="booking-bar-total">
              <strong>{money(total)}</strong>
              <small>{slots.includes(startAt) ? `${relativeDayTime(startAt, now)} · ${duration(minutes)}` : duration(minutes)}</small>
            </div>
            <Button disabled={missing.length > 0 || Boolean(blocked) || loading} onClick={() => setStep(1)}>Продолжить</Button>
            <MissingHint missing={missing} />
          </aside>
        </div>
      ) : (
        <div className="booking-steps booking-check">
          <section className="surface booking-summary">
            <button type="button" className="summary-row" onClick={() => setStep(0)}>
              <CalendarDays size={21} />
              <span><strong>{relativeDayTime(startAt, now)}</strong><small>{duration(minutes)} · закончим к {clockTime(startAt + minutes * 60_000)}</small></span>
              <em>Изменить</em>
            </button>
            <div className="summary-row"><MapPin size={21} /><span><strong>{wash.name}</strong><small>{wash.address}</small></span></div>
            {selectedCar && (
              <button type="button" className="summary-row" onClick={() => setStep(0)}>
                <Car size={21} /><span><strong>{carTitle(selectedCar)}</strong></span><RegistrationPlate plate={selectedCar.plate} region={selectedCar.region} />
              </button>
            )}
          </section>

          {subscriptions.length > 0 && (
            <section className="section-block">
              <SectionHeading title="Способ оплаты" />
              {eligible.length > 0 ? (
                <div className="booking-services" role="radiogroup" aria-label="Способ оплаты">
                  <PaymentOption selected={!subscription} disabled={loading} onSelect={() => setSubscriptionId('')}
                    icon={<Payments size={21} />} title="На месте" subtitle="Деньгами или бонусами на кассе" />
                  {eligible.map((item) => (
                    <PaymentOption key={item.id} selected={subscription?.id === item.id} disabled={loading} onSelect={() => setSubscriptionId(item.id)}
                      icon={<CardMembership size={21} />} title={item.title}
                      subtitle={`Осталось ${washCount(availableSubscriptionVisits(snapshot, item, now))} · до ${shortDate(item.expiresAt)} · мойка до ${money(item.maxVisitTotal)}`} />
                  ))}
                </div>
              ) : (
                <Note icon={<Info size={20} />}>Абонемент покрывает одну основную услугу без дополнительных и до своей суммы — для этой записи оплата на месте.</Note>
              )}
            </section>
          )}

          {!subscription && (bonusLimit > 0 ? (
            <section className="surface bonus-spend">
              <label>
                <span className="client-icon-tile success"><Gift size={22} /></span>
                <span><strong>Списать до {bonuses(bonusLimit)}</strong><small>Доступно {bonuses(available)} · можно оплатить до {rules.maxSpendPercent}% стоимости</small></span>
                <input type="checkbox" role="switch" className="client-switch" checked={useBonuses} disabled={loading} onChange={(event) => toggleBonuses(event.target.checked)} />
              </label>
              {useBonuses && (
                <>
                  <input className="bonus-slider" type="range" min={0} max={bonusLimit} value={appliedBonuses} disabled={loading}
                    aria-label="Сколько бонусов списать" onChange={(event) => setBonusSpend(Number(event.target.value))} />
                  <p>Спишем {bonuses(appliedBonuses)}</p>
                </>
              )}
            </section>
          ) : rules.cashbackPercent > 0 && (
            <Note icon={<Gift size={20} />}>Бонусов в этой сети пока нет — после оплаты вернём {rules.cashbackPercent}% бонусами.</Note>
          ))}

          <section className="surface calculation">
            <h2>Расчёт</h2>
            {selectedServices.map((service) => <KeyValue key={service.id} label={service.name} value={money(service.price)} />)}
            {appliedBonuses > 0 && <KeyValue label="Бонусами" value={`−${number(appliedBonuses)}`} tone="success" />}
            <hr />
            <KeyValue label="К оплате на месте" value={subscription ? 'По абонементу' : money(toPay)} emphasized />
            {earned > 0 && <span className="status-pill success calculation-cashback"><Sparkles size={14} />Вернём {bonuses(earned)} после оплаты</span>}
            {subscription && <p className="muted">За мойку по абонементу кешбэк не начисляется.</p>}
          </section>
          <Note icon={<Payments size={20} />}>Итоговую сумму и доступные бонусы подтвердит сотрудник на мойке.</Note>
          {blocked && <Note tone="warning" icon={<Warning size={20} />}>{blocked}</Note>}

          <div className="booking-bar">
            <Button className="booking-confirm" loading={loading} disabled={missing.length > 0 || Boolean(blocked)} onClick={() => void submit()}>
              Записаться · {clockTime(startAt)} · {subscription ? 'по абонементу' : money(toPay)}
            </Button>
            <MissingHint missing={missing} />
          </div>
        </div>
      )}
      {addingCar && <AddCarDialog onClose={() => setAddingCar(false)} onAdded={(id) => { if (id) setCarId(id) }} />}
    </div>
  )
}

function PaymentOption({ selected, disabled, onSelect, icon, title, subtitle }: {
  selected: boolean
  disabled: boolean
  onSelect: () => void
  icon: React.ReactNode
  title: string
  subtitle: string
}) {
  return (
    <button type="button" role="radio" aria-checked={selected} disabled={disabled} className={`booking-service ${selected ? 'selected' : ''}`} onClick={onSelect}>
      <span className="radio-mark" aria-hidden="true" />
      <span><strong>{title}</strong><small>{subtitle}</small></span>
      <span className="booking-service-icon">{icon}</span>
    </button>
  )
}

function BookingSuccess({ appointment, subscriptionError, showQr, onQr, onVisits, onMap }: {
  appointment: Appointment
  subscriptionError: string
  showQr: boolean
  onQr: (open: boolean) => void
  onVisits: () => void
  onMap: () => void
}) {
  const { snapshot } = useSession()
  const now = useNow()
  const wash = snapshot.washes.find((item) => item.id === appointment.washId)
  const car = snapshot.cars.find((item) => item.id === appointment.carId)
  const services = bookedServices(snapshot, appointment)
  const quoteBonus = appointment.subscriptionId ? 0 : appointment.bonusSpend
  return (
    <div className="page booking-success client-screen">
      <span className="success-check"><Check size={52} /></span>
      <h1>Вы записаны</h1>
      <p>{relativeDayTime(appointment.startAt, now)} · {untilText(appointment.startAt, now)}</p>
      {subscriptionError && <Note tone="warning" icon={<Warning size={20} />}>{subscriptionError}</Note>}
      <section className="surface booking-summary">
        <div className="summary-row"><MapPin size={21} /><span><strong>{wash?.name}</strong><small>{wash?.address}</small></span></div>
        <div className="summary-row">
          <Car size={21} /><span><strong>{appointment.carTitle || (car ? carTitle(car) : '')}</strong></span>
          <RegistrationPlate plate={appointment.carPlate || car?.plate || ''} region={appointment.carRegion || car?.region || ''} />
        </div>
        <div className="summary-row"><Droplets size={21} /><span><strong>{services.map((item) => item.name).join(' + ') || 'Услуга'}</strong><small>{duration(appointment.durationMinutes)}</small></span></div>
        {appointment.subscriptionId ? (
          <div className="summary-row success"><CardMembership size={21} /><span><strong>По абонементу</strong></span></div>
        ) : (
          <div className="summary-row">
            <Payments size={21} />
            <span><strong>К оплате на месте</strong>{quoteBonus > 0 && <small>{bonuses(quoteBonus)} отложено под эту запись</small>}</span>
            <b>{money(amountToPay(snapshot, appointment, now))}</b>
          </div>
        )}
      </section>
      <Note icon={<Info size={20} />}>Запись сохранена в вашем аккаунте. Покажите QR на кассе, когда приедете.</Note>
      <Button onClick={() => onQr(true)}><QrCode size={20} />Показать QR для кассы</Button>
      <div className="success-actions">
        <Button variant="secondary" onClick={onVisits}>Мои записи</Button>
        <Button variant="ghost" onClick={onMap}>На карту</Button>
      </div>
      {showQr && <QrDialog name={wash?.name ?? 'LanWash'} payload={`lanwash:booking:${appointment.id}`}
        details={<AppointmentQrDetails snapshot={snapshot} appointment={appointment} now={now} />} onClose={() => onQr(false)} />}
    </div>
  )
}
