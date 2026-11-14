import { useState } from 'react'
import { api } from '../../api/client'
import { MAX_ACTIVE_PLANS } from '../../api/types'
import type { SubscriptionPlan } from '../../api/types'
import { Button, ConfirmDialog, Dialog, ErrorMessage, useToast } from '../../components/ui'
import { hasControl, textLength } from '../../domain/validation'
import { useAction } from '../../hooks/useAction'
import { HintedField, NumberField, Toggle } from '../business/form'

// Абонемент сети — как PlanSheet в Android (OwnerPlans.kt). Проверки — SubscriptionPlan.validate и domain.ValidatePlan на сервере.

type PlanFields = Pick<SubscriptionPlan, 'title' | 'visits' | 'price' | 'validityDays' | 'maxVisitTotal'>

/** Первая нарушенная граница — текстом сервера, иначе пусто. */
export function planProblem(plan: PlanFields) {
  const title = plan.title.trim()
  if (textLength(title) < 2 || textLength(title) > 60 || hasControl(plan.title)) return 'Название абонемента — от 2 до 60 символов'
  if (plan.visits < 1 || plan.visits > 100) return 'Количество моек — от 1 до 100'
  if (plan.price < 100 || plan.price > 100_000) return 'Цена абонемента — от 100 до 100 000 ₽'
  if (plan.validityDays < 1 || plan.validityDays > 365) return 'Срок действия — от 1 до 365 дней'
  if (plan.maxVisitTotal < 100 || plan.maxVisitTotal > 100_000) return 'Стоимость одной мойки — от 100 до 100 000 ₽'
  return ''
}

export default function PlanDialog({ plan, onSale, onClose }: { plan: SubscriptionPlan | null; onSale: number; onClose: () => void }) {
  const toast = useToast()
  const { run, loading, error, setError } = useAction()
  const [title, setTitle] = useState(plan?.title ?? '')
  const [visits, setVisits] = useState(plan ? String(plan.visits) : '10')
  const [price, setPrice] = useState(plan ? String(plan.price) : '')
  const [days, setDays] = useState(plan ? String(plan.validityDays) : '30')
  const [cap, setCap] = useState(plan ? String(plan.maxVisitTotal) : '800')
  const [active, setActive] = useState(plan?.active ?? true)
  const [confirmOff, setConfirmOff] = useState(false)
  const fields: PlanFields = { title: title.trim(), visits: Number(visits), price: Number(price), validityDays: Number(days), maxVisitTotal: Number(cap) }
  const problem = planProblem(fields)
  // Сервер проверяет предел только при создании; при возврате в продажу проверяем здесь, как при создании.
  const overLimit = Boolean(plan && !plan.active && active && onSale >= MAX_ACTIVE_PLANS)

  async function save() {
    const saved = await run(() => (plan ? api.updatePlan(plan.id, { ...fields, active }) : api.createPlan(fields)))
    setConfirmOff(false)
    if (!saved) return
    toast(plan && plan.active && !active ? 'Абонемент снят с продажи' : 'Сохранено')
    onClose()
  }

  function submit() {
    if (problem || overLimit) return
    setError('')
    // Снятие с продажи — с подтверждением: клиенты сразу перестанут видеть абонемент.
    if (plan?.active && !active) setConfirmOff(true)
    else void save()
  }

  if (confirmOff && plan) {
    return (
      <ConfirmDialog title={`Снять «${plan.title}» с продажи?`} confirm="Снять с продажи" danger loading={loading}
        onClose={() => setConfirmOff(false)} onConfirm={() => void save()}>
        <p>Клиенты больше не смогут купить этот абонемент. Уже купленные абонементы продолжат действовать на прежних условиях. Вернуть абонемент в продажу можно в любой момент.</p>
      </ConfirmDialog>
    )
  }

  return (
    <Dialog title={plan ? 'Изменить абонемент' : 'Новый абонемент'} description="Купленные абонементы сохраняют условия, за которые клиент заплатил."
      onClose={onClose} locked={loading}>
      <form className="dialog-form" onSubmit={(event) => { event.preventDefault(); submit() }}>
        <HintedField label="Название" value={title} maxLength={60} disabled={loading} hint="Например, «10 базовых моек»"
          onChange={(event) => setTitle(event.target.value)} />
        <div className="form-grid">
          <NumberField label="Количество моек" value={visits} onValue={setVisits} digits={3} disabled={loading} />
          <NumberField label="Цена" value={price} onValue={setPrice} digits={6} suffix="₽" disabled={loading} />
          <NumberField label="Срок действия, дней" value={days} onValue={setDays} digits={3} disabled={loading} />
          <NumberField label="Стоимость одной мойки до" value={cap} onValue={setCap} digits={6} suffix="₽" disabled={loading} />
        </div>
        <p className="form-hint">Одна основная услуга без дополнительных</p>
        {plan && (
          <div className="surface-soft-box">
            <Toggle label="В продаже" checked={active} onChange={setActive} disabled={loading} />
          </div>
        )}
        <ErrorMessage>{error || (overLimit ? 'В сети может быть до 10 абонементов в продаже.' : '') || (title.trim() && price ? problem : '')}</ErrorMessage>
        <Button type="submit" loading={loading} disabled={Boolean(problem) || overLimit}>Сохранить абонемент</Button>
      </form>
    </Dialog>
  )
}
