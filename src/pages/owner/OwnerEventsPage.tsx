import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { Review } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import CalendarDays from '../../components/icons/CalendarDays'
import CardMembership from '../../components/icons/CardMembership'
import CheckCircle from '../../components/icons/CheckCircle'
import Receipt from '../../components/icons/Receipt'
import Reviews from '../../components/icons/Reviews'
import Warning from '../../components/icons/Warning'
import { EmptyState, ErrorMessage } from '../../components/ui'
import { DAY_MILLIS, dayMonthTime, plural, relativeDayTime } from '../../domain/time'
import { useNow } from '../../hooks/useNow'
import { money } from '../../utils/format'
import { ownerIdOf } from './OwnerCommon'

type EventItem = { id: string; title: string; detail: string; time: number; to: string; icon: 'receipt' | 'review' | 'subscription' | 'no-show' }

export default function OwnerEventsPage() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const ownerId = ownerIdOf(currentUser)
  const [reviews, setReviews] = useState<Review[]>([])
  const [error, setError] = useState('')

  useEffect(() => { api.ownerReviews().then(setReviews).catch((cause) => setError(cause instanceof Error ? cause.message : 'Не удалось загрузить события')) }, [])
  const events: EventItem[] = []
  for (const claim of snapshot.receiptClaims.filter((item) => item.approved === null && snapshot.washes.some((wash) => wash.id === item.washId && wash.ownerId === ownerId))) {
    events.push({ id: `receipt-${claim.id}`, title: 'Чек ждёт решения кассира', detail: `${money(claim.amount)} · ${snapshot.washes.find((wash) => wash.id === claim.washId)?.name ?? 'Мойка'}`, time: claim.createdAt, to: `/owner/washes/${claim.washId}#employees`, icon: 'receipt' })
  }
  for (const review of reviews.filter((item) => !item.replyText)) {
    events.push({ id: `review-${review.id}`, title: 'Отзыв без ответа', detail: `${review.author} · ${review.rating} из 5${review.text ? ` · «${review.text}»` : ''}`, time: review.createdAt, to: '/owner/reviews', icon: 'review' })
  }
  for (const subscription of snapshot.subscriptions.filter((item) => item.ownerId === ownerId && item.remainingVisits > 0 && item.expiresAt > now && item.expiresAt <= now + 7 * DAY_MILLIS)) {
    events.push({ id: `subscription-${subscription.id}`, title: 'Абонемент скоро истекает', detail: `${subscription.title} · осталось ${subscription.remainingVisits} ${plural(subscription.remainingVisits, 'посещение', 'посещения', 'посещений')}`, time: subscription.expiresAt, to: '/owner/manage/subscriptions', icon: 'subscription' })
  }
  for (const visit of snapshot.appointments.filter((item) => snapshot.washes.find((wash) => wash.id === item.washId)?.ownerId === ownerId && item.cancelReason === 'NO_SHOW' && item.startAt >= now - 7 * DAY_MILLIS)) {
    events.push({ id: `no-show-${visit.id}`, title: 'Клиент не приехал', detail: `${visit.carTitle} ${visit.carPlate} · ${snapshot.washes.find((wash) => wash.id === visit.washId)?.name ?? 'Мойка'}`, time: visit.startAt, to: '/owner/schedule', icon: 'no-show' })
  }
  events.sort((a, b) => b.time - a.time)
  const upcoming = snapshot.appointments.filter((visit) => snapshot.washes.find((wash) => wash.id === visit.washId)?.ownerId === ownerId && visit.status === 'EXPECTED' && visit.startAt >= now).sort((a, b) => a.startAt - b.startAt).slice(0, 10)

  return (
    <div className="page owner-page">
      <header className="page-header"><h1>События</h1><p>Задачи, записи и сроки по вашей сети</p></header>
      <ErrorMessage>{error}</ErrorMessage>
      <section className="section-block owner-events-section">
        <h2>Требует внимания</h2>
        {events.length === 0 ? <EmptyState icon={<CheckCircle size={30} />} title="Срочных событий нет">Новые чеки, отзывы без ответа и ближайшие сроки появятся здесь.</EmptyState> : (
          <div className="surface group-list">
            {events.slice(0, 20).map((event) => (
              <Link className="owner-event-row" to={event.to} key={event.id}>
                <span className={`owner-event-icon ${event.icon}`}>{event.icon === 'receipt' ? <Receipt size={21} /> : event.icon === 'review' ? <Reviews size={21} /> : event.icon === 'subscription' ? <CardMembership size={21} /> : <Warning size={21} />}</span>
                <span><strong>{event.title}</strong><small>{event.detail}</small><small>{relativeDayTime(event.time, now)}</small></span>
              </Link>
            ))}
          </div>
        )}
      </section>
      <section className="section-block">
        <h2>Ближайшие записи</h2>
        {upcoming.length === 0 ? <div className="surface note-block">Предстоящих записей нет.</div> : (
          <div className="surface group-list">
            {upcoming.map((visit) => {
              const client = snapshot.users.find((user) => user.id === visit.userId)
              return <Link className="owner-event-row" to="/owner/schedule" key={visit.id}><span className="owner-event-icon booking"><CalendarDays size={21} /></span><span><strong>{dayMonthTime(visit.startAt)} · пост {visit.post}</strong><small>{client?.name ?? 'Клиент'} · {visit.carTitle} {visit.carPlate}</small><small>{snapshot.washes.find((wash) => wash.id === visit.washId)?.name}</small></span></Link>
            })}
          </div>
        )}
      </section>
    </div>
  )
}
