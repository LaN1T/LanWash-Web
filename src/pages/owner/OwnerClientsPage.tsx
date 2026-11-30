import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSession } from '../../auth/AuthContext'
import CardMembership from '../../components/icons/CardMembership'
import Groups from '../../components/icons/Groups'
import Search from '../../components/icons/Search'
import { EmptyState, Field } from '../../components/ui'
import { DAY_MILLIS, plural } from '../../domain/time'
import { completedVisits, walletBalance } from '../../domain/loyalty'
import { useNow } from '../../hooks/useNow'
import { formatPhone, money, number } from '../../utils/format'
import { BackLink, dateText, initials, ownerIdOf, ownerWashes } from './OwnerCommon'

// Клиенты сети: контакты, посещения, оплаты, бонусы и активные абонементы.

export default function OwnerClientsPage() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const ownerId = ownerIdOf(currentUser)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'new' | 'regular' | 'risk' | 'subscription' | 'expiring'>('all')

  const rows = useMemo(() => {
    const washIds = new Set(ownerWashes(snapshot, ownerId).map((wash) => wash.id))
    const visits = new Map<string, { count: number; paid: number; last: number | null }>()
    for (const visit of completedVisits(snapshot)) {
      if (visit.ownerId !== ownerId) continue
      const current = visits.get(visit.userId) ?? { count: 0, paid: 0, last: null }
      visits.set(visit.userId, { count: current.count + 1, paid: current.paid + visit.moneyPaid, last: Math.max(current.last ?? 0, visit.completedAt) })
    }
    return snapshot.users
      .filter((user) => user.role === 'CLIENT' && (
        snapshot.appointments.some((booking) => booking.userId === user.id && washIds.has(booking.washId)) ||
        snapshot.operations.some((operation) => operation.userId === user.id && operation.ownerId === ownerId)))
      .map((user) => {
        const own = visits.get(user.id) ?? { count: 0, paid: 0, last: null }
        const subscriptions = snapshot.subscriptions.filter((item) => item.userId === user.id && item.ownerId === ownerId && item.expiresAt > now && item.remainingVisits > 0)
        return { user, visits: own.count, paid: own.paid, last: own.last, bonus: walletBalance(snapshot, user.id, ownerId, now), subscriptions }
      })
      .sort((a, b) => b.paid - a.paid)
  }, [snapshot, ownerId, now])

  const search = query.trim().toLowerCase()
  const digits = search.replace(/\D/g, '')
  const visible = rows.filter((row) => {
    if (filter === 'new' && row.visits > 1) return false
    if (filter === 'regular' && row.visits < 3) return false
    if (filter === 'risk' && (!row.last || row.last >= now - 30 * DAY_MILLIS)) return false
    if (filter === 'subscription' && row.subscriptions.length === 0) return false
    if (filter === 'expiring' && !snapshot.bonusLots.some((lot) => lot.userId === row.user.id && lot.ownerId === ownerId && lot.remaining > 0 && lot.expiresAt > now && lot.expiresAt <= now + 7 * DAY_MILLIS)) return false
    return !search || row.user.name.toLowerCase().includes(search) || row.user.phone.includes(digits || search)
  })

  return (
    <div className="page owner-page">
      <BackLink to="/owner/manage">Управление</BackLink>
      <header className="page-header">
        <h1>Клиенты</h1>
        <p>Клиентов в сети: {rows.length}</p>
      </header>

      <section className="section-block">
        <h2>Все клиенты</h2>
        <div className="network-tabs client-filters" role="group" aria-label="Фильтр клиентов">
          {([
            ['all', 'Все'], ['new', 'Новые'], ['regular', 'Постоянные'], ['risk', 'Больше 30 дней'], ['subscription', 'С абонементом'], ['expiring', 'Бонусы сгорят'],
          ] as const).map(([value, label]) => <button type="button" key={value} className={filter === value ? 'active' : ''} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}
        </div>
        <Field label="Имя или телефон" name="clientSearch" type="search" value={query} autoComplete="off" icon={<Search size={20} />}
          onChange={(event) => setQuery(event.target.value)} />
        {visible.length === 0 ? (
          <EmptyState icon={<Groups size={28} />} title="Клиенты не найдены">
            {rows.length ? 'Проверьте имя или телефон.' : 'Клиенты появятся после первых записей и оплат в ваших мойках.'}
          </EmptyState>
        ) : (
          <div className="client-list">
            {visible.map((row) => (
              <Link className="surface client-card" to={`/owner/clients/${row.user.id}`} key={row.user.id}>
                <div className="employee-head">
                  <span className="employee-avatar" aria-hidden="true">{initials(row.user.name)}</span>
                  <span>
                    <strong>{row.user.name}</strong>
                    <small>{formatPhone(row.user.phone)} · {row.last ? `Последний визит: ${dateText(row.last)}` : 'Завершённых посещений пока нет'}</small>
                  </span>
                </div>
                <div className="client-metrics">
                  <span><b>{row.visits}</b><small>Посещения</small></span>
                  <span><b>{money(row.paid)}</b><small>Оплачено</small></span>
                  <span><b>{number(row.bonus)}</b><small>Бонусы</small></span>
                </div>
                {row.subscriptions.map((subscription) => (
                  <p className="client-subscription" key={subscription.id}>
                    <CardMembership size={17} />
                    Абонемент «{subscription.title}»: осталось {subscription.remainingVisits} {plural(subscription.remainingVisits, 'мойка', 'мойки', 'моек')} · до {dateText(subscription.expiresAt)}
                  </p>
                ))}
              </Link>
            ))}
          </div>
        )}
      </section>

    </div>
  )
}
