import { useMemo, useState } from 'react'
import { MAX_ACTIVE_PLANS } from '../../api/types'
import type { SubscriptionPlan } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import CardMembership from '../../components/icons/CardMembership'
import Groups from '../../components/icons/Groups'
import Plus from '../../components/icons/Plus'
import Search from '../../components/icons/Search'
import { Button, EmptyState, Field, StatusPill } from '../../components/ui'
import { plural } from '../../domain/time'
import { completedVisits, rulesFor, walletBalance } from '../../domain/loyalty'
import { useNow } from '../../hooks/useNow'
import { formatPhone, money, number } from '../../utils/format'
import { Note } from '../business/form'
import LoyaltyDialog from './LoyaltyDialog'
import { dateText, initials, ownerIdOf, ownerWashes } from './OwnerCommon'
import PlanDialog from './PlanDialog'

// Клиенты сети — как OwnerClients в Android, вместе с программой лояльности (OwnerLoyalty) и абонементами (OwnerPlans.kt).

function planTerms(plan: SubscriptionPlan) {
  return `${plan.visits} ${plural(plan.visits, 'мойка', 'мойки', 'моек')} · ${plan.validityDays} ${plural(plan.validityDays, 'день', 'дня', 'дней')} · мойка до ${money(plan.maxVisitTotal)}`
}

export default function OwnerClientsPage() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const ownerId = ownerIdOf(currentUser)
  const rules = rulesFor(snapshot, ownerId)
  const [query, setQuery] = useState('')
  const [editingRules, setEditingRules] = useState(false)
  const [planDialog, setPlanDialog] = useState<{ plan: SubscriptionPlan | null } | null>(null)

  const plans = snapshot.subscriptionPlans.filter((plan) => plan.ownerId === ownerId)
    .sort((a, b) => Number(b.active) - Number(a.active) || a.price - b.price)
  const onSale = plans.filter((plan) => plan.active).length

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
  const visible = rows.filter((row) => !search || row.user.name.toLowerCase().includes(search) || row.user.phone.includes(digits || search))

  return (
    <div className="page owner-page">
      <header className="page-header">
        <h1>Клиенты</h1>
        <p>Клиентов в сети: {rows.length}</p>
      </header>

      <section className="section-block">
        <button type="button" className="loyalty-card" onClick={() => setEditingRules(true)}>
          <span className="loyalty-card-head"><strong>Программа лояльности</strong><span>Изменить</span></span>
          <span className="loyalty-metrics">
            <span><b>{rules.cashbackPercent}%</b><small>кешбэк</small></span>
            <span><b>{rules.maxSpendPercent}%</b><small>можно бонусами</small></span>
            <span><b>{rules.validityDays}</b><small>дней живут</small></span>
          </span>
        </button>
      </section>

      <section className="section-block">
        <div className="surface plans-card">
          <div className="plans-head">
            <h2>Абонементы</h2>
            <Button variant="secondary" disabled={onSale >= MAX_ACTIVE_PLANS} onClick={() => setPlanDialog({ plan: null })}><Plus size={19} />Новый абонемент</Button>
          </div>
          <p className="muted">Клиент покупает абонемент картой в приложении. Абонемент покрывает одну основную услугу без дополнительных, не дороже указанной суммы.</p>
          {plans.length === 0 && <Note icon={<CardMembership size={20} />}>Абонементов пока нет. Создайте первый — например, «10 базовых моек» за 6 000 ₽ на 30 дней.</Note>}
          {plans.map((plan) => (
            <button type="button" className="plan-row" key={plan.id} onClick={() => setPlanDialog({ plan })}>
              <span className="plan-row-head"><strong>{plan.title}</strong><b>{money(plan.price)}</b></span>
              <small>{planTerms(plan)}</small>
              <StatusPill tone={plan.active ? 'success' : 'neutral'}>{plan.active ? 'В продаже' : 'Снят с продажи'}</StatusPill>
            </button>
          ))}
          {onSale >= MAX_ACTIVE_PLANS && <p className="muted">В сети может быть до {MAX_ACTIVE_PLANS} абонементов в продаже.</p>}
        </div>
      </section>

      <section className="section-block">
        <h2>Все клиенты</h2>
        <Field label="Имя или телефон" name="clientSearch" type="search" value={query} autoComplete="off" icon={<Search size={20} />}
          onChange={(event) => setQuery(event.target.value)} />
        {visible.length === 0 ? (
          <EmptyState icon={<Groups size={28} />} title="Клиенты не найдены">
            {rows.length ? 'Проверьте имя или телефон.' : 'Клиенты появятся после первых записей и оплат в ваших мойках.'}
          </EmptyState>
        ) : (
          <div className="client-list">
            {visible.map((row) => (
              <article className="surface client-card" key={row.user.id}>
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
              </article>
            ))}
          </div>
        )}
      </section>

      {editingRules && <LoyaltyDialog rules={rules} onClose={() => setEditingRules(false)} />}
      {planDialog && <PlanDialog plan={planDialog.plan} onSale={onSale} onClose={() => setPlanDialog(null)} />}
    </div>
  )
}
