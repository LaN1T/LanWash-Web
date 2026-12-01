import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { LoyaltyRules, Service, Wash } from '../../api/types'
import { mediaUrl } from '../../api/media'
import { useNow } from '../../hooks/useNow'
import { duration, formatPhone, money } from '../../utils/format'
import { SectionHeading } from '../ui'
import ArrowLeft from '../icons/ArrowLeft'
import Clock from '../icons/Clock'
import Droplets from '../icons/Droplets'
import Heart from '../icons/Heart'
import LocalCarWash from '../icons/LocalCarWash'
import Navigation from '../icons/Navigation'
import Phone from '../icons/Phone'
import Share2 from '../icons/Share2'
import Sparkles from '../icons/Sparkles'
import Star from '../icons/Star'
import { WashLogo } from './parts'
import { bonuses, hoursState, ratingText } from './format'
import ReviewsSection from './ReviewsSection'
import '../../styles/client.css'

export const routeUrl = (wash: Wash) => `https://yandex.ru/maps/?rtext=~${wash.latitude},${wash.longitude}`

type Props = {
  wash: Wash
  services: Service[]
  rules: LoyaltyRules
  bonus: number
  free: number
  userId?: string
  canReview?: boolean
  favorite?: boolean
  preview?: boolean
  logoUrl?: string | null
  coverUrl?: string | null
  titleAs?: 'h1' | 'h2' | 'h3'
  onBack?: () => void
  onShare?: () => void
  onToggleFavorite?: () => void
}

export default function WashDetailsView({
  wash, services, rules, bonus, free, userId = '', canReview = false, favorite = false, preview = false,
  logoUrl, coverUrl, titleAs = 'h1', onBack, onShare, onToggleFavorite,
}: Props) {
  const now = useNow()
  const hours = hoursState(wash.hours, now)
  const cover = coverUrl === undefined ? mediaUrl(wash.coverPath) : coverUrl
  const Title = titleAs

  return (
    <div className="wash-details-page client-screen">
      <section className="wash-cover" style={cover ? { backgroundImage: `url("${cover}")` } : undefined}>
        {!cover && <img className="wash-cover-watermark" src="/logo-white.png" alt="" width="512" height="512" />}
        <div className="wash-cover-actions" aria-hidden={preview || undefined}>
          {preview ? <button type="button" tabIndex={-1} className="cover-icon-button"><ArrowLeft size={22} /></button> : (
            <button type="button" className="cover-icon-button" onClick={onBack} aria-label="Назад"><ArrowLeft size={22} /></button>
          )}
          <span />
          {preview ? <button type="button" tabIndex={-1} className="cover-icon-button"><Share2 size={21} /></button> : (
            <button type="button" className="cover-icon-button" onClick={onShare} aria-label="Поделиться"><Share2 size={21} /></button>
          )}
          {preview ? <button type="button" tabIndex={-1} className="cover-icon-button"><Heart size={21} fill="none" /></button> : (
            <button type="button" className={`cover-icon-button ${favorite ? 'favorite' : ''}`} onClick={onToggleFavorite} aria-label="Избранное" aria-pressed={favorite}>
              <Heart size={21} fill={favorite ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      </section>
      <main className="wash-details-content">
        <header className="wash-title">
          <WashLogo wash={wash} url={logoUrl} size={60} />
          <div><Title>{wash.name}</Title><p>{wash.address}</p></div>
        </header>
        <div className="wash-info-grid">
          <InfoTile icon={<LocalCarWash size={19} />} tone={free > 0 ? 'success' : ''} value={`${free} из ${wash.posts}`} label="свободно сейчас" />
          <InfoTile icon={<Clock size={19} />} tone={hours.open ? 'success' : ''} value={hours.value} label={hours.label} />
          <InfoTile icon={<Star size={19} fill="currentColor" />} tone="warning" value={wash.reviewCount > 0 ? ratingText(wash.rating) : '—'}
            label={wash.reviewCount > 0 ? `оценок: ${wash.reviewCount}` : 'пока без оценок'} />
        </div>
        <section className="bonus-hero">
          <img src="/logo-white.png" alt="" width="512" height="512" />
          <span>Ваши бонусы в этой сети</span>
          <h2>{bonuses(bonus)}</h2>
          <p>{rules.cashbackPercent}% кешбэка с оплаты деньгами. До {rules.maxSpendPercent}% чека можно оплатить бонусами.</p>
        </section>
        {wash.description.trim() && <p className="wash-description">{wash.description}</p>}
        <ServiceGroup title="Основные услуги" services={services.filter((item) => !item.extra)} />
        <ServiceGroup title="Дополнительно" services={services.filter((item) => item.extra)} />
        {wash.contactPhone && <InfoTile icon={<Phone size={19} />} tone="" value={formatPhone(wash.contactPhone)} label="Позвонить" href={`tel:${wash.contactPhone}`} />}
        <ReviewsSection wash={wash} userId={userId} canReview={!preview && canReview} preview={preview} />
      </main>
      <footer className="wash-bottom-bar" aria-hidden={preview || undefined}>
        {preview
          ? <span className="button button-secondary"><Navigation size={19} />Маршрут</span>
          : <a className="button button-secondary" href={routeUrl(wash)} target="_blank" rel="noopener noreferrer"><Navigation size={19} />Маршрут</a>}
        {preview
          ? <span className="button button-primary">Записаться</span>
          : <Link className="button button-primary" to={`/booking/${wash.id}`}>Записаться</Link>}
      </footer>
    </div>
  )
}

function InfoTile({ icon, tone, value, label, href }: { icon: ReactNode; tone: '' | 'success' | 'warning'; value: string; label: string; href?: string }) {
  const content = <><span className={`info-icon ${tone}`}>{icon}</span><div><strong>{value}</strong><span>{label}</span></div></>
  return href
    ? <a className="info-tile wash-contact" href={href}>{content}</a>
    : <section className="info-tile">{content}</section>
}

function ServiceGroup({ title, services }: { title: string; services: Service[] }) {
  if (services.length === 0) return null
  return (
    <section className="section-block">
      <SectionHeading title={title} />
      <div className="surface service-list">
        {services.map((service) => (
          <div className="service-row" key={service.id}>
            <span className={`service-icon ${service.extra ? '' : 'brand'}`}>{service.extra ? <Sparkles size={20} /> : <Droplets size={20} />}</span>
            <div><strong>{service.name}</strong><p>{[duration(service.durationMinutes), service.description.trim()].filter(Boolean).join(' · ')}</p></div>
            <b>{service.extra ? '+' : ''}{money(service.price)}</b>
          </div>
        ))}
      </div>
    </section>
  )
}
