import { useId } from 'react'
import type { ReactNode } from 'react'
import type { Appointment, AppSnapshot, CashierChannel, PaymentQuote } from '../../api/types'
import { appointmentStatusTitle } from '../../api/types'
import Car from '../../components/icons/Car'
import CreditCard from '../../components/icons/CreditCard'
import Info from '../../components/icons/Info'
import Payments from '../../components/icons/Payments'
import PointOfSale from '../../components/icons/PointOfSale'
import Sparkles from '../../components/icons/Sparkles'
import Undo from '../../components/icons/Undo'
import Update from '../../components/icons/Update'
import { Button, ConfirmDialog, Dialog, ErrorMessage, StatusPill } from '../../components/ui'
import { clockTime, dayKey, relativeDayTime } from '../../domain/time'
import { money, number } from '../../utils/format'
import { bonuses, bookedServices, carTitle, clientName, noShowAt, plateText, safeQuote } from './cashier'

/** Госномер в рамке, как табличка в Android. */
export function PlateBadge({ plate, region }: { plate: string; region: string }) {
  if (!plate.trim()) return null
  return (
    <span className="employee-plate" aria-label={`Госномер ${plate} ${region}`}>
      <b>{plateText(plate)}</b>
      {region && <i>{region}<small>RUS</small></i>}
    </span>
  )
}

const channels: { value: CashierChannel; label: string; icon: ReactNode }[] = [
  { value: 'CASHIER', label: 'Касса', icon: <PointOfSale size={19} /> },
  { value: 'CASH', label: 'Наличные', icon: <Payments size={19} /> },
  { value: 'CASHIER_CARD', label: 'Карта на кассе', icon: <CreditCard size={19} /> },
]

/** «Как оплатили» в визите без записи, как в Android: способ попадает в журнал операций владельца. */
export function ChannelPicker({ value, onChange, error, disabled }: {
  value: CashierChannel
  onChange: (value: CashierChannel) => void
  error?: string
  disabled?: boolean
}) {
  const labelId = useId()
  return (
    <div className="employee-channel">
      <span className="field-label" id={labelId}>Как оплатили</span>
      <div className={`segmented ${error ? 'employee-channel-error' : ''}`} role="radiogroup" aria-labelledby={labelId}>
        {channels.map((channel) => (
          <button key={channel.value} type="button" role="radio" aria-checked={value === channel.value} disabled={disabled}
            className={value === channel.value ? 'active' : ''} onClick={() => onChange(channel.value)}>
            {channel.icon}{channel.label}
          </button>
        ))}
      </div>
      {error && <span className="field-support">{error}</span>}
    </div>
  )
}

/** Расшифровка оплаты: услуги, бонусы и одна крупная сумма к получению. */
export function PaymentSummary({ services, bonusSpend, subscription, moneyPaid, cashback }: {
  services: { id: string; name: string; price: number }[]
  bonusSpend: number
  subscription: boolean
  moneyPaid: number
  cashback: number
}) {
  return (
    <div className="employee-summary">
      {services.map((service) => <div className="employee-summary-row" key={service.id}><span>{service.name}</span><b>{money(service.price)}</b></div>)}
      {!subscription && bonusSpend > 0 && <div className="employee-summary-row success-text"><span>Бонусами</span><b>−{number(bonusSpend)}</b></div>}
      <hr />
      {subscription ? (
        <div className="employee-summary-row employee-summary-total"><span>По абонементу</span><b>1 посещение</b></div>
      ) : (
        <>
          <span className="employee-summary-label">Получить с клиента</span>
          <strong className="employee-summary-amount">{money(moneyPaid)}</strong>
          {cashback > 0 && <span className="employee-summary-cashback"><Sparkles size={17} />Клиенту вернётся {bonuses(cashback)}</span>}
        </>
      )}
    </div>
  )
}

/**
 * Приём оплаты на кассе (PaymentConfirmation в Android): одна крупная сумма, расшифровка, способ оплаты и одно
 * главное действие. Расчёт строится из текущего снимка: после 409 снимок обновится и сумма пересчитается сама.
 */
export function PaymentDialog({ snapshot, appointment, now, loading, error, onClose, onArrival, onConfirm }: {
  snapshot: AppSnapshot
  appointment: Appointment
  now: number
  loading: boolean
  error: string
  onClose: () => void
  onArrival: (arrived: boolean) => void
  onConfirm: (channel: CashierChannel | null, quote: PaymentQuote) => void
}) {
  const titleId = useId()
  const quote = safeQuote(snapshot, appointment, now)
  const subscription = quote?.subscription ?? false
  const client = clientName(snapshot, appointment.userId)
  const car = carTitle(snapshot, appointment)
  const expected = appointment.status === 'EXPECTED'
  const arrived = appointment.arrivedAt != null

  function confirm() {
    if (!quote) return
    // Запись, как в Android, проводится через кассу без выбора способа: по абонементу способ не нужен.
    onConfirm(quote.subscription ? null : 'CASHIER', quote)
  }

  return (
    <Dialog onClose={onClose} locked={loading} labelledBy={titleId}>
      <div className="employee-dialog-head">
        <div>
          <span>{clockTime(appointment.startAt)}{appointment.post > 0 ? ` · Пост ${appointment.post}` : ''}</span>
          <h2 id={titleId}>{[client, car].filter(Boolean).join(' · ') || 'Запись'}</h2>
        </div>
        <PlateBadge plate={appointment.carPlate} region={appointment.carRegion} />
      </div>
      {!expected && <StatusPill tone={appointment.status === 'COMPLETED' ? 'success' : 'neutral'}>{appointmentStatusTitle[appointment.status]}</StatusPill>}
      {/* Клиент перепутал день и приехал раньше: запись на будущую дату проводится как визит сейчас. */}
      {expected && dayKey(appointment.startAt) > dayKey(now) && (
        <p className="employee-note warning"><Update size={19} />Запись на {lowerFirst(relativeDayTime(appointment.startAt, now))}. Клиент приехал раньше — визит пройдёт сейчас.</p>
      )}
      {quote && quote.bonusSpend !== appointment.bonusSpend && (
        <p className="employee-note warning"><Info size={19} />Часть бонусов стала недоступна. Проверьте обновлённую сумму оплаты перед подтверждением.</p>
      )}
      {quote ? (
        <PaymentSummary services={bookedServices(snapshot, appointment)} bonusSpend={quote.bonusSpend} subscription={subscription}
          moneyPaid={quote.moneyPaid} cashback={quote.cashback} />
      ) : <ErrorMessage>Мойка записи не найдена. Обновите страницу.</ErrorMessage>}
      <p className="employee-hint">{subscription
        ? 'Из абонемента спишется одно посещение. Деньги и бонусы не тратятся.'
        : 'После подтверждения запись завершится, бонусы будут начислены один раз.'}</p>
      <ErrorMessage>{error}</ErrorMessage>
      <div className="employee-dialog-actions">
        <Button type="button" loading={loading} disabled={!expected || !quote} onClick={confirm}>
          {subscription ? 'Списать 1 посещение' : `Оплата получена · ${money(quote?.moneyPaid ?? 0)}`}
        </Button>
        {expected && (
          <Button type="button" variant="secondary" disabled={loading} onClick={() => onArrival(!arrived)}>
            {arrived ? <Undo size={19} /> : <Car size={19} />}{arrived ? 'Отменить заезд' : 'Заехал в бокс'}
          </Button>
        )}
        <Button type="button" variant="ghost" disabled={loading} onClick={onClose}>Отмена</Button>
      </div>
    </Dialog>
  )
}

/** «Запись на завтра, 10:00»: день посреди фразы — со строчной буквы. */
function lowerFirst(text: string) {
  return text.charAt(0).toLocaleLowerCase('ru-RU') + text.slice(1)
}

/** Подтверждение «Заехал в бокс» или снятия ошибочной отметки: без заезда запись отменится как неявка. */
export function ArrivalDialog({ snapshot, appointment, arrived, now, loading, error, onClose, onConfirm }: {
  snapshot: AppSnapshot
  appointment: Appointment
  arrived: boolean
  now: number
  loading: boolean
  error: string
  onClose: () => void
  onConfirm: () => void
}) {
  const who = [clientName(snapshot, appointment.userId), carTitle(snapshot, appointment)].filter((part) => part.trim()).join(' · ')
  const body = arrived
    ? `${who ? `${who} · ` : ''}Пост ${appointment.post}. Пост будет занят, пока вы не примете оплату.`
    : now > noShowAt(appointment)
      ? 'Если машина не заезжала, снимите отметку. Запись уже опаздывает больше чем на 20 минут и отменится сразу.'
      : `Если машина не заезжала, снимите отметку. Без заезда запись отменится в ${clockTime(noShowAt(appointment))}.`
  return (
    <ConfirmDialog title={arrived ? 'Машина заехала в бокс?' : 'Отменить отметку заезда?'} confirm={arrived ? 'Заехал в бокс' : 'Отменить заезд'}
      danger={!arrived} loading={loading} onConfirm={onConfirm} onClose={onClose}>
      <p>{body}</p>
      <ErrorMessage>{error}</ErrorMessage>
    </ConfirmDialog>
  )
}
