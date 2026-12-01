import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { Appointment, AppSnapshot } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import Car from '../../components/icons/Car'
import Check from '../../components/icons/Check'
import Clock from '../../components/icons/Clock'
import EventAvailable from '../../components/icons/EventAvailable'
import Payments from '../../components/icons/Payments'
import QrScanner from '../../components/icons/QrScanner'
import Undo from '../../components/icons/Undo'
import Warning from '../../components/icons/Warning'
import X from '../../components/icons/X'
import { Button, EmptyState, SectionHeading, useToast } from '../../components/ui'
import { useAction } from '../../hooks/useAction'
import { useNow } from '../../hooks/useNow'
import { carsInBoxes, freePosts, isReservationActive, moneyPaid } from '../../domain/loyalty'
import { clockTime, dayKey, relativeDay, relativeDayTime, untilText } from '../../domain/time'
import { money } from '../../utils/format'
import { bonuses, cancelReasonText, carTitle, clientName, noShowAt, safeQuote, servicesText, todayTitle } from './cashier'
import { ArrivalDialog, PaymentDialog, PlateBadge } from './CashierDialogs'
import '../../styles/employee.css'

/** Сколько ближайших дней показано сразу; остальные — по кнопке. */
const VISIBLE_DAYS = 3

export default function EmployeeTodayPage() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const toast = useToast()
  const pay = useAction()
  const arrivalAction = useAction()
  const [payId, setPayId] = useState<string | null>(null)
  const [arrival, setArrival] = useState<{ id: string; arrived: boolean } | null>(null)
  const [allDays, setAllDays] = useState(false)
  const washId = currentUser.washId

  if (!washId) {
    return (
      <div className="page">
        <header className="page-header"><h1>Записи на сегодня</h1></header>
        <EmptyState icon={<EventAvailable size={30} />} title="Сотрудник не привязан к мойке">Попросите владельца назначить вас на мойку в LanWash Бизнес.</EmptyState>
      </div>
    )
  }

  const wash = snapshot.washes.find((item) => item.id === washId)
  const employee = snapshot.employees.find((item) => item.userId === currentUser.id)
  const today = dayKey(now)
  const own = snapshot.appointments.filter((item) => item.washId === washId)
  // Сегодняшние записи и визиты, плюс запись на другой день, если клиент приехал раньше и машина уже в боксе.
  const bookings = own.filter((item) => dayKey(item.startAt) === today || (item.status === 'EXPECTED' && item.arrivedAt != null))
    .sort((a, b) => a.startAt - b.startAt)
  const waiting = bookings.filter((item) => item.status === 'EXPECTED')
  const finished = bookings.filter((item) => item.status !== 'EXPECTED')
  const completed = finished.filter((item) => item.status === 'COMPLETED').length
  const next = waiting[0]
  const receiptCount = snapshot.receiptClaims.filter((claim) => claim.washId === washId && claim.approved === null).length
  const upcoming = groupByDay(own.filter((item) => item.status === 'EXPECTED' && item.arrivedAt == null && dayKey(item.startAt) > today)
    .sort((a, b) => a.startAt - b.startAt))
  const shortName = wash ? (wash.name.includes('·') ? wash.name.slice(wash.name.indexOf('·') + 1) : wash.name).trim() : ''
  const who = [currentUser.name.split(' ')[0], employee?.position.toLocaleLowerCase('ru-RU')].filter(Boolean).join(', ')

  const payment = payId ? snapshot.appointments.find((item) => item.id === payId) : undefined
  const arrivalTarget = arrival ? snapshot.appointments.find((item) => item.id === arrival.id) : undefined

  function openPayment(id: string) {
    pay.setError('')
    setPayId(id)
  }

  function openArrival(id: string, arrived: boolean) {
    arrivalAction.setError('')
    setArrival({ id, arrived })
  }

  return (
    <div className="page employee-today">
      <header className="page-header employee-header">
        <div>
          <h1>{shortName ? `Сегодня · ${shortName}` : 'Записи на сегодня'}</h1>
          <p>{todayTitle(now)}{who ? ` · ${who}` : ''}</p>
        </div>
        <Link className="button button-primary employee-scan-cta" to="/employee/scan"><QrScanner size={21} />Сканировать QR клиента</Link>
      </header>

      <div className="employee-layout">
        <div className="employee-status">
          <div className="employee-metrics">
            <div className="surface employee-metric"><strong className="warning">{waiting.length}</strong><span>Ожидаются</span></div>
            <div className="surface employee-metric"><strong className="success">{completed}</strong><span>Завершены</span></div>
            <Link className="surface employee-metric" to="/employee/receipts"><strong className={receiptCount > 0 ? 'brand' : ''}>{receiptCount}</strong><span>Заявки по чекам</span></Link>
          </div>
          {wash && <PostsCard snapshot={snapshot} washId={washId} posts={wash.posts} now={now} />}
        </div>

        <div className="employee-main">
          {next ? (
            <NextCar snapshot={snapshot} appointment={next} now={now} busy={pay.loading || arrivalAction.loading}
              onPay={() => openPayment(next.id)} onArrival={() => openArrival(next.id, next.arrivedAt == null)} />
          ) : (
            <div className="surface employee-empty">
              <EmptyState icon={<EventAvailable size={30} />} title="На сегодня всё">Новых записей до конца дня нет. Клиента без записи можно провести по его QR.</EmptyState>
            </div>
          )}

          {waiting.length > 1 && (
            <section className="section-block">
              <h2>Дальше сегодня</h2>
              <div className="surface group-list">
                {waiting.slice(1).map((item) => <QueueRow key={item.id} snapshot={snapshot} appointment={item} now={now} onOpen={() => openPayment(item.id)} />)}
              </div>
            </section>
          )}

          {finished.length > 0 && (
            <section className="section-block">
              <h2>Завершены</h2>
              <div className="surface group-list">
                {finished.map((item) => <QueueRow key={item.id} snapshot={snapshot} appointment={item} now={now} />)}
              </div>
            </section>
          )}

          {upcoming.length > 0 && (
            <section className="section-block">
              <SectionHeading title="Ближайшие дни" action={upcoming.length > VISIBLE_DAYS
                ? <button type="button" className="text-action" onClick={() => setAllDays(!allDays)}>{allDays ? 'Скрыть' : 'Все дни'}</button>
                : undefined} />
              <div className="employee-days">
                {upcoming.slice(0, allDays ? upcoming.length : VISIBLE_DAYS).map((day) => (
                  <div key={day.key}>
                    <h3 className="employee-day-title">{relativeDay(day.items[0].startAt, now)}<span>{day.items.length}</span></h3>
                    <div className="surface group-list">
                      {day.items.map((item) => <QueueRow key={item.id} snapshot={snapshot} appointment={item} now={now} withDay={false} onOpen={() => openPayment(item.id)} />)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      {payment && (
        <PaymentDialog key={payment.id} snapshot={snapshot} appointment={payment} now={now} loading={pay.loading} error={pay.error}
          onClose={() => setPayId(null)}
          onArrival={(arrived) => { setPayId(null); openArrival(payment.id, arrived) }}
          onConfirm={async (channel, quote) => {
            if (await pay.run(() => api.completeAppointment(payment.id, channel, quote))) {
              setPayId(null)
              toast('Оплата принята, бонусы начислены')
            }
          }} />
      )}
      {arrival && arrivalTarget && (
        <ArrivalDialog snapshot={snapshot} appointment={arrivalTarget} arrived={arrival.arrived} now={now}
          loading={arrivalAction.loading} error={arrivalAction.error} onClose={() => setArrival(null)}
          onConfirm={async () => {
            if (await arrivalAction.run(() => api.setArrived(arrivalTarget.id, arrival.arrived))) {
              setArrival(null)
              toast(arrival.arrived ? 'Заезд отмечен' : 'Отметка заезда снята')
            }
          }} />
      )}
    </div>
  )
}

function groupByDay(items: Appointment[]) {
  const days: { key: string; items: Appointment[] }[] = []
  for (const item of items) {
    const key = dayKey(item.startAt)
    const last = days[days.length - 1]
    if (last?.key === key) last.items.push(item)
    else days.push({ key, items: [item] })
  }
  return days
}

/** Следующая машина: время, пост, клиент, к оплате и отметка заезда в бокс. */
function NextCar({ snapshot, appointment, now, busy, onPay, onArrival }: {
  snapshot: AppSnapshot
  appointment: Appointment
  now: number
  busy: boolean
  onPay: () => void
  onArrival: () => void
}) {
  const quote = safeQuote(snapshot, appointment, now)
  const client = clientName(snapshot, appointment.userId)
  const car = carTitle(snapshot, appointment)
  const arrivedAt = appointment.arrivedAt
  const deadline = noShowAt(appointment)
  const minutesLeft = Math.ceil((deadline - now) / 60_000)
  const subscription = quote?.subscription ?? appointment.subscriptionId != null
  return (
    <section className="employee-next" aria-label="Следующая машина">
      <img src="/logo-white.png" alt="" width="512" height="512" />
      <span className="employee-chip">
        {arrivedAt != null ? <><Car size={17} />В боксе с {clockTime(arrivedAt)}</> : <><Clock size={17} />Следующая машина · {untilText(appointment.startAt, now)}</>}
      </span>
      <div className="employee-next-time">
        <strong>{clockTime(appointment.startAt)}</strong>
        {dayKey(appointment.startAt) !== dayKey(now) && <span>{relativeDay(appointment.startAt, now)}</span>}
        <b>Пост {appointment.post}</b>
      </div>
      <div className="employee-next-client">
        <div>
          <h2>{car || client}</h2>
          {car && client && <p>{client}</p>}
        </div>
        <PlateBadge plate={appointment.carPlate} region={appointment.carRegion} />
      </div>
      <p className="employee-next-services">{servicesText(snapshot, appointment)}</p>
      <span className="employee-chip">
        <Payments size={17} />
        {subscription ? 'По абонементу' : `К оплате ${money(quote?.moneyPaid ?? 0)}${quote && quote.bonusSpend > 0 ? ` · +${bonuses(quote.bonusSpend)}` : ''}`}
      </span>
      {/* Время записи наступило, а заезд не отмечен: через 20 минут после начала запись отменится как неявка. */}
      {arrivedAt == null && now >= appointment.startAt && (
        <div className="employee-next-warning" role="status">
          <Warning size={19} />
          <span>{minutesLeft > 0 && <b>Осталось {minutesLeft} мин. </b>}Отметьте заезд до {clockTime(deadline)} — иначе запись отменится как неявка</span>
        </div>
      )}
      <div className="employee-next-actions">
        <Button type="button" className="employee-on-hero" disabled={busy} onClick={onPay}>{subscription ? 'Завершить' : 'Принять оплату'}</Button>
        <Button type="button" className="employee-on-hero-soft" disabled={busy} onClick={onArrival}>
          {arrivedAt == null ? <Car size={19} /> : <Undo size={19} />}{arrivedAt == null ? 'Заехал в бокс' : 'Отменить заезд'}
        </Button>
      </div>
    </section>
  )
}

function QueueRow({ snapshot, appointment, now, withDay = true, onOpen }: {
  snapshot: AppSnapshot
  appointment: Appointment
  now: number
  withDay?: boolean
  onOpen?: () => void
}) {
  const expected = appointment.status === 'EXPECTED'
  const arrivedAt = appointment.arrivedAt
  const client = clientName(snapshot, appointment.userId)
  // Машина с записью на другой день уже в боксе: в списке дня у неё видна дата.
  const time = dayKey(appointment.startAt) === dayKey(now) || !withDay ? clockTime(appointment.startAt) : relativeDayTime(appointment.startAt, now)
  const title = appointment.walkIn
    ? `${clockTime(appointment.completedAt ?? appointment.startAt)} · Без записи`
    : [time, carTitle(snapshot, appointment)].filter(Boolean).join(' · ')
  const subtitle = [
    client,
    servicesText(snapshot, appointment),
    appointment.walkIn ? '' : `Пост ${appointment.post}`,
    expected && arrivedAt != null ? `В боксе с ${clockTime(arrivedAt)}` : '',
    cancelReasonText(appointment) ?? '',
  ].filter(Boolean).join(' · ')
  const tone = !expected ? (appointment.status === 'COMPLETED' ? 'success' : 'neutral') : arrivedAt != null ? 'brand' : 'warning'
  const icon = !expected ? (appointment.status === 'COMPLETED' ? <Check size={20} /> : <X size={20} />) : arrivedAt != null ? <Car size={20} /> : <Clock size={20} />
  const late = expected && arrivedAt == null && now >= appointment.startAt
  const amount = appointment.subscriptionId != null
    ? 'Абонемент'
    : money(expected ? (safeQuote(snapshot, appointment, now)?.moneyPaid ?? moneyPaid(appointment)) : moneyPaid(appointment))
  const content = (
    <>
      <span className={`employee-row-icon ${tone}`}>{icon}</span>
      <span className="employee-row-text">
        <strong>{title}</strong>
        {subtitle && <small>{subtitle}</small>}
        {late && <small className="employee-row-warning"><Warning size={15} />Отметьте заезд до {clockTime(noShowAt(appointment))}</small>}
      </span>
      <span className="employee-row-amount">
        <b>{amount}</b>
        {appointment.status === 'COMPLETED' && appointment.cashback > 0 && <small>+{bonuses(appointment.cashback)}</small>}
      </span>
    </>
  )
  return onOpen
    ? <button type="button" className="employee-row" onClick={onOpen}>{content}</button>
    : <div className="employee-row">{content}</div>
}

/** Посты мойки сейчас: машина в боксе, время по записи или свободен. */
function PostsCard({ snapshot, washId, posts, now }: { snapshot: AppSnapshot; washId: string; posts: number; now: number }) {
  const inBoxes = new Set(carsInBoxes(snapshot, washId).map((item) => item.post))
  const booked = new Set(snapshot.appointments.filter((item) => item.washId === washId && item.status === 'EXPECTED' && item.arrivedAt == null &&
    now >= item.startAt && now < item.startAt + item.durationMinutes * 60_000).map((item) => item.post))
  const free = freePosts(snapshot, washId, now)
  const today = dayKey(now)
  const left = snapshot.appointments.filter((item) => item.washId === washId && isReservationActive(item, now) && dayKey(item.startAt) === today).length
  return (
    <section className="surface employee-posts">
      <h2>Сейчас</h2>
      <ul className="employee-post-strip">
        {Array.from({ length: posts }, (_, index) => {
          const post = index + 1
          const state = inBoxes.has(post) ? 'in-box' : booked.has(post) ? 'booked' : 'free'
          const label = state === 'in-box' ? 'в боксе' : state === 'booked' ? 'по записи' : 'свободен'
          return <li key={post} className={state} aria-label={`Пост ${post}: ${label}`}>{state === 'in-box' ? <Car size={16} /> : post}</li>
        })}
      </ul>
      <div className="employee-post-legend" aria-hidden="true">
        <span><i className="in-box" />в боксе</span>
        <span><i className="booked" />по записи</span>
        <span><i className="free" />свободен</span>
      </div>
      <p>Свободно {free} из {posts} · в боксах: {inBoxes.size} · записей до конца дня: {left}</p>
    </section>
  )
}
