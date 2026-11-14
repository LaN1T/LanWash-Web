import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, ApiError } from '../../api/client'
import { applicationStatusTitle } from '../../api/types'
import type { ApplicationStatus, OwnerCredentials, WashApplication } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import ArrowLeft from '../../components/icons/ArrowLeft'
import Info from '../../components/icons/Info'
import Key from '../../components/icons/Key'
import Plus from '../../components/icons/Plus'
import Refresh from '../../components/icons/Refresh'
import Storefront from '../../components/icons/Storefront'
import Warning from '../../components/icons/Warning'
import { Button, ConfirmDialog, EmptyState, ErrorMessage, PageLoading, StatusPill } from '../../components/ui'
import { fullDate } from '../../domain/time'
import { forgetClaimToken, readSavedApplications } from '../../utils/applications'
import CredentialCard from './CredentialCard'
import { Note } from './form'
import GuestFrame from './GuestFrame'
import { useLeaveWarning } from './leave'
import '../../styles/business.css'

// «Мои заявки», как BusinessApplyScreen в Android и анкета на lanwash.ru. Статус заявок, поданных из этого браузера,
// сервер отдаёт по их id. Временный пароль нового владельца выдаётся один раз по claimToken: токен лежит рядом с id
// до выдачи пароля, сам пароль живёт только в памяти этой страницы. У вошедшего владельца заявки сети есть и в снимке.

const statusTone: Record<ApplicationStatus, 'warning' | 'success' | 'error'> = { PENDING: 'warning', APPROVED: 'success', REJECTED: 'error' }

// Сервер отдаёт статус не больше чем 20 заявок за запрос — берём последние поданные.
const LOOKUP_LIMIT = 20

// Тот же адрес поддержки, что в анкете на lanwash.ru.
const SUPPORT_EMAIL = 'support@lanwash.ru'

export default function ApplicationsPage() {
  const { currentUser, snapshot } = useAuth()
  const owner = currentUser?.role === 'OWNER' ? currentUser : null
  const ownerId = owner ? owner.ownerId ?? owner.id : null
  const navigate = useNavigate()
  const [saved, setSaved] = useState(readSavedApplications)
  const [remote, setRemote] = useState<WashApplication[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [credentials, setCredentials] = useState<Record<string, OwnerCredentials>>({})
  const [claiming, setClaiming] = useState<string | null>(null)
  const [claimErrors, setClaimErrors] = useState<Record<string, string>>({})
  const [leaveTo, setLeaveTo] = useState<string | null>(null)
  const passwordShown = Object.keys(credentials).length > 0
  useLeaveWarning(passwordShown)

  const load = useCallback(async () => {
    const ids = readSavedApplications().map((item) => item.id).slice(-LOOKUP_LIMIT)
    if (!ids.length) {
      setRemote([])
      return
    }
    try {
      const list = await api.washApplications(ids)
      // Отклонена, пароль уже выдан или срок истёк — ключ больше не нужен.
      for (const item of list) {
        if (item.status === 'REJECTED' || (item.status === 'APPROVED' && !item.credentialsReady)) forgetClaimToken(item.id)
      }
      setSaved(readSavedApplications())
      setRemote(list)
      setLoadError('')
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : 'Не удалось загрузить заявки')
    }
  }, [])

  useEffect(() => {
    void load()
    const onVisible = () => { if (document.visibilityState === 'visible') void load() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load])

  const applications = useMemo(() => {
    const own = ownerId ? (snapshot?.washApplications ?? []).filter((item) => item.existingOwnerId === ownerId) : []
    const extra = (remote ?? []).filter((item) => !own.some((known) => known.id === item.id))
    return [...own, ...extra].sort((a, b) => b.createdAt - a.createdAt)
  }, [ownerId, snapshot, remote])

  async function claim(id: string) {
    const claimToken = readSavedApplications().find((item) => item.id === id)?.claimToken
    if (!claimToken || claiming) return
    setClaiming(id)
    setClaimErrors((errors) => ({ ...errors, [id]: '' }))
    try {
      const issued = await api.claimOwnerCredentials(id, claimToken)
      forgetClaimToken(id)
      setCredentials((all) => ({ ...all, [id]: issued }))
    } catch (cause) {
      // 410: пароль уже получен, ключ неверный или срок истёк — повтор не поможет, ключ забываем.
      if (cause instanceof ApiError && cause.status === 410) forgetClaimToken(id)
      setClaimErrors((errors) => ({ ...errors, [id]: cause instanceof Error ? cause.message : 'Не удалось получить пароль' }))
    } finally {
      setSaved(readSavedApplications())
      setClaiming(null)
    }
  }

  function go(to: string) {
    if (passwordShown) setLeaveTo(to)
    else navigate(to)
  }

  const applyPath = owner ? '/owner/apply' : '/business/apply'
  const back = owner ? { to: '/owner/washes', label: 'Мойки' } : { to: '/business', label: 'Вход' }
  const loaded = remote !== null || Boolean(owner && applications.length)

  const content = (
    <div className="page applications-page">
      <button type="button" className="back-link text-action" onClick={() => go(back.to)}><ArrowLeft size={20} />{back.label}</button>
      <header className="page-header page-header-row">
        <span>
          <h1>Мои заявки</h1>
          <p>{owner ? 'Новые мойки вашей сети и их статус' : 'Поданы из этого браузера'}</p>
        </span>
        <button type="button" className="icon-button" onClick={() => void load()} aria-label="Обновить статус"><Refresh size={21} /></button>
      </header>
      <ErrorMessage>{loadError}</ErrorMessage>
      {!loaded && !loadError && <PageLoading />}
      {loaded && applications.length === 0 && (
        <EmptyState icon={<Storefront size={28} />} title="Заявок пока нет">
          {owner ? 'Добавьте мойку — после проверки она появится в вашей сети.' : 'Заполните анкету — после проверки мойка появится на карте LanWash.'}
        </EmptyState>
      )}
      <div className="application-list">
        {applications.map((application) => (
          <ApplicationCard key={application.id} application={application}
            hasToken={saved.some((item) => item.id === application.id && Boolean(item.claimToken))}
            credentials={credentials[application.id]} claiming={claiming === application.id} claimError={claimErrors[application.id] ?? ''}
            washPath={owner && application.washId && snapshot?.washes.some((wash) => wash.id === application.washId) ? `/owner/washes/${application.washId}` : null}
            onClaim={() => void claim(application.id)} onLogin={owner ? null : () => go('/business')} />
        ))}
      </div>
      <Button className="applications-add" onClick={() => go(applyPath)}><Plus size={20} />{applications.length ? 'Подключить ещё мойку' : 'Подключить мойку'}</Button>
      {leaveTo && (
        <ConfirmDialog title="Уйти со страницы?" confirm="Уйти" danger onClose={() => setLeaveTo(null)}
          onConfirm={() => { const to = leaveTo; setLeaveTo(null); setCredentials({}); navigate(to) }}>
          <p>Временный пароль больше не покажется — проверьте, что сохранили его.</p>
        </ConfirmDialog>
      )}
    </div>
  )

  return owner ? content : <GuestFrame>{content}</GuestFrame>
}

function ApplicationCard({ application, hasToken, credentials, claiming, claimError, washPath, onClaim, onLogin }: {
  application: WashApplication
  hasToken: boolean
  credentials?: OwnerCredentials
  claiming: boolean
  claimError: string
  washPath: string | null
  onClaim: () => void
  onLogin: (() => void) | null
}) {
  const newOwner = application.existingOwnerId === null
  return (
    <article className="surface application-card">
      <div className="application-head">
        <span className="service-icon brand"><Storefront size={21} /></span>
        <span>
          <strong>{application.washName}</strong>
          <small>{application.address}</small>
        </span>
        <StatusPill tone={statusTone[application.status]}>{applicationStatusTitle[application.status]}</StatusPill>
      </div>
      <small className="application-date">Подана {fullDate(application.createdAt)}</small>
      {application.status === 'PENDING' && <p className="muted">Администратор проверяет адрес, фото и услуги. Решение появится здесь.</p>}
      {application.status === 'REJECTED' && application.rejectionReason.trim() && (
        <Note tone="error" icon={<Info size={20} />}>Причина: {application.rejectionReason}</Note>
      )}
      {application.status === 'APPROVED' && (
        credentials ? (
          <div className="application-credentials">
            <CredentialCard title="Вход владельца" phone={credentials.phone} password={credentials.temporaryPassword} />
            <Note tone="warning" icon={<Warning size={20} />}>Пароль показан один раз и больше не появится. Сохраните его или сразу войдите и смените пароль в профиле.</Note>
            {onLogin && <Button variant="secondary" onClick={onLogin}>Войти в LanWash Бизнес</Button>}
          </div>
        ) : application.credentialsReady && hasToken ? (
          <div className="application-credentials">
            <p className="muted">Мойка подключена. Получите логин и временный пароль владельца — сервер покажет пароль только один раз.</p>
            <ErrorMessage>{claimError}</ErrorMessage>
            <Button onClick={onClaim} loading={claiming}>{!claiming && <Key size={19} />}Получить пароль</Button>
          </div>
        ) : (
          <>
            <ErrorMessage>{claimError}</ErrorMessage>
            {!newOwner ? (
              <p className="muted">Мойка подключена и появилась в вашей сети.{washPath && <> <Link className="text-link" to={washPath}>Открыть мойку</Link></>}</p>
            ) : application.credentialsReady ? (
              <Note tone="neutral" icon={<Info size={20} />}>Временный пароль выдаётся один раз и только в браузере, из которого отправлена заявка. Если доступа к нему нет, напишите в поддержку LanWash на <a className="text-link" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> — администратор выдаст новый.</Note>
            ) : !claimError && (
              <Note tone="neutral" icon={<Info size={20} />}>Пароль уже получен или срок его получения (7 дней) истёк. Если пароль не сохранился, напишите в поддержку LanWash на <a className="text-link" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> — администратор выдаст новый.</Note>
            )}
          </>
        )
      )}
    </article>
  )
}
