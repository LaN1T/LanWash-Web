import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { mediaUrl } from '../../api/media'
import { paymentChannelTitle } from '../../api/types'
import type { AppSnapshot, OperationType, User, WalletOperation, Wash } from '../../api/types'
import AddCard from '../../components/icons/AddCard'
import ArrowLeft from '../../components/icons/ArrowLeft'
import ChevronRight from '../../components/icons/ChevronRight'
import EyeOff from '../../components/icons/EyeOff'
import Gift from '../../components/icons/Gift'
import Hourglass from '../../components/icons/Hourglass'
import LocalCarWash from '../../components/icons/LocalCarWash'
import Payments from '../../components/icons/Payments'
import Public from '../../components/icons/Public'
import Sparkles from '../../components/icons/Sparkles'
import { StatusPill } from '../../components/ui'
import { clockTime, fullDate, relativeDayTime } from '../../domain/time'
import { money, number } from '../../utils/format'
import '../../styles/business.css'
import '../../styles/owner.css'

// Общие части экранов владельца: сеть, подписи операций (как в Android: business_operation_*), значки и строки.

/** Сеть владельца: сотрудник и владелец в снимке видят мойки одного ownerId. */
export const ownerIdOf = (user: User) => user.ownerId ?? user.id

export const ownerWashes = (snapshot: AppSnapshot, ownerId: string) => snapshot.washes.filter((wash) => wash.ownerId === ownerId)

export const activeNetwork = (snapshot: AppSnapshot, ownerId: string, now = Date.now()) =>
  snapshot.networks.find((network) => network.ownerId === ownerId && network.active && (!network.validUntil || network.validUntil > now)) ?? null

/** Месячный тариф: 1490 ₽ за первую мойку и 790 ₽ за каждую следующую. */
export const networkPrice = (washCount: number) => 1490 + 790 * Math.max(0, washCount - 1)

/** «12 февраля 2027» по Москве — без «г.», как dateText в Android: дата часто стоит в конце предложения. */
export function dateText(time: number) {
  return fullDate(time).replace(/\s*г\.$/, '')
}

/** Сумма для узкой плашки: от миллиона — «1,2 млн ₽», от ста тысяч — «125 тыс. ₽». */
export function compactMoney(amount: number) {
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(1).replace('.', ',').replace(',0', '')} млн ₽`
  if (amount >= 100_000) return `${Math.floor(amount / 1000)} тыс. ₽`
  return money(amount)
}

export const operationText: Record<OperationType, string> = {
  PAYMENT: 'Оплата',
  CASHBACK: 'Кешбэк',
  SPEND: 'Списание',
  EXPIRED: 'Истёк срок',
  TOP_UP: 'Пополнение сессии',
}

const operationLook: Record<OperationType, { icon: ReactNode; tone: string }> = {
  PAYMENT: { icon: <Payments size={20} />, tone: 'brand' },
  CASHBACK: { icon: <Sparkles size={20} />, tone: 'success' },
  SPEND: { icon: <Gift size={20} />, tone: 'warning' },
  EXPIRED: { icon: <Hourglass size={20} />, tone: '' },
  TOP_UP: { icon: <AddCard size={20} />, tone: '' },
}

export function operationAmount(operation: WalletOperation) {
  if (operation.type === 'CASHBACK') return `+${number(operation.amount)}`
  if (operation.type === 'SPEND' || operation.type === 'EXPIRED') return `−${number(operation.amount)}`
  return money(operation.amount)
}

/** Строка журнала: «Оплата · Иван», время, описание, исполнитель и способ оплаты — как в Android. */
export function OperationRow({ operation, snapshot, withDay = false }: { operation: WalletOperation; snapshot: AppSnapshot; withDay?: boolean }) {
  const client = snapshot.users.find((user) => user.id === operation.userId)?.name.trim()
  const actor = operation.actorUserId ? snapshot.users.find((user) => user.id === operation.actorUserId)?.name.trim() : ''
  const details = [
    withDay ? relativeDayTime(operation.createdAt) : clockTime(operation.createdAt),
    operation.description.trim(),
    actor ? `Исполнитель: ${actor}` : '',
    operation.type === 'PAYMENT' ? paymentChannelTitle[operation.paymentChannel] ?? '' : '',
  ].filter(Boolean)
  const look = operationLook[operation.type]
  return (
    <div className="operation-row">
      <span className={`service-icon ${look.tone}`}>{look.icon}</span>
      <div>
        <strong>{operationText[operation.type]}{client ? ` · ${client}` : ''}</strong>
        <p>{details.join(' · ')}</p>
      </div>
      <b className={operation.type === 'CASHBACK' ? 'success' : ''}>{operationAmount(operation)}</b>
    </div>
  )
}

export function PublicationBadge({ published }: { published: boolean }) {
  return published
    ? <StatusPill tone="success"><span className="pill-content"><Public size={14} />Опубликована</span></StatusPill>
    : <StatusPill><span className="pill-content"><EyeOff size={14} />Черновик</span></StatusPill>
}

export function WashLogo({ wash, size = 52 }: { wash: Pick<Wash, 'name' | 'logoPath'>; size?: number }) {
  const logo = mediaUrl(wash.logoPath)
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [logo])
  return (
    <span className="owner-wash-logo" style={{ width: size, height: size }}>
      {logo && !failed ? <img src={logo} alt="" onError={() => setFailed(true)} /> : <LocalCarWash size={Math.round(size * .46)} />}
    </span>
  )
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to} className="back-link"><ArrowLeft size={20} />{children}</Link>
}

/** Строка-переход: иконка, заголовок, подпись и стрелка — как LwListRow с onClick в Android. */
export function NavRow({ to, icon, title, subtitle, tone = 'brand' }: { to: string; icon: ReactNode; title: string; subtitle: string; tone?: string }) {
  return (
    <Link to={to} className="settings-row nav-row">
      <span className={`service-icon ${tone}`}>{icon}</span>
      <span className="nav-row-text"><strong>{title}</strong><small>{subtitle}</small></span>
      <ChevronRight size={22} />
    </Link>
  )
}

/** Инициалы для аватара: «Иван Петров» → «ИП». */
export function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => [...part][0]?.toUpperCase() ?? '').join('') || '?'
}
