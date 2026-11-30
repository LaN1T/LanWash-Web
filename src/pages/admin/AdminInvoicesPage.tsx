import '../../styles/admin.css'
import { useEffect, useState } from 'react'
import { api } from '../../api/client'
import type { NetworkInvoice } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import CheckCircle from '../../components/icons/CheckCircle'
import Receipt from '../../components/icons/Receipt'
import { Button, ConfirmDialog, EmptyState, ErrorMessage, StatusPill, useToast } from '../../components/ui'
import { relativeDayTime } from '../../domain/time'
import { useAction } from '../../hooks/useAction'
import { money } from '../../utils/format'
import { dateText } from '../owner/OwnerCommon'

export default function AdminInvoicesPage() {
  const { snapshot } = useSession()
  const toast = useToast()
  const action = useAction()
  const [invoices, setInvoices] = useState<NetworkInvoice[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [paying, setPaying] = useState<NetworkInvoice | null>(null)

  async function load() {
    setLoading(true)
    setError('')
    try {
      setInvoices(await api.networkInvoices())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось загрузить счета')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  async function markPaid() {
    if (!paying) return
    const id = paying.id
    if (await action.run(() => api.markNetworkInvoicePaid(id))) {
      setPaying(null)
      toast('Оплата отмечена, срок сети продлён')
      await load()
    }
  }

  return (
    <div className="page admin-page">
      <header className="page-header">
        <h1>Счета за «Сеть»</h1>
        <p>Проверка оплаты и продление подписки моек</p>
      </header>
      <ErrorMessage>{error || action.error}</ErrorMessage>
      {loading ? <p className="muted">Загружаем счета…</p> : invoices.length === 0 ? (
        <EmptyState icon={<Receipt size={30} />} title="Счетов пока нет">Заявки владельцев на месячную и годовую подписку появятся здесь.</EmptyState>
      ) : (
        <div className="admin-list">
          {invoices.map((invoice) => {
            const owner = snapshot.users.find((user) => user.id === invoice.ownerId)
            return (
              <article className="surface admin-card" key={invoice.id}>
                <div className="admin-card-head">
                  <span className={`admin-tile ${invoice.status === 'PAID' ? 'success' : 'warning'}`}>{invoice.status === 'PAID' ? <CheckCircle size={24} /> : <Receipt size={24} />}</span>
                  <span className="admin-card-title"><strong>{invoice.period === 'YEAR' ? 'Годовой счёт' : 'Месячный счёт'} · {money(invoice.amount)}</strong><small>{relativeDayTime(invoice.createdAt)}</small></span>
                </div>
                <div className="invoice-admin-details">
                  <span><strong>{owner?.name ?? 'Владелец'}</strong><small>{owner?.phone ?? invoice.ownerId}</small></span>
                  <span><small>Моек: {invoice.washCount}</small><small>№ {invoice.id}</small></span>
                </div>
                <div className="invoice-admin-bottom">
                  <StatusPill tone={invoice.status === 'PAID' ? 'success' : 'warning'}>{invoice.status === 'PAID' ? `Оплачен ${invoice.paidAt ? dateText(invoice.paidAt) : ''}` : 'Ждёт оплаты'}</StatusPill>
                  {invoice.status === 'REQUESTED' && <Button variant="secondary" disabled={action.loading} onClick={() => setPaying(invoice)}>Отметить оплаченным</Button>}
                </div>
              </article>
            )
          })}
        </div>
      )}
      {paying && (
        <ConfirmDialog title="Подтвердить оплату счёта?" confirm="Оплата получена" loading={action.loading} onClose={() => setPaying(null)} onConfirm={() => void markPaid()}>
          <p>Счёт № {paying.id} на {money(paying.amount)}. Срок подписки будет продлён на {paying.period === 'YEAR' ? '10 месяцев' : '1 месяц'}.</p>
          <p>Нажимайте только после фактического поступления денег.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
