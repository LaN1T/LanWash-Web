import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { NetworkInvoice } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import CheckCircle from '../../components/icons/CheckCircle'
import Hub from '../../components/icons/Hub'
import Info from '../../components/icons/Info'
import Mail from '../../components/icons/Mail'
import { Button, ErrorMessage, Field, StatusPill } from '../../components/ui'
import { plural } from '../../domain/time'
import { textLength } from '../../domain/validation'
import { useAction } from '../../hooks/useAction'
import { useNow } from '../../hooks/useNow'
import { money } from '../../utils/format'
import { Note } from '../business/form'
import { activeNetwork, BackLink, dateText, networkPrice, ownerIdOf, ownerWashes } from './OwnerCommon'

function invoiceMail(invoice: NetworkInvoice, networkName: string) {
  const subject = encodeURIComponent(`Заявка на счёт ${invoice.id} · LanWash`)
  const body = encodeURIComponent(`Здравствуйте! Прошу реквизиты для оплаты тарифа «Сеть».\n\nСеть: ${networkName}\nЗаявка: ${invoice.id}\nПериод: ${invoice.period === 'YEAR' ? '12 месяцев по цене 10' : '1 месяц'}\nСумма: ${invoice.amount} ₽\nМоек: ${invoice.washCount}`)
  return `mailto:support@lanwash.ru?subject=${subject}&body=${body}`
}

export default function OwnerNetworkPage() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const ownerId = ownerIdOf(currentUser)
  const network = activeNetwork(snapshot, ownerId, now)
  const washes = ownerWashes(snapshot, ownerId)
  const published = washes.filter((wash) => wash.published).length
  const monthly = networkPrice(published)
  const yearly = monthly * 10
  const { run, loading, error } = useAction()
  const [name, setName] = useState('')
  const [period, setPeriod] = useState<'MONTH' | 'YEAR'>('MONTH')
  const [invoices, setInvoices] = useState<NetworkInvoice[]>([])
  const [lastInvoice, setLastInvoice] = useState<NetworkInvoice | null>(null)
  const nameValid = textLength(name.trim()) >= 2 && textLength(name.trim()) <= 60

  async function loadInvoices() {
    setInvoices(await api.networkInvoices())
  }

  useEffect(() => {
    if (network) void loadInvoices().catch(() => setInvoices([]))
  }, [network?.id])

  async function activate() {
    const result = await run(() => api.activateNetwork(name.trim()))
    if (result) await loadInvoices()
  }

  async function createInvoice() {
    const result = await run(() => api.createNetworkInvoice(period), { refresh: false })
    if (result) {
      const items = await api.networkInvoices()
      setInvoices(items)
      setLastInvoice(items.find((invoice) => invoice.period === period && invoice.status === 'REQUESTED') ?? items[0] ?? null)
    }
  }

  return (
    <div className="page owner-page network-page">
      <BackLink to="/owner/washes">Мойки</BackLink>
      <header className="page-header">
        <h1>Сеть моек</h1>
        <p>Общая программа лояльности, абонементы и статистика по всем филиалам.</p>
      </header>

      {network ? (
        <>
          <section className="surface network-active">
            <span className="service-icon success"><CheckCircle size={22} /></span>
            <div>
              <h2>Сеть «{network.name}»</h2>
              <p>{network.washCount} {plural(network.washCount, 'мойка', 'мойки', 'моек')} · {money(network.price)} в месяц</p>
              <p className="muted">{network.billingPeriod === 'TRIAL' ? 'Бесплатный период' : network.billingPeriod === 'ONE_TIME' ? 'Действует по прежнему тарифу' : 'Подписка активна'}{network.validUntil ? ` до ${dateText(network.validUntil)}` : ''}</p>
            </div>
          </section>

          <section className="surface network-offer network-renewal">
            <div className="network-offer-head"><span className="service-icon brand"><Hub size={22} /></span><span><strong>Продление по счёту</strong><small>Год стоит как 10 месяцев вместо 12</small></span></div>
            <div className="segmented" role="group" aria-label="Период оплаты">
              <button type="button" className={period === 'MONTH' ? 'active' : ''} onClick={() => setPeriod('MONTH')}>Месяц · {money(monthly)}</button>
              <button type="button" className={period === 'YEAR' ? 'active' : ''} onClick={() => setPeriod('YEAR')}>Год · {money(yearly)}</button>
            </div>
            <p className="network-calc">{published === 1 ? <>После пробного периода: <b>{money(monthly)} в месяц за первую мойку</b><br />Каждая следующая +790 ₽/мес.</> : <>{published} {plural(published, 'мойка', 'мойки', 'моек')}: 1 490 ₽ + 790 ₽ × {published - 1} = <b>{money(period === 'MONTH' ? monthly : yearly)}</b></>}</p>
            <Button disabled={published < 1 || loading} loading={loading} onClick={() => void createInvoice()}>Сформировать заявку на счёт</Button>
          </section>
        </>
      ) : (
        <section className="surface network-offer">
          <div className="network-offer-head"><span className="service-icon brand"><Hub size={22} /></span><span><strong>Первые 30 дней бесплатно</strong><small>После пробного периода: первая мойка 1 490 ₽/мес., каждая следующая 790 ₽/мес.</small></span></div>
          {published >= 1 ? (
            <>
              <p className="network-calc">{published === 1 ? <>После пробного периода: <b>{money(monthly)} в месяц за первую мойку</b><br />Каждая следующая +790 ₽/мес.</> : <>{published} {plural(published, 'мойка', 'мойки', 'моек')}: 1 490 ₽ + 790 ₽ × {published - 1} = <b>{money(monthly)} в месяц</b></>}</p>
              <Field label="Название сети" name="networkName" value={name} maxLength={60} autoComplete="organization" disabled={loading} onChange={(event) => setName(event.target.value)} />
              <Button disabled={!nameValid || loading} loading={loading} onClick={() => void activate()}>Активировать 30 дней бесплатно</Button>
              <p className="network-payment-note"><Info size={16} />Без карты и автоматического списания. Продление — по счёту, когда будете готовы.</p>
            </>
          ) : (
            <>
              <Note icon={<Info size={20} />}>Сначала опубликуйте первую мойку — она работает бесплатно на тарифе «Старт». Для следующих моек активируйте «Сеть» здесь.</Note>
              <Link className="button button-secondary" to="/owner/apply">Добавить мойку</Link>
            </>
          )}
        </section>
      )}

      <ErrorMessage>{error}</ErrorMessage>
      {lastInvoice && network && (
        <section className="surface invoice-card">
          <div className="invoice-card-head"><div><span>Заявка на счёт создана</span><strong>№ {lastInvoice.id}</strong></div><StatusPill tone={lastInvoice.status === 'PAID' ? 'success' : 'warning'}>{lastInvoice.status === 'PAID' ? 'Оплачен' : 'Ждёт оплаты'}</StatusPill></div>
          <p>{lastInvoice.period === 'YEAR' ? '12 месяцев по цене 10' : '1 месяц'} · {lastInvoice.washCount} {plural(lastInvoice.washCount, 'мойка', 'мойки', 'моек')} · <b>{money(lastInvoice.amount)}</b></p>
          <p className="muted">Отправьте заявку в поддержку — мы вышлем реквизиты. Деньги не списываются автоматически.</p>
          <a className="button button-primary" href={invoiceMail(lastInvoice, network.name)}><Mail size={19} />Запросить реквизиты</a>
        </section>
      )}

      {invoices.length > 0 && (
        <section className="section-block">
          <h2>История счетов</h2>
          <div className="surface group-list">
            {invoices.slice(0, 6).map((invoice) => (
              <div className="invoice-row" key={invoice.id}>
                <span><strong>{invoice.period === 'YEAR' ? 'Годовой счёт' : 'Месячный счёт'}</strong><small>{dateText(invoice.createdAt)} · № {invoice.id}</small></span>
                <span><b>{money(invoice.amount)}</b><StatusPill tone={invoice.status === 'PAID' ? 'success' : 'warning'}>{invoice.status === 'PAID' ? 'Оплачен' : 'Ждёт оплаты'}</StatusPill></span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
