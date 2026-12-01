import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { mediaUrl } from '../api/media'
import type { AppSnapshot, ReceiptClaim, Subscription, SubscriptionPlan, WalletOperation } from '../api/types'
import { useSession } from '../auth/AuthContext'
import { useAction } from '../hooks/useAction'
import { useNow } from '../hooks/useNow'
import { availableBonusBalance, plansFor, rulesFor, walletBalance } from '../domain/loyalty'
import { plural } from '../domain/time'
import { money, number } from '../utils/format'
import { openPayment } from '../utils/payments'
import { Button, ConfirmDialog, Dialog, ErrorMessage, SectionHeading, StatusPill } from '../components/ui'
import AddAPhoto from '../components/icons/AddAPhoto'
import AddCard from '../components/icons/AddCard'
import CardMembership from '../components/icons/CardMembership'
import Gift from '../components/icons/Gift'
import History from '../components/icons/History'
import Hourglass from '../components/icons/Hourglass'
import Info from '../components/icons/Info'
import Lock from '../components/icons/Lock'
import MapIcon from '../components/icons/Map'
import Payments from '../components/icons/Payments'
import QrCode from '../components/icons/QrCode'
import Receipt from '../components/icons/Receipt'
import Sparkles from '../components/icons/Sparkles'
import QrDialog from '../components/QrDialog'
import ReceiptDialog from '../components/client/ReceiptDialog'
import { Note } from '../components/client/parts'
import { availableSubscriptionVisits, bonuses, networkName, shortDate, shortWashName, washCount } from '../components/client/format'
import { useOlderHistory } from '../components/client/history'
import '../styles/client.css'

const PREVIEW_OPERATIONS = 4
const PREVIEW_RECEIPTS = 3

export default function WalletPage() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const navigate = useNavigate()
  const location = useLocation()
  const userId = currentUser.id
  // Сети, где у клиента есть бонусы, операции или абонементы, и все сети на карте.
  const owners = useMemo(() => [...new Set([
    ...snapshot.bonusLots.filter((lot) => lot.userId === userId).map((lot) => lot.ownerId),
    ...snapshot.operations.filter((operation) => operation.userId === userId).map((operation) => operation.ownerId),
    ...snapshot.subscriptions.filter((subscription) => subscription.userId === userId).map((subscription) => subscription.ownerId),
    ...snapshot.washes.filter((wash) => wash.published).map((wash) => wash.ownerId),
  ])], [snapshot, userId])
  const [selectedOwner, setSelectedOwner] = useState(owners[0] ?? '')
  const [showQr, setShowQr] = useState(false)
  const [allOperations, setAllOperations] = useState(false)
  const [allReceipts, setAllReceipts] = useState(false)
  const [buyPlanId, setBuyPlanId] = useState<string | null>(null)
  const [receiptOpen, setReceiptOpen] = useState(() => (location.state as { receipt?: unknown } | null)?.receipt === true)
  const purchase = useAction()

  useEffect(() => { if (!owners.includes(selectedOwner)) setSelectedOwner(owners[0] ?? '') }, [owners, selectedOwner])
  // Чек открыли из «Записей»: после закрытия окно не должно открываться снова при обновлении страницы.
  useEffect(() => {
    if ((location.state as { receipt?: unknown } | null)?.receipt === true) navigate(location.pathname, { replace: true, state: null })
  }, [location, navigate])

  const rules = rulesFor(snapshot, selectedOwner)
  const balance = walletBalance(snapshot, userId, selectedOwner, now)
  const available = availableBonusBalance(snapshot, userId, selectedOwner, now)
  const expiryLot = snapshot.bonusLots.filter((lot) => lot.userId === userId && lot.ownerId === selectedOwner && lot.remaining > 0 && lot.expiresAt > now)
    .sort((a, b) => a.expiresAt - b.expiresAt)[0]
  const operations = snapshot.operations.filter((operation) => operation.userId === userId && operation.ownerId === selectedOwner)
    .sort((a, b) => b.createdAt - a.createdAt)
  const subscriptions = snapshot.subscriptions.filter((subscription) => subscription.userId === userId && subscription.ownerId === selectedOwner)
    .sort((a, b) => Number(b.expiresAt > now) - Number(a.expiresAt > now) || a.expiresAt - b.expiresAt)
  const plans = plansFor(snapshot, selectedOwner)
  const claims = snapshot.receiptClaims.filter((claim) => claim.userId === userId).sort((a, b) => b.createdAt - a.createdAt)
  const buying = snapshot.subscriptionPlans.find((plan) => plan.id === buyPlanId && plan.active) ?? null
  const name = networkName(snapshot, selectedOwner)

  async function buy(plan: SubscriptionPlan) {
    // Оплата открывается в этой же вкладке; после неё сервер вернёт на страницу платежа, а та — в кошелёк.
    await purchase.run(async () => openPayment(await api.startSubscriptionPayment(plan.id), '/wallet'), { refresh: false })
  }

  return (
    <div className="page wallet-page client-screen">
      <header className="page-header"><h1>Кошелёк</h1><p>Бонусы копятся в каждой сети отдельно</p></header>

      {owners.length > 1 && (
        <div className="network-tabs" role="tablist" aria-label="Сети моек">
          {owners.map((owner) => {
            const ownerBalance = walletBalance(snapshot, userId, owner, now)
            return (
              <button type="button" role="tab" aria-selected={owner === selectedOwner} key={owner} className={owner === selectedOwner ? 'active' : ''}
                onClick={() => setSelectedOwner(owner)}>
                {networkName(snapshot, owner) || 'Сеть моек'}{ownerBalance > 0 ? ` · ${number(ownerBalance)}` : ''}
              </button>
            )
          })}
        </div>
      )}

      <section className="wallet-hero wallet-main-hero">
        <img src="/logo-white.png" alt="" width="512" height="512" />
        <span>{name || 'Сеть моек'}</span>
        <h2>{number(balance)} <small>{plural(balance, 'бонус', 'бонуса', 'бонусов')}</small></h2>
        <p>Бонусами — до {rules.maxSpendPercent}% мойки · кешбэк {rules.cashbackPercent}%</p>
        <div className="wallet-chips">
          {available < balance && <span><Lock size={15} />{bonuses(balance - available)} отложено под записи</span>}
          {expiryLot && <span><Hourglass size={15} />{bonuses(expiryLot.remaining)} сгорят {shortDate(expiryLot.expiresAt)}</span>}
          {balance === 0 && <span><Sparkles size={15} />Бонусы появятся после первого визита</span>}
        </div>
        <div className="wallet-hero-actions">
          <Button variant="outline" onClick={() => setShowQr(true)}><QrCode size={19} />Показать QR</Button>
          <Button variant="outline" onClick={() => navigate('/washes')}><MapIcon size={19} />Где потратить</Button>
        </div>
      </section>

      {(subscriptions.length > 0 || plans.length > 0) && (
        <section className="section-block">
          <SectionHeading title="Абонементы" />
          <div className="subscription-list">
            {subscriptions.map((subscription) => <SubscriptionCard key={subscription.id} snapshot={snapshot} subscription={subscription} now={now} />)}
            {plans.map((plan) => (
              <article className="surface subscription-card" key={plan.id}>
                <div>
                  <span className="client-icon-tile"><CardMembership size={22} /></span>
                  <span><h3>{plan.title}</h3><p>{planOffer(plan)}</p></span>
                  <strong>{money(plan.price)}</strong>
                </div>
                <Button variant="secondary" disabled={purchase.loading} onClick={() => { purchase.setError(''); setBuyPlanId(plan.id) }}>Купить абонемент</Button>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="section-block">
        {/* «Все» — и при коротком списке: в снимке только последний год, раньше — по «Показать раньше». */}
        <SectionHeading title="Операции" action={operations.length > 0
          ? <button type="button" className="text-action" onClick={() => setAllOperations(true)}>Все</button> : undefined} />
        {operations.length === 0
          ? <Note>Пока нет бонусных операций</Note>
          : <div className="surface group-list">{operations.slice(0, PREVIEW_OPERATIONS).map((operation) => <OperationRow key={operation.id} snapshot={snapshot} operation={operation} />)}</div>}
      </section>

      <section className="section-block">
        <SectionHeading title="Бонусы по чеку" action={claims.length > PREVIEW_RECEIPTS
          ? <button type="button" className="text-action" onClick={() => setAllReceipts(!allReceipts)}>{allReceipts ? 'Свернуть' : `Все ${claims.length}`}</button> : undefined} />
        <div className="surface receipt-card">
          <p>Если бонусы не начислились, отправьте сумму визита на проверку сотруднику.</p>
          {(allReceipts ? claims : claims.slice(0, PREVIEW_RECEIPTS)).map((claim) => <ReceiptRow key={claim.id} snapshot={snapshot} claim={claim} />)}
          <Button variant="secondary" onClick={() => setReceiptOpen(true)}><AddAPhoto size={19} />Отправить чек</Button>
        </div>
      </section>

      {showQr && <QrDialog name={currentUser.name} onClose={() => setShowQr(false)} />}
      {allOperations && <OperationsDialog snapshot={snapshot} userId={userId} ownerId={selectedOwner} title={name} onClose={() => setAllOperations(false)} />}
      {receiptOpen && <ReceiptDialog snapshot={snapshot} userId={userId} now={now} onClose={() => setReceiptOpen(false)} />}
      {buying && (
        <ConfirmDialog className="client-screen" title={`Купить абонемент «${buying.title}»?`} confirm={`Купить · ${money(buying.price)}`} loading={purchase.loading}
          onConfirm={() => void buy(buying)} onClose={() => setBuyPlanId(null)}>
          <p>
            {money(buying.price)} · {washCount(buying.visits)}. Абонемент действует {buying.validityDays} {plural(buying.validityDays, 'день', 'дня', 'дней')} в
            сети «{networkName(snapshot, buying.ownerId)}» и покрывает одну основную услугу до {money(buying.maxVisitTotal)} без дополнительных.
            За мойку по абонементу кешбэк не начисляется.
          </p>
          <p>Оплата картой на защищённой странице ЮKassa. Абонемент появится сразу после оплаты.</p>
          <ErrorMessage>{purchase.error}</ErrorMessage>
        </ConfirmDialog>
      )}
    </div>
  )
}

function planOffer(plan: SubscriptionPlan) {
  return `${washCount(plan.visits)} · мойка до ${money(plan.maxVisitTotal)} · действует ${plan.validityDays} ${plural(plan.validityDays, 'день', 'дня', 'дней')}`
}

function SubscriptionCard({ snapshot, subscription, now }: { snapshot: AppSnapshot; subscription: Subscription; now: number }) {
  const left = availableSubscriptionVisits(snapshot, subscription, now)
  const total = Math.max(subscription.totalVisits, subscription.remainingVisits)
  const expired = subscription.expiresAt <= now
  return (
    <article className={`surface subscription-card ${expired ? 'expired' : ''}`}>
      <div><h3>{subscription.title}</h3><StatusPill>{expired ? 'Срок истёк' : `до ${shortDate(subscription.expiresAt)}`}</StatusPill></div>
      <div className="visit-progress" role="img" aria-label={`Осталось ${left} из ${total}`}>
        {Array.from({ length: total }, (_, index) => <i key={index} className={index < left && !expired ? 'active' : ''} />)}
      </div>
      <p>Осталось {washCount(expired ? 0 : left)} · мойка до {money(subscription.maxVisitTotal)}</p>
      {!expired && left < subscription.remainingVisits && (
        <p>В записях: {washCount(subscription.remainingVisits - left)}</p>
      )}
    </article>
  )
}

const operationView: Record<WalletOperation['type'], { title: string; icon: React.ReactNode; tone: string; sign: string }> = {
  CASHBACK: { title: 'Начисление бонусов', icon: <Sparkles size={20} />, tone: 'success', sign: '+' },
  SPEND: { title: 'Списание бонусов', icon: <Gift size={20} />, tone: 'brand', sign: '−' },
  EXPIRED: { title: 'Бонусы сгорели', icon: <Hourglass size={20} />, tone: '', sign: '−' },
  PAYMENT: { title: 'Оплата визита', icon: <Payments size={20} />, tone: '', sign: '' },
  TOP_UP: { title: 'Пополнение сессии', icon: <AddCard size={20} />, tone: '', sign: '' },
}

function OperationRow({ snapshot, operation }: { snapshot: AppSnapshot; operation: WalletOperation }) {
  const view = operationView[operation.type] ?? operationView.PAYMENT
  const wash = operation.washId ? snapshot.washes.find((item) => item.id === operation.washId) : undefined
  const amountInRubles = operation.type === 'PAYMENT' || operation.type === 'TOP_UP'
  return (
    <div className="operation-row">
      <span className={`service-icon ${view.tone}`}>{view.icon}</span>
      <div><strong>{view.title}</strong><p>{shortDate(operation.createdAt)} · {wash ? shortWashName(wash.name) : operation.description}</p></div>
      <b className={operation.type === 'CASHBACK' ? 'success' : ''}>{amountInRubles ? money(operation.amount) : `${view.sign}${number(operation.amount)}`}</b>
    </div>
  )
}

/** Все операции сети и более ранние по кнопке «Показать раньше». */
function OperationsDialog({ snapshot, userId, ownerId, title, onClose }: { snapshot: AppSnapshot; userId: string; ownerId: string; title: string; onClose: () => void }) {
  const loadOlder = useCallback((before: number) => api.operationsHistory(before), [])
  const older = useOlderHistory(loadOlder)
  const all = useMemo(() => {
    const known = new Set(snapshot.operations.map((item) => item.id))
    const seen = new Set<string>()
    const loaded = older.items.filter((item) => {
      if (known.has(item.id) || seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
    return [...snapshot.operations, ...loaded].filter((item) => item.userId === userId && item.ownerId === ownerId).sort((a, b) => b.createdAt - a.createdAt)
  }, [snapshot, older.items, userId, ownerId])

  function showOlder() {
    // История на сервере общая для всех сетей клиента: курсор — самая старая операция на экране из любой сети.
    const oldest = [...snapshot.operations.filter((item) => item.userId === userId), ...older.items]
      .reduce((min, item) => Math.min(min, item.createdAt), Number.POSITIVE_INFINITY)
    void older.loadMore(Number.isFinite(oldest) ? oldest : Date.now())
  }

  return (
    <Dialog className="client-screen" title="Операции" description={title} onClose={onClose} wide>
      <div className="dialog-stack">
        {all.length === 0 ? <Note>Пока нет бонусных операций</Note>
          : <div className="surface-soft group-list">{all.map((operation) => <OperationRow key={operation.id} snapshot={snapshot} operation={operation} />)}</div>}
        <ErrorMessage>{older.error}</ErrorMessage>
        {older.exhausted
          ? <Note icon={<Info size={20} />}>Более ранних операций нет</Note>
          : <Button variant="secondary" loading={older.loading} onClick={showOlder}><History size={19} />Показать раньше</Button>}
      </div>
    </Dialog>
  )
}

function ReceiptRow({ snapshot, claim }: { snapshot: AppSnapshot; claim: ReceiptClaim }) {
  const wash = snapshot.washes.find((item) => item.id === claim.washId)
  const photo = mediaUrl(claim.photoPath)
  return (
    <div className="receipt-row">
      {photo ? <a className="receipt-thumb" href={photo} target="_blank" rel="noopener noreferrer" aria-label="Фото чека"><img src={photo} alt="" loading="lazy" /></a>
        : <span className="receipt-thumb empty" aria-hidden="true"><Receipt size={20} /></span>}
      <span className="receipt-row-body">
        <strong>{money(claim.amount)}</strong>
        <small>{[wash?.name, shortDate(claim.createdAt), claim.approved === true && claim.cashback > 0 ? `+${bonuses(claim.cashback)}` : ''].filter(Boolean).join(' · ')}</small>
      </span>
      {claim.approved === true ? <StatusPill tone="success">Подтверждена</StatusPill>
        : claim.approved === false ? <StatusPill tone="error">Отклонена</StatusPill>
          : <StatusPill tone="warning">На рассмотрении</StatusPill>}
    </div>
  )
}
