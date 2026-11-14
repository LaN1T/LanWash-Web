import { useState } from 'react'
import { api } from '../../api/client'
import { mediaUrl } from '../../api/media'
import type { ReceiptClaim } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import Check from '../../components/icons/Check'
import NoPhoto from '../../components/icons/NoPhoto'
import Receipt from '../../components/icons/Receipt'
import X from '../../components/icons/X'
import { Button, ConfirmDialog, Dialog, EmptyState, ErrorMessage, StatusPill, useToast } from '../../components/ui'
import { useAction } from '../../hooks/useAction'
import { cashback, rulesFor } from '../../domain/loyalty'
import { dayMonthTime } from '../../domain/time'
import { money, number } from '../../utils/format'
import { bonuses, clientName } from './cashier'
import '../../styles/employee.css'

/** Чеки клиентов мойки: ожидающие решения сверху, затем решённые за 30 дней (их присылает сервер). */
export default function EmployeeReceiptsPage() {
  const { snapshot, currentUser } = useSession()
  const toast = useToast()
  const decide = useAction()
  const [decision, setDecision] = useState<{ claim: ReceiptClaim; approve: boolean } | null>(null)
  const [photo, setPhoto] = useState<string | null>(null)
  const washId = currentUser.washId
  const receipts = snapshot.receiptClaims.filter((claim) => claim.washId === washId)
    .sort((a, b) => Number(a.approved !== null) - Number(b.approved !== null) || b.createdAt - a.createdAt)
  const pending = receipts.filter((claim) => claim.approved === null).length

  function estimate(claim: ReceiptClaim) {
    const wash = snapshot.washes.find((item) => item.id === claim.washId)
    return wash ? cashback(claim.amount, 0, rulesFor(snapshot, wash.ownerId)) : 0
  }

  function ask(claim: ReceiptClaim, approve: boolean) {
    decide.setError('')
    setDecision({ claim, approve })
  }

  async function confirm() {
    if (!decision) return
    const { claim, approve } = decision
    if (await decide.run(() => api.decideReceipt(claim.id, approve))) {
      setDecision(null)
      toast(approve ? 'Бонусы начислены' : 'Отклонена')
    }
  }

  const photoUrl = mediaUrl(photo)
  return (
    <div className="page employee-receipts">
      <header className="page-header">
        <h1>Заявки по чекам</h1>
        <p>Заявка содержит сумму и данные клиента. Подтверждение начислит кешбэк по правилам сети.</p>
      </header>
      {receipts.length === 0 ? (
        <EmptyState icon={<Receipt size={30} />} title="Заявок по чекам пока нет">Если клиент пришлёт чек, он появится здесь.</EmptyState>
      ) : (
        <>
          {pending > 0 && <h2 className="employee-receipts-title">Ждут решения: {pending}</h2>}
          <div className="employee-receipt-list">
            {receipts.map((claim) => {
              const client = clientName(snapshot, claim.userId)
              const earned = estimate(claim)
              return (
                <article className="surface employee-receipt" key={claim.id}>
                  <div className="employee-receipt-head">
                    <span className="employee-avatar" aria-hidden="true">{initials(client)}</span>
                    <span><strong>{client || 'Клиент'}</strong><small>{dayMonthTime(claim.createdAt)}</small></span>
                    <b>{money(claim.amount)}</b>
                  </div>
                  {claim.photoPath
                    ? <ReceiptPhoto path={claim.photoPath} onOpen={() => setPhoto(claim.photoPath)} />
                    : <p className="employee-note"><NoPhoto size={19} />Клиент не приложил фото чека</p>}
                  {claim.approved === null ? (
                    <>
                      <p className="employee-hint">Начислим {bonuses(earned)} по правилам сети</p>
                      <div className="employee-receipt-actions">
                        <Button type="button" variant="danger" disabled={decide.loading} onClick={() => ask(claim, false)}>Отклонить</Button>
                        <Button type="button" disabled={decide.loading} onClick={() => ask(claim, true)}>Начислить {number(earned)}</Button>
                      </div>
                    </>
                  ) : claim.approved
                    ? <StatusPill tone="success"><Check size={16} />Бонусы начислены</StatusPill>
                    : <StatusPill tone="error"><X size={16} />Отклонена</StatusPill>}
                </article>
              )
            })}
          </div>
        </>
      )}

      {decision && (
        <ConfirmDialog title={decision.approve ? 'Начислить бонусы' : 'Отклонить чек?'} confirm={decision.approve ? 'Одобрить' : 'Отклонить'}
          danger={!decision.approve} loading={decide.loading} onConfirm={confirm} onClose={() => setDecision(null)}>
          <p>{decision.approve
            ? `Подтвердить оплату на сумму ${money(decision.claim.amount)} и начислить бонусы клиенту?`
            : `${clientName(snapshot, decision.claim.userId) || 'Клиент'} увидит, что чек отклонён, и сможет отправить его снова с фото.`}</p>
          <ErrorMessage>{decide.error}</ErrorMessage>
        </ConfirmDialog>
      )}
      {photoUrl && (
        <Dialog title="Фото чека" onClose={() => setPhoto(null)} wide>
          <img className="employee-receipt-full" src={photoUrl} alt="Фото чека" />
          <Button type="button" variant="secondary" onClick={() => setPhoto(null)}>Закрыть</Button>
        </Dialog>
      )}
    </div>
  )
}

function initials(name: string) {
  return name.split(/\s+/u).filter(Boolean).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase('ru-RU')).join('') || '?'
}

/** Фото чека отдаётся по cookie сессии; открывается крупно по нажатию. */
function ReceiptPhoto({ path, onOpen }: { path: string; onOpen: () => void }) {
  const [failed, setFailed] = useState(false)
  const url = mediaUrl(path)
  if (!url || failed) return <p className="employee-note error"><NoPhoto size={19} />Фото чека недоступно</p>
  return (
    <button type="button" className="employee-receipt-photo" onClick={onOpen} aria-label="Открыть фото чека крупно">
      <img src={url} alt="Фото чека" loading="lazy" onError={() => setFailed(true)} />
    </button>
  )
}
