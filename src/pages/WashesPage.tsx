import { useCallback, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { LoyaltyRules, Wash } from '../api/types'
import { useSession } from '../auth/AuthContext'
import { useNow } from '../hooks/useNow'
import { freePosts, isReservationActive, rulesFor } from '../domain/loyalty'
import { relativeDayTime } from '../domain/time'
import { Button, EmptyState, StatusPill, useToast } from '../components/ui'
import Clock from '../components/icons/Clock'
import EventAvailable from '../components/icons/EventAvailable'
import Gift from '../components/icons/Gift'
import Heart from '../components/icons/Heart'
import List from '../components/icons/List'
import LocalCarWash from '../components/icons/LocalCarWash'
import MapIcon from '../components/icons/Map'
import QrCode from '../components/icons/QrCode'
import Search from '../components/icons/Search'
import SearchOff from '../components/icons/SearchOff'
import Star from '../components/icons/Star'
import X from '../components/icons/X'
import YandexMap from '../components/YandexMap'
import QrDialog from '../components/QrDialog'
import { AppointmentQrDetails, Note, WashLogo } from '../components/client/parts'
import { distanceLabel, ratingText, shortWashName, washCount } from '../components/client/format'
import { useFavorites } from '../components/client/favorites'
import { rememberLocation, shownDistanceKm, useUserLocation, washDistanceKm } from '../components/client/location'
import '../styles/client.css'

type Filter = 'all' | 'near' | 'free' | 'cashback' | 'favorite'

const filters: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'near', label: 'Рядом' },
  { id: 'free', label: 'Свободно сейчас' },
  { id: 'cashback', label: 'Кешбэк' },
  { id: 'favorite', label: 'Избранные' },
]

/** «Рядом» — мойки в радиусе полутора километров, как в Android. */
const NEAR_KM = 1.5

const mapAvailable = Boolean(import.meta.env.VITE_YANDEX_MAPS_API_KEY?.trim())

export default function WashesPage() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const toast = useToast()
  const favorites = useFavorites(currentUser.id)
  const { location, request: requestLocation } = useUserLocation()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [listOpen, setListOpen] = useState(!mapAvailable)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [qr, setQr] = useState<string | null>(null)

  const published = useMemo(() => snapshot.washes.filter((wash) => wash.published), [snapshot])
  const visible = useMemo(() => {
    const text = query.trim().toLocaleLowerCase('ru-RU')
    return published
      .map((wash) => ({ ...wash, freePosts: freePosts(snapshot, wash.id, now) }))
      .filter((wash) => !text || `${wash.name} ${wash.address}`.toLocaleLowerCase('ru-RU').includes(text))
      .filter((wash) => {
        switch (filter) {
          case 'near': return washDistanceKm(wash, location) <= NEAR_KM
          case 'free': return wash.freePosts > 0
          case 'cashback': return rulesFor(snapshot, wash.ownerId).cashbackPercent > 0
          case 'favorite': return favorites.ids.has(wash.id)
          default: return true
        }
      })
      .sort((a, b) => washDistanceKm(a, location) - washDistanceKm(b, location))
  }, [published, snapshot, now, query, filter, location, favorites.ids])

  const pins = useMemo(() => visible.map((wash) => ({
    id: wash.id, latitude: wash.latitude, longitude: wash.longitude, title: `${wash.name}, ${wash.address}`, logoPath: wash.logoPath,
  })), [visible])
  const selected = visible.find((wash) => wash.id === selectedId) ?? null
  const upcoming = useMemo(() => snapshot.appointments
    .filter((item) => item.userId === currentUser.id && isReservationActive(item, now))
    .sort((a, b) => a.startAt - b.startAt)[0] ?? null, [snapshot, currentUser.id, now])
  const qrAppointment = qr ? snapshot.appointments.find((item) => item.id === qr) ?? null : null

  const selectPin = useCallback((id: string) => setSelectedId((current) => (current === id ? null : id)), [])

  function chooseFilter(next: Filter) {
    setFilter(next)
    setSelectedId(null)
    // Геолокацию спрашиваем только по действию пользователя — фильтр «Рядом».
    if (next === 'near') {
      void requestLocation().then((found) => {
        if (!found) toast('Не удалось определить местоположение. Разрешите геолокацию в браузере.')
      })
    }
  }

  function toggleFavorite(washId: string) {
    toast(favorites.toggle(washId) ? 'Мойка в избранном' : 'Мойка убрана из избранного')
  }

  function reset() {
    setQuery('')
    setFilter('all')
  }

  const cards = (wash: Wash & { freePosts: number }, floating = false) => (
    <WashCard key={wash.id} wash={wash} rules={rulesFor(snapshot, wash.ownerId)} favorite={favorites.ids.has(wash.id)}
      distanceKm={shownDistanceKm(wash, location)} floating={floating} onFavorite={() => toggleFavorite(wash.id)}
      onClose={floating ? () => setSelectedId(null) : undefined} />
  )

  return (
    <section className={`map-page client-screen ${mapAvailable ? '' : 'no-map'}`}>
      {mapAvailable && <YandexMap pins={pins} onSelect={selectPin} selectedId={selectedId} onLocate={rememberLocation} />}
      <div className="map-overlay">
        <div className="map-search-row">
          <form className="map-search" role="search" onSubmit={(event) => { event.preventDefault(); setListOpen(true) }}>
            <Search size={20} />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Название или адрес" aria-label="Поиск мойки"
              enterKeyHint="search" />
            {query && <button type="button" className="map-search-clear" onClick={() => setQuery('')} aria-label="Сбросить поиск"><X size={20} /></button>}
          </form>
          <button type="button" className="map-round-button" onClick={() => setQr('personal')} aria-label="Личный QR для кассы"><QrCode size={24} /></button>
        </div>
        <div className="map-chips" role="group" aria-label="Фильтр моек">
          {filters.map((item) => (
            <button type="button" key={item.id} className={filter === item.id ? 'active' : ''} aria-pressed={filter === item.id} onClick={() => chooseFilter(item.id)}>
              {item.id === 'favorite' && <Heart size={15} fill="currentColor" />}{item.label}
            </button>
          ))}
        </div>
        {upcoming && <UpcomingStrip washName={shortWashName(snapshot.washes.find((wash) => wash.id === upcoming.washId)?.name ?? '')}
          time={relativeDayTime(upcoming.startAt, now)} car={upcoming.carTitle} onQr={() => setQr(upcoming.id)} />}
      </div>

      {mapAvailable && !listOpen && (
        <div className="map-bottom">
          {selected ? cards(selected, true) : (
            <button type="button" className="map-list-pill" onClick={() => { setSelectedId(null); setListOpen(true) }}>
              <List size={20} />Списком · {washCount(visible.length)}
            </button>
          )}
        </div>
      )}

      {mapAvailable && listOpen && <button type="button" className="drawer-scrim" aria-label="Закрыть список" onClick={() => setListOpen(false)} />}
      <aside className={`wash-drawer ${listOpen ? 'open' : ''}`} aria-label="Мойки списком" inert={!listOpen}>
        {published.length > 0 && (
          <div className="drawer-header">
            <h1>{washCount(visible.length)} рядом</h1>
            {mapAvailable && <button type="button" className="text-action drawer-map" onClick={() => setListOpen(false)}><MapIcon size={18} />На карте</button>}
          </div>
        )}
        <div className="wash-list">
          {!mapAvailable && <Note>Карта недоступна — показываем мойки списком.</Note>}
          {published.length === 0 ? (
            <EmptyState icon={<LocalCarWash size={28} />} title="Мойки скоро появятся">
              Мы подключаем мойки в вашем городе. Владеете мойкой? Подайте заявку в «LanWash Бизнес».
            </EmptyState>
          ) : visible.length === 0 ? (
            <div className="wash-list-empty">
              <EmptyState icon={<SearchOff size={28} />} title="Моек не найдено">Проверьте название или сбросьте фильтр.</EmptyState>
              <Button variant="secondary" onClick={reset}>Сбросить поиск</Button>
            </div>
          ) : visible.map((wash) => cards(wash))}
        </div>
      </aside>

      {qr === 'personal' && <QrDialog name={currentUser.name} onClose={() => setQr(null)} />}
      {qrAppointment && <QrDialog name={snapshot.washes.find((wash) => wash.id === qrAppointment.washId)?.name ?? 'LanWash'}
        payload={`lanwash:booking:${qrAppointment.id}`} details={<AppointmentQrDetails snapshot={snapshot} appointment={qrAppointment} now={now} />}
        onClose={() => setQr(null)} />}
    </section>
  )
}

function UpcomingStrip({ washName, time, car, onQr }: { washName: string; time: string; car: string; onQr: () => void }) {
  return (
    <div className="upcoming-strip">
      <Link to="/visits" className="upcoming-main">
        <span className="client-icon-tile"><EventAvailable size={22} /></span>
        <span><strong>{time}{washName ? ` · ${washName}` : ''}</strong><small>{car || 'Ваша запись'}</small></span>
      </Link>
      <Button variant="secondary" className="upcoming-qr" onClick={onQr}><QrCode size={18} />QR</Button>
    </div>
  )
}

function WashCard({ wash, rules, favorite, distanceKm, floating, onFavorite, onClose }: {
  wash: Wash & { freePosts: number }
  rules: LoyaltyRules
  favorite: boolean
  distanceKm: number | null
  floating: boolean
  onFavorite: () => void
  onClose?: () => void
}) {
  const subtitle = [distanceKm !== null ? distanceLabel(distanceKm) : '', wash.address.replace(/^Москва, /, '')].filter(Boolean).join(' · ')
  return (
    <article className={`wash-card ${floating ? 'floating' : ''}`}>
      <div className="wash-card-head">
        <Link to={`/washes/${wash.id}`} className="wash-card-title">
          <WashLogo wash={wash} />
          <span><strong>{wash.name}</strong><small>{subtitle}</small></span>
        </Link>
        <button type="button" className={`icon-button subtle favorite-toggle ${favorite ? 'active' : ''}`} onClick={onFavorite}
          aria-label="Избранное" aria-pressed={favorite}>
          <Heart size={22} fill={favorite ? 'currentColor' : 'none'} />
        </button>
        {onClose && <button type="button" className="icon-button subtle" onClick={onClose} aria-label="Закрыть"><X size={20} /></button>}
      </div>
      <div className="wash-card-pills">
        <StatusPill tone={wash.freePosts > 0 ? 'success' : 'neutral'}>Свободно {wash.freePosts} из {wash.posts}</StatusPill>
        {wash.reviewCount > 0 && <StatusPill><Star size={14} fill="currentColor" />{ratingText(wash.rating)}</StatusPill>}
        {rules.cashbackPercent > 0 && <StatusPill tone="brand"><Gift size={14} />Кешбэк {rules.cashbackPercent}%</StatusPill>}
        {/руглосуточно/.test(wash.hours) && <StatusPill><Clock size={14} />24/7</StatusPill>}
      </div>
      <div className="wash-card-actions">
        <Link className="button button-primary" to={`/booking/${wash.id}`}>Записаться</Link>
        <Link className="button button-secondary" to={`/washes/${wash.id}`}>Подробнее</Link>
      </div>
    </article>
  )
}
