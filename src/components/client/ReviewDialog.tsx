import { useEffect, useRef, useState } from 'react'
import { api } from '../../api/client'
import type { Review } from '../../api/types'
import { useAction } from '../../hooks/useAction'
import { Button, Dialog, ErrorMessage, useToast } from '../ui'
import Star from '../icons/Star'

const MAX_LENGTH = 1000

// Сервер принимает текст до 1000 символов без управляющих символов, кроме перевода строки.
function clean(value: string) {
  return [...value.replace(/\r\n?/g, '\n').replace(/[^\P{Cc}\n]/gu, '')].slice(0, MAX_LENGTH).join('')
}

/**
 * Оценка и отзыв о мойке. `previous` — свой прежний отзыв (его можно изменить), `null` — отзыва нет,
 * `undefined` — неизвестно: прежний отзыв подгружается с сервера, чтобы клиент правил его, а не писал заново.
 */
export default function ReviewDialog({ washId, washName, userId, previous, onClose, onSaved }: {
  washId: string
  washName: string
  userId: string
  previous?: Review | null
  onClose: () => void
  onSaved?: () => void
}) {
  const [rating, setRating] = useState(previous?.rating ?? 0)
  const [text, setText] = useState(previous?.text ?? '')
  const touched = useRef(false)
  const { run, loading, error } = useAction()
  const toast = useToast()

  useEffect(() => {
    if (previous !== undefined) return
    let cancelled = false
    api.reviews(washId).then((list) => {
      const mine = list.find((review) => review.userId === userId)
      if (cancelled || !mine || touched.current) return
      setRating(mine.rating)
      setText(mine.text)
    }).catch(() => undefined)
    return () => { cancelled = true }
  }, [previous, washId, userId])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (rating < 1 || rating > 5) return
    if (await run(() => api.submitReview(washId, rating, text.trim()))) {
      toast('Спасибо за отзыв')
      onSaved?.()
      onClose()
    }
  }

  return (
    <Dialog className="client-screen" title="Как прошёл визит?" onClose={onClose} locked={loading}
      description={<>{washName}<br />Оценку и отзыв увидят другие гости и мойка. Отзыв можно изменить позже.</>}>
      <form className="review-dialog" onSubmit={submit}>
        <div className="review-rating" role="group" aria-label="Оценка">
          {[1, 2, 3, 4, 5].map((value) => (
            <button type="button" key={value} className={value <= rating ? 'active' : ''} aria-label={`${value} из 5`} aria-pressed={value === rating}
              disabled={loading} onClick={() => { touched.current = true; setRating(value) }}>
              <Star size={40} fill={value <= rating ? 'currentColor' : 'none'} />
            </button>
          ))}
        </div>
        <label className="client-textarea">
          <span className="field-label">Отзыв (необязательно)</span>
          <textarea value={text} rows={4} maxLength={MAX_LENGTH * 2} disabled={loading}
            onChange={(event) => { touched.current = true; setText(clean(event.target.value)) }} />
          <small>Необязательно · {[...text].length}/{MAX_LENGTH}</small>
        </label>
        <ErrorMessage>{error}</ErrorMessage>
        <Button type="submit" loading={loading} disabled={rating < 1}>Отправить отзыв</Button>
      </form>
    </Dialog>
  )
}
