import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import CheckCircle from '../../components/icons/CheckCircle'
import ChevronRight from '../../components/icons/ChevronRight'
import ChevronDown from '../../components/icons/ChevronDown'
import TrendingUp from '../../components/icons/TrendingUp'
import { NO_SHOW_MINUTES } from '../../api/types'
import type { Appointment } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import { SectionHeading, StatusPill } from '../../components/ui'
import { ownerRevenue, ownerWashDay } from '../../domain/ownerOverview'
import { scheduleWashDayPath } from '../../domain/scheduleNavigation'
import { clockTime, dayKey, fullDate, plural, relativeDayTime, untilText } from '../../domain/time'
import { useNow } from '../../hooks/useNow'
import { money } from '../../utils/format'
import { activeNetwork, OperationRow, ownerIdOf, ownerWashes, PublicationBadge } from './OwnerCommon'
import OwnerAttention from './OwnerAttention'
import OwnerTeamToday from './OwnerTeamToday'
import OwnerRevenueAnalytics from './OwnerRevenueAnalytics'

export default function OwnerDashboardPage() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const today = dayKey(now)
  const ownerId = ownerIdOf(currentUser)
  const washes = useMemo(() => ownerWashes(snapshot, ownerId), [snapshot, ownerId])
  const network = activeNetwork(snapshot, ownerId)
  const [period, setPeriod] = useState<7 | 30>(7)
  const [analyticsOpen, setAnalyticsOpen] = useState(false)

  const washDays = useMemo(() => washes.map((wash) => ({ wash, day: ownerWashDay(snapshot, wash.id, now) })), [washes, snapshot, now])
  const revenue = useMemo(() => ownerRevenue(snapshot, ownerId, now, period), [snapshot, ownerId, now, period])
  const topServices = useMemo(() => {
    const washIds = new Set(washes.map((wash) => wash.id))
    const names = new Map(snapshot.services.map((service) => [service.id, service.name]))
    const counts = new Map<string, number>()
    for (const booking of snapshot.appointments) {
      if (booking.status !== 'COMPLETED' || !washIds.has(booking.washId)) continue
      const services = booking.serviceQuotes.length ? booking.serviceQuotes.map((quote) => quote.name) : booking.serviceIds.map((id) => names.get(id) ?? id)
      for (const name of services) counts.set(name, (counts.get(name) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4)
  }, [snapshot, washes])

  const totalPosts = washDays.reduce((sum, item) => sum + item.day.posts.length, 0)
  const freePosts = washDays.reduce((sum, item) => sum + item.day.freePosts, 0)
  const inBoxes = washDays.reduce((sum, item) => sum + item.day.posts.filter((post) => post.status === 'IN_BOX').length, 0)
  const upcoming = washDays.flatMap(({ wash, day }) => day.upcoming.map((appointment) => ({ wash, appointment })))
    .sort((a, b) => a.appointment.startAt - b.appointment.startAt)
  const operations = snapshot.operations.filter((operation) => operation.ownerId === ownerId).sort((a, b) => b.createdAt - a.createdAt).slice(0, 5)
  const clientName = (appointment: Appointment) => snapshot.users.find((user) => user.id === appointment.userId)?.name.trim() || 'Клиент'

  return (
    <div className="page owner-page">
      <header className="page-header">
        <h1>Обзор дня</h1>
        <p>{network ? `Сеть «${network.name}»` : `${washes.length} ${plural(washes.length, 'мойка', 'мойки', 'моек')}`} · {fullDate(now)}</p>
      </header>

      <div className="owner-today-grid">
        <section className="surface owner-day-card" aria-label="Состояние моек сегодня">
          <div className="owner-card-topline">
            <span className="owner-eyebrow"><i />Сегодня</span>
            {washes[0] && <Link className="text-action" to={scheduleWashDayPath(washes[0].id, today)}>Расписание<ChevronRight size={17} /></Link>}
          </div>
          <h2>{totalPosts === 0 ? 'Добавьте первую мойку' : freePosts > 0 ? `Свободно ${freePosts} из ${totalPosts}` : 'Все посты заняты'}</h2>
          <p>{upcoming.length > 0 ? `${upcoming.length} ${plural(upcoming.length, 'запись', 'записи', 'записей')} ещё ожидается сегодня` : 'Больше записей на сегодня нет'}</p>
          <div className="owner-day-stats">
            <span><strong>{totalPosts - freePosts}</strong><small>занято сейчас</small></span>
            <span><strong>{upcoming.length}</strong><small>ожидается</small></span>
            <span><strong>{inBoxes}</strong><small>в боксах</small></span>
          </div>
        </section>

        <section className="surface owner-revenue-card" aria-label="Выручка">
          <div className="owner-revenue-heading">
            <h2>Выручка</h2>
            <div className="segmented" role="group" aria-label="Период выручки">
              <button type="button" className={period === 7 ? 'active' : ''} aria-pressed={period === 7} onClick={() => setPeriod(7)}>7 дней</button>
              <button type="button" className={period === 30 ? 'active' : ''} aria-pressed={period === 30} onClick={() => setPeriod(30)}>30 дней</button>
            </div>
          </div>
          <strong className="owner-revenue-value">{money(revenue.revenue)}</strong>
          <p className={`owner-revenue-trend ${revenue.trend != null && revenue.trend < 0 ? 'negative' : ''}`}>
            {revenue.trend != null ? `${revenue.trend >= 0 ? '+' : '−'}${Math.abs(revenue.trend)}% к предыдущим ${period} дням` : revenue.revenue > 0 ? 'Первая выручка за этот период' : 'Оплат за этот период пока нет'}
          </p>
          <div className="owner-revenue-meta">
            <span><strong>{revenue.visits}</strong><small>{plural(revenue.visits, 'визит', 'визита', 'визитов')}</small></span>
            <span><strong>{money(revenue.averageCheck)}</strong><small>средний чек</small></span>
            <span><strong>{revenue.clients}</strong><small>{plural(revenue.clients, 'клиент', 'клиента', 'клиентов')}</small></span>
          </div>
          <button type="button" className="owner-revenue-more" aria-expanded={analyticsOpen} aria-controls="owner-revenue-analytics" onClick={() => setAnalyticsOpen((value) => !value)}>
            <TrendingUp size={18} />{analyticsOpen ? 'Скрыть аналитику' : 'График и таблица'}<ChevronDown size={17} className={analyticsOpen ? 'open' : ''} />
          </button>
          {analyticsOpen && <OwnerRevenueAnalytics snapshot={snapshot} ownerId={ownerId} now={now} period={period} id="owner-revenue-analytics" />}
        </section>
      </div>

      <OwnerAttention />

      <div className="owner-workspace">
        <section className="section-block owner-posts-section">
          <SectionHeading title="Посты сейчас" />
          <div className="owner-live-washes">
            {washes.length === 0 && <div className="surface note-block">Пока нет моек</div>}
            {washDays.map(({ wash, day }) => (
              <article className="surface owner-live-wash" key={wash.id}>
                <div className="owner-live-heading">
                  <div><Link to={`/owner/washes/${wash.id}`}><h3>{wash.name}</h3></Link><p>{day.freePosts} из {day.posts.length} свободно</p></div>
                  <PublicationBadge published={wash.published} />
                </div>
                <div className="owner-post-list">
                  {day.posts.map((post) => (
                    <Link className={`owner-post-card ${post.status.toLowerCase().replace('_', '-')}`} key={post.post}
                      to={scheduleWashDayPath(wash.id, dayKey(post.current?.startAt ?? post.next?.startAt ?? now))}
                      aria-label={`${wash.name}, пост ${post.post}: ${post.status === 'IN_BOX' ? 'в боксе' : post.status === 'BOOKED' ? 'по записи' : 'свободен'}`}>
                      <div className="owner-post-heading"><strong>Пост {post.post}</strong><span className="owner-post-status"><i />{post.status === 'IN_BOX' ? 'В боксе' : post.status === 'BOOKED' ? 'По записи' : 'Свободен'}</span></div>
                      <p>{post.current ? clientName(post.current) : post.next ? `Следующий: ${clientName(post.next)}` : 'Можно записать клиента'}</p>
                      <small>{postDetail(post, now)}</small>
                    </Link>
                  ))}
                </div>
                <OwnerTeamToday wash={wash} now={now} />
              </article>
            ))}
          </div>
        </section>

        <aside className="section-block owner-upcoming">
          <SectionHeading title="Ближайшие записи" action={upcoming.length > 0 ? <StatusPill tone="brand">{upcoming.length}</StatusPill> : undefined} />
          <div className="surface owner-upcoming-list">
            {upcoming.length === 0 ? (
              <div className="owner-upcoming-empty"><CheckCircle size={26} /><strong>Очередь свободна</strong><p>Новые записи появятся здесь автоматически.</p></div>
            ) : upcoming.slice(0, 5).map(({ wash, appointment }) => (
              <Link className="owner-upcoming-row" to={scheduleWashDayPath(wash.id, dayKey(appointment.startAt))} key={appointment.id}>
                <time dateTime={new Date(appointment.startAt).toISOString()}>{clockTime(appointment.startAt)}</time>
                <span><strong>{clientName(appointment)}</strong><small>{appointment.carTitle} {appointment.carPlate}</small><small>{wash.name} · пост {appointment.post}</small></span>
                <small className="owner-upcoming-until">{appointment.startAt <= now ? 'Сейчас' : untilText(appointment.startAt, now)}</small>
              </Link>
            ))}
            {washes[0] && <Link className="owner-upcoming-all" to={scheduleWashDayPath(washes[0].id, today)}>Всё расписание<ChevronRight size={18} /></Link>}
          </div>

          {topServices.length > 0 && (
            <section className="surface owner-popular">
              <h2>Популярные услуги</h2>
              {topServices.map(([name, count], index) => <div key={name}><span className="owner-service-rank">{String(index + 1).padStart(2, '0')}</span><span>{name}</span><strong>{count} {plural(count, 'визит', 'визита', 'визитов')}</strong></div>)}
            </section>
          )}
        </aside>
      </div>

      <section className="section-block">
        <SectionHeading title="Последние операции" action={operations.length > 0 ? <Link className="text-action" to="/owner/journal">Журнал</Link> : undefined} />
        {operations.length === 0
          ? <div className="surface note-block">Операций пока нет</div>
          : <div className="surface group-list">{operations.map((operation) => <OperationRow key={operation.id} operation={operation} snapshot={snapshot} withDay />)}</div>}
      </section>
    </div>
  )
}

function postDetail(post: { current: Appointment | null; next: Appointment | null }, now: number) {
  if (post.current?.arrivedAt != null) {
    const end = post.current.startAt + post.current.durationMinutes * 60_000
    return `${post.current.carTitle} · ${end > now ? `до ${clockTime(end)}` : 'можно завершить визит'}`
  }
  if (post.current) return `Ожидается до ${clockTime(post.current.startAt + NO_SHOW_MINUTES * 60_000)} · ${post.current.carTitle}`
  if (post.next) return `${relativeDayTime(post.next.startAt, now)} · ${post.next.carTitle}`
  return 'Открыть расписание'
}
