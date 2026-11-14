// Время моек — Europe/Moscow (как WashTime в Android и domain/time.go на сервере). В Москве нет перехода
// на летнее время с 2014 года, поэтому сутки считаются по постоянному смещению UTC+3, без библиотек часовых поясов.

export const WASH_TIME_ZONE = 'Europe/Moscow'
const OFFSET = 3 * 60 * 60_000
export const DAY_MILLIS = 86_400_000

/** Календарная дата по Москве: `2026-11-14`. */
export function dayKey(time: number) {
  return new Date(time + OFFSET).toISOString().slice(0, 10)
}

/** Начало суток по Москве, в которые попадает момент `time`. */
export function startOfDay(time: number) {
  return Math.floor((time + OFFSET) / DAY_MILLIS) * DAY_MILLIS - OFFSET
}

/** Начало следующих суток по Москве: в этот момент меняется личный QR клиента. */
export function nextMidnight(time: number) {
  return startOfDay(time) + DAY_MILLIS
}

/** Момент `hour:minute` по Москве в день `day` (`ГГГГ-ММ-ДД`). */
export function atTime(day: string, hour: number, minute = 0) {
  return Date.parse(`${day}T00:00:00Z`) - OFFSET + (hour * 60 + minute) * 60_000
}

/** Сегодня и следующие дни по Москве. */
export function nextDays(count = 7, now = Date.now()) {
  const first = startOfDay(now)
  return Array.from({ length: count }, (_, index) => dayKey(first + index * DAY_MILLIS + OFFSET))
}

const timeFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: WASH_TIME_ZONE, hour: '2-digit', minute: '2-digit' })
const dayMonthFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: WASH_TIME_ZONE, day: 'numeric', month: 'long' })
const weekdayFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: WASH_TIME_ZONE, weekday: 'short', day: 'numeric', month: 'long' })
const dateFormat = new Intl.DateTimeFormat('ru-RU', { timeZone: WASH_TIME_ZONE, day: 'numeric', month: 'long', year: 'numeric' })

/** `14:30` по Москве. */
export function clockTime(time: number) {
  return timeFormat.format(time)
}

/** «Сегодня», «Завтра», «Вчера» или «чт, 23 октября». */
export function relativeDay(time: number, now = Date.now()) {
  const difference = Math.round((startOfDay(time) - startOfDay(now)) / DAY_MILLIS)
  if (difference === 0) return 'Сегодня'
  if (difference === 1) return 'Завтра'
  if (difference === -1) return 'Вчера'
  return weekdayFormat.format(time)
}

/** «Сегодня, 14:30». */
export function relativeDayTime(time: number, now = Date.now()) {
  return `${relativeDay(time, now)}, ${clockTime(time)}`
}

/** «14 ноября, 14:30» по Москве. */
export function dayMonthTime(time: number) {
  return `${dayMonthFormat.format(time)}, ${clockTime(time)}`
}

/** «14 ноября 2026». */
export function fullDate(time: number) {
  return dateFormat.format(time)
}

export function plural(count: number, one: string, few: string, many: string) {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

/** «через 2 ч 10 мин», «через 25 мин», «сейчас». */
export function untilText(time: number, now = Date.now()) {
  const minutes = Math.floor((time - now) / 60_000)
  if (minutes <= 0) return 'сейчас'
  if (minutes < 60) return `через ${minutes} мин`
  if (minutes < 24 * 60) return minutes % 60 === 0 ? `через ${minutes / 60} ч` : `через ${Math.floor(minutes / 60)} ч ${minutes % 60} мин`
  const days = Math.floor(minutes / (24 * 60))
  return `через ${days} ${plural(days, 'день', 'дня', 'дней')}`
}
