import '../../styles/admin.css'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { WashApplication } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import { plural, relativeDayTime } from '../../domain/time'
import { formatPhone } from '../../utils/format'
import { EmptyState, StatusPill } from '../../components/ui'
import ChevronRight from '../../components/icons/ChevronRight'
import Clock from '../../components/icons/Clock'
import ImageIcon from '../../components/icons/ImageIcon'
import Inventory from '../../components/icons/Inventory'
import LocalCarWash from '../../components/icons/LocalCarWash'
import Sell from '../../components/icons/Sell'
import Storefront from '../../components/icons/Storefront'
import UserRound from '../../components/icons/UserRound'
import Warning from '../../components/icons/Warning'
import { ApplicationStatusPill, MediaImage } from './parts'

export default function AdminApplicationsPage() {
  const { snapshot } = useSession()
  const [params, setParams] = useSearchParams()
  const decidedTab = params.get('tab') === 'decided'
  const { pending, decided } = useMemo(() => {
    const sorted = [...snapshot.washApplications].sort((a, b) => b.createdAt - a.createdAt)
    return {
      pending: sorted.filter((application) => application.status === 'PENDING'),
      decided: sorted.filter((application) => application.status !== 'PENDING'),
    }
  }, [snapshot.washApplications])
  const list = decidedTab ? decided : pending

  return (
    <div className="page admin-page">
      <header className="page-header">
        <h1>Заявки бизнеса</h1>
        <p>Ждут решения: {pending.length}</p>
      </header>
      <div className="segmented admin-tabs" role="group" aria-label="Заявки">
        <button type="button" className={decidedTab ? '' : 'active'} aria-pressed={!decidedTab} onClick={() => setParams({}, { replace: true })}>Ждут · {pending.length}</button>
        <button type="button" className={decidedTab ? 'active' : ''} aria-pressed={decidedTab} onClick={() => setParams({ tab: 'decided' }, { replace: true })}>Решённые</button>
      </div>
      {list.length === 0 ? (
        decidedTab
          ? <EmptyState icon={<Inventory size={28} />} title="Решённых заявок пока нет">Одобренные и отклонённые заявки появятся здесь.</EmptyState>
          : <EmptyState icon={<Inventory size={28} />} title="Заявок на подключение нет">Новые заявки от моек появятся здесь.</EmptyState>
      ) : (
        <div className="admin-list">
          {list.map((application) => <ApplicationCard key={application.id} application={application} />)}
        </div>
      )}
    </div>
  )
}

function ApplicationCard({ application }: { application: WashApplication }) {
  const pending = application.status === 'PENDING'
  const services = application.services.length
  const photos = application.photoPaths.length
  const noMainService = services > 0 && application.services.every((service) => service.extra)
  return (
    <Link className="surface admin-card admin-card-link" to={`/admin/applications/${encodeURIComponent(application.id)}`}>
      <div className="admin-card-head">
        {application.logoPath ? <MediaImage path={application.logoPath} className="admin-logo" /> : <span className="admin-tile"><Storefront size={24} /></span>}
        <span className="admin-card-title">
          <strong>{application.washName}</strong>
          <small>{application.address}</small>
        </span>
        <ChevronRight size={22} className="admin-chevron" />
      </div>
      <div className="admin-meta">
        <span><UserRound size={16} />{application.contactName || 'Действующий владелец'}{application.phone && `, ${formatPhone(application.phone)}`}</span>
        <span><LocalCarWash size={16} />Постов: {application.posts}</span>
        <span><Sell size={16} />{services} {plural(services, 'услуга', 'услуги', 'услуг')}</span>
        <span><ImageIcon size={16} />{photos ? `${photos} фото` : 'Без фото'}</span>
        {application.createdAt > 0 && <span><Clock size={16} />{relativeDayTime(application.createdAt)}</span>}
      </div>
      <div className="admin-pills">
        <ApplicationStatusPill status={application.status} />
        {application.existingOwnerId !== null && <StatusPill>Действующий владелец</StatusPill>}
        {noMainService && <StatusPill tone="warning"><Warning size={14} />Нет основной услуги</StatusPill>}
        {pending && photos === 0 && <StatusPill tone="warning"><Warning size={14} />Нет фото для проверки</StatusPill>}
      </div>
      {application.status === 'REJECTED' && application.rejectionReason && <p className="admin-card-reason">Причина: {application.rejectionReason}</p>}
    </Link>
  )
}
