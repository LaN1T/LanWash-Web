import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import type { Service, Wash } from '../api/types'
import { mediaUrl } from '../api/media'
import { useSession } from '../auth/AuthContext'
import { useNow } from '../hooks/useNow'
import { availableBonusBalance, freePosts, rulesFor, visited } from '../domain/loyalty'
import { duration, money } from '../utils/format'
import { Dialog, EmptyState, SectionHeading, useToast } from '../components/ui'
import ArrowLeft from '../components/icons/ArrowLeft'
import ChevronRight from '../components/icons/ChevronRight'
import Clock from '../components/icons/Clock'
import Droplets from '../components/icons/Droplets'
import Heart from '../components/icons/Heart'
import LocalCarWash from '../components/icons/LocalCarWash'
import MapIcon from '../components/icons/Map'
import Navigation from '../components/icons/Navigation'
import PlusCircle from '../components/icons/PlusCircle'
import Send from '../components/icons/Send'
import Share2 from '../components/icons/Share2'
import Star from '../components/icons/Star'
import { WashLogo } from '../components/client/parts'
import { bonuses, hoursState, ratingText } from '../components/client/format'
import { useFavorites } from '../components/client/favorites'
import ReviewsSection from '../components/client/ReviewsSection'
import '../styles/client.css'

const routeUrl = (wash: Wash) => `https://yandex.ru/maps/?rtext=~${wash.latitude},${wash.longitude}`
const placeUrl = (wash: Wash) => `https://yandex.ru/maps/?pt=${wash.longitude},${wash.latitude}&z=17`

export default function WashDetailsPage() {
  const { washId = '' } = useParams()
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const navigate = useNavigate()
  const location = useLocation()
  const toast = useToast()
  const favorites = useFavorites(currentUser.id)
  const [shareOpen, setShareOpen] = useState(false)
  const wash = snapshot.washes.find((item) => item.id === washId)

  if (!wash) {
    return (
      <div className="page client-screen">
        <EmptyState icon={<LocalCarWash size={28} />} title="Мойка не найдена">Возможно, её сняли с карты. Выберите другую мойку.</EmptyState>
        <div className="center-actions"><Link className="button button-secondary" to="/washes">Все мойки</Link></div>
      </div>
    )
  }

  const rules = rulesFor(snapshot, wash.ownerId)
  const bonus = availableBonusBalance(snapshot, currentUser.id, wash.ownerId, now)
  const services = snapshot.services.filter((item) => item.washId === wash.id && item.enabled)
  const free = freePosts(snapshot, wash.id, now)
  const hours = hoursState(wash.hours, now)
  const favorite = favorites.ids.has(wash.id)
  // Отзыв — только после визита: оплаченная запись или принятый чек в этой мойке.
  const canReview = currentUser.role === 'CLIENT' && visited(snapshot, currentUser.id, wash.id)
  const cover = mediaUrl(wash.coverPath)

  function back() {
    if (location.key !== 'default') navigate(-1)
    else navigate('/washes')
  }

  function toggleFavorite() {
    toast(favorites.toggle(wash!.id) ? 'Мойка в избранном' : 'Мойка убрана из избранного')
  }

  async function sendLink() {
    const text = `${wash!.name}\n${wash!.address}\n${placeUrl(wash!)}`
    setShareOpen(false)
    try {
      if (navigator.share) await navigator.share({ title: wash!.name, text })
      else {
        await navigator.clipboard.writeText(text)
        toast('Ссылка скопирована')
      }
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return
      toast('Не удалось поделиться ссылкой')
    }
  }

  return (
    <div className="wash-details-page client-screen">
      <section className="wash-cover" style={cover ? { backgroundImage: `url("${cover}")` } : undefined}>
        {!cover && <img className="wash-cover-watermark" src="/logo-white.png" alt="" />}
        <div className="wash-cover-actions">
          <button type="button" className="cover-icon-button" onClick={back} aria-label="Назад"><ArrowLeft size={22} /></button>
          <span />
          <button type="button" className="cover-icon-button" onClick={() => setShareOpen(true)} aria-label="Поделиться"><Share2 size={21} /></button>
          <button type="button" className={`cover-icon-button ${favorite ? 'favorite' : ''}`} onClick={toggleFavorite} aria-label="Избранное" aria-pressed={favorite}>
            <Heart size={21} fill={favorite ? 'currentColor' : 'none'} />
          </button>
        </div>
      </section>
      <main className="wash-details-content">
        <header className="wash-title">
          <WashLogo wash={wash} size={60} />
          <div><h1>{wash.name}</h1><p>{wash.address}</p></div>
        </header>
        <div className="wash-info-grid">
          <InfoTile icon={<LocalCarWash size={19} />} tone={free > 0 ? 'success' : ''} value={`${free} из ${wash.posts}`} label="свободно сейчас" />
          <InfoTile icon={<Clock size={19} />} tone={hours.open ? 'success' : ''} value={hours.value} label={hours.label} />
          <InfoTile icon={<Star size={19} fill="currentColor" />} tone="warning" value={wash.reviewCount > 0 ? ratingText(wash.rating) : '—'}
            label={wash.reviewCount > 0 ? `оценок: ${wash.reviewCount}` : 'пока без оценок'} />
        </div>
        <section className="bonus-hero">
          <img src="/logo-white.png" alt="" />
          <span>Ваши бонусы в этой сети</span>
          <h2>{bonuses(bonus)}</h2>
          <p>{rules.cashbackPercent}% кешбэка с оплаты деньгами. До {rules.maxSpendPercent}% чека можно оплатить бонусами.</p>
        </section>
        {wash.description.trim() && <p className="wash-description">{wash.description}</p>}
        <ServiceGroup title="Основные услуги" services={services.filter((item) => !item.extra)} washId={wash.id} />
        <ServiceGroup title="Дополнительно" services={services.filter((item) => item.extra)} washId={wash.id} />
        <ReviewsSection wash={wash} userId={currentUser.id} canReview={canReview} />
      </main>
      <footer className="wash-bottom-bar">
        <a className="button button-secondary" href={routeUrl(wash)} target="_blank" rel="noopener noreferrer"><Navigation size={19} />Маршрут</a>
        <Link className="button button-primary" to={`/booking/${wash.id}`}>Записаться</Link>
      </footer>
      {shareOpen && (
        <Dialog className="client-screen" title="Поделиться" description={wash.name} onClose={() => setShareOpen(false)}>
          <div className="surface-soft group-list share-options">
            <a className="settings-row" href={routeUrl(wash)} target="_blank" rel="noopener noreferrer" onClick={() => setShareOpen(false)}>
              <Navigation size={21} /><span>Построить маршрут в Яндекс Картах</span><ChevronRight size={20} />
            </a>
            <a className="settings-row" href={placeUrl(wash)} target="_blank" rel="noopener noreferrer" onClick={() => setShareOpen(false)}>
              <MapIcon size={21} /><span>Открыть в Яндекс Картах</span><ChevronRight size={20} />
            </a>
            <button type="button" className="settings-row" onClick={() => void sendLink()}>
              <Send size={21} /><span>Отправить ссылку</span><ChevronRight size={20} />
            </button>
          </div>
        </Dialog>
      )}
    </div>
  )
}

function InfoTile({ icon, tone, value, label }: { icon: React.ReactNode; tone: '' | 'success' | 'warning'; value: string; label: string }) {
  return (
    <section className="info-tile">
      <span className={`info-icon ${tone}`}>{icon}</span>
      <div><strong>{value}</strong><span>{label}</span></div>
    </section>
  )
}

function ServiceGroup({ title, services, washId }: { title: string; services: Service[]; washId: string }) {
  if (services.length === 0) return null
  return (
    <section className="section-block">
      <SectionHeading title={title} />
      <div className="surface service-list">
        {services.map((service) => (
          <Link className="service-row" key={service.id} to={`/booking/${washId}`} state={service.extra ? undefined : { serviceId: service.id }}>
            <span className={`service-icon ${service.extra ? '' : 'brand'}`}>{service.extra ? <PlusCircle size={20} /> : <Droplets size={20} />}</span>
            <div><strong>{service.name}</strong><p>{[duration(service.durationMinutes), service.description.trim()].filter(Boolean).join(' · ')}</p></div>
            <b>{service.extra ? '+' : ''}{money(service.price)}</b>
          </Link>
        ))}
      </div>
    </section>
  )
}

