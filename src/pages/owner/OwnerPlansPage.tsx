import { useState } from 'react'
import { MAX_ACTIVE_PLANS } from '../../api/types'
import type { SubscriptionPlan } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import CardMembership from '../../components/icons/CardMembership'
import Plus from '../../components/icons/Plus'
import { Button, StatusPill } from '../../components/ui'
import { DAY_MILLIS, plural } from '../../domain/time'
import { useNow } from '../../hooks/useNow'
import { money } from '../../utils/format'
import { Note } from '../business/form'
import { BackLink, ownerIdOf } from './OwnerCommon'
import PlanDialog from './PlanDialog'

function planTerms(plan: SubscriptionPlan) {
  return `${plan.visits} ${plural(plan.visits, 'мойка', 'мойки', 'моек')} · ${plan.validityDays} ${plural(plan.validityDays, 'день', 'дня', 'дней')} · мойка до ${money(plan.maxVisitTotal)}`
}

export default function OwnerPlansPage() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const ownerId = ownerIdOf(currentUser)
  const [planDialog, setPlanDialog] = useState<{ plan: SubscriptionPlan | null } | null>(null)
  const plans = snapshot.subscriptionPlans.filter((plan) => plan.ownerId === ownerId)
    .sort((a, b) => Number(b.active) - Number(a.active) || a.price - b.price)
  const onSale = plans.filter((plan) => plan.active).length
  const subscriptions = snapshot.subscriptions.filter((item) => item.ownerId === ownerId)
  const active = subscriptions.filter((item) => item.expiresAt > now && item.remainingVisits > 0)
  const remaining = active.reduce((sum, item) => sum + item.remainingVisits, 0)
  const expiring = active.filter((item) => item.expiresAt <= now + 7 * DAY_MILLIS).length
  const popular = plans.map((plan) => ({ plan, count: active.filter((item) => item.planId === plan.id).length }))
    .sort((a, b) => b.count - a.count)[0]

  return (
    <div className="page owner-page">
      <BackLink to="/owner/manage">Управление</BackLink>
      <header className="page-header page-header-row">
        <span><h1>Абонементы</h1><p>Тарифы и их использование клиентами</p></span>
        <Button variant="secondary" disabled={onSale >= MAX_ACTIVE_PLANS} onClick={() => setPlanDialog({ plan: null })}><Plus size={19} />Новый абонемент</Button>
      </header>

      <section className="owner-metrics subscription-metrics">
        <div className="surface metric-tile"><strong>{active.length}</strong><span>Активных абонементов</span></div>
        <div className="surface metric-tile"><strong>{remaining}</strong><span>Осталось посещений</span></div>
        <div className="surface metric-tile"><strong>{expiring}</strong><span>Истекает за 7 дней</span></div>
      </section>

      {popular && popular.count > 0 && (
        <div className="surface popular-plan">
          <span>Самый популярный у клиентов</span>
          <strong>{popular.plan.title}</strong>
          <small>{popular.count} {plural(popular.count, 'активный абонемент', 'активных абонемента', 'активных абонементов')}</small>
        </div>
      )}

      <section className="section-block">
        <div className="section-heading"><h2>Тарифы</h2><StatusPill tone="brand">{onSale} в продаже</StatusPill></div>
        {plans.length === 0 ? (
          <Note icon={<CardMembership size={20} />}>Абонементов пока нет. Создайте первый — например, «10 базовых моек» за 6 000 ₽ на 30 дней.</Note>
        ) : (
          <div className="plan-management-list">
            {plans.map((plan) => {
              const sold = subscriptions.filter((item) => item.planId === plan.id).length
              const current = active.filter((item) => item.planId === plan.id)
              const visitsLeft = current.reduce((sum, item) => sum + item.remainingVisits, 0)
              return (
                <button type="button" className="surface plan-management-row" key={plan.id} onClick={() => setPlanDialog({ plan })}>
                  <span className="plan-management-head"><strong>{plan.title}</strong><b>{money(plan.price)}</b></span>
                  <small>{planTerms(plan)}</small>
                  <span className="plan-management-bottom">
                    <StatusPill tone={plan.active ? 'success' : 'neutral'}>{plan.active ? 'В продаже' : 'Снят с продажи'}</StatusPill>
                    <small>{sold} куплено · {current.length} активных · {visitsLeft} посещений осталось</small>
                  </span>
                </button>
              )
            })}
          </div>
        )}
        {onSale >= MAX_ACTIVE_PLANS && <p className="muted plan-limit-note">В сети может быть до {MAX_ACTIVE_PLANS} абонементов в продаже.</p>}
      </section>
      {planDialog && <PlanDialog plan={planDialog.plan} onSale={onSale} onClose={() => setPlanDialog(null)} />}
    </div>
  )
}
