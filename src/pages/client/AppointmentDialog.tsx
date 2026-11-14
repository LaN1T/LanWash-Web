import { api } from '../../api/client'
import type { Appointment, AppSnapshot } from '../../api/types'
import { NO_SHOW_MINUTES } from '../../api/types'
import { useAction } from '../../hooks/useAction'
import { moneyPaid } from '../../domain/loyalty'
import { clockTime, relativeDayTime } from '../../domain/time'
import { money, number } from '../../utils/format'
import { Button, Dialog, ErrorMessage, StatusPill, useToast } from '../../components/ui'
import CardMembership from '../../components/icons/CardMembership'
import CheckCircle from '../../components/icons/CheckCircle'
import ChevronRight from '../../components/icons/ChevronRight'
import Gift from '../../components/icons/Gift'
import Info from '../../components/icons/Info'
import QrCode from '../../components/icons/QrCode'
import Refresh from '../../components/icons/Refresh'
import Reviews from '../../components/icons/Reviews'
import Sparkles from '../../components/icons/Sparkles'
import Timer from '../../components/icons/Timer'
import { AppointmentBadge, KeyValue, Note, RegistrationPlate } from '../../components/client/parts'
import {
  availableSubscriptionVisits, bonuses, bookedServices, coversVisit, quoteOf, shortDate, usableSubscriptions, washCount,
} from '../../components/client/format'

type Props = {
  snapshot: AppSnapshot
  userId: string
  appointment: Appointment
  now: number
  onClose: () => void
  onQr: () => void
  onCancel: () => void
  onChooseSubscription: () => void
  onRepeat: () => void
  onRate?: () => void
}

/** Подходящие абонементы для записи: сеть мойки, есть свободные мойки, срок дольше начала записи, покрывают сумму. */
export function subscriptionOptions(snapshot: AppSnapshot, userId: string, appointment: Appointment, now: number) {
  const wash = snapshot.washes.find((item) => item.id === appointment.washId)
  if (!wash) return { usable: [], eligible: [] }
  const usable = usableSubscriptions(snapshot, userId, wash.ownerId, appointment.startAt, now)
  // Абонемент покрывает одну основную услугу без дополнительных не дороже своего потолка.
  const base = appointment.serviceIds.length === 1 ? snapshot.services.find((service) => service.id === appointment.serviceIds[0]) : undefined
  const eligible = usable.filter((item) => coversVisit(item, appointment.total, base?.extra === false))
  return { usable, eligible }
}

/** Детали записи и оплата: как лист записи в Android. */
export default function AppointmentDialog({ snapshot, userId, appointment, now, onClose, onQr, onCancel, onChooseSubscription, onRepeat, onRate }: Props) {
  const { run, loading, error } = useAction()
  const toast = useToast()
  const wash = snapshot.washes.find((item) => item.id === appointment.washId)
  const expected = appointment.status === 'EXPECTED'
  const quote = quoteOf(snapshot, appointment, now)
  const spent = quote?.bonusSpend ?? appointment.bonusSpend
  const { usable, eligible } = expected ? subscriptionOptions(snapshot, userId, appointment, now) : { usable: [], eligible: [] }
  const noShowAt = appointment.startAt + NO_SHOW_MINUTES * 60_000

  async function payAtWash() {
    if (await run(() => api.useSubscription(appointment.id, ''))) toast('Оплата — на месте')
  }

  return (
    <Dialog className="client-screen" title={relativeDayTime(appointment.startAt, now)} onClose={onClose} locked={loading}
      description={[wash?.name, appointment.post > 0 ? `пост ${appointment.post}` : ''].filter(Boolean).join(' · ')}>
      <div className="appointment-dialog">
        <div className="appointment-badges">
          <AppointmentBadge appointment={appointment} />
          {appointment.walkIn && <StatusPill>Без записи</StatusPill>}
        </div>
        {appointment.status === 'CANCELLED' && appointment.cancelReason === 'NO_SHOW' && (
          <Note tone="warning" icon={<Timer size={20} />}>Отменена: опоздание больше 20 минут. Отложенные бонусы и мойка абонемента снова доступны</Note>
        )}
        {expected && appointment.arrivedAt != null && <Note tone="success" icon={<CheckCircle size={20} />}>В боксе с {clockTime(appointment.arrivedAt)}</Note>}
        {expected && appointment.arrivedAt == null && (
          <Note tone={now >= appointment.startAt ? 'warning' : 'neutral'} icon={<Timer size={20} />}>
            Если не заехать в бокс в течение {NO_SHOW_MINUTES} минут после начала, запись отменится — в {clockTime(noShowAt)}.
          </Note>
        )}
        {appointment.carTitle && (
          <div className="appointment-car"><strong>{appointment.carTitle}</strong><RegistrationPlate plate={appointment.carPlate} region={appointment.carRegion} /></div>
        )}
        <div className="surface-soft appointment-bill">
          {bookedServices(snapshot, appointment).map((service) => <KeyValue key={service.id} label={service.name} value={money(service.price)} />)}
          {spent > 0 && !appointment.subscriptionId && <KeyValue label="Бонусами" value={`−${number(spent)}`} tone="success" />}
          <hr />
          {appointment.subscriptionId
            ? <KeyValue label="Способ оплаты" value="По абонементу" emphasized />
            : <KeyValue label={expected ? 'К оплате на месте' : 'Оплачено'} value={money(quote?.moneyPaid ?? moneyPaid(appointment))} emphasized />}
          {appointment.status === 'COMPLETED' && appointment.cashback > 0 && (
            <span className="status-pill success"><Sparkles size={14} />+{bonuses(appointment.cashback)}</span>
          )}
        </div>
        <ErrorMessage>{error}</ErrorMessage>
        {expected ? (
          <div className="dialog-stack">
            {appointment.subscriptionId
              ? <Button variant="secondary" loading={loading} onClick={() => void payAtWash()}>Перейти к оплате на месте</Button>
              : eligible.length > 0
                ? <Button variant="secondary" disabled={loading} onClick={onChooseSubscription}><CardMembership size={19} />Оплатить абонементом</Button>
                : usable.length > 0 && <Note icon={<Info size={20} />}>Абонемент покрывает одну основную услугу без дополнительных и до своей суммы — для этой записи оплата на месте.</Note>}
            {appointment.subscriptionId == null && appointment.bonusSpend > 0 && eligible.length > 0 && (
              <Note icon={<Gift size={20} />}>При оплате абонементом отложенные бонусы вернутся в кошелёк.</Note>
            )}
            <Button disabled={loading} onClick={onQr}><QrCode size={19} />Показать QR для кассы</Button>
            <Button variant="ghost" className="danger-text" disabled={loading} onClick={onCancel}>Отменить запись</Button>
          </div>
        ) : wash?.published && (
          <div className="dialog-stack">
            {onRate && <Button variant="secondary" onClick={onRate}><Reviews size={19} />Оценить</Button>}
            <Button onClick={onRepeat}><Refresh size={19} />Записаться снова</Button>
          </div>
        )}
      </div>
    </Dialog>
  )
}

/** Выбор абонемента для оплаты записи. */
export function SubscriptionDialog({ snapshot, userId, appointment, now, onClose }: {
  snapshot: AppSnapshot
  userId: string
  appointment: Appointment
  now: number
  onClose: () => void
}) {
  const { run, loading, error } = useAction()
  const toast = useToast()
  const { eligible } = subscriptionOptions(snapshot, userId, appointment, now)

  async function choose(subscriptionId: string) {
    if (await run(() => api.useSubscription(appointment.id, subscriptionId))) {
      toast('Запись будет оплачена абонементом')
      onClose()
    }
  }

  return (
    <Dialog className="client-screen" title="Выберите абонемент" onClose={onClose} locked={loading}
      description="Абонемент покрывает одну основную услугу без дополнительных, не дороже суммы, указанной в абонементе.">
      <div className="dialog-stack">
        <ErrorMessage>{error}</ErrorMessage>
        {eligible.map((subscription) => (
          <button type="button" key={subscription.id} className="surface-soft option-row" disabled={loading} onClick={() => void choose(subscription.id)}>
            <span className="client-icon-tile"><CardMembership size={22} /></span>
            <span><strong>{subscription.title}</strong>
              <small>Осталось {washCount(availableSubscriptionVisits(snapshot, subscription, now))} · до {shortDate(subscription.expiresAt)}</small></span>
            <ChevronRight size={20} />
          </button>
        ))}
        {eligible.length === 0 && <Note>У вас пока нет абонементов</Note>}
        <Button variant="ghost" disabled={loading} onClick={onClose}>Отмена</Button>
      </div>
    </Dialog>
  )
}
