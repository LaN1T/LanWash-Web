import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import type { Wash } from '../api/types'
import { useSession } from '../auth/AuthContext'
import { useNow } from '../hooks/useNow'
import { availableBonusBalance, freePosts, rulesFor, visited } from '../domain/loyalty'
import { Dialog, EmptyState, useToast } from '../components/ui'
import ChevronRight from '../components/icons/ChevronRight'
import LocalCarWash from '../components/icons/LocalCarWash'
import MapIcon from '../components/icons/Map'
import Navigation from '../components/icons/Navigation'
import Send from '../components/icons/Send'
import { useFavorites } from '../components/client/favorites'
import WashDetailsView, { routeUrl } from '../components/client/WashDetailsView'
import '../styles/client.css'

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
  const favorite = favorites.ids.has(wash.id)
  // Отзыв — только после визита: оплаченная запись или принятый чек в этой мойке.
  const canReview = currentUser.role === 'CLIENT' && visited(snapshot, currentUser.id, wash.id)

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
    <>
      <WashDetailsView wash={wash} services={services} rules={rules} bonus={bonus} free={free}
        userId={currentUser.id} canReview={canReview} favorite={favorite}
        onBack={back} onShare={() => setShareOpen(true)} onToggleFavorite={toggleFavorite} />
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
    </>
  )
}
