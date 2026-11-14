import '../../styles/admin.css'
import { useCallback, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../../api/client'
import type { AppSnapshot, OwnerCredentials, WashApplication } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import { useAction } from '../../hooks/useAction'
import { dayMonthTime } from '../../domain/time'
import { duration, formatPhone, money } from '../../utils/format'
import { Button, ConfirmDialog, EmptyState, ErrorMessage, SectionHeading, StatusPill, useToast } from '../../components/ui'
import ArrowLeft from '../../components/icons/ArrowLeft'
import Check from '../../components/icons/Check'
import Inventory from '../../components/icons/Inventory'
import Key from '../../components/icons/Key'
import LocalCarWash from '../../components/icons/LocalCarWash'
import Pencil from '../../components/icons/Pencil'
import Phone from '../../components/icons/Phone'
import Storefront from '../../components/icons/Storefront'
import UserRound from '../../components/icons/UserRound'
import X from '../../components/icons/X'
import PointPicker, { pointText } from './PointPicker'
import type { Point } from './PointPicker'
import { EditApplicationDialog, RejectDialog } from './ApplicationDialogs'
import { ApplicationStatusPill, CredentialCard, MediaImage, Note, PhotoViewer } from './parts'
import type { Photo } from './parts'
import { issuedCredentials, rememberCredentials } from './ownerCredentials'

export default function AdminApplicationPage() {
  const { applicationId = '' } = useParams()
  const { snapshot, currentUser } = useSession()
  const application = snapshot.washApplications.find((item) => item.id === applicationId)
  if (!application) {
    return (
      <div className="page admin-page">
        <Link className="back-link" to="/admin/applications"><ArrowLeft size={20} />Заявки</Link>
        <EmptyState icon={<Inventory size={28} />} title="Заявка не найдена">Её нет среди заявок на подключение. Вернитесь к списку и откройте заявку заново.</EmptyState>
      </div>
    )
  }
  return <ApplicationDetails key={application.id} application={application} snapshot={snapshot} adminId={currentUser.id} />
}

type OpenDialog = 'edit' | 'reject' | 'approve' | 'reset' | null

/** Без длительности в заявке сервер при одобрении ставит основной услуге 40 минут, дополнительной — 15. */
const effectiveDuration = (minutes: number, extra: boolean) => minutes || (extra ? 15 : 40)

function ApplicationDetails({ application, snapshot, adminId }: { application: WashApplication; snapshot: AppSnapshot; adminId: string }) {
  const toast = useToast()
  const approve = useAction()
  const reset = useAction()
  const [dialog, setDialog] = useState<OpenDialog>(null)
  const [point, setPoint] = useState<Point | null>(() => (application.latitude !== null && application.longitude !== null
    ? { latitude: application.latitude, longitude: application.longitude } : null))
  const [viewing, setViewing] = useState<number | null>(null)
  const [credentials, setCredentials] = useState<OwnerCredentials | null>(() => issuedCredentials(adminId, application.id))
  const pending = application.status === 'PENDING'
  const busy = approve.loading || reset.loading
  const existingOwner = application.existingOwnerId !== null
  const noMainService = application.services.length > 0 && application.services.every((service) => service.extra)

  // Логотип, шапка и фото заявки листаются в одном просмотре.
  const photos = useMemo(() => {
    const list: Photo[] = []
    if (application.logoPath) list.push({ path: application.logoPath, title: 'Логотип' })
    if (application.coverPath) list.push({ path: application.coverPath, title: 'Шапка' })
    application.photoPaths.forEach((path, index) => list.push({ path, title: `Фото ${index + 1}` }))
    return list
  }, [application.logoPath, application.coverPath, application.photoPaths])
  const coverIndex = application.logoPath ? 1 : 0
  const firstPhotoIndex = (application.logoPath ? 1 : 0) + (application.coverPath ? 1 : 0)
  const closeViewer = useCallback(() => setViewing(null), [])

  const pins = useMemo(() => snapshot.washes.filter((wash) => wash.published).map((wash) => ({
    id: wash.id, latitude: wash.latitude, longitude: wash.longitude, title: `${wash.name}, ${wash.address}`, logoPath: wash.logoPath,
  })), [snapshot.washes])

  async function confirmApprove() {
    if (!point) return
    const decision = { approve: true, latitude: point.latitude, longitude: point.longitude }
    if (await approve.run(() => api.decideWashApplication(application.id, decision))) {
      setDialog(null)
      toast('Заявка одобрена, мойка опубликована')
    }
  }

  async function confirmReset() {
    const result: { value: OwnerCredentials | null } = { value: null }
    const done = await reset.run(async () => { result.value = await api.resetOwnerPassword(application.id) })
    if (done && result.value) {
      rememberCredentials(adminId, application.id, result.value)
      setCredentials(result.value)
      setDialog(null)
    }
  }

  return (
    <div className="page admin-page">
      <Link className="back-link" to={pending ? '/admin/applications' : '/admin/applications?tab=decided'}><ArrowLeft size={20} />Заявки</Link>
      <header className="admin-application-header">
        {application.coverPath && (
          <button type="button" className="admin-cover" onClick={() => setViewing(coverIndex)} aria-label="Открыть шапку мойки">
            <MediaImage path={application.coverPath} />
          </button>
        )}
        <div className="admin-application-title">
          {application.logoPath
            ? <button type="button" className="admin-logo-button" onClick={() => setViewing(0)} aria-label="Открыть логотип"><MediaImage path={application.logoPath} className="admin-logo large" /></button>
            : <span className="admin-tile large"><Storefront size={28} /></span>}
          <div>
            <h1>{application.washName}</h1>
            <p>{application.address}</p>
          </div>
        </div>
        <div className="admin-pills">
          <ApplicationStatusPill status={application.status} />
          {application.createdAt > 0 && <StatusPill>Подана {dayMonthTime(application.createdAt)}</StatusPill>}
        </div>
      </header>

      <div className="admin-detail-grid">
        <div className="admin-detail-main">
          <section className="section-block">
            <SectionHeading title="Данные заявки" action={pending && (
              <button type="button" className="text-action admin-inline-action" onClick={() => setDialog('edit')} disabled={busy}><Pencil size={18} />Исправить заявку</button>
            )} />
            <div className="surface admin-rows">
              <div className="admin-row">
                <span className="admin-row-icon"><UserRound size={20} /></span>
                <span><strong>{application.contactName || 'Действующий владелец'}</strong><small>{existingOwner ? 'Действующий владелец' : 'Контактное лицо'}</small></span>
              </div>
              {application.phone && (
                <a className="admin-row" href={`tel:${application.phone}`}>
                  <span className="admin-row-icon"><Phone size={20} /></span>
                  <span><strong>{formatPhone(application.phone)}</strong><small>{existingOwner ? 'Телефон' : 'Телефон — логин владельца'}</small></span>
                </a>
              )}
              <div className="admin-row">
                <span className="admin-row-icon"><LocalCarWash size={20} /></span>
                <span><strong>Постов: {application.posts}</strong><small>Количество постов</small></span>
              </div>
              {application.description && (
                <div className="admin-row top">
                  <span className="admin-row-icon"><Storefront size={20} /></span>
                  <span><strong>Описание</strong><small className="admin-multiline">{application.description}</small></span>
                </div>
              )}
            </div>
            {existingOwner && pending && <Note>Заявка от действующего владельца: мойка добавится в его сеть.</Note>}
          </section>

          <section className="section-block">
            <SectionHeading title={`Услуги · ${application.services.length}`} />
            <div className="surface admin-rows">
              {application.services.map((service, index) => (
                <div className="admin-service" key={`${index}-${service.name}`}>
                  <span>
                    <strong>{service.name}{service.extra && <StatusPill>Доп.</StatusPill>}</strong>
                    {service.description && <small>{service.description}</small>}
                  </span>
                  <b>{money(service.price)}<small>{duration(effectiveDuration(service.durationMinutes, service.extra))}</small></b>
                </div>
              ))}
            </div>
            {noMainService && <Note tone="warning">Нет основной услуги — на эту мойку нельзя будет записаться.</Note>}
          </section>

          {(application.photoPaths.length > 0 || pending) && (
            <section className="section-block">
              <SectionHeading title="Фото для проверки" />
              {application.photoPaths.length > 0 ? (
                <div className="admin-photos">
                  {application.photoPaths.map((path, index) => (
                    <button type="button" key={path} onClick={() => setViewing(firstPhotoIndex + index)} aria-label={`Открыть фото ${index + 1}`}>
                      <MediaImage path={path} />
                    </button>
                  ))}
                </div>
              ) : <Note tone="warning">Владелец не приложил фото для проверки.</Note>}
            </section>
          )}
        </div>

        <aside className="admin-detail-side">
          {pending && (
            <section className="surface admin-panel">
              <div>
                <h2>Точка на карте</h2>
                <p className="admin-panel-text">{application.address}</p>
              </div>
              <PointPicker point={point} onChange={setPoint} pins={pins} disabled={busy} />
              <div className="admin-decision">
                <Button variant="danger" type="button" onClick={() => setDialog('reject')} disabled={busy}><X size={19} />Отклонить</Button>
                <Button type="button" onClick={() => { approve.setError(''); setDialog('approve') }} disabled={!point || busy}><Check size={19} />Одобрить</Button>
              </div>
              {!point && <p className="admin-field-hint">Чтобы одобрить заявку, поставьте точку мойки на карте или введите координаты.</p>}
            </section>
          )}
          {application.status === 'APPROVED' && (
            <section className="surface admin-panel">
              <h2>Мойка подключена</h2>
              {application.latitude !== null && application.longitude !== null && (
                <p className="admin-panel-text">Точка: {pointText({ latitude: application.latitude, longitude: application.longitude })}</p>
              )}
              {application.washId && (
                <Link className="button button-secondary admin-panel-button" to={`/admin/washes?wash=${encodeURIComponent(application.washId)}`}>
                  <LocalCarWash size={19} />Открыть в разделе «Мойки»
                </Link>
              )}
              {existingOwner ? <Note>Мойка добавлена в сеть действующего владельца.</Note> : credentials ? (
                <>
                  <CredentialCard credentials={credentials} />
                  <Note tone="warning">Передайте пароль владельцу. Он показан один раз и больше не появится.</Note>
                </>
              ) : application.washId && (
                <>
                  <Note>{application.credentialsReady
                    ? 'Заявитель ещё может один раз получить временный пароль в своей заявке — в течение 7 дней после одобрения.'
                    : 'Пароль владельца уже получен или срок его получения истёк. Если владелец потерял пароль, выдайте новый.'}</Note>
                  <Button variant="secondary" type="button" className="admin-panel-button" onClick={() => { reset.setError(''); setDialog('reset') }} disabled={busy}>
                    <Key size={19} />Новый пароль владельцу
                  </Button>
                </>
              )}
            </section>
          )}
          {application.status === 'REJECTED' && (
            <section className="surface admin-panel">
              <h2>Заявка отклонена</h2>
              {application.rejectionReason && <Note tone="error">Причина: {application.rejectionReason}</Note>}
            </section>
          )}
        </aside>
      </div>

      {viewing !== null && <PhotoViewer photos={photos} index={viewing} onIndex={setViewing} onClose={closeViewer} />}
      {pending && dialog === 'edit' && <EditApplicationDialog application={application} onClose={() => setDialog(null)} />}
      {pending && dialog === 'reject' && (
        <RejectDialog application={application} onClose={() => setDialog(null)} onRejected={() => { setDialog(null); toast('Заявка отклонена') }} />
      )}
      {pending && dialog === 'approve' && point && (
        <ConfirmDialog title="Одобрить заявку?" confirm="Одобрить и опубликовать" loading={approve.loading} onConfirm={confirmApprove} onClose={() => setDialog(null)}>
          <p>Мойка «{application.washName}» сразу появится на карте у клиентов — с услугами из заявки, в точке {pointText(point)}.</p>
          {existingOwner
            ? <p>Мойка добавится в сеть действующего владельца.</p>
            : <p>Будет создан аккаунт владельца с логином <span className="admin-nowrap">{formatPhone(application.phone)}</span>. Временный пароль заявитель один раз получит в своей заявке в течение 7 дней.</p>}
          {noMainService && <Note tone="warning">Нет основной услуги — на эту мойку нельзя будет записаться.</Note>}
          <p>Отменить одобрение нельзя. Убрать мойку с карты можно в разделе «Мойки».</p>
          <ErrorMessage>{approve.error}</ErrorMessage>
        </ConfirmDialog>
      )}
      {dialog === 'reset' && (
        <ConfirmDialog title="Выдать новый временный пароль?" confirm="Новый пароль владельцу" danger loading={reset.loading} onConfirm={confirmReset} onClose={() => setDialog(null)}>
          <p>Прежний пароль владельца перестанет работать, вход на его устройствах закроется. Новый пароль покажется один раз — передайте его владельцу.</p>
          {application.credentialsReady && <p>Пароль, который заявитель ещё не забрал из заявки, тоже перестанет действовать.</p>}
          <ErrorMessage>{reset.error}</ErrorMessage>
        </ConfirmDialog>
      )}
    </div>
  )
}
