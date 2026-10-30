import { useEffect, useState } from 'react'
import { LoaderCircle, X } from '../components/Icon'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { ErrorMessage } from '../components/ui'

export default function PaymentReturnPage() {
  const { paymentId = '' } = useParams()
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    let timer = 0
    async function check(attempt: number) {
      try {
        const payment = await api.paymentStatus(paymentId)
        if (cancelled) return
        if (payment.status === 'succeeded') {
          await refresh()
          if (!cancelled) navigate('/wallet', { replace: true })
          return
        }
        if (payment.status === 'canceled') {
          setError('Платёж отменён. Вернитесь в кошелёк и попробуйте снова.')
          return
        }
        if (attempt < 15) timer = window.setTimeout(() => check(attempt + 1), 2000)
        else setError('Оплата ещё не подтверждена. Если деньги списались, покупка появится в течение пары минут.')
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Не удалось проверить оплату')
      }
    }
    void check(0)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [paymentId, refresh, navigate])

  return (
    <div className="page payment-return">
      {!error ? <><LoaderCircle className="spin" size={42} /><h1>Проверяем оплату</h1><p>Обычно это занимает несколько секунд.</p></> : <><span className="payment-return-error"><X size={42} /></span><h1>Оплата не завершена</h1><ErrorMessage>{error}</ErrorMessage><Link className="button button-primary" to="/wallet">Вернуться в кошелёк</Link></>}
    </div>
  )
}
