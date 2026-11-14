export const money = (amount: number) => new Intl.NumberFormat('ru-RU').format(amount) + ' ₽'
export const number = (amount: number) => new Intl.NumberFormat('ru-RU').format(amount)

export function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, '').replace(/^[78]/, '').slice(0, 10)
  if (digits.length !== 10) return phone
  return `+7 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 8)}-${digits.slice(8)}`
}

// Время записей — по Москве, как у моек: иначе в другом часовом поясе запись на 10:00 показалась бы на 12:00.
const dateTimeFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
})

export function formatDateTime(timestamp: number) {
  return dateTimeFormat.format(timestamp)
}

export function distance(km: number) {
  return km < 1 ? `${Math.round(km * 1000)} м` : `${km.toFixed(1).replace('.', ',')} км`
}

export function duration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest} мин`
  return rest ? `${hours} ч ${rest} мин` : `${hours} ч`
}
