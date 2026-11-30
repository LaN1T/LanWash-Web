import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import Car from '../../components/icons/Car'
import LocalCarWash from '../../components/icons/LocalCarWash'
import Receipt from '../../components/icons/Receipt'
import { useSession } from '../../auth/AuthContext'
import { SectionHeading, StatusPill } from '../../components/ui'
import { DAY_MILLIS, dayKey, plural, startOfDay } from '../../domain/time'
import { carsInBoxes, completedVisits, freePosts, isReservationActive } from '../../domain/loyalty'
import { useNow } from '../../hooks/useNow'
import { money } from '../../utils/format'
import { activeNetwork, compactMoney, OperationRow, ownerIdOf, ownerWashes, PublicationBadge } from './OwnerCommon'
import OwnerAttention from './OwnerAttention'

// Обзор владельца — как OwnerOverview в Android: выручка за неделю, посты «сейчас», визиты по дням,
// популярные услуги, показатели за 30 дней и переходы к управлению. Выручка — оплаченные деньгами визиты
// (записи и принятые чеки), те же суммы, что операции «Оплата» в журнале.

const weekdayFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', weekday: 'short' })

export default function OwnerDashboardPage() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const ownerId = ownerIdOf(currentUser)
  const washes = useMemo(() => ownerWashes(snapshot, ownerId), [snapshot, ownerId])
  const network = activeNetwork(snapshot, ownerId)

  const data = useMemo(() => {
    const washIds = new Set(washes.map((wash) => wash.id))
    const weekCutoff = now - 7 * DAY_MILLIS
    const monthCutoff = now - 30 * DAY_MILLIS
    const completed = completedVisits(snapshot).filter((visit) => visit.ownerId === ownerId && visit.completedAt >= monthCutoff && visit.completedAt <= now)
    const week = completed.filter((visit) => visit.completedAt >= weekCutoff)
    const previous = completed.filter((visit) => visit.completedAt < weekCutoff && visit.completedAt >= now - 14 * DAY_MILLIS)
    const subscriptionWeek = snapshot.appointments.filter((visit) => washIds.has(visit.washId) && visit.status === 'COMPLETED' && (visit.completedAt ?? 0) >= weekCutoff && visit.subscriptionId).length
    const sum = (items: typeof completed) => items.reduce((total, visit) => total + visit.moneyPaid, 0)
    const today = startOfDay(now)
    const days = Array.from({ length: 7 }, (_, index) => today - (6 - index) * DAY_MILLIS + 12 * 60 * 60_000)
    const counts = days.map((day) => completed.filter((visit) => dayKey(visit.completedAt) === dayKey(day)).length)
    const serviceName = new Map(snapshot.services.map((service) => [service.id, service.name]))
    const popularity = new Map<string, number>()
    for (const booking of snapshot.appointments) {
      if (booking.status !== 'COMPLETED' || !washIds.has(booking.washId)) continue
      const names = booking.serviceQuotes.length ? booking.serviceQuotes.map((quote) => quote.name) : booking.serviceIds.map((id) => serviceName.get(id) ?? id)
      for (const name of names) popularity.set(name, (popularity.get(name) ?? 0) + 1)
    }
    const topServices = [...popularity.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
    return {
      weekRevenue: sum(week),
      previousRevenue: sum(previous),
      subscriptionShare: week.length ? Math.round(subscriptionWeek * 100 / week.length) : 0,
      weekVisits: week.length,
      monthRevenue: sum(completed),
      clients: new Set(completed.map((visit) => visit.userId)).size,
      days,
      counts,
      topServices,
      pending: snapshot.appointments.filter((booking) => washIds.has(booking.washId) && isReservationActive(booking, now)).length,
    }
  }, [snapshot, ownerId, washes, now])

  const operations = snapshot.operations.filter((operation) => operation.ownerId === ownerId).sort((a, b) => b.createdAt - a.createdAt).slice(0, 5)
  const firstName = currentUser.name.trim().split(/\s+/)[0] ?? ''
  const trend = data.previousRevenue > 0 ? Math.round((data.weekRevenue - data.previousRevenue) * 100 / data.previousRevenue) : null

  return (
    <div className="page owner-page">
      <header className="page-header">
        <h1>Добрый день{firstName ? `, ${firstName}` : ''}</h1>
        <p>{network ? `Сеть «${network.name}»` : `${washes.length} ${plural(washes.length, 'мойка', 'мойки', 'моек')}`}</p>
      </header>

      <section className="owner-hero">
        <img src="/logo-white.png" alt="" />
        <span>Выручка · 7 дней</span>
        <strong>{money(data.weekRevenue)}</strong>
        <small className="owner-hero-trend">{trend === null ? (data.weekRevenue > 0 ? 'Выручка появилась за эти 7 дней' : 'За прошлые 7 дней выручки не было') : `${trend >= 0 ? '+' : '−'}${Math.abs(trend)}% к прошлым 7 дням`} · По абонементам {data.subscriptionShare}% визитов</small>
        <div className="owner-hero-chips">
          <span><LocalCarWash size={16} />{data.weekVisits} {plural(data.weekVisits, 'визит', 'визита', 'визитов')}</span>
          <span><Receipt size={16} />Средний чек {money(data.weekVisits > 0 ? Math.floor(data.weekRevenue / data.weekVisits) : 0)}</span>
        </div>
      </section>

      <OwnerAttention />

      <div className="owner-dashboard-grid">
        <section className="section-block owner-now">
          <h2>Сейчас</h2>
          <div className="surface group-list">
            {washes.length === 0 && <p className="note-block">Пока нет моек</p>}
            {washes.map((wash, index) => {
              const inBoxes = new Set(carsInBoxes(snapshot, wash.id).map((booking) => booking.post))
              const booked = new Set(snapshot.appointments
                .filter((booking) => booking.washId === wash.id && booking.status === 'EXPECTED' && booking.arrivedAt == null &&
                  now >= booking.startAt && now < booking.startAt + booking.durationMinutes * 60_000)
                .map((booking) => booking.post))
              const todayLeft = snapshot.appointments.filter((booking) => booking.washId === wash.id && isReservationActive(booking, now) &&
                dayKey(booking.startAt) === dayKey(now)).length
              return (
                <div className="now-row" key={wash.id}>
                  <div className="now-title">
                    <Link to={`/owner/washes/${wash.id}`}><strong>{wash.name}</strong></Link>
                    <PublicationBadge published={wash.published} />
                  </div>
                  <div className="post-strip" role="img" aria-label={`Постов: ${wash.posts}. В боксе: ${inBoxes.size}. По записи: ${booked.size}.`}>
                    {Array.from({ length: wash.posts }, (_, post) => post + 1).map((post) => {
                      const inBox = inBoxes.has(post)
                      const reserved = !inBox && booked.has(post)
                      return <span key={post} className={inBox ? 'in-box' : reserved ? 'booked' : ''}>{inBox ? <Car size={16} /> : post}</span>
                    })}
                  </div>
                  {index === washes.length - 1 && (
                    <div className="post-legend" aria-hidden="true">
                      <span><i className="in-box" />в боксе</span>
                      <span><i className="booked" />по записи</span>
                      <span><i />свободен</span>
                    </div>
                  )}
                  <p>Свободно {freePosts(snapshot, wash.id, now)} из {wash.posts} · в боксах: {inBoxes.size} · записей до конца дня: {todayLeft}</p>
                </div>
              )
            })}
          </div>
        </section>

        <section className="section-block">
          <div className="surface chart-card">
            <div className="chart-heading">
              <h2>Визиты по дням</h2>
              <StatusPill tone="brand">Всего {data.counts.reduce((sum, count) => sum + count, 0)}</StatusPill>
            </div>
            <WeekChart counts={data.counts} labels={data.days.map((day) => weekdayFormat.format(day))} />
          </div>
        </section>
      </div>

      {data.topServices.length > 0 && (
        <section className="section-block">
          <div className="surface top-services">
            <h2>Популярные услуги</h2>
            {(() => {
              const total = Math.max(1, data.topServices.reduce((sum, [, count]) => sum + count, 0))
              const max = Math.max(1, ...data.topServices.map(([, count]) => count))
              return data.topServices.map(([name, count]) => (
                <div className="top-service" key={name}>
                  <div><span>{name}</span><small>{count} · {Math.floor((count * 100) / total)}%</small></div>
                  <span className="top-service-bar"><i style={{ width: `${(count / max) * 100}%` }} /></span>
                </div>
              ))
            })()}
          </div>
        </section>
      )}

      <section className="section-block owner-metrics">
        <div className="surface metric-tile"><strong>{compactMoney(data.monthRevenue)}</strong><span>Выручка за 30 дней</span></div>
        <div className="surface metric-tile"><strong>{data.clients}</strong><span>Клиенты</span></div>
        <div className="surface metric-tile"><strong>{data.pending}</strong><span>Ожидаемые записи</span></div>
      </section>

      <section className="section-block">
        <SectionHeading title="Последние операции" action={operations.length > 0 ? <Link className="text-action" to="/owner/journal">Журнал</Link> : undefined} />
        {operations.length === 0
          ? <div className="surface note-block">Операций пока нет</div>
          : <div className="surface group-list">{operations.map((operation) => <OperationRow key={operation.id} operation={operation} snapshot={snapshot} withDay />)}</div>}
      </section>

    </div>
  )
}

/** Визиты за 7 дней: столбики с подписью значения, сегодня — ярким цветом, пустая неделя — с подсказкой. */
function WeekChart({ counts, labels }: { counts: number[]; labels: string[] }) {
  const total = counts.reduce((sum, count) => sum + count, 0)
  const max = Math.max(1, ...counts)
  return (
    <div className="week-chart" role="img" aria-label={`Всего посещений: ${total}. Максимум за день: ${Math.max(0, ...counts)}.`}>
      <div className="week-bars">
        {counts.map((count, index) => (
          <span key={index} className={index === counts.length - 1 ? 'today' : ''}>
            <small>{count > 0 ? count : ''}</small>
            <span className="week-bar-track">
              {count > 0 ? <i style={{ height: `${Math.max(10, (count / max) * 100)}%` }} /> : <b />}
            </span>
          </span>
        ))}
      </div>
      <div className="week-labels" aria-hidden="true">
        {labels.map((label, index) => <span key={index} className={index === labels.length - 1 ? 'today' : ''}>{label}</span>)}
      </div>
      {total === 0 && <p className="muted">Визитов за неделю пока нет. График заполнится после первых оплат.</p>}
    </div>
  )
}
