import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { applicationStatusTitle } from '../../api/types'
import type { ApplicationStatus } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import ChevronRight from '../../components/icons/ChevronRight'
import Clock from '../../components/icons/Clock'
import Hub from '../../components/icons/Hub'
import Inventory from '../../components/icons/Inventory'
import LocalCarWash from '../../components/icons/LocalCarWash'
import Plus from '../../components/icons/Plus'
import { EmptyState, StatusPill } from '../../components/ui'
import { plural } from '../../domain/time'
import { money } from '../../utils/format'
import { activeNetwork, BackLink, NavRow, networkPrice, ownerIdOf, ownerWashes, PublicationBadge, WashLogo } from './OwnerCommon'

// Мойки сети — как OwnerWashes в Android: список с публикацией, сеть моек, заявки и добавление мойки.
// Профиль, услуги и сотрудники каждой мойки — на её экране.

export default function OwnerWashesPage() {
  const { snapshot, currentUser } = useSession()
  const ownerId = ownerIdOf(currentUser)
  const washes = useMemo(() => ownerWashes(snapshot, ownerId), [snapshot, ownerId])
  const network = activeNetwork(snapshot, ownerId)
  const published = washes.filter((wash) => wash.published).length
  const applications = snapshot.washApplications.filter((application) => application.existingOwnerId === ownerId)
  const byStatus = (['PENDING', 'REJECTED', 'APPROVED'] as ApplicationStatus[])
    .map((status) => ({ status, count: applications.filter((application) => application.status === status).length }))
    .filter((item) => item.count > 0)

  return (
    <div className="page owner-page">
      <BackLink to="/owner/manage">Управление</BackLink>
      <header className="page-header page-header-row">
        <span>
          <h1>Мойки</h1>
          <p>Услуги и цены вашей сети. Публикацией управляет администратор платформы.</p>
        </span>
        <Link to={!network && washes.length > 0 ? '/owner/network' : '/owner/apply'} className="button button-primary header-action" aria-label="Добавить мойку"><Plus size={20} /><span>Добавить мойку</span></Link>
      </header>

      {washes.length === 0 ? (
        <EmptyState icon={<LocalCarWash size={28} />} title="Пока нет моек">
          <Link className="text-link" to="/owner/apply">Добавить мойку</Link>
        </EmptyState>
      ) : (
        <div className="owner-wash-list">
          {washes.map((wash) => {
            const services = snapshot.services.filter((service) => service.washId === wash.id)
            const hidden = services.filter((service) => !service.enabled).length
            const team = snapshot.employees.filter((employee) => employee.washId === wash.id).length
            return (
              <Link to={`/owner/washes/${wash.id}`} className="surface owner-wash-card" key={wash.id}>
                <div className="owner-wash-card-head">
                  <WashLogo wash={wash} />
                  <span>
                    <strong>{wash.name}</strong>
                    <small>{wash.address}</small>
                  </span>
                  <ChevronRight size={22} />
                </div>
                <div className="pill-row">
                  <PublicationBadge published={wash.published} />
                  <StatusPill><span className="pill-content"><LocalCarWash size={14} />Постов: {wash.posts}</span></StatusPill>
                  <StatusPill><span className="pill-content"><Clock size={14} />{wash.hours}</span></StatusPill>
                </div>
                <p className="owner-wash-card-meta">
                  Услуг: {services.length}{hidden ? ` (скрыто: ${hidden})` : ''} · {team ? `${team} ${plural(team, 'сотрудник', 'сотрудника', 'сотрудников')}` : 'Сотрудников пока нет'}
                </p>
              </Link>
            )
          })}
        </div>
      )}

      <section className="section-block">
        <Link to="/owner/network" className={`surface network-card ${network ? 'active' : ''}`}>
          <span className={`service-icon ${network ? 'success' : 'brand'}`}><Hub size={21} /></span>
          <span className="network-card-text">
            <strong>Сеть моек</strong>
            <small>{network
              ? `Сеть «${network.name}» · ${network.washCount} ${plural(network.washCount, 'мойка', 'мойки', 'моек')}`
              : '30 дней бесплатно · затем 1 490 ₽ + 790 ₽ за филиал в месяц'}</small>
            {!network && published >= 2 && <span className="network-card-cta">Активировать бесплатно · далее {money(networkPrice(published))}/мес.</span>}
          </span>
          <ChevronRight size={22} />
        </Link>
      </section>

      <section className="section-block">
        <div className="surface group-list">
          <NavRow to="/owner/applications" icon={<Inventory size={21} />} title="Мои заявки"
            subtitle={byStatus.length ? byStatus.map((item) => `${applicationStatusTitle[item.status]}: ${item.count}`).join(' · ') : 'Заявки на новые мойки и их статус'} />
        </div>
      </section>
    </div>
  )
}
