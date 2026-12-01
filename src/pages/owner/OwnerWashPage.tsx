import { useEffect, useState } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import { mediaUrl } from '../../api/media'
import type { Employee, Service, Wash } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import Clock from '../../components/icons/Clock'
import Droplets from '../../components/icons/Droplets'
import Eye from '../../components/icons/Eye'
import EyeOff from '../../components/icons/EyeOff'
import Info from '../../components/icons/Info'
import LocalCarWash from '../../components/icons/LocalCarWash'
import MapPin from '../../components/icons/MapPin'
import Pencil from '../../components/icons/Pencil'
import PersonAdd from '../../components/icons/PersonAdd'
import Plus from '../../components/icons/Plus'
import PlusCircle from '../../components/icons/PlusCircle'
import Star from '../../components/icons/Star'
import Warning from '../../components/icons/Warning'
import { Button, ConfirmDialog, EmptyState, ErrorMessage, StatusPill, useToast } from '../../components/ui'
import { plural } from '../../domain/time'
import { freePosts } from '../../domain/loyalty'
import { useAction } from '../../hooks/useAction'
import { useNow } from '../../hooks/useNow'
import { duration, formatPhone, money } from '../../utils/format'
import CredentialCard from '../business/CredentialCard'
import { Note, Toggle } from '../business/form'
import { AddEmployeeDialog, EmployeeCreatedDialog } from './EmployeeDialogs'
import { BackLink, initials, ownerIdOf, PublicationBadge, WashLogo } from './OwnerCommon'
import ServiceDialog from './ServiceDialog'
import WashProfileDialog from './WashProfileDialog'

// Экран мойки владельца: превью «Так видят клиенты», профиль (EditWashProfileSheet), услуги (ServiceSheet)
// и сотрудники этой мойки (OwnerTeam в Android). Публикацией управляет администратор платформы.

export default function OwnerWashPage() {
  const { washId = '' } = useParams()
  const { snapshot, currentUser } = useSession()
  const location = useLocation()
  const toast = useToast()
  const now = useNow()
  const visibility = useAction()
  const access = useAction()
  const [editingProfile, setEditingProfile] = useState(false)
  const [serviceDialog, setServiceDialog] = useState<{ service: Service | null } | null>(null)
  const [addingEmployee, setAddingEmployee] = useState(false)
  const [createdEmployee, setCreatedEmployee] = useState<Employee | null>(null)
  const [disabling, setDisabling] = useState<Employee | null>(null)
  const wash = snapshot.washes.find((item) => item.id === washId && item.ownerId === ownerIdOf(currentUser))

  // Переход «Сотрудники» с обзора ведёт сразу к разделу.
  useEffect(() => {
    if (!location.hash) return
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'start' })
  }, [location.hash])

  if (!wash) {
    return (
      <div className="page owner-page">
        <BackLink to="/owner/washes">Мойки</BackLink>
        <EmptyState icon={<LocalCarWash size={28} />} title="Мойка не найдена">Она могла быть удалена или принадлежит другой сети.</EmptyState>
      </div>
    )
  }

  const services = snapshot.services.filter((service) => service.washId === wash.id)
  const employees = snapshot.employees.filter((employee) => employee.washId === wash.id)
  // После создания показываем сотрудника из снимка: если он уже сменил пароль, пароль не показывается.
  const created = createdEmployee ? snapshot.employees.find((employee) => employee.id === createdEmployee.id) ?? createdEmployee : null

  async function toggleService(service: Service) {
    const done = await visibility.run(() => api.updateService(service.id, {
      name: service.name, description: service.description, price: service.price,
      durationMinutes: service.durationMinutes, extra: service.extra, enabled: !service.enabled,
    }))
    if (done) toast(service.enabled ? `«${service.name}» скрыта от клиентов` : `«${service.name}» снова доступна клиентам`)
  }

  async function setAccess(employee: Employee, active: boolean) {
    const done = await access.run(() => api.setEmployeeActive(employee.id, active))
    if (!done) return
    setDisabling(null)
    toast(active ? 'Доступ включён' : 'Доступ отключён')
  }

  return (
    <div className="page owner-page owner-wash-page">
      <BackLink to="/owner/washes">Мойки</BackLink>
      <header className="owner-wash-header">
        <WashLogo wash={wash} size={60} />
        <span>
          <h1>{wash.name}</h1>
          <p>{wash.address}</p>
          <span className="pill-row">
            <PublicationBadge published={wash.published} />
            <StatusPill><span className="pill-content"><LocalCarWash size={14} />Постов: {wash.posts}</span></StatusPill>
            <StatusPill><span className="pill-content"><Clock size={14} />{wash.hours}</span></StatusPill>
          </span>
        </span>
      </header>

      <div className="owner-wash-layout">
        <aside className="owner-wash-aside">
          <h2>Так видят клиенты</h2>
          <ClientPreview wash={wash} services={services} free={freePosts(snapshot, wash.id, now)} />
        </aside>

        <div className="owner-wash-main">
          <section className="section-block">
            <h2>Профиль</h2>
            <div className="surface group-list">
              <ProfileRow title="Время работы" value={wash.hours} />
              <ProfileRow title="Описание" value={wash.description || 'Не заполнено'} muted={!wash.description} />
              <ProfileRow title="Логотип" value={wash.logoPath ? 'Загружен' : 'Не загружен'} muted={!wash.logoPath} />
              <ProfileRow title="Фото шапки" value={wash.coverPath ? 'Загружено' : 'Не загружено'} muted={!wash.coverPath} />
            </div>
            <Button variant="secondary" className="wide-button" onClick={() => setEditingProfile(true)}><Pencil size={19} />Редактировать профиль</Button>
          </section>

          <section className="section-block">
            <h2>Услуги</h2>
            <ErrorMessage>{visibility.error}</ErrorMessage>
            {services.length === 0 ? (
              <div className="surface note-block">Услуг пока нет. Добавьте основную услугу — без неё на мойку нельзя записаться.</div>
            ) : (
              <div className="surface group-list">
                {services.map((service) => (
                  <div className={`owner-service-row ${service.enabled ? '' : 'hidden-service'}`} key={service.id}>
                    <button type="button" className="owner-service-main" onClick={() => setServiceDialog({ service })} aria-label={`Изменить услугу «${service.name}»`}>
                      <span className={`service-icon ${service.extra ? '' : 'brand'}`}>{service.extra ? <PlusCircle size={20} /> : <Droplets size={20} />}</span>
                      <span className="owner-service-text">
                        <strong>{service.name}{service.extra && <span className="extra-badge">Доп.</span>}</strong>
                        <small>{service.enabled ? duration(service.durationMinutes) : 'Скрыта от клиентов'}</small>
                      </span>
                      <b>{money(service.price)}</b>
                    </button>
                    <button type="button" className="icon-button subtle" disabled={visibility.loading} onClick={() => void toggleService(service)}
                      aria-label={service.enabled ? `Скрыть «${service.name}» от клиентов` : `Показать «${service.name}» клиентам`}>
                      {service.enabled ? <Eye size={20} /> : <EyeOff size={20} />}
                    </button>
                  </div>
                ))}
              </div>
            )}
            <Button variant="outline" className="wide-button" onClick={() => setServiceDialog({ service: null })}><Plus size={19} />Добавить услугу</Button>
          </section>

          <section className="section-block" id="employees">
            <h2>Сотрудники</h2>
            <p className="section-note">Сотрудник видит записи и заявки только назначенной ему мойки.</p>
            <ErrorMessage>{disabling ? '' : access.error}</ErrorMessage>
            {employees.length === 0 ? (
              <div className="surface note-block">Сотрудников пока нет</div>
            ) : (
              <div className="employee-list">
                {employees.map((employee) => (
                  <article className="surface employee-card" key={employee.id}>
                    <div className="employee-head">
                      <span className="employee-avatar" aria-hidden="true">{initials(employee.name)}</span>
                      <span>
                        <strong>{employee.name}</strong>
                        <small>{[employee.position, employee.phone ? formatPhone(employee.phone) : ''].filter(Boolean).join(' · ')}</small>
                      </span>
                    </div>
                    {employee.temporaryPassword && (
                      <CredentialCard title="Вход в LanWash Бизнес" phone={employee.phone} password={employee.temporaryPassword} concealed />
                    )}
                    <Toggle label={employee.active ? 'Доступ включён' : 'Доступ отключён'} checked={employee.active} disabled={access.loading}
                      onChange={(active) => { if (active) void setAccess(employee, true); else { access.setError(''); setDisabling(employee) } }} />
                  </article>
                ))}
              </div>
            )}
            <Button className="wide-button" onClick={() => setAddingEmployee(true)}><PersonAdd size={19} />Добавить сотрудника</Button>
          </section>
        </div>
      </div>

      {editingProfile && <WashProfileDialog wash={wash} onClose={() => setEditingProfile(false)} />}
      {serviceDialog && <ServiceDialog washId={wash.id} service={serviceDialog.service} onClose={() => setServiceDialog(null)} />}
      {addingEmployee && (
        <AddEmployeeDialog wash={wash} onClose={() => setAddingEmployee(false)}
          onCreated={(employee) => { setAddingEmployee(false); setCreatedEmployee(employee) }} />
      )}
      {created && <EmployeeCreatedDialog employee={created} onClose={() => setCreatedEmployee(null)} />}
      {disabling && (
        <ConfirmDialog title={`Отключить доступ — ${disabling.name}?`} confirm="Отключить доступ" danger loading={access.loading}
          onClose={() => setDisabling(null)} onConfirm={() => void setAccess(disabling, false)}>
          <p>Сотрудник сразу выйдет из LanWash Бизнес на всех устройствах и не сможет войти, пока вы снова не включите доступ.</p>
          <ErrorMessage>{access.error}</ErrorMessage>
        </ConfirmDialog>
      )}
    </div>
  )
}

function ProfileRow({ title, value, muted = false }: { title: string; value: string; muted?: boolean }) {
  return (
    <div className="profile-row">
      <span>{title}</span>
      <p className={muted ? 'muted' : ''}>{value}</p>
    </div>
  )
}

/** Карточка мойки глазами клиента — те же данные, что показывает экран мойки в клиентском приложении. */
function ClientPreview({ wash, services, free }: { wash: Wash; services: Service[]; free: number }) {
  const cover = mediaUrl(wash.coverPath)
  const visible = services.filter((service) => service.enabled)
  const main = visible.filter((service) => !service.extra)
  const extra = visible.filter((service) => service.extra)
  return (
    <div className="client-preview">
      {!wash.published && <Note tone="warning" icon={<Warning size={20} />}>Мойка не опубликована: клиенты не видят её на карте. Публикацией управляет администратор платформы.</Note>}
      {main.length === 0 && <Note tone="error" icon={<Info size={20} />}>Нет основной услуги — на эту мойку нельзя записаться.</Note>}
      <div className="preview-phone" aria-label="Превью карточки мойки">
        <div className="preview-cover" style={cover ? { backgroundImage: `url("${cover}")` } : undefined}>
          {!cover && <img src="/logo-white.png" alt="" width="512" height="512" />}
        </div>
        <div className="preview-body">
          <div className="preview-title">
            <WashLogo wash={wash} size={48} />
            <span><strong>{wash.name}</strong><small><MapPin size={13} />{wash.address}</small></span>
          </div>
          <div className="preview-tiles">
            <span><LocalCarWash size={16} /><b>{free} из {wash.posts}</b><small>Свободно сейчас</small></span>
            <span><Clock size={16} /><b>{wash.hours}</b><small>{wash.open ? 'Открыто' : 'Закрыто'}</small></span>
            <span><Star size={16} /><b>{wash.reviewCount ? wash.rating.toFixed(1) : '—'}</b><small>{wash.reviewCount ? `${wash.reviewCount} ${plural(wash.reviewCount, 'отзыв', 'отзыва', 'отзывов')}` : 'Нет отзывов'}</small></span>
          </div>
          {wash.description && <p className="preview-description">{wash.description}</p>}
          <PreviewServices title="Основные услуги" services={main} />
          <PreviewServices title="Дополнительно" services={extra} extra />
        </div>
      </div>
    </div>
  )
}

function PreviewServices({ title, services, extra = false }: { title: string; services: Service[]; extra?: boolean }) {
  if (!services.length) return null
  return (
    <div className="preview-services">
      <h3>{title}</h3>
      {services.map((service) => (
        <div key={service.id}>
          <span><strong>{service.name}</strong><small>{duration(service.durationMinutes)}{service.description ? ` · ${service.description}` : ''}</small></span>
          <b>{extra ? '+' : ''}{money(service.price)}</b>
        </div>
      ))}
    </div>
  )
}
