// Бонусы, расчёт оплаты и выбор записи на кассе. Те же правила, что BonusEngine, VisitAccounting и
// AppointmentSelection в Android и domain/*.go на сервере. Окончательно сумму проверяет сервер: если расчёт
// экрана разойдётся с серверным, подтверждение визита вернёт 409.
import type { Appointment, AppSnapshot, LoyaltyRules, PaymentQuote, SubscriptionPlan } from '../api/types'
import { dayKey } from './time'

export const defaultRules = (ownerId: string): LoyaltyRules => ({ ownerId, cashbackPercent: 10, maxSpendPercent: 30, validityDays: 90 })

export function rulesFor(snapshot: AppSnapshot, ownerId: string): LoyaltyRules {
  return snapshot.rules.find((rule) => rule.ownerId === ownerId) ?? defaultRules(ownerId)
}

/** Действующие абонементы сети: сначала дешёвые. */
export function plansFor(snapshot: AppSnapshot, ownerId: string): SubscriptionPlan[] {
  return snapshot.subscriptionPlans
    .filter((plan) => plan.ownerId === ownerId && plan.active)
    .sort((a, b) => a.price - b.price || a.createdAt - b.createdAt)
}

/** Ожидающая запись на сегодня или позже держит пост и бонусы. */
export function isReservationActive(appointment: Appointment, now = Date.now()) {
  return appointment.status === 'EXPECTED' && dayKey(appointment.startAt) >= dayKey(now)
}

export function walletBalance(snapshot: AppSnapshot, userId: string, ownerId: string, now = Date.now()) {
  return snapshot.bonusLots
    .filter((lot) => lot.userId === userId && lot.ownerId === ownerId && lot.expiresAt > now)
    .reduce((sum, lot) => sum + lot.remaining, 0)
}

/** Бонусы в резерве будущих записей сети (без записи `exceptId`). */
export function reservedBonuses(snapshot: AppSnapshot, userId: string, ownerId: string, now = Date.now(), exceptId?: string) {
  return snapshot.appointments
    .filter((booking) => booking.id !== exceptId && booking.userId === userId && isReservationActive(booking, now) &&
      snapshot.washes.some((wash) => wash.id === booking.washId && wash.ownerId === ownerId))
    .reduce((sum, booking) => sum + booking.bonusSpend, 0)
}

/** Сколько бонусов можно потратить: баланс минус резерв будущих записей сети. */
export function availableBonusBalance(snapshot: AppSnapshot, userId: string, ownerId: string, now = Date.now()) {
  return Math.max(0, walletBalance(snapshot, userId, ownerId, now) - reservedBonuses(snapshot, userId, ownerId, now))
}

export function maxSpend(total: number, balance: number, rules: LoyaltyRules) {
  return Math.max(0, Math.min(Math.floor((total * rules.maxSpendPercent) / 100), balance))
}

export function cashback(total: number, bonusSpend: number, rules: LoyaltyRules) {
  return Math.floor(((total - bonusSpend) * rules.cashbackPercent) / 100)
}

/** Клиент был в мойке: оплаченная запись или принятый чек — можно оставить отзыв. */
export function visited(snapshot: AppSnapshot, userId: string, washId: string) {
  return snapshot.appointments.some((item) => item.userId === userId && item.washId === washId && item.status === 'COMPLETED') ||
    snapshot.receiptClaims.some((item) => item.userId === userId && item.washId === washId && item.approved === true)
}

/** Сколько клиент платит деньгами за визит. */
export function moneyPaid(appointment: Appointment) {
  return appointment.subscriptionId ? 0 : appointment.total - appointment.bonusSpend
}

/** Пересчёт оплаты перед подтверждением кассиром: резерв не продлевает срок бонусов. */
export function paymentQuote(snapshot: AppSnapshot, appointment: Appointment, now = Date.now()): PaymentQuote {
  if (appointment.subscriptionId) {
    return { moneyPaid: 0, bonusSpend: 0, cashback: 0, subscription: true, subscriptionId: appointment.subscriptionId }
  }
  const wash = snapshot.washes.find((item) => item.id === appointment.washId)
  if (!wash) throw new Error('Мойка не найдена')
  const rules = appointment.loyaltyRulesQuote ?? rulesFor(snapshot, wash.ownerId)
  const other = reservedBonuses(snapshot, appointment.userId, rules.ownerId, now, appointment.id)
  const available = Math.max(0, walletBalance(snapshot, appointment.userId, wash.ownerId, now) - other)
  const spend = Math.min(appointment.bonusSpend, maxSpend(appointment.total, available, rules))
  return {
    moneyPaid: appointment.total - spend,
    bonusSpend: spend,
    cashback: cashback(appointment.total, spend, rules),
    subscription: false,
    subscriptionId: null,
  }
}

/** Свободные посты: пост занят по расписанию записи или машиной, которая заехала и ещё не оплатила визит. */
export function freePosts(snapshot: AppSnapshot, washId: string, now = Date.now()) {
  const wash = snapshot.washes.find((item) => item.id === washId)
  if (!wash) return 0
  let free = 0
  for (let post = 1; post <= wash.posts; post++) {
    const busy = snapshot.appointments.some((booking) => booking.washId === washId && booking.post === post && booking.status === 'EXPECTED' &&
      (booking.arrivedAt != null || (now >= booking.startAt && now < booking.startAt + booking.durationMinutes * 60_000)))
    if (!busy) free++
  }
  return free
}

/** Машины в боксах прямо сейчас: заезд отмечен, визит ещё не оплачен. */
export function carsInBoxes(snapshot: AppSnapshot, washId: string) {
  return snapshot.appointments.filter((item) => item.washId === washId && item.status === 'EXPECTED' && item.arrivedAt != null)
}

export type VisitRecord = {
  sourceId: string
  userId: string
  ownerId: string
  washId: string
  completedAt: number
  moneyPaid: number
  cashback: number
  bonusSpend: number
  kind: 'APPOINTMENT' | 'RECEIPT'
}

/** Оплаченные визиты: записи и принятые чеки. По ним владелец видит выручку и клиентов. */
export function completedVisits(snapshot: AppSnapshot): VisitRecord[] {
  const ownerByWash = new Map(snapshot.washes.map((wash) => [wash.id, wash.ownerId]))
  const booked = snapshot.appointments.flatMap((booking): VisitRecord[] => {
    const ownerId = ownerByWash.get(booking.washId)
    if (booking.status !== 'COMPLETED' || !ownerId) return []
    return [{
      sourceId: booking.id, userId: booking.userId, ownerId, washId: booking.washId,
      completedAt: booking.completedAt ?? booking.startAt, moneyPaid: moneyPaid(booking),
      cashback: booking.cashback, bonusSpend: booking.bonusSpend, kind: 'APPOINTMENT',
    }]
  })
  const receipts = snapshot.receiptClaims.flatMap((claim): VisitRecord[] => {
    const ownerId = ownerByWash.get(claim.washId)
    if (claim.approved !== true || !ownerId) return []
    const source = `receipt:${claim.id}`
    const payment = snapshot.operations.find((item) => item.id === `payment:${source}`)
    const earned = snapshot.operations.find((item) => item.id === `cashback:${source}`)?.amount ?? claim.cashback
    return [{
      sourceId: source, userId: claim.userId, ownerId, washId: claim.washId,
      completedAt: claim.approvedAt ?? payment?.createdAt ?? claim.createdAt, moneyPaid: payment?.amount ?? claim.amount,
      cashback: earned, bonusSpend: 0, kind: 'RECEIPT',
    }]
  })
  return [...booked, ...receipts]
}

/** Ожидающая запись на сегодня. */
export function isExpectedToday(appointment: Appointment, now = Date.now()) {
  return appointment.status === 'EXPECTED' && dayKey(appointment.startAt) === dayKey(now)
}

/** Запись на сегодня или на будущий день: кассир может провести её сейчас, если клиент перепутал дату. */
export function isPayableNow(appointment: Appointment, now = Date.now()) {
  return appointment.status === 'EXPECTED' && dayKey(appointment.startAt) >= dayKey(now)
}

/** Ближайшая по времени сегодняшняя ожидающая запись клиента в мойке. */
export function nearestToday(appointments: Appointment[], washId: string, userId: string, now = Date.now()) {
  const today = dayKey(now)
  return appointments
    .filter((item) => item.washId === washId && item.userId === userId && item.status === 'EXPECTED' && dayKey(item.startAt) === today)
    .sort((a, b) => Math.abs(a.startAt - now) - Math.abs(b.startAt - now) || a.startAt - b.startAt || a.id.localeCompare(b.id))[0] ?? null
}
