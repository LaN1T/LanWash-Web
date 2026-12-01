import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { api } from '../../api/client'
import type { Review, Wash } from '../../api/types'
import { useNow } from '../../hooks/useNow'
import { plural } from '../../domain/time'
import { Button, SectionHeading } from '../ui'
import ErrorIcon from '../icons/ErrorIcon'
import Refresh from '../icons/Refresh'
import Reviews from '../icons/Reviews'
import { Avatar, Stars } from './parts'
import { ratingText, reviewDate } from './format'
import ReviewDialog from './ReviewDialog'

const COLLAPSED_COUNT = 3

type State = { kind: 'loading' } | { kind: 'failed' } | { kind: 'loaded'; reviews: Review[] }

/** Отзывы мойки. `canReview` — клиент был в мойке и может оставить или изменить свой отзыв. */
export default function ReviewsSection({ wash, userId, canReview, onSaved, preview = false }: { wash: Wash; userId: string; canReview: boolean; onSaved?: () => void; preview?: boolean }) {
  const [state, setState] = useState<State>(preview ? { kind: 'loaded', reviews: [] } : { kind: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [showAll, setShowAll] = useState(false)
  const [writing, setWriting] = useState(false)

  useEffect(() => {
    if (preview) {
      setState({ kind: 'loaded', reviews: [] })
      return
    }
    let cancelled = false
    setState({ kind: 'loading' })
    api.reviews(wash.id)
      .then((reviews) => { if (!cancelled) setState({ kind: 'loaded', reviews }) })
      .catch(() => { if (!cancelled) setState({ kind: 'failed' }) })
    return () => { cancelled = true }
  }, [wash.id, attempt, preview])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  const reviews = state.kind === 'loaded' ? state.reviews : []
  const mine = reviews.find((review) => review.userId === userId) ?? null
  // Свой отзыв — первым, чтобы клиент видел, что он опубликован.
  const ordered = mine ? [mine, ...reviews.filter((review) => review.id !== mine.id)] : reviews
  const visible = showAll ? ordered : ordered.slice(0, COLLAPSED_COUNT)

  return (
    <section className="section-block reviews-block">
      <SectionHeading title="Отзывы" action={reviews.length > COLLAPSED_COUNT
        ? <button type="button" className="text-action" onClick={() => setShowAll(!showAll)}>{showAll ? 'Свернуть' : `Все ${reviews.length}`}</button>
        : undefined} />
      {wash.reviewCount > 0 && (
        <div className="surface rating-summary">
          <strong>{ratingText(wash.rating)}</strong>
          <span><Stars rating={wash.rating} size={18} /><small>{wash.reviewCount} {plural(wash.reviewCount, 'оценка', 'оценки', 'оценок')}</small></span>
        </div>
      )}
      {canReview && state.kind === 'loaded' && (
        <Button variant="secondary" className="review-write" onClick={() => setWriting(true)}><Reviews size={19} />{mine ? 'Изменить отзыв' : 'Оставить отзыв'}</Button>
      )}
      {state.kind === 'loading' && <div className="review-list" aria-label="Загрузка отзывов"><span className="skeleton review-skeleton" /><span className="skeleton review-skeleton" /></div>}
      {state.kind === 'failed' && (
        <div className="surface review-failed">
          <div><span className="client-icon-tile error"><ErrorIcon size={22} /></span><span><strong>Не удалось загрузить отзывы</strong><small>Проверьте подключение и попробуйте ещё раз.</small></span></div>
          <Button variant="secondary" onClick={retry}><Refresh size={19} />Повторить</Button>
        </div>
      )}
      {state.kind === 'loaded' && reviews.length === 0 && (
        <div className="surface review-empty"><span className="client-icon-tile"><Reviews size={22} /></span><strong>Пока нет отзывов — станьте первым</strong></div>
      )}
      {visible.length > 0 && <div className="review-list">{visible.map((review) => <ReviewCard key={review.id} review={review} mine={review.id === mine?.id} />)}</div>}
      {writing && <ReviewDialog washId={wash.id} washName={wash.name} userId={userId} previous={mine} onClose={() => setWriting(false)}
        onSaved={() => { retry(); onSaved?.() }} />}
    </section>
  )
}

function ReviewCard({ review, mine }: { review: Review; mine: boolean }) {
  const now = useNow()
  const [expanded, setExpanded] = useState(false)
  const [overflows, setOverflows] = useState(false)
  const text = useRef<HTMLParagraphElement>(null)

  useLayoutEffect(() => {
    const element = text.current
    if (!element || expanded) return
    const measure = () => setOverflows(element.scrollHeight > element.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [review.text, expanded])

  return (
    <article className="surface review-card">
      <header>
        <Avatar name={review.author} />
        <span><strong>{review.author}</strong><small>{reviewDate(review.createdAt, now)}{mine ? ' · Ваш отзыв' : ''}</small></span>
        <Stars rating={review.rating} />
      </header>
      {review.text && <p ref={text} className={expanded ? '' : 'clamped'}>{review.text}</p>}
      {(overflows || expanded) && <button type="button" className="text-action" onClick={() => setExpanded(!expanded)}>{expanded ? 'свернуть' : 'ещё'}</button>}
      {review.replyText && <div className="client-review-reply"><strong>Ответ владельца</strong><p>{review.replyText}</p></div>}
    </article>
  )
}
