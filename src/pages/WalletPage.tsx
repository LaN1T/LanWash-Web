import { useEffect, useMemo, useState } from 'react'
import { CreditCard, Gift, Hourglass, Lock, Map, Plus, QrCode, Receipt, Send, Sparkles, X } from '../components/Icon'
import QRCode from 'qrcode'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { SubscriptionPlan, WalletOperation } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Button, ErrorMessage, Field } from '../components/ui'
import { formatDateTime, money, number } from '../utils/format'

async function receiptImage(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.naturalWidth * scale)
    canvas.height = Math.round(image.naturalHeight * scale)
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Не удалось обработать фото')), 'image/jpeg', .88))
  } finally { URL.revokeObjectURL(url) }
}

export default function WalletPage() {
  const { snapshot, currentUser, refresh } = useAuth()
  const navigate = useNavigate()
  const [selectedOwner, setSelectedOwner] = useState('')
  const [allOperations, setAllOperations] = useState(false)
  const [showQr, setShowQr] = useState(false)
  const [qrUrl, setQrUrl] = useState('')
  const [showReceipt, setShowReceipt] = useState(false)
  const [receiptWash, setReceiptWash] = useState('')
  const [amount, setAmount] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [paymentId, setPaymentId] = useState('')
  const now = Date.now()
  const owners = useMemo(() => [...new Set((snapshot?.washes ?? []).map((wash) => wash.ownerId))], [snapshot])

  useEffect(() => {
    if (!selectedOwner || !owners.includes(selectedOwner)) setSelectedOwner(owners[0] ?? '')
  }, [owners, selectedOwner])
  useEffect(() => {
    if (showQr && currentUser) QRCode.toDataURL(`lanwash:client:${currentUser.id}`, { width: 320, margin: 2, color: { dark: '#172033', light: '#ffffff' } }).then(setQrUrl)
  }, [showQr, currentUser])

  if (!snapshot || !currentUser) return null
  const ownerWashes = snapshot.washes.filter((wash) => wash.ownerId === selectedOwner)
  const networkName = snapshot.networks.find((network) => network.ownerId === selectedOwner && network.active)?.name ?? ownerWashes[0]?.name.split('·')[0].trim() ?? 'Сеть моек'
  const rules = snapshot.rules.find((item) => item.ownerId === selectedOwner)
  const lots = snapshot.bonusLots.filter((lot) => lot.userId === currentUser.id && lot.ownerId === selectedOwner && lot.expiresAt > now)
  const balance = lots.reduce((sum, lot) => sum + lot.remaining, 0)
  const reserved = snapshot.appointments.filter((item) => item.userId === currentUser.id && item.status === 'EXPECTED' && ownerWashes.some((wash) => wash.id === item.washId)).reduce((sum, item) => sum + item.bonusSpend, 0)
  const available = Math.max(0, balance - reserved)
  const expiryLot = lots.filter((lot) => lot.remaining > 0).sort((a, b) => a.expiresAt - b.expiresAt)[0]
  const operations = snapshot.operations.filter((item) => item.userId === currentUser.id && item.ownerId === selectedOwner).sort((a, b) => b.createdAt - a.createdAt)
  const subscriptions = snapshot.subscriptions.filter((item) => item.userId === currentUser.id && item.ownerId === selectedOwner)
  const plans = snapshot.subscriptionPlans.filter((item) => item.ownerId === selectedOwner && item.active)
  const claims = snapshot.receiptClaims.filter((item) => item.userId === currentUser.id).sort((a, b) => b.createdAt - a.createdAt)

  async function buy(plan: SubscriptionPlan) {
    if (!window.confirm(`${plan.title}: ${plan.visits} моек за ${money(plan.price)}. Перейти к оплате?`)) return
    setLoading(true)
    setError('')
    try {
      const payment = await api.startSubscriptionPayment(plan.id)
      setPaymentId(payment.id)
      window.open(payment.confirmationUrl, '_blank', 'noopener,noreferrer')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Не удалось начать оплату') } finally { setLoading(false) }
  }

  async function checkPayment() {
    if (!paymentId) return
    setLoading(true)
    try {
      const payment = await api.paymentStatus(paymentId)
      if (payment.status === 'succeeded') {
        await refresh()
        setPaymentId('')
      } else setError(payment.status === 'canceled' ? 'Платёж отменён' : 'Платёж ещё не подтверждён. Завершите оплату и проверьте снова.')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Не удалось проверить платёж') } finally { setLoading(false) }
  }

  async function submitReceipt(event: React.FormEvent) {
    event.preventDefault()
    const value = Number(amount)
    if (!receiptWash || !Number.isInteger(value) || value < 1 || value > 100000) return
    setLoading(true)
    setError('')
    try {
      const uploaded = photo ? await api.uploadReceiptPhoto(await receiptImage(photo)) : null
      await api.submitReceipt(receiptWash, value, uploaded?.id)
      await refresh()
      setShowReceipt(false)
      setAmount('')
      setPhoto(null)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Не удалось отправить чек') } finally { setLoading(false) }
  }

  return (
    <div className="page wallet-page">
      <header className="page-header"><h1>Кошелёк</h1><p>Бонусы и абонементы ваших сетей</p></header>
      <ErrorMessage>{error}</ErrorMessage>
      {owners.length > 1 && <div className="network-tabs">{owners.map((owner) => <button className={selectedOwner === owner ? 'active' : ''} key={owner} onClick={() => setSelectedOwner(owner)}>{snapshot.networks.find((network) => network.ownerId === owner && network.active)?.name ?? snapshot.washes.find((wash) => wash.ownerId === owner)?.name.split('·')[0].trim()}</button>)}</div>}
      <section className="wallet-hero wallet-main-hero">
        <img src="/logo-white.png" alt="" />
        <span>{networkName}</span>
        <h2>{number(balance)} <small>бонусов</small></h2>
        <p>Бонусами до {rules?.maxSpendPercent ?? 0}% чека · кешбэк {rules?.cashbackPercent ?? 0}%</p>
        <div className="wallet-chips">
          {available < balance && <span><Lock size={15} />В записях: {number(balance - available)}</span>}
          {expiryLot && <span><Hourglass size={15} />{number(expiryLot.remaining)} до {formatDateTime(expiryLot.expiresAt)}</span>}
          {balance === 0 && <span><Sparkles size={15} />Кешбэк после первого визита</span>}
        </div>
        <div className="wallet-hero-actions"><Button variant="outline" onClick={() => setShowQr(true)}><QrCode size={19} />Показать QR</Button><Button variant="outline" onClick={() => navigate('/washes')}><Map size={19} />Где потратить</Button></div>
      </section>

      {(subscriptions.length > 0 || plans.length > 0) && <section className="section-block"><h2>Абонементы</h2><div className="subscription-list">
        {subscriptions.map((subscription) => {
          const left = Math.max(0, subscription.remainingVisits - snapshot.appointments.filter((item) => item.subscriptionId === subscription.id && item.status === 'EXPECTED').length)
          const total = Math.max(subscription.totalVisits, subscription.remainingVisits)
          return <article className="surface subscription-card" key={subscription.id}><div><h3>{subscription.title}</h3><span className="status-pill">до {formatDateTime(subscription.expiresAt)}</span></div><div className="visit-progress">{Array.from({ length: total }, (_, index) => <i key={index} className={index < left ? 'active' : ''} />)}</div><p>Осталось: {left} · одна мойка до {money(subscription.maxVisitTotal)}</p></article>
        })}
        {plans.map((plan) => <article className="surface subscription-card" key={plan.id}><div><span className="service-icon brand"><CreditCard size={21} /></span><span><h3>{plan.title}</h3><p>{plan.visits} моек · до {money(plan.maxVisitTotal)} за визит · {plan.validityDays} дней</p></span><strong>{money(plan.price)}</strong></div><Button variant="secondary" loading={loading} onClick={() => buy(plan)}>Купить абонемент</Button></article>)}
      </div></section>}
      {paymentId && <section className="surface payment-check"><div><strong>Оплата открыта в новой вкладке</strong><p>После завершения вернитесь сюда и проверьте статус.</p></div><Button variant="secondary" loading={loading} onClick={checkPayment}>Проверить оплату</Button></section>}

      <section className="section-block"><div className="section-heading"><h2>Операции</h2>{operations.length > 4 && <button className="text-action" onClick={() => setAllOperations(!allOperations)}>{allOperations ? 'Скрыть' : 'Все'}</button>}</div>
        {operations.length === 0 ? <div className="surface note-block">Операций пока нет. Кешбэк появится после подтверждённой мойки.</div> : <div className="surface group-list">{operations.slice(0, allOperations ? operations.length : 4).map((operation) => <OperationRow key={operation.id} operation={operation} washName={snapshot.washes.find((wash) => wash.id === operation.washId)?.name} />)}</div>}
      </section>

      <section className="section-block"><h2>Чеки на бонусы</h2><div className="surface receipt-card"><p>Если не записывались, отправьте чек. Мойка подтвердит его и начислит кешбэк.</p>{claims.slice(0, 3).map((claim) => <div className="receipt-row" key={claim.id}><span><strong>{money(claim.amount)} · {snapshot.washes.find((wash) => wash.id === claim.washId)?.name}</strong><small>{formatDateTime(claim.createdAt)}</small></span><span className={`status-pill ${claim.approved === true ? 'success' : claim.approved === false ? 'error' : 'warning'}`}>{claim.approved === true ? 'Принят' : claim.approved === false ? 'Отклонён' : 'На проверке'}</span></div>)}<Button variant="secondary" onClick={() => { setReceiptWash(snapshot.washes[0]?.id ?? ''); setShowReceipt(true) }}><Plus size={19} />Отправить чек</Button></div></section>

      {showQr && <div className="modal-scrim" role="presentation" onClick={() => setShowQr(false)}><section className="qr-dialog" role="dialog" aria-modal="true" aria-label="Личный QR" onClick={(event) => event.stopPropagation()}><button className="icon-button modal-close" onClick={() => setShowQr(false)} aria-label="Закрыть"><X size={21} /></button><h2>Ваш QR для кассы</h2><p>Сотрудник отсканирует код, чтобы найти ваши бонусы и абонементы.</p>{qrUrl && <img src={qrUrl} alt="Личный QR клиента" />}<strong>{currentUser.name}</strong></section></div>}
      {showReceipt && <div className="modal-scrim" role="presentation" onClick={() => !loading && setShowReceipt(false)}><form className="receipt-dialog" onSubmit={submitReceipt} onClick={(event) => event.stopPropagation()}><button type="button" className="icon-button modal-close" onClick={() => setShowReceipt(false)} aria-label="Закрыть"><X size={21} /></button><h2>Чек на бонусы</h2><p>Выберите мойку и сумму из чека.</p><label className="field"><span className="field-label">Мойка</span><select className="dialog-select" value={receiptWash} onChange={(event) => setReceiptWash(event.target.value)}>{snapshot.washes.map((wash) => <option value={wash.id} key={wash.id}>{wash.name}</option>)}</select></label><Field label="Сумма чека" name="amount" value={amount} onChange={(event) => setAmount(event.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" required /><label className="photo-picker"><Receipt size={20} /><span>{photo ? photo.name : 'Добавить фото чека'}</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setPhoto(event.target.files?.[0] ?? null)} /></label><Button type="submit" loading={loading} disabled={!receiptWash || Number(amount) < 1}><Send size={18} />Отправить на проверку</Button></form></div>}
    </div>
  )
}

function OperationRow({ operation, washName }: { operation: WalletOperation; washName?: string }) {
  const config = {
    CASHBACK: { title: 'Кешбэк', icon: <Sparkles size={20} />, sign: '+', className: 'success' },
    SPEND: { title: 'Списание бонусов', icon: <Gift size={20} />, sign: '−', className: '' },
    EXPIRED: { title: 'Срок истёк', icon: <Hourglass size={20} />, sign: '−', className: '' },
    PAYMENT: { title: 'Оплата', icon: <Receipt size={20} />, sign: '', className: '' },
    TOP_UP: { title: 'Пополнение сессии', icon: <CreditCard size={20} />, sign: '', className: '' },
  }[operation.type]
  return <div className="operation-row"><span className={`service-icon ${config.className === 'success' ? 'success' : 'brand'}`}>{config.icon}</span><div><strong>{config.title}</strong><p>{formatDateTime(operation.createdAt)} · {washName ?? operation.description}</p></div><b className={config.className}>{config.sign}{money(operation.amount)}</b></div>
}
