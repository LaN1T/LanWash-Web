import { useCallback, useMemo, useState } from 'react'
import Heart from '../components/icons/Heart'
import List from '../components/icons/List'
import MapPin from '../components/icons/MapPin'
import Navigation from '../components/icons/Navigation'
import Search from '../components/icons/Search'
import SearchOff from '../components/icons/SearchOff'
import Star from '../components/icons/Star'
import X from '../components/icons/X'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { distance } from '../utils/format'
import { mediaUrl } from '../api/media'
import { EmptyState } from '../components/ui'
import YandexMap from '../components/YandexMap'

type Filter = 'all' | 'near' | 'free' | 'cashback' | 'favorite'
const filters: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'near', label: 'Рядом' },
  { id: 'free', label: 'Свободно сейчас' },
  { id: 'cashback', label: 'Кешбэк' },
  { id: 'favorite', label: 'Избранное' },
]

function favoriteIds() {
  try { return JSON.parse(localStorage.getItem('lanwash.favorite-washes') || '[]') as string[] } catch { return [] }
}

export default function WashesPage() {
  const { snapshot } = useAuth()
  const navigate = useNavigate()
  const [listOpen, setListOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const washes = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('ru')
    const favorites = favoriteIds()
    const result = (snapshot?.washes ?? []).filter((wash) => {
      if (normalized && !`${wash.name} ${wash.address}`.toLocaleLowerCase('ru').includes(normalized)) return false
      if (filter === 'free' && wash.freePosts <= 0) return false
      if (filter === 'cashback' && !(snapshot?.rules.find((rule) => rule.ownerId === wash.ownerId)?.cashbackPercent)) return false
      if (filter === 'favorite' && !favorites.includes(wash.id)) return false
      return true
    })
    return filter === 'near' ? result.sort((a, b) => a.distanceKm - b.distanceKm) : result
  }, [snapshot, query, filter])
  const openWash = useCallback((washId: string) => navigate(`/washes/${washId}`), [navigate])
  const mapWashes = useMemo(() => filter === 'all' && !query ? snapshot?.washes ?? [] : washes, [snapshot, washes, filter, query])
  const pins = useMemo(() => mapWashes.map((wash) => ({ id: wash.id, latitude: wash.latitude, longitude: wash.longitude, title: `${wash.name}, ${wash.address}`, logoPath: wash.logoPath })), [mapWashes])

  return (
    <section className="map-page">
      <YandexMap pins={pins} onSelect={openWash} />
      <div className="map-toolbar">
        <label className="map-search"><Search size={20} /><input value={query} onChange={(event) => { setQuery(event.target.value); setListOpen(true) }} placeholder="Название или адрес" aria-label="Поиск мойки" /></label>
        <button className="map-list-button" onClick={() => setListOpen(true)}><List size={20} /><span>Список</span><b>{washes.length}</b></button>
      </div>
      <div className="map-filters">{filters.map((item) => <button className={filter === item.id ? 'active' : ''} key={item.id} onClick={() => { setFilter(item.id); setListOpen(true) }}>{item.id === 'favorite' && <Heart size={15} />}{item.label}</button>)}</div>
      {listOpen && <button className="drawer-scrim" aria-label="Закрыть список" onClick={() => setListOpen(false)} />}
      <aside className={`wash-drawer ${listOpen ? 'open' : ''}`} aria-hidden={!listOpen}>
        <div className="drawer-header"><div><h1>Мойки рядом</h1><p>{washes.length} в каталоге</p></div><button className="icon-button" onClick={() => setListOpen(false)} aria-label="Закрыть"><X size={22} /></button></div>
        <div className="wash-list">
          {washes.map((wash) => (
            <Link className="wash-card" to={`/washes/${wash.id}`} key={wash.id}>
              {mediaUrl(wash.logoPath) ? <img src={mediaUrl(wash.logoPath)!} alt="" /> : <span className="wash-logo-fallback"><MapPin size={23} /></span>}
              <span className="wash-card-content">
                <span className="wash-card-title"><strong>{wash.name}</strong><span className="rating"><Star size={14} fill="currentColor" />{wash.rating.toFixed(1)}</span></span>
                <span className="wash-address">{wash.address}</span>
                <span className="wash-meta"><span><Navigation size={14} />{distance(wash.distanceKm)}</span><span className={wash.freePosts > 0 ? 'available' : 'unavailable'}>{wash.freePosts > 0 ? `Свободно ${wash.freePosts} из ${wash.posts}` : 'Нет мест'}</span></span>
              </span>
            </Link>
          ))}
          {washes.length === 0 && <EmptyState icon={<SearchOff size={28} />} title="Ничего не найдено">Попробуйте изменить запрос или фильтр.</EmptyState>}
        </div>
      </aside>
    </section>
  )
}
