// Касса сотрудника: подписи записей, разбор QR и карточка клиента — как EmployeeScreens.kt и scanCode в Android.
import type { Appointment, AppSnapshot, ClientCard, PaymentQuote, Subscription } from '../../api/types'
import { NO_SHOW_MINUTES } from '../../api/types'
import { paymentQuote } from '../../domain/loyalty'
import { plural, WASH_TIME_ZONE } from '../../domain/time'
import { number } from '../../utils/format'

export const SCANNER_INVALID = 'Этот QR не относится к выбранной мойке или записи'
export const CLIENT_NOT_FOUND = 'Клиент не найден. Попросите показать личный QR из приложения LanWash'

/** «120 бонусов». */
export function bonuses(count: number) {
  return `${number(count)} ${plural(count, 'бонус', 'бонуса', 'бонусов')}`
}

/** Без отметки «Заехал в бокс» запись отменяется в этот момент. */
export function noShowAt(appointment: Appointment) {
  return appointment.startAt + NO_SHOW_MINUTES * 60_000
}

export function bookedServices(snapshot: AppSnapshot, appointment: Appointment) {
  if (appointment.serviceQuotes.length > 0) return appointment.serviceQuotes
  return snapshot.services.filter((service) => appointment.serviceIds.includes(service.id))
    .map((service) => ({ id: service.id, name: service.name, price: service.price }))
}

export function servicesText(snapshot: AppSnapshot, appointment: Appointment) {
  return bookedServices(snapshot, appointment).map((service) => service.name).join(' + ')
}

export function carTitle(snapshot: AppSnapshot, appointment: Appointment) {
  if (appointment.carTitle.trim()) return appointment.carTitle
  const car = snapshot.cars.find((item) => item.id === appointment.carId)
  return car ? `${car.brand} ${car.model}`.trim() : ''
}

export function clientName(snapshot: AppSnapshot, userId: string) {
  return snapshot.users.find((user) => user.id === userId)?.name ?? ''
}

/** «А 123 ВС» — как на табличке; нестандартный номер остаётся как есть. */
export function plateText(plate: string) {
  const match = /^(\D)(\d{3})(\D{2})$/u.exec(plate.trim())
  return match ? `${match[1]} ${match[2]} ${match[3]}` : plate.trim()
}

/** Причина отмены для кассы. Отмену мойкой и прошедший день Android здесь не подписывает. */
export function cancelReasonText(appointment: Appointment) {
  if (appointment.status !== 'CANCELLED') return null
  if (appointment.cancelReason === 'NO_SHOW') return 'Неявка: не заехал в течение 20 минут'
  if (appointment.cancelReason === 'CLIENT') return 'Отменил клиент'
  return null
}

/** Расчёт оплаты; `null`, если мойки записи нет в снимке. */
export function safeQuote(snapshot: AppSnapshot, appointment: Appointment, now: number): PaymentQuote | null {
  try {
    return paymentQuote(snapshot, appointment, now)
  } catch {
    return null
  }
}

/** Посещения абонемента, ещё не зарезервированные ожидающими записями. */
export function availableSubscriptionVisits(snapshot: AppSnapshot, subscription: Subscription) {
  const reserved = snapshot.appointments.filter((item) => item.subscriptionId === subscription.id && item.status === 'EXPECTED').length
  return Math.max(0, subscription.remainingVisits - reserved)
}

/**
 * Клиента по личному QR нет в снимке сотрудника: его карточка дополняет снимок, пока открыт визит.
 * Данные снимка свежее, поэтому из карточки берётся только то, чего в снимке нет (как в Android).
 */
export function withClientCard(snapshot: AppSnapshot, card: ClientCard | null): AppSnapshot {
  if (!card) return snapshot
  return {
    ...snapshot,
    users: merge(snapshot.users, card.users),
    bonusLots: merge(snapshot.bonusLots, card.bonusLots),
    subscriptions: merge(snapshot.subscriptions, card.subscriptions),
    appointments: merge(snapshot.appointments, card.appointments),
  }
}

function merge<T extends { id: string }>(base: T[], extra: T[]) {
  const ids = new Set(base.map((item) => item.id))
  const added = extra.filter((item) => {
    if (ids.has(item.id)) return false
    ids.add(item.id)
    return true
  })
  return added.length ? [...base, ...added] : base
}

export type ScanTarget =
  | { kind: 'booking'; appointmentId: string }
  | { kind: 'pass'; code: string }
  | { kind: 'client'; clientId: string }
  | { kind: 'invalid' }

/** Разбор отсканированного или введённого кода — те же правила, что scanCode в Android. */
export function parseScanCode(raw: string): ScanTarget {
  const code = latinCode(raw.trim())
  const parts = code.split(':')
  if (parts.length === 3 && parts[0] === 'lanwash' && parts[1] === 'booking' && parts[2]) return { kind: 'booking', appointmentId: parts[2] }
  // Суточный личный QR: клиента определяет сервер по подписи кода.
  if (code.startsWith('lanwash:pass:')) return { kind: 'pass', code }
  // Постоянный QR приложений 1.4: сервер принимает его, пока включена совместимость.
  if (parts.length === 3 && parts[0] === 'lanwash' && parts[1] === 'client' && parts[2]) return { kind: 'client', clientId: parts[2] }
  return { kind: 'invalid' }
}

// Ручной сканер кассы печатает код как клавиатура. При русской раскладке вместо «lanwash:» приходит «дфтцфырЖ»:
// возвращаем символы тех же клавиш латинской раскладки.
const russianKeys = 'йцукенгшщзфывапролдячсмитьжю'
const latinKeys = 'qwertyuiopasdfghjklzxcvbnm;.'
const layout = new Map<string, string>([
  ...[...russianKeys].map((key, index): [string, string] => [key, latinKeys[index]]),
  ...[...russianKeys.slice(0, 26)].map((key, index): [string, string] => [key.toUpperCase(), latinKeys[index].toUpperCase()]),
  ['Ж', ':'], ['Ю', '>'],
])

function latinCode(code: string) {
  if (code.startsWith('lanwash:') || !/[а-яё]/iu.test(code)) return code
  const converted = [...code].map((char) => layout.get(char) ?? char).join('')
  return converted.startsWith('lanwash:') ? converted : code
}

const weekdayDate = new Intl.DateTimeFormat('ru-RU', { timeZone: WASH_TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long' })

/** «Суббота, 14 ноября». */
export function todayTitle(now: number) {
  const text = weekdayDate.format(now)
  return text.charAt(0).toUpperCase() + text.slice(1)
}
