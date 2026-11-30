import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import type { Review } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import Reviews from '../../components/icons/Reviews'
import { Avatar, Stars } from '../../components/client/parts'
import { Button, Dialog, EmptyState, ErrorMessage, useToast } from '../../components/ui'
import { relativeDayTime } from '../../domain/time'
import { useAction } from '../../hooks/useAction'
import '../../styles/owner.css'

export default function OwnerReviewsPage() {
  const { snapshot } = useSession()
  const toast = useToast()
  const action = useAction()
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [unansweredOnly, setUnansweredOnly] = useState(false)
  const [editing, setEditing] = useState<Review | null>(null)
  const [text, setText] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      setReviews(await api.ownerReviews())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось загрузить отзывы')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])
  const visible = unansweredOnly ? reviews.filter((review) => !review.replyText) : reviews
  const unanswered = reviews.filter((review) => !review.replyText).length

  async function save() {
    if (!editing || !text.trim()) return
    if (await action.run(() => api.replyReview(editing.id, text.trim()))) {
      setEditing(null)
      toast('Ответ опубликован')
      await load()
    }
  }

  return (
    <div className="page owner-page">
      <header className="page-header">
        <h1>Отзывы</h1>
        <p>{unanswered ? `Без ответа: ${unanswered}` : 'На все отзывы есть ответ'}</p>
      </header>
      <div className="segmented owner-review-tabs" role="group" aria-label="Фильтр отзывов">
        <button type="button" className={!unansweredOnly ? 'active' : ''} onClick={() => setUnansweredOnly(false)}>Все · {reviews.length}</button>
        <button type="button" className={unansweredOnly ? 'active' : ''} onClick={() => setUnansweredOnly(true)}>Без ответа · {unanswered}</button>
      </div>
      <ErrorMessage>{error || action.error}</ErrorMessage>
      {loading ? <p className="muted">Загружаем отзывы…</p> : visible.length === 0 ? (
        <EmptyState icon={<Reviews size={30} />} title={unansweredOnly ? 'На всё уже ответили' : 'Отзывов пока нет'}>{unansweredOnly ? 'Новые отзывы клиентов появятся здесь.' : 'После визитов клиенты смогут оценить ваши мойки.'}</EmptyState>
      ) : (
        <div className="owner-review-list">
          {visible.map((review) => {
            const wash = snapshot.washes.find((item) => item.id === review.washId)
            return (
              <article className="surface owner-review-card" key={review.id}>
                <header><Avatar name={review.author} /><span><strong>{review.author}</strong><small>{relativeDayTime(review.createdAt)}</small></span><Stars rating={review.rating} /></header>
                {wash && <Link className="owner-review-wash" to={`/owner/washes/${wash.id}`}>{wash.name}</Link>}
                {review.text && <p className="owner-review-text">{review.text}</p>}
                {review.replyText && <div className="owner-review-reply"><strong>Ответ владельца{review.replyAt ? ` · ${relativeDayTime(review.replyAt)}` : ''}</strong><p>{review.replyText}</p></div>}
                <Button variant="secondary" onClick={() => { setEditing(review); setText(review.replyText) }}>{review.replyText ? 'Изменить ответ' : 'Ответить'}</Button>
              </article>
            )
          })}
        </div>
      )}
      {editing && (
        <Dialog title={editing.replyText ? 'Изменить ответ' : 'Ответить на отзыв'} description={`${editing.author} · ${editing.rating} из 5`} onClose={() => setEditing(null)} locked={action.loading}>
          <div className="dialog-body">
            <blockquote className="review-reply-original">{editing.text || 'Без текста отзыва'}</blockquote>
            <label className="field"><span className="field-label">Публичный ответ владельца</span><textarea className="review-reply-input" rows={5} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} placeholder="Поблагодарите клиента или объясните, что изменилось после отзыва" /></label>
            <ErrorMessage>{action.error}</ErrorMessage>
            <div className="dialog-actions"><Button variant="ghost" onClick={() => setEditing(null)}>Отмена</Button><Button loading={action.loading} disabled={!text.trim()} onClick={() => void save()}>Опубликовать ответ</Button></div>
          </div>
        </Dialog>
      )}
    </div>
  )
}
