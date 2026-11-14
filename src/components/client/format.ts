// Подписи и расчёты клиентских экранов — те же, что в Android (VisitsWalletScreen, WashScreen, Reviews, GeoMath).
// Время — по Москве, как у моек.
import type { Appointment, AppSnapshot, BookedService, Car, Subscription } from '../../api/types'
import { isReservationActive, moneyPaid, paymentQuote } from '../../domain/loyalty'
import { dayKey, DAY_MILLIS, plural, startOfDay, WASH_TIME_ZONE } from '../../domain/time'
import { number } from '../../utils/format'

const shortDateFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: WASH_TIME_ZONE, day: 'numeric', month: 'long' })
const monthFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: WASH_TIME_ZONE, month: 'long' })
const shortMonthFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: WASH_TIME_ZONE, month: 'short' })
const weekdayFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: WASH_TIME_ZONE, weekday: 'short' })
const dayNumberFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: WASH_TIME_ZONE, day: 'numeric' })

/** «120 бонусов». */
export function bonuses(count: number) {
  return `${number(count)} ${plural(count, 'бонус', 'бонуса', 'бонусов')}`
}

/** «3 мойки». */
export function washCount(count: number) {
  return `${count} ${plural(count, 'мойка', 'мойки', 'моек')}`
}

/** «14 ноября». */
export function shortDate(time: number) {
  return shortDateFormat.format(time)
}

/** «14 ноября 2026». */
export function longDate(time: number) {
  return `${shortDate(time)} ${dayKey(time).slice(0, 4)}`
}

/** «Ноябрь 2026» — заголовок месяца в истории. */
export function monthTitle(time: number) {
  const month = monthFormat.format(time)
  return `${month.charAt(0).toLocaleUpperCase('ru-RU')}${month.slice(1)} ${dayKey(time).slice(0, 4)}`
}

/** «нояб» — месяц на плашке с датой. */
export function shortMonth(time: number) {
  return shortMonthFormat.format(time).replace(/\.$/, '')
}

export function dayNumber(time: number) {
  return dayNumberFormat.format(time)
}

/** «пн» — день недели на выборе даты записи. */
export function weekdayShort(time: number) {
  return weekdayFormat.format(time).replace(/\.$/, '')
}

/** Оценка с запятой: «4,5». */
export function ratingText(rating: number) {
  return rating.toFixed(1).replace('.', ',')
}

/** «Мария Иванова» → «МИ», «Алексей» → «А». */
export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2)
  return parts.map((part) => [...part][0]?.toLocaleUpperCase('ru-RU') ?? '').join('') || '•'
}

export function carTitle(car: Pick<Car, 'brand' | 'model'>) {
  return `${car.brand} ${car.model}`
}

/** Название сети: подключённая сеть или первая часть названия мойки до «·». */
export function networkName(snapshot: AppSnapshot, ownerId: string) {
  const network = snapshot.networks.find((item) => item.ownerId === ownerId && item.active)
  if (network) return network.name
  const name = snapshot.washes.find((wash) => wash.ownerId === ownerId)?.name ?? ''
  return name.split('·')[0].trim()
}

/** Короткое имя мойки внутри сети: часть после «·», если она есть. */
export function shortWashName(name: string) {
  const index = name.indexOf('·')
  return index >= 0 ? name.slice(index + 1).trim() : name
}

/** Услуги записи по цене на момент записи; у старых записей — по каталогу. */
export function bookedServices(snapshot: AppSnapshot, appointment: Appointment): BookedService[] {
  if (appointment.serviceQuotes.length > 0) return appointment.serviceQuotes
  return snapshot.services.filter((service) => appointment.serviceIds.includes(service.id))
    .map((service) => ({ id: service.id, name: service.name, price: service.price }))
}

/** Пересчёт оплаты ожидающей записи; у завершённой и отменённой — `null`. Мойку могли снять с карты — тогда тоже `null`. */
export function quoteOf(snapshot: AppSnapshot, appointment: Appointment, now: number) {
  if (appointment.status !== 'EXPECTED') return null
  try {
    return paymentQuote(snapshot, appointment, now)
  } catch {
    return null
  }
}

/** Сколько платить деньгами: у ожидающей записи — по актуальным бонусам, у прошедшей — как оплачено. */
export function amountToPay(snapshot: AppSnapshot, appointment: Appointment, now: number) {
  return quoteOf(snapshot, appointment, now)?.moneyPaid ?? moneyPaid(appointment)
}

/** Сколько моек абонемента ещё можно занять: остаток минус ожидающие записи по нему (как считает сервер). */
export function availableSubscriptionVisits(snapshot: AppSnapshot, subscription: Subscription, now: number) {
  const reserved = snapshot.appointments.filter((item) => item.subscriptionId === subscription.id && isReservationActive(item, now)).length
  return Math.max(0, subscription.remainingVisits - reserved)
}

/** Абонементы клиента, которыми можно оплатить визит в сети `ownerId` в момент `startAt`. */
export function usableSubscriptions(snapshot: AppSnapshot, userId: string, ownerId: string, startAt: number, now: number) {
  return snapshot.subscriptions
    .filter((item) => item.userId === userId && item.ownerId === ownerId && item.expiresAt > Math.max(now, startAt) &&
      availableSubscriptionVisits(snapshot, item, now) > 0)
    .sort((a, b) => a.expiresAt - b.expiresAt)
}

/** Абонемент покрывает одну основную услугу без дополнительных и не дороже своего потолка. */
export function coversVisit(subscription: Subscription, total: number, singleBaseService: boolean) {
  return singleBaseService && total >= 1 && total <= subscription.maxVisitTotal
}

/** Расстояние для подписи: до 10 км — с десятыми. */
export function distanceLabel(km: number) {
  return km < 10 ? `${km.toFixed(1).replace('.', ',')} км` : `${Math.round(km)} км`
}

/** «Сегодня», «Вчера», «3 дня назад» или «14 ноября 2026» — дата отзыва. */
export function reviewDate(time: number, now: number) {
  const days = Math.round((startOfDay(now) - startOfDay(time)) / DAY_MILLIS)
  if (days <= 0) return 'Сегодня'
  if (days === 1) return 'Вчера'
  if (days < 7) return `${days} ${plural(days, 'день', 'дня', 'дней')} назад`
  return longDate(time)
}

/**
 * Часы работы на плитке мойки: «до 22:00 · открыто» или «с 08:00 · закрыто» вместо обрезанного «08:00–22:00».
 * Время — по Москве, как часы мойки.
 */
export function hoursState(hours: string, now: number): { value: string; label: string; open: boolean } {
  const match = /(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/.exec(hours)
  if (!match) return { value: /руглосуточно/.test(hours) ? '24/7' : hours || '—', label: 'открыто', open: true }
  const [openHour, openMinute, closeHour, closeMinute] = match.slice(1)
  const opensAt = Number(openHour) * 60 + Number(openMinute)
  const closesAt = Number(closeHour) * 60 + Number(closeMinute)
  const minute = Math.floor((now - startOfDay(now)) / 60_000)
  const open = closesAt > opensAt ? minute >= opensAt && minute < closesAt : minute >= opensAt || minute < closesAt
  return open
    ? { value: `до ${closeHour.padStart(2, '0')}:${closeMinute}`, label: 'открыто', open: true }
    : { value: `с ${openHour.padStart(2, '0')}:${openMinute}`, label: 'закрыто', open: false }
}
