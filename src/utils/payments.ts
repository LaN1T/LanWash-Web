import type { Payment } from '../api/types'

// Оплата открывается в этой же вкладке. После оплаты сервер возвращает на /payments/<id>, где страница
// проверяет статус. Куда вернуться после оплаты, помнит sessionStorage: там только id платежа и адрес экрана.
const returnKey = 'lanwash.payment-return'

/** Открыть страницу оплаты. HTTPS — только ЮKassa или свой тестовый шлюз, HTTP — только локальный стенд. */
export function openPayment(payment: Payment, returnTo: string) {
  const url = safePaymentUrl(payment.confirmationUrl)
  if (!url) throw new Error('Сервер вернул неверную ссылку на оплату. Попробуйте позже.')
  try {
    sessionStorage.setItem(returnKey, JSON.stringify({ id: payment.id, returnTo }))
  } catch {
    // Без хранилища после оплаты откроется главный экран.
  }
  window.location.assign(url)
}

export function paymentReturnPath(paymentId: string, fallback: string) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(returnKey) ?? 'null') as { id?: string; returnTo?: string } | null
    // Только путь внутри приложения: «//сайт» браузер понял бы как другой сайт.
    const path = saved?.returnTo
    if (saved?.id === paymentId && typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')) return path
  } catch {
    // Повреждённое значение — возвращаемся на экран по умолчанию.
  }
  return fallback
}

export function forgetPayment() {
  try {
    sessionStorage.removeItem(returnKey)
  } catch {
    // Нечего удалять.
  }
}

function safePaymentUrl(value: string) {
  try {
    const url = new URL(value, window.location.origin)
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
    const provider = url.hostname === 'yookassa.ru' || url.hostname.endsWith('.yookassa.ru') ||
      url.hostname === 'yoomoney.ru' || url.hostname.endsWith('.yoomoney.ru')
    if ((url.protocol === 'https:' && (provider || url.origin === window.location.origin)) || (local && url.protocol === 'http:')) return url.toString()
  } catch {
    // Не адрес.
  }
  return null
}
