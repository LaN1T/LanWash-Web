import { useParams } from 'react-router-dom'
import { useSession } from '../../auth/AuthContext'
import CardMembership from '../../components/icons/CardMembership'
import Groups from '../../components/icons/Groups'
import { EmptyState, StatusPill } from '../../components/ui'
import { DAY_MILLIS, dayMonthTime, plural } from '../../domain/time'
import { completedVisits, walletBalance } from '../../domain/loyalty'
import { useNow } from '../../hooks/useNow'
import { formatPhone, money, number } from '../../utils/format'
import { BackLink, dateText, initials, OperationRow, ownerIdOf } from './OwnerCommon'

export default function OwnerClientPage() {
  const { clientId = '' } = useParams()
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const ownerId = ownerIdOf(currentUser)
  const user = snapshot.users.find((item) => item.id === clientId && item.role === 'CLIENT')
  if (!user) return <div className="page owner-page"><BackLink to="/owner/clients">Клиенты</BackLink><EmptyState icon={<Groups size={30} />} title="Клиент не найден">Он мог быть удалён или не принадлежит вашей сети.</EmptyState></div>

  const visits = completedVisits(snapshot).filter((visit) => visit.userId === user.id && visit.ownerId === ownerId).sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0))
  const paid = visits.reduce((sum, visit) => sum + visit.moneyPaid, 0)
  const upcoming = snapshot.appointments.filter((visit) => visit.userId === user.id && snapshot.washes.find((wash) => wash.id === visit.washId)?.ownerId === ownerId && visit.status === 'EXPECTED').sort((a, b) => a.startAt - b.startAt)
  const subscriptions = snapshot.subscriptions.filter((item) => item.userId === user.id && item.ownerId === ownerId).sort((a, b) => a.expiresAt - b.expiresAt)
  const lots = snapshot.bonusLots.filter((lot) => lot.userId === user.id && lot.ownerId === ownerId && lot.remaining > 0).sort((a, b) => a.expiresAt - b.expiresAt)
  const operations = snapshot.operations.filter((operation) => operation.userId === user.id && operation.ownerId === ownerId).sort((a, b) => b.createdAt - a.createdAt).slice(0, 10)
  const balance = walletBalance(snapshot, user.id, ownerId, now)

  return (
    <div className="page owner-page client-detail-page">
      <BackLink to="/owner/clients">Клиенты</BackLink>
      <header className="client-detail-header">
        <span className="client-detail-avatar" aria-hidden="true">{initials(user.name)}</span>
        <span><h1>{user.name}</h1><p>{formatPhone(user.phone)}</p></span>
      </header>

      <section className="owner-metrics">
        <div className="surface metric-tile"><strong>{visits.length}</strong><span>Завершённых визитов</span></div>
        <div className="surface metric-tile"><strong>{money(paid)}</strong><span>Оплачено</span></div>
        <div className="surface metric-tile"><strong>{number(balance)}</strong><span>Бонусов доступно</span></div>
      </section>

      {subscriptions.length > 0 && (
        <section className="section-block"><h2>Абонементы</h2><div className="client-subscription-list">
          {subscriptions.map((subscription) => {
            const active = subscription.expiresAt > now && subscription.remainingVisits > 0
            return <div className="surface client-subscription-card" key={subscription.id}><CardMembership size={22} /><div><strong>{subscription.title}</strong><p>Осталось {subscription.remainingVisits} {plural(subscription.remainingVisits, 'посещение', 'посещения', 'посещений')} · до {dateText(subscription.expiresAt)}</p></div><StatusPill tone={active ? 'success' : 'neutral'}>{active ? 'Активен' : 'Завершён'}</StatusPill></div>
          })}
        </div></section>
      )}

      {upcoming.length > 0 && (
        <section className="section-block"><h2>Предстоящие записи</h2><div className="surface group-list">
          {upcoming.map((visit) => <div className="client-visit-row" key={visit.id}><span><strong>{dayMonthTime(visit.startAt)}</strong><small>{snapshot.washes.find((wash) => wash.id === visit.washId)?.name} · пост {visit.post}</small></span><b>{money(visit.total)}</b></div>)}
        </div></section>
      )}

      <section className="section-block"><h2>История визитов</h2>
        {visits.length === 0 ? <div className="surface note-block">Завершённых визитов пока нет.</div> : <div className="surface group-list">
          {visits.slice(0, 15).map((visit) => <div className="client-visit-row" key={visit.sourceId}><span><strong>{snapshot.washes.find((wash) => wash.id === visit.washId)?.name ?? 'Мойка'}</strong><small>{visit.completedAt ? dayMonthTime(visit.completedAt) : ''}</small></span><b>{money(visit.moneyPaid)}</b></div>)}
        </div>}
      </section>

      {lots.length > 0 && (
        <section className="section-block"><h2>Бонусы по срокам</h2><div className="surface group-list">
          {lots.map((lot) => <div className="client-visit-row" key={lot.id}><span><strong>{number(lot.remaining)} {plural(lot.remaining, 'бонус', 'бонуса', 'бонусов')}</strong><small>{lot.expiresAt <= now + 7 * DAY_MILLIS ? 'Скоро сгорит · ' : ''}до {dateText(lot.expiresAt)}</small></span>{lot.expiresAt <= now + 7 * DAY_MILLIS && <StatusPill tone="warning">Скоро сгорит</StatusPill>}</div>)}
        </div></section>
      )}

      {operations.length > 0 && (
        <section className="section-block"><h2>Последние операции</h2><div className="surface group-list">{operations.map((operation) => <OperationRow key={operation.id} operation={operation} snapshot={snapshot} />)}</div></section>
      )}
    </div>
  )
}
