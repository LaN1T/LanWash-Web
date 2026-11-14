import { useRef, useState } from 'react'
import { api } from '../../api/client'
import type { AppSnapshot } from '../../api/types'
import { useAction } from '../../hooks/useAction'
import { useObjectUrl } from '../../hooks/useObjectUrl'
import { rulesFor } from '../../domain/loyalty'
import { DAY_MILLIS } from '../../domain/time'
import { ACCEPTED_IMAGES, prepareImage } from '../../utils/images'
import { Button, Dialog, ErrorMessage, Field, useToast } from '../ui'
import AddAPhoto from '../icons/AddAPhoto'
import CheckCircle from '../icons/CheckCircle'
import Info from '../icons/Info'
import Send from '../icons/Send'
import Warning from '../icons/Warning'
import { MissingHint, Note } from './parts'
import { bonuses } from './format'

// Пределы сервера (internal/app/receipts.go): поток непроверенных чеков раздувал бы снимок кассиров мойки.
const MAX_PENDING_PER_WASH = 3
const MAX_PER_DAY = 10
const MAX_AMOUNT = 100_000

/** Чек на бонусы: мойка, сумма и фото. Фото готовится к отправке только при отправке — исходник цел до успеха. */
export default function ReceiptDialog({ snapshot, userId, now, onClose }: { snapshot: AppSnapshot; userId: string; now: number; onClose: () => void }) {
  const washes = snapshot.washes.filter((wash) => wash.published)
  const lastWash = snapshot.appointments.filter((item) => item.userId === userId && item.status === 'COMPLETED')
    .sort((a, b) => b.startAt - a.startAt)[0]?.washId
  const [washId, setWashId] = useState(() => (lastWash && washes.some((wash) => wash.id === lastWash) ? lastWash : washes[0]?.id ?? ''))
  const [amountText, setAmountText] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const preview = useObjectUrl(photo)
  const picker = useRef<HTMLInputElement>(null)
  const { run, loading, error } = useAction()
  const toast = useToast()

  const wash = washes.find((item) => item.id === washId)
  const amount = /^\d+$/.test(amountText) ? Number(amountText) : null
  const claims = snapshot.receiptClaims.filter((claim) => claim.userId === userId)
  const pendingHere = claims.filter((claim) => claim.washId === washId && claim.approved === null).length
  const today = claims.filter((claim) => claim.createdAt >= now - DAY_MILLIS).length
  const blocked = pendingHere >= MAX_PENDING_PER_WASH
    ? 'Чеки этой мойки уже ждут проверки. Дождитесь решения кассира'
    : today >= MAX_PER_DAY ? 'За сутки отправлено слишком много чеков. Попробуйте завтра' : ''
  const missing = [!wash && 'мойка', (amount === null || amount < 1 || amount > MAX_AMOUNT) && 'сумма чека']
    .filter((item): item is string => Boolean(item))
  const expected = wash && amount ? Math.floor((Math.min(amount, MAX_AMOUNT) * rulesFor(snapshot, wash.ownerId).cashbackPercent) / 100) : 0

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (missing.length > 0 || blocked || amount === null) return
    if (await run(async () => {
      const media = photo ? await api.uploadMedia('receipt', await prepareImage(photo, 'receipt')) : null
      await api.submitReceipt(washId, amount, media?.id)
    })) {
      toast('Чек отправлен на проверку')
      onClose()
    }
  }

  return (
    <Dialog className="client-screen" title="Бонусы по чеку" description="Сотрудник мойки проверит чек и начислит кешбэк по правилам сети." onClose={onClose} locked={loading} wide>
      <form className="receipt-form" onSubmit={submit}>
        <fieldset disabled={loading}>
          <legend className="field-label">На какой мойке были</legend>
          <div className="choice-chips">
            {washes.map((item) => (
              <button type="button" key={item.id} className={item.id === washId ? 'active' : ''} aria-pressed={item.id === washId} onClick={() => setWashId(item.id)}>{item.name}</button>
            ))}
          </div>
        </fieldset>
        <div className="receipt-amount">
          <Field label="Сумма чека, ₽" name="receiptAmount" value={amountText} inputMode="numeric" autoComplete="off" disabled={loading}
            onChange={(event) => setAmountText(event.target.value.replace(/\D/g, '').slice(0, 6))}
            error={amount !== null && amount > MAX_AMOUNT ? 'Сумма — до 100 000 ₽' : undefined} />
          {expected > 0 && amount !== null && amount <= MAX_AMOUNT && <small className="field-hint-inline">После проверки вернём около {bonuses(expected)}</small>}
        </div>
        <div className="receipt-photo">
          {preview && <img src={preview} alt="Фото чека" />}
          {photo && <Note tone="success" icon={<CheckCircle size={20} />}>Фото чека прикреплено</Note>}
          <div className="receipt-photo-actions">
            <Button type="button" variant="secondary" disabled={loading} onClick={() => picker.current?.click()}><AddAPhoto size={19} />{photo ? 'Заменить фото' : 'Добавить фото'}</Button>
            {photo && <Button type="button" variant="ghost" disabled={loading} onClick={() => setPhoto(null)}>Убрать фото</Button>}
          </div>
          <input ref={picker} type="file" accept={ACCEPTED_IMAGES} hidden onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) setPhoto(file)
            event.target.value = ''
          }} />
        </div>
        {blocked
          ? <Note tone="warning" icon={<Warning size={20} />}>{blocked}</Note>
          : <Note icon={<Info size={20} />}>В одной мойке на проверке может быть до {MAX_PENDING_PER_WASH} чеков, за сутки — до {MAX_PER_DAY}.</Note>}
        <ErrorMessage>{error}</ErrorMessage>
        <Button type="submit" loading={loading} disabled={missing.length > 0 || Boolean(blocked)}><Send size={18} />Отправить заявку</Button>
        <MissingHint missing={missing} />
      </form>
    </Dialog>
  )
}
