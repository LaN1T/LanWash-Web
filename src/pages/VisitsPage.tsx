import { useState } from 'react'
import CalendarDays from '../components/icons/CalendarDays'
import MapPin from '../components/icons/MapPin'
import QrCode from '../components/icons/QrCode'
import X from '../components/icons/X'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { api } from '../api/client'
import { Button, EmptyState, ErrorMessage } from '../components/ui'
import { formatDateTime, money } from '../utils/format'
import QrDialog from '../components/QrDialog'

export default function VisitsPage() {
  const { snapshot, refresh } = useAuth()
  const [qrId, setQrId] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const visits = (snapshot?.appointments ?? []).filter((item) => item.userId === snapshot?.currentUserId).sort((a, b) => {
    if (a.status === 'EXPECTED' && b.status !== 'EXPECTED') return -1
    if (a.status !== 'EXPECTED' && b.status === 'EXPECTED') return 1
    return a.status === 'EXPECTED' ? a.startAt - b.startAt : b.startAt - a.startAt
  })

  async function cancel(id: string) {
    if (!window.confirm('Отменить запись? Бонусы и посещение абонемента вернутся.')) return
    setLoading(true)
    setError('')
    try { await api.cancelAppointment(id); await refresh() } catch (cause) { setError(cause instanceof Error ? cause.message : 'Не удалось отменить запись') } finally { setLoading(false) }
  }

  const qrVisit = visits.find((item) => item.id === qrId)
  return (
    <div className="page">
      <header className="page-header"><h1>Записи</h1><p>Ваши визиты и история моек</p></header>
      <ErrorMessage>{error}</ErrorMessage>
      {visits.length === 0 ? <EmptyState icon={<CalendarDays size={30} />} title="Записей пока нет">Выберите мойку на карте, чтобы увидеть доступные услуги и время.</EmptyState> : (
        <div className="visit-list">{visits.map((visit) => {
          const wash = snapshot?.washes.find((item) => item.id === visit.washId)
          const tone = visit.status === 'EXPECTED' ? 'warning' : visit.status === 'COMPLETED' ? 'success' : 'error'
          return <article className="surface visit-card" key={visit.id}>
            <div className="visit-card-head"><span className={`status-pill ${tone}`}>{visit.status === 'EXPECTED' ? 'Ожидается' : visit.status === 'COMPLETED' ? 'Завершено' : 'Отменено'}</span><time>{formatDateTime(visit.startAt)}</time></div>
            <h2>{wash?.name ?? 'Автомойка'}</h2><p><MapPin size={16} />{wash?.address}</p>
            <p className="visit-services">{visit.serviceQuotes.map((service) => service.name).join(' + ') || `${visit.durationMinutes} минут`}</p>
            <div className="visit-bottom"><span>{visit.carTitle} {visit.carPlate}</span><strong>{money(visit.total)}</strong></div>
            <div className="visit-actions"><Button variant="secondary" onClick={() => setQrId(visit.id)}><QrCode size={18} />QR для кассы</Button><Link className="button button-ghost" to={`/booking/${visit.washId}`}>Повторить</Link>{visit.status === 'EXPECTED' && <Button variant="danger" disabled={loading} onClick={() => cancel(visit.id)}><X size={18} />Отменить</Button>}</div>
          </article>
        })}</div>
      )}
      {qrVisit && <QrDialog name={snapshot?.washes.find((wash) => wash.id === qrVisit.washId)?.name ?? 'LanWash'} payload={`lanwash:booking:${qrVisit.id}`} onClose={() => setQrId('')} />}
    </div>
  )
}
