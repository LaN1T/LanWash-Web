import { useState } from 'react'
import { api } from '../../api/client'
import type { LoyaltyRules } from '../../api/types'
import Info from '../../components/icons/Info'
import { Button, Dialog, ErrorMessage, useToast } from '../../components/ui'
import { DAY_MILLIS, plural } from '../../domain/time'
import { useAction } from '../../hooks/useAction'
import { money, number } from '../../utils/format'
import { Note } from '../business/form'
import { dateText } from './OwnerCommon'

// Программа лояльности — как OwnerLoyalty в Android: пример для клиента и три ползунка.
// Границы — как domain.ValidateRules на сервере: кешбэк 0–50 %, списание 0–100 %, срок 1–365 дней.

export default function LoyaltyDialog({ rules, onClose }: { rules: LoyaltyRules; onClose: () => void }) {
  const toast = useToast()
  const { run, loading, error } = useAction()
  const [cashback, setCashback] = useState(rules.cashbackPercent)
  const [spend, setSpend] = useState(rules.maxSpendPercent)
  const [days, setDays] = useState(rules.validityDays)
  const changed = cashback !== rules.cashbackPercent || spend !== rules.maxSpendPercent || days !== rules.validityDays
  const earned = Math.floor((1000 * cashback) / 100)

  async function save() {
    if (!(await run(() => api.updateLoyaltyRules(cashback, spend, days)))) return
    toast('Сохранено')
    onClose()
  }

  return (
    <Dialog title="Программа лояльности" description="Один бонусный кошелёк работает на всех мойках вашей сети." onClose={onClose} locked={loading} wide>
      <div className="dialog-form">
        <div className="loyalty-example">
          <span>Клиент моет машину за 1 000 ₽</span>
          <strong>Получит {number(earned)} {plural(earned, 'бонус', 'бонуса', 'бонусов')}</strong>
          <p>В следующий раз сможет оплатить ими до {money(Math.floor((1000 * spend) / 100))}. Если не потратит, бонусы сгорят {dateText(Date.now() + days * DAY_MILLIS)}.</p>
        </div>
        <RuleSlider title="Кешбэк, %" value={`${cashback}%`} hint="От 0 до 50% денежной части оплаты" current={cashback} min={0} max={50} disabled={loading} onChange={setCashback} />
        <RuleSlider title="Максимум списания, %" value={`${spend}%`} hint="От 0 до 100% стоимости посещения" current={spend} min={0} max={100} disabled={loading} onChange={setSpend} />
        <RuleSlider title="Срок действия, дней" value={`${days} ${plural(days, 'день', 'дня', 'дней')}`} hint="От 1 до 365 дней с момента начисления"
          current={days} min={1} max={365} disabled={loading} onChange={setDays} />
        <Note icon={<Info size={20} />}>Кешбэк начисляется только на деньги. Новые правила применяются к следующим начислениям; уже выданные бонусы сохраняют свой срок действия.</Note>
        <ErrorMessage>{error}</ErrorMessage>
        <Button onClick={() => void save()} loading={loading} disabled={!changed}>Сохранить правила</Button>
      </div>
    </Dialog>
  )
}

function RuleSlider({ title, value, hint, current, min, max, disabled, onChange }: {
  title: string
  value: string
  hint: string
  current: number
  min: number
  max: number
  disabled: boolean
  onChange: (value: number) => void
}) {
  return (
    <label className="rule-slider">
      <span className="rule-slider-head"><strong>{title}</strong><b>{value}</b></span>
      <input type="range" min={min} max={max} step={1} value={current} disabled={disabled} aria-valuetext={value}
        onChange={(event) => onChange(Number(event.target.value))} />
      <small>{hint}</small>
    </label>
  )
}
