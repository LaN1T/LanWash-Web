import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { Appointment, AppSnapshot, CancelReason, Wash } from '../../api/types'
import { mediaUrl } from '../../api/media'
import { relativeDayTime } from '../../domain/time'
import { normalizePlate } from '../../utils/cars'
import { money } from '../../utils/format'
import { StatusPill } from '../ui'
import Check from '../icons/Check'
import Clock from '../icons/Clock'
import Info from '../icons/Info'
import Star from '../icons/Star'
import Timer from '../icons/Timer'
import X from '../icons/X'
import { amountToPay, dayNumber, initials, ratingText, shortMonth } from './format'

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'error'

/** Пояснение с иконкой, как LwNote в Android. */
export function Note({ tone = 'neutral', icon, children }: { tone?: Tone; icon?: ReactNode; children: ReactNode }) {
  return <div className={`client-note ${tone}`}>{icon ?? <Info size={20} />}<span>{children}</span></div>
}

/** Логотип мойки или первая буква названия. */
export function WashLogo({ wash, size = 52, url }: { wash: Pick<Wash, 'name' | 'logoPath'>; size?: number; url?: string | null }) {
  const logo = url === undefined ? mediaUrl(wash.logoPath) : url
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [logo])
  return (
    <span className="wash-logo" style={{ width: size, height: size, borderRadius: Math.round(size * 0.32), fontSize: Math.round(size * 0.42) }}>
      {logo && !failed ? <img src={logo} alt="" loading="lazy" onError={() => setFailed(true)} /> : [...wash.name.trim()][0]?.toLocaleUpperCase('ru-RU') ?? ''}
    </span>
  )
}

export function Avatar({ name, size = 42 }: { name: string; size?: number }) {
  return <span className="client-avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }} aria-hidden="true">{initials(name)}</span>
}

/** Госномер в виде номерного знака. */
export function RegistrationPlate({ plate, region, large = false }: { plate: string; region: string; large?: boolean }) {
  const normal = normalizePlate(plate)
  return (
    <span className={`plate-sign ${large ? 'large' : ''}`} role="img" aria-label={`Госномер ${normal}, регион ${region}`}>
      <span className="plate-sign-number">{normal}</span>
      <span className="plate-sign-region"><b>{region}</b><small>RUS<i /></small></span>
    </span>
  )
}

/** Пять звёзд: 4,8 — пять, 4,5 — четыре с половиной, 4,2 — четыре. */
export function Stars({ rating, size = 16 }: { rating: number; size?: number }) {
  return (
    <span className="stars" role="img" aria-label={`Оценка ${ratingText(rating).replace(/,0$/, '')} из 5`}>
      {[0, 1, 2, 3, 4].map((index) => {
        const fill = rating >= index + 0.75 ? 'full' : rating >= index + 0.25 ? 'half' : 'empty'
        return (
          <span key={index} className={`star ${fill}`} style={{ width: size, height: size }}>
            <Star size={size} />
            {fill !== 'empty' && <span className="star-fill"><Star size={size} fill="currentColor" /></span>}
          </span>
        )
      })}
    </span>
  )
}

const cancelTitles: Record<CancelReason, string> = {
  NO_SHOW: 'Отменена: опоздание больше 20 минут',
  CLIENT: 'Отменена вами',
  WASH: 'Отменена мойкой',
  EXPIRED: 'Не состоялась',
  '': 'Отменено',
}

/** Статус записи; у отменённой — причина: неявка, отмена клиентом или мойкой. */
export function AppointmentBadge({ appointment }: { appointment: Pick<Appointment, 'status' | 'cancelReason'> }) {
  if (appointment.status === 'EXPECTED') return <StatusPill tone="warning"><Clock size={14} />Ожидается</StatusPill>
  if (appointment.status === 'COMPLETED') return <StatusPill tone="success"><Check size={14} />Завершено</StatusPill>
  const reason = appointment.cancelReason in cancelTitles ? appointment.cancelReason : ''
  return reason === 'NO_SHOW'
    ? <StatusPill tone="error"><Timer size={14} />{cancelTitles.NO_SHOW}</StatusPill>
    : <StatusPill><X size={14} />{cancelTitles[reason]}</StatusPill>
}

export function KeyValue({ label, value, emphasized = false, tone }: { label: ReactNode; value: ReactNode; emphasized?: boolean; tone?: 'success' }) {
  return <div className={`client-kv ${emphasized ? 'emphasized' : ''} ${tone ?? ''}`}><span>{label}</span><b>{value}</b></div>
}

export function DateBadge({ time }: { time: number }) {
  return <span className="date-badge" aria-hidden="true"><b>{dayNumber(time)}</b><small>{shortMonth(time)}</small></span>
}

/** Чего не хватает, чтобы продолжить: «Осталось: машина, время». */
export function MissingHint({ missing }: { missing: string[] }) {
  if (missing.length === 0) return null
  return <p className="missing-hint">Осталось: {missing.join(', ')}</p>
}

/** Детали записи под QR для кассы: когда, машина и сколько платить на месте. */
export function AppointmentQrDetails({ snapshot, appointment, now }: { snapshot: AppSnapshot; appointment: Appointment; now: number }) {
  return (
    <div className="qr-booking-details">
      <span className="muted">{relativeDayTime(appointment.startAt, now)}</span>
      {appointment.carPlate && <div className="qr-booking-car"><span>{appointment.carTitle}</span><RegistrationPlate plate={appointment.carPlate} region={appointment.carRegion} /></div>}
      <KeyValue label="К оплате на месте" value={appointment.subscriptionId ? 'По абонементу' : money(amountToPay(snapshot, appointment, now))} emphasized />
    </div>
  )
}
