import { useEffect, useState } from 'react'
import ArrowLeft from '../components/icons/ArrowLeft'
import CalendarDays from '../components/icons/CalendarDays'
import Clock from '../components/icons/Clock'
import Droplets from '../components/icons/Droplets'
import Heart from '../components/icons/Heart'
import LocalCarWash from '../components/icons/LocalCarWash'
import MapPin from '../components/icons/MapPin'
import Navigation from '../components/icons/Navigation'
import PlusCircle from '../components/icons/PlusCircle'
import Share2 from '../components/icons/Share2'
import Star from '../components/icons/Star'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Review, Service } from '../api/types'
import { mediaUrl } from '../api/media'
import { useAuth } from '../auth/AuthContext'
import { duration, money, number } from '../utils/format'
import { Button, ErrorMessage } from '../components/ui'

const favoritesKey = 'lanwash.favorite-washes'

function readFavorites(): string[] {
  try { return JSON.parse(localStorage.getItem(favoritesKey) || '[]') } catch { return [] }
}

export default function WashDetailsPage() {
  const { washId = '' } = useParams()
  const { snapshot, refresh } = useAuth()
  const wash = snapshot?.washes.find((item) => item.id === washId)
  const services = snapshot?.services.filter((item) => item.washId === washId && item.enabled) ?? []
  const [reviews, setReviews] = useState<Review[]>([])
  const [error, setError] = useState('')
  const [favorites, setFavorites] = useState(readFavorites)
  const [shared, setShared] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  const [rating, setRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [reviewLoading, setReviewLoading] = useState(false)
  const favorite = favorites.includes(washId)

  useEffect(() => {
    if (!washId) return
    api.reviews(washId).then(setReviews).catch((cause) => setError(cause instanceof Error ? cause.message : 'Не удалось загрузить отзывы'))
  }, [washId])

  if (!wash) return <div className="page"><ErrorMessage>Мойка не найдена. Обновите данные и попробуйте снова.</ErrorMessage></div>
  const cover = mediaUrl(wash.coverPath)
  const logo = mediaUrl(wash.logoPath)
  const rules = snapshot?.rules.find((item) => item.ownerId === wash.ownerId)
  const now = Date.now()
  const balance = snapshot?.bonusLots.filter((lot) => lot.userId === snapshot.currentUserId && lot.ownerId === wash.ownerId && lot.expiresAt > now).reduce((sum, lot) => sum + lot.remaining, 0) ?? 0
  const reserved = snapshot?.appointments.filter((item) => item.userId === snapshot.currentUserId && item.washId === wash.id && item.status === 'EXPECTED').reduce((sum, item) => sum + item.bonusSpend, 0) ?? 0
  const bonus = Math.max(0, balance - reserved)
  const mapsUrl = `https://yandex.ru/maps/?pt=${wash.longitude},${wash.latitude}&z=17`
  const canReview = snapshot?.appointments.some((item) => item.userId === snapshot.currentUserId && item.washId === wash.id && item.status === 'COMPLETED') || snapshot?.receiptClaims.some((item) => item.userId === snapshot.currentUserId && item.washId === wash.id && item.approved === true)
  const ownReview = reviews.find((review) => review.userId === snapshot?.currentUserId)

  function toggleFavorite() {
    const next = favorite ? favorites.filter((id) => id !== washId) : [...favorites, washId]
    setFavorites(next)
    localStorage.setItem(favoritesKey, JSON.stringify(next))
  }

  async function share() {
    const text = `${wash!.name}\n${wash!.address}\n${mapsUrl}`
    try {
      if (navigator.share) await navigator.share({ title: wash!.name, text })
      else await navigator.clipboard.writeText(text)
      setShared(true)
      setTimeout(() => setShared(false), 2000)
    } catch { /* Пользователь закрыл системный диалог. */ }
  }

  async function submitReview(event: React.FormEvent) {
    event.preventDefault()
    setReviewLoading(true)
    setError('')
    try {
      await api.submitReview(washId, rating, reviewText.trim())
      const next = await api.reviews(washId)
      setReviews(next)
      await refresh()
      setReviewing(false)
      setReviewText('')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось отправить отзыв')
    } finally { setReviewLoading(false) }
  }

  return (
    <div className="wash-details-page">
      <section className="wash-cover" style={cover ? { backgroundImage: `url("${cover}")` } : undefined}>
        {!cover && <img className="wash-cover-watermark" src="/logo-white.png" alt="" />}
        <div className="wash-cover-actions">
          <Link to="/washes" className="cover-icon-button" aria-label="Все мойки"><ArrowLeft size={22} /></Link>
          <span />
          <button className="cover-icon-button" onClick={share} aria-label="Поделиться"><Share2 size={21} /></button>
          <button className={`cover-icon-button ${favorite ? 'favorite' : ''}`} onClick={toggleFavorite} aria-label={favorite ? 'Убрать из избранного' : 'В избранное'}><Heart size={21} fill={favorite ? 'currentColor' : 'none'} /></button>
        </div>
      </section>
      <main className="wash-details-content">
        <header className="wash-title">
          {logo ? <img src={logo} alt="" /> : <span className="wash-logo-fallback"><MapPin size={27} /></span>}
          <div><h1>{wash.name}</h1><p>{wash.address}</p></div>
        </header>
        <div className="wash-info-grid">
          <section className="info-tile"><span className="info-icon success"><LocalCarWash size={19} /></span><div><strong>{wash.freePosts} из {wash.posts}</strong><span>Свободно сейчас</span></div></section>
          <section className="info-tile"><span className={`info-icon ${wash.open ? 'success' : ''}`}><Clock size={19} /></span><div><strong>{wash.hours}</strong><span>{wash.open ? 'Открыто' : 'Закрыто'}</span></div></section>
          <section className="info-tile"><span className="info-icon warning"><Star size={19} /></span><div><strong>{wash.reviewCount ? wash.rating.toFixed(1) : '—'}</strong><span>{wash.reviewCount ? `${wash.reviewCount} отзывов` : 'Нет отзывов'}</span></div></section>
        </div>
        <section className="bonus-hero"><img src="/logo-white.png" alt="" /><span>Ваши бонусы здесь</span><h2>{number(bonus)} бонусов</h2><p>{rules ? `Кешбэк ${rules.cashbackPercent}% · бонусами до ${rules.maxSpendPercent}% чека` : 'Бонусы доступны в сети этой мойки'}</p></section>
        {wash.description && <p className="wash-description">{wash.description}</p>}
        <ServiceGroup title="Основные услуги" services={services.filter((item) => !item.extra)} />
        <ServiceGroup title="Дополнительно" services={services.filter((item) => item.extra)} extra />
        <section className="section-block reviews-section">
          <h2>Отзывы</h2>
          <ErrorMessage>{error}</ErrorMessage>
          {canReview && !reviewing && <Button variant="secondary" onClick={() => { setRating(ownReview?.rating ?? 5); setReviewText(ownReview?.text ?? ''); setReviewing(true) }}>{ownReview ? 'Изменить отзыв' : 'Оставить отзыв'}</Button>}
          {reviewing && <form className="review-form" onSubmit={submitReview}><div className="review-stars">{[1, 2, 3, 4, 5].map((value) => <button type="button" key={value} className={value <= rating ? 'active' : ''} onClick={() => setRating(value)} aria-label={`${value} из 5`}><Star size={27} fill={value <= rating ? 'currentColor' : 'none'} /></button>)}</div><textarea value={reviewText} onChange={(event) => setReviewText(event.target.value.slice(0, 1000))} placeholder="Расскажите о своём визите" rows={4} /><Button type="submit" loading={reviewLoading}>Опубликовать отзыв</Button></form>}
          <div className="surface reviews-list">{reviews.map((review) => <article className="review" key={review.id}><div><strong>{review.author}</strong><span><Star size={14} fill="currentColor" />{review.rating}</span></div>{review.text && <p>{review.text}</p>}</article>)}
            {!error && reviews.length === 0 && <p className="muted reviews-empty">Отзывов пока нет.</p>}</div>
        </section>
      </main>
      <footer className="wash-bottom-bar">
        <a className="button button-secondary" href={`https://yandex.ru/maps/?rtext=~${wash.latitude},${wash.longitude}`} target="_blank" rel="noreferrer"><Navigation size={19} />Маршрут</a>
        <Link className="button button-primary" to={`/booking/${wash.id}`}><CalendarDays size={19} />Записаться</Link>
        {shared && <span className="share-toast">Ссылка готова</span>}
      </footer>
    </div>
  )
}

function ServiceGroup({ title, services, extra = false }: { title: string; services: Service[]; extra?: boolean }) {
  if (!services.length) return null
  return (
    <section className="section-block">
      <h2>{title}</h2>
      <div className="surface service-list">{services.map((service) => <div className="service-row" key={service.id}><span className={`service-icon ${extra ? '' : 'brand'}`}>{extra ? <PlusCircle size={20} /> : <Droplets size={20} />}</span><div><strong>{service.name}</strong><p>{duration(service.durationMinutes)}{service.description ? ` · ${service.description}` : ''}</p></div><b>{extra ? '+' : ''}{money(service.price)}</b></div>)}</div>
    </section>
  )
}
