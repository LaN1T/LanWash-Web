import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { useSession } from '../../auth/AuthContext'
import CheckCircle from '../../components/icons/CheckCircle'
import CreditCard from '../../components/icons/CreditCard'
import Hub from '../../components/icons/Hub'
import Info from '../../components/icons/Info'
import Lock from '../../components/icons/Lock'
import { Button, ConfirmDialog, ErrorMessage, Field } from '../../components/ui'
import { plural } from '../../domain/time'
import { textLength } from '../../domain/validation'
import { useAction } from '../../hooks/useAction'
import { money } from '../../utils/format'
import { openPayment } from '../../utils/payments'
import { Note } from '../business/form'
import { activeNetwork, BackLink, dateText, networkPrice, ownerIdOf, ownerWashes } from './OwnerCommon'

// Сеть моек — как карточка сети в OwnerWashes (Android): условия, расчёт по опубликованным мойкам и оплата.
// Цена и условие «хотя бы две опубликованные мойки» — как в app/payments.go. Оплата открывается в этой же вкладке,
// после неё сервер возвращает на /payments/:id, а оттуда — сюда.

export default function OwnerNetworkPage() {
  const { snapshot, currentUser } = useSession()
  const ownerId = ownerIdOf(currentUser)
  const network = activeNetwork(snapshot, ownerId)
  const washes = ownerWashes(snapshot, ownerId)
  const published = washes.filter((wash) => wash.published).length
  const total = networkPrice(published)
  const { run, loading, error } = useAction()
  const [name, setName] = useState('')
  const [confirming, setConfirming] = useState(false)
  const nameValid = textLength(name.trim()) >= 2 && textLength(name.trim()) <= 60

  async function pay() {
    await run(async () => {
      const payment = await api.startNetworkPayment(name.trim())
      openPayment(payment, '/owner/network')
    }, { refresh: false })
  }

  return (
    <div className="page owner-page network-page">
      <BackLink to="/owner/washes">Мойки</BackLink>
      <header className="page-header">
        <h1>Сеть моек</h1>
        <p>Название сети увидят клиенты в кошельке и в абонементах.</p>
      </header>

      {network ? (
        <section className="surface network-active">
          <span className="service-icon success"><CheckCircle size={22} /></span>
          <div>
            <h2>Сеть «{network.name}»</h2>
            <p>{network.washCount} {plural(network.washCount, 'мойка', 'мойки', 'моек')} · подключена {dateText(network.createdAt)}</p>
            <p className="muted">Оплачено {money(network.price)}</p>
          </div>
        </section>
      ) : (
        <>
          <section className="surface network-offer">
            <div className="network-offer-head">
              <span className="service-icon brand"><Hub size={22} /></span>
              <span>
                <strong>Подключение 1999 ₽ + 999 ₽ за каждый филиал сверх первого</strong>
                <small>Опубликовано моек: {published}</small>
              </span>
            </div>
            {published >= 2 ? (
              <>
                <p className="network-calc">{published} {plural(published, 'мойка', 'мойки', 'моек')}: 1999 ₽ + 999 ₽ × {published - 1} = <b>{money(total)}</b></p>
                <Field label="Название сети" name="networkName" value={name} maxLength={60} autoComplete="organization" disabled={loading}
                  onChange={(event) => setName(event.target.value)} />
                <ErrorMessage>{confirming ? '' : error}</ErrorMessage>
                <Button disabled={!nameValid} loading={loading && !confirming} onClick={() => setConfirming(true)}>Оформить сеть · {money(total)}</Button>
              </>
            ) : (
              <>
                <Note icon={<Info size={20} />}>Для сети нужны хотя бы две опубликованные мойки. Добавьте мойку — после проверки администратор опубликует её.</Note>
                <Link className="button button-secondary" to="/owner/apply">Добавить мойку</Link>
              </>
            )}
          </section>
          <p className="network-payment-note"><Lock size={16} />Оплата картой на защищённой странице ЮKassa. Сеть подключится сразу после оплаты.</p>
        </>
      )}

      {confirming && (
        <ConfirmDialog title="Оформить сеть" confirm={`Оплатить ${money(total)}`} loading={loading}
          onClose={() => setConfirming(false)} onConfirm={() => void pay()}>
          <p className="confirm-summary"><CreditCard size={20} /><span>Сеть «{name.trim()}» · {published} {plural(published, 'мойка', 'мойки', 'моек')} · {money(total)}</span></p>
          <p>Откроется защищённая страница оплаты ЮKassa. Сеть подключится сразу после оплаты.</p>
          <ErrorMessage>{error}</ErrorMessage>
        </ConfirmDialog>
      )}
    </div>
  )
}
