import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import type { AppSnapshot, CashierChannel, User } from '../../api/types'
import { CardMembership, Gift } from '../../components/Icon'
import { Button, Dialog, ErrorMessage } from '../../components/ui'
import { availableBonusBalance, cashback, maxSpend, rulesFor } from '../../domain/loyalty'
import { money } from '../../utils/format'
import { availableSubscriptionVisits, bonuses } from './cashier'
import { ChannelPicker, PaymentSummary } from './CashierDialogs'

export type WalkInPayment = { serviceIds: string[]; bonusSpend: number; channel: CashierChannel | null; subscriptionId: string | null }

/**
 * Визит без записи по личному QR клиента (WalkInSheet в Android): услуги мойки, списание бонусов или абонемент
 * и способ оплаты. Кешбэк начисляется так же, как за визит по записи. Снимок уже дополнен карточкой клиента.
 */
export default function WalkInDialog({ snapshot, washId, client, now, loading, error, onClose, onConfirm }: {
  snapshot: AppSnapshot
  washId: string
  client: User
  now: number
  loading: boolean
  error: string
  onClose: () => void
  onConfirm: (payment: WalkInPayment) => void
}) {
  const titleId = useId()
  const services = snapshot.services.filter((service) => service.washId === washId && service.enabled)
  const base = services.filter((service) => !service.extra)
  const extras = services.filter((service) => service.extra)
  const [baseId, setBaseId] = useState<string | null>(() => base[0]?.id ?? null)
  const [extraIds, setExtraIds] = useState<string[]>([])
  const [spend, setSpend] = useState(false)
  const [useSubscription, setUseSubscription] = useState(false)
  const [channel, setChannel] = useState<CashierChannel | null>(null)
  const [channelError, setChannelError] = useState('')
  const wash = snapshot.washes.find((item) => item.id === washId)
  if (!wash) return null

  const selected = services.filter((service) => service.id === baseId || extraIds.includes(service.id))
  const total = selected.reduce((sum, service) => sum + service.price, 0)
  const rules = rulesFor(snapshot, wash.ownerId)
  const available = availableBonusBalance(snapshot, client.id, wash.ownerId, now)
  const spendLimit = maxSpend(total, available, rules)
  // Абонемент, который закончится раньше других.
  const subscription = snapshot.subscriptions
    .filter((item) => item.userId === client.id && item.ownerId === wash.ownerId && item.expiresAt > now && availableSubscriptionVisits(snapshot, item) > 0)
    .sort((a, b) => a.expiresAt - b.expiresAt)[0]
  // Абонемент покрывает одну основную услугу без дополнительных не дороже потолка.
  const subscriptionFits = subscription != null && extraIds.length === 0 && total >= 1 && total <= subscription.maxVisitTotal
  const bySubscription = useSubscription && subscriptionFits
  const bonusSpend = spend && !bySubscription ? spendLimit : 0
  const earned = bySubscription ? 0 : cashback(total, bonusSpend, rules)
  const ready = baseId !== null && total > 0

  function confirm() {
    if (!ready) return
    if (!bySubscription && !channel) {
      setChannelError('Выберите, как оплатил клиент')
      return
    }
    onConfirm({
      serviceIds: selected.map((service) => service.id),
      bonusSpend,
      channel: bySubscription ? null : channel,
      subscriptionId: bySubscription && subscription ? subscription.id : null,
    })
  }

  return (
    <Dialog onClose={onClose} locked={loading} labelledBy={titleId} wide>
      <div className="employee-dialog-head">
        <div>
          <h2 id={titleId}>Визит без записи</h2>
          <p>{client.name} · в сети {bonuses(available)}</p>
        </div>
      </div>
      {base.length === 0 ? <p className="employee-note">В мойке нет включённых услуг. Владелец может включить их в настройках мойки.</p> : (
        <div className="employee-walkin-services">
          <span className="field-label">Услуги</span>
          <div className="employee-chips" role="radiogroup" aria-label="Основная услуга">
            {base.map((service) => (
              <button key={service.id} type="button" role="radio" aria-checked={service.id === baseId} disabled={loading}
                className={`employee-chip-button ${service.id === baseId ? 'selected' : ''}`} onClick={() => setBaseId(service.id)}>
                {service.name} · {money(service.price)}
              </button>
            ))}
          </div>
          {extras.length > 0 && (
            <div className="employee-chips" role="group" aria-label="Дополнительные услуги">
              {extras.map((service) => {
                const on = extraIds.includes(service.id)
                return (
                  <button key={service.id} type="button" aria-pressed={on} disabled={loading}
                    className={`employee-chip-button ${on ? 'selected' : ''}`}
                    onClick={() => setExtraIds(on ? extraIds.filter((id) => id !== service.id) : [...extraIds, service.id])}>
                    + {service.name} · {money(service.price)}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
      {subscription && (
        <SwitchRow icon={<CardMembership size={22} />} title="Оплатить абонементом" checked={bySubscription} disabled={loading || !subscriptionFits}
          onChange={setUseSubscription}>
          {subscription.title} · осталось {availableSubscriptionVisits(snapshot, subscription)} · мойка до {money(subscription.maxVisitTotal)}
        </SwitchRow>
      )}
      {!bySubscription && available > 0 && (
        <SwitchRow icon={<Gift size={22} />} title="Списать бонусы" checked={spend && spendLimit > 0} disabled={loading || spendLimit === 0} onChange={setSpend}>
          До {bonuses(spendLimit)} по правилам сети
        </SwitchRow>
      )}
      {!bySubscription && (
        <ChannelPicker value={channel} disabled={loading} error={channelError} onChange={(value) => { setChannel(value); setChannelError('') }} />
      )}
      <PaymentSummary services={selected} bonusSpend={bonusSpend} subscription={bySubscription} moneyPaid={total - bonusSpend} cashback={earned} />
      <ErrorMessage>{error}</ErrorMessage>
      <div className="employee-dialog-actions">
        <Button type="button" loading={loading} disabled={!ready} onClick={confirm}>
          {bySubscription ? 'Списать мойку с абонемента' : `Оплата получена · ${money(total - bonusSpend)}`}
        </Button>
        <Button type="button" variant="ghost" disabled={loading} onClick={onClose}>Отмена</Button>
      </div>
    </Dialog>
  )
}

function SwitchRow({ icon, title, checked, disabled, onChange, children }: {
  icon: ReactNode
  title: string
  checked: boolean
  disabled: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
}) {
  return (
    <label className={`employee-switch-row ${disabled ? 'disabled' : ''}`}>
      <span className="service-icon brand">{icon}</span>
      <span><strong>{title}</strong><small>{children}</small></span>
      <input type="checkbox" role="switch" className="employee-switch" checked={checked} disabled={disabled}
        onChange={(event) => onChange(event.target.checked)} />
    </label>
  )
}
