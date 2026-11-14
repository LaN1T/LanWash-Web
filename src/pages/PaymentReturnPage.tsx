import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, ApiError } from '../api/client'
import type { Payment } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Button, ErrorMessage } from '../components/ui'
import Check from '../components/icons/Check'
import Hourglass from '../components/icons/Hourglass'
import X from '../components/icons/X'
import { money } from '../utils/format'
import { forgetPayment, paymentReturnPath } from '../utils/payments'

/** Сюда сервер возвращает после страницы оплаты. Статус проверяем, пока платёж не завершится (до 3 минут). */
export default function PaymentReturnPage() {
  const { paymentId = '' } = useParams()
  const { currentUser, refresh } = useAuth()
  const navigate = useNavigate()
  const [payment, setPayment] = useState<Payment | null>(null)
  const [error, setError] = useState('')
  const [waitedOut, setWaitedOut] = useState(false)
  const fallback = currentUser?.role === 'OWNER' ? '/owner/network' : '/wallet'
  const target = paymentReturnPath(paymentId, fallback)

  useEffect(() => {
    let stopped = false
    let timer = 0
    const started = Date.now()
    const check = async () => {
      try {
        const next = await api.payment(paymentId)
        if (stopped) return
        setPayment(next)
        setError('')
        if (next.status === 'succeeded') {
          forgetPayment()
          await refresh()
          return
        }
        if (next.status === 'canceled') {
          forgetPayment()
          return
        }
      } catch (cause) {
        if (stopped) return
        setError(cause instanceof ApiError && cause.status === 404 ? 'Платёж не найден.' : cause instanceof Error ? cause.message : 'Не удалось проверить оплату')
        if (cause instanceof ApiError && cause.status === 404) return
      }
      if (Date.now() - started > 180_000) {
        setWaitedOut(true)
        return
      }
      timer = window.setTimeout(check, 2_000)
    }
    void check()
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [paymentId, refresh])

  const status = payment?.status
  return (
    <div className="page payment-return">
      <span className={`success-check ${status === 'canceled' ? 'error' : status === 'succeeded' ? '' : 'pending'}`}>
        {status === 'succeeded' ? <Check size={52} /> : status === 'canceled' ? <X size={52} /> : <Hourglass size={48} />}
      </span>
      <h1>{status === 'succeeded' ? 'Оплата прошла' : status === 'canceled' ? 'Оплата отменена' : 'Проверяем оплату'}</h1>
      <p>
        {payment ? `${payment.description} · ${money(payment.amount)}` : 'Получаем статус платежа…'}
      </p>
      {status === 'pending' && !waitedOut && <p>Обычно это занимает несколько секунд. Страницу можно не закрывать.</p>}
      {status === 'pending' && waitedOut && <p>Платёж ещё не подтверждён. Если деньги списались, статус обновится автоматически — проверьте позже.</p>}
      {status === 'canceled' && <p>Деньги не списаны. Можно попробовать ещё раз.</p>}
      <ErrorMessage>{error}</ErrorMessage>
      <Button onClick={() => navigate(target, { replace: true })}>{status === 'succeeded' ? 'Готово' : 'Вернуться'}</Button>
    </div>
  )
}
