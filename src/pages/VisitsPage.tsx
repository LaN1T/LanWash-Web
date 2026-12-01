import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { Appointment, AppSnapshot } from '../api/types'
import { NO_SHOW_MINUTES } from '../api/types'
import { useSession } from '../auth/AuthContext'
import { useAction } from '../hooks/useAction'
import { useNow } from '../hooks/useNow'
import { completedVisits, moneyPaid } from '../domain/loyalty'
import type { VisitRecord } from '../domain/loyalty'
import { clockTime, plural, relativeDay, relativeDayTime, untilText } from '../domain/time'
import { money } from '../utils/format'
import { Button, ConfirmDialog, EmptyState, ErrorMessage, SectionHeading, StatusPill, useToast } from '../components/ui'
import CheckCircle from '../components/icons/CheckCircle'
import Clock from '../components/icons/Clock'
import EventAvailable from '../components/icons/EventAvailable'
import History from '../components/icons/History'
import Navigation from '../components/icons/Navigation'
import QrCode from '../components/icons/QrCode'
import Receipt from '../components/icons/Receipt'
import Refresh from '../components/icons/Refresh'
import Timer from '../components/icons/Timer'
import QrDialog from '../components/QrDialog'
import { AppointmentBadge, AppointmentQrDetails, DateBadge, RegistrationPlate } from '../components/client/parts'
import { amountToPay, bonuses, bookedServices, monthTitle, shortDate, shortWashName } from '../components/client/format'
import { useOlderHistory } from '../components/client/history'
import ReviewDialog from '../components/client/ReviewDialog'
import AppointmentDialog, { SubscriptionDialog } from './client/AppointmentDialog'
import '../styles/client.css'

type HistoryEntry = { id: string; washId: string; time: number; appointment?: Appointment; receipt?: VisitRecord }

export default function VisitsPage() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const navigate = useNavigate()
  const toast = useToast()
  const [history, setHistory] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [cancelId, setCancelId] = useState<string | null>(null)
  const [subscriptionId, setSubscriptionId] = useState<string | null>(null)
  const [reviewWashId, setReviewWashId] = useState<string | null>(null)
  const [qr, setQr] = useState<string | null>(null)
  const loadOlder = useCallback((before: number) => api.appointmentsHistory(before), [])
  const older = useOlderHistory(loadOlder)
  const cancel = useAction()

  const mine = useMemo(() => snapshot.appointments.filter((item) => item.userId === currentUser.id), [snapshot, currentUser.id])
  const upcoming = useMemo(() => mine.filter((item) => item.status === 'EXPECTED').sort((a, b) => a.startAt - b.startAt), [mine])
  const loadedPast = useMemo(() => {
    const known = new Set(snapshot.appointments.map((item) => item.id))
    const seen = new Set<string>()
    return older.items.filter((item) => {
      if (item.userId !== currentUser.id || known.has(item.id) || seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
  }, [older.items, snapshot, currentUser.id])
  const records = useMemo(() => {
    const past = [...mine, ...loadedPast].filter((item) => item.status !== 'EXPECTED')
    const receipts = completedVisits(snapshot).filter((visit) => visit.userId === currentUser.id && visit.kind === 'RECEIPT')
    const entries: HistoryEntry[] = [
      ...past.map((item) => ({ id: item.id, washId: item.washId, time: item.completedAt ?? item.startAt, appointment: item })),
      ...receipts.map((visit) => ({ id: visit.sourceId, washId: visit.washId, time: visit.completedAt, receipt: visit })),
    ]
    return entries.sort((a, b) => b.time - a.time)
  }, [mine, loadedPast, snapshot, currentUser.id])
  const months = useMemo(() => {
    const groups: { title: string; entries: HistoryEntry[] }[] = []
    for (const entry of records) {
      const title = monthTitle(entry.time)
      const last = groups[groups.length - 1]
      if (last?.title === title) last.entries.push(entry)
      else groups.push({ title, entries: [entry] })
    }
    return groups
  }, [records])

  const find = (id: string | null) => (id ? snapshot.appointments.find((item) => item.id === id) ?? loadedPast.find((item) => item.id === id) ?? null : null)
  const detail = find(detailId)
  const cancelling = snapshot.appointments.find((item) => item.id === cancelId && item.status === 'EXPECTED') ?? null
  const choosingFor = snapshot.appointments.find((item) => item.id === subscriptionId && item.status === 'EXPECTED') ?? null
  const qrAppointment = qr && qr !== 'personal' ? find(qr) : null
  const washName = (washId: string) => snapshot.washes.find((wash) => wash.id === washId)?.name ?? ''

  function showOlder() {
    const oldest = [...mine, ...older.items].reduce((min, item) => Math.min(min, item.startAt), Number.POSITIVE_INFINITY)
    void older.loadMore(Number.isFinite(oldest) ? oldest : Date.now())
  }

  async function confirmCancel() {
    if (!cancelling) return
    if (await cancel.run(() => api.cancelAppointment(cancelling.id))) {
      toast('Запись отменена — окно свободно для других')
      setCancelId(null)
    }
  }

  function repeat(washId: string) {
    navigate(`/booking/${washId}`)
  }

  return (
    <div className="page visits-page client-screen">
      <header className="page-header with-action">
        <div>
          <h1>Записи</h1>
          <p>{upcoming.length === 0 ? 'Предстоящих записей нет' : `Впереди ${upcoming.length} ${plural(upcoming.length, 'запись', 'записи', 'записей')}`}</p>
        </div>
        <button type="button" className="icon-button brand" onClick={() => setQr('personal')} aria-label="Личный QR для кассы"><QrCode size={22} /></button>
      </header>

      <div className="segmented visits-tabs" role="tablist" aria-label="Записи">
        <button type="button" role="tab" aria-selected={!history} className={!history ? 'active' : ''} onClick={() => setHistory(false)}>
          Активные{upcoming.length > 0 ? ` · ${upcoming.length}` : ''}
        </button>
        <button type="button" role="tab" aria-selected={history} className={history ? 'active' : ''} onClick={() => setHistory(true)}>История</button>
      </div>

      {!history ? (
        <div className="visits-list">
          {upcoming.length === 0 && (
            <div className="visits-empty">
              <EmptyState icon={<EventAvailable size={28} />} title="Пока нет записей">Выберите мойку на карте и удобное время.</EmptyState>
              <Button onClick={() => navigate('/washes')}>Найти мойку</Button>
            </div>
          )}
          {upcoming[0] && (
            <NextVisitHero snapshot={snapshot} appointment={upcoming[0]} now={now} onDetails={() => setDetailId(upcoming[0].id)}
              onQr={() => setQr(upcoming[0].id)} onCancel={() => setCancelId(upcoming[0].id)} />
          )}
          {upcoming.length > 1 && (
            <section className="section-block">
              <SectionHeading title="Дальше" />
              <div className="surface group-list">
                {upcoming.slice(1).map((item) => (
                  <button type="button" key={item.id} className="visit-row" onClick={() => setDetailId(item.id)}>
                    <DateBadge time={item.startAt} />
                    <span className="visit-row-body">
                      <strong>{relativeDayTime(item.startAt, now)}</strong>
                      <small>{[washName(item.washId), item.carTitle].filter(Boolean).join(' · ')}</small>
                      <span className="visit-row-meta"><AppointmentBadge appointment={item} />
                        <b>{item.subscriptionId ? 'Абонемент' : money(amountToPay(snapshot, item, now))}</b></span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="visits-list">
          {records.length === 0 && (
            <EmptyState icon={<History size={28} />} title="История визитов появится здесь">Завершённые визиты и визиты по чекам появятся здесь.</EmptyState>
          )}
          {months.map((month) => (
            <section className="section-block" key={month.title}>
              <SectionHeading title={month.title} />
              <div className="surface group-list">
                {month.entries.map((entry) => (
                  <HistoryRow key={entry.id} snapshot={snapshot} entry={entry} onOpen={() => entry.appointment && setDetailId(entry.appointment.id)}
                    onRepeat={() => repeat(entry.washId)} />
                ))}
              </div>
            </section>
          ))}
          {!older.exhausted && (
            <div className="older-history">
              <ErrorMessage>{older.error}</ErrorMessage>
              <Button variant="secondary" loading={older.loading} onClick={showOlder}><History size={19} />Показать раньше</Button>
            </div>
          )}
          <button type="button" className="receipt-cta" onClick={() => navigate('/wallet', { state: { receipt: true } })}>
            <Receipt size={24} />
            <span><strong>Бонусы за визит не пришли?</strong><small>Отправьте чек — сотрудник проверит и начислит</small></span>
          </button>
        </div>
      )}

      {detail && (
        <AppointmentDialog snapshot={snapshot} userId={currentUser.id} appointment={detail} now={now} onClose={() => setDetailId(null)}
          onQr={() => { setDetailId(null); setQr(detail.id) }}
          onCancel={() => { setDetailId(null); setCancelId(detail.id) }}
          onChooseSubscription={() => { setDetailId(null); setSubscriptionId(detail.id) }}
          onRepeat={() => { setDetailId(null); repeat(detail.washId) }}
          onRate={detail.status === 'COMPLETED' ? () => { setDetailId(null); setReviewWashId(detail.washId) } : undefined} />
      )}
      {choosingFor && <SubscriptionDialog snapshot={snapshot} userId={currentUser.id} appointment={choosingFor} now={now} onClose={() => setSubscriptionId(null)} />}
      {cancelling && (
        <ConfirmDialog className="client-screen" title={`Отменить запись — ${relativeDayTime(cancelling.startAt, now)}?`} confirm="Отменить запись" danger loading={cancel.loading}
          onConfirm={() => void confirmCancel()} onClose={() => { setCancelId(null); cancel.setError('') }}>
          <p>Окно станет доступно другим клиентам. Вы сможете записаться снова.</p>
          {cancelling.bonusSpend > 0 && !cancelling.subscriptionId && <p>{bonuses(cancelling.bonusSpend)} вернутся в кошелёк.</p>}
          {cancelling.subscriptionId && <p>Мойка абонемента снова будет доступна.</p>}
          <ErrorMessage>{cancel.error}</ErrorMessage>
        </ConfirmDialog>
      )}
      {reviewWashId && <ReviewDialog washId={reviewWashId} washName={washName(reviewWashId)} userId={currentUser.id} onClose={() => setReviewWashId(null)} />}
      {qr === 'personal' && <QrDialog name={currentUser.name} onClose={() => setQr(null)} />}
      {qrAppointment && (
        <QrDialog name={washName(qrAppointment.washId) || 'LanWash'} payload={`lanwash:booking:${qrAppointment.id}`}
          details={<AppointmentQrDetails snapshot={snapshot} appointment={qrAppointment} now={now} />} onClose={() => setQr(null)} />
      )}
    </div>
  )
}

function NextVisitHero({ snapshot, appointment, now, onDetails, onQr, onCancel }: {
  snapshot: AppSnapshot
  appointment: Appointment
  now: number
  onDetails: () => void
  onQr: () => void
  onCancel: () => void
}) {
  const wash = snapshot.washes.find((item) => item.id === appointment.washId)
  const services = bookedServices(snapshot, appointment).map((item) => item.name).join(' + ')
  const late = appointment.arrivedAt == null && now >= appointment.startAt
  return (
    <div className="visit-hero-wrap">
      <section className="visit-hero">
        <img src="/logo-white.png" alt="" width="512" height="512" />
        <button type="button" className="visit-hero-open" onClick={onDetails}>
          <span className="hero-chips">
            <span className="hero-chip"><Clock size={15} />{relativeDay(appointment.startAt, now)} · {untilText(appointment.startAt, now)}</span>
            {appointment.arrivedAt != null && <span className="hero-chip"><CheckCircle size={15} />В боксе с {clockTime(appointment.arrivedAt)}</span>}
            {late && <span className="hero-chip warning"><Timer size={15} />Без отметки заезда отменится в {clockTime(appointment.startAt + NO_SHOW_MINUTES * 60_000)}</span>}
          </span>
          <strong className="visit-hero-time">{clockTime(appointment.startAt)}</strong>
          <span className="visit-hero-wash">{wash?.name}</span>
          <span className="visit-hero-services">{[services, appointment.post > 0 ? `Пост ${appointment.post}` : ''].filter(Boolean).join(' · ')}</span>
        </button>
        <div className="visit-hero-meta">
          {appointment.carPlate && <RegistrationPlate plate={appointment.carPlate} region={appointment.carRegion} />}
          <span><strong>{appointment.subscriptionId ? 'По абонементу' : money(amountToPay(snapshot, appointment, now))}</strong><small>на месте</small></span>
        </div>
        <div className="visit-hero-actions">
          <Button variant="outline" onClick={onQr}><QrCode size={19} />QR для кассы</Button>
          {wash && <a className="button button-outline" href={`https://yandex.ru/maps/?rtext=~${wash.latitude},${wash.longitude}`} target="_blank" rel="noopener noreferrer">
            <Navigation size={19} />Маршрут</a>}
        </div>
      </section>
      <div className="visit-hero-links">
        <button type="button" className="text-action" onClick={onDetails}>Детали и оплата</button>
        <button type="button" className="text-action danger-text" onClick={onCancel}>Отменить запись</button>
      </div>
    </div>
  )
}

function HistoryRow({ snapshot, entry, onOpen, onRepeat }: { snapshot: AppSnapshot; entry: HistoryEntry; onOpen: () => void; onRepeat: () => void }) {
  const wash = snapshot.washes.find((item) => item.id === entry.washId)
  const { appointment, receipt } = entry
  const title = receipt ? 'Визит подтверждён по чеку'
    : appointment ? bookedServices(snapshot, appointment).map((item) => item.name).join(' + ') || wash?.name || 'Визит' : ''
  const paid = receipt?.moneyPaid ?? (appointment ? moneyPaid(appointment) : 0)
  const earned = receipt?.cashback ?? appointment?.cashback ?? 0
  const subtitle = [shortDate(entry.time), wash ? shortWashName(wash.name) : '', appointment?.walkIn ? 'Без записи' : ''].filter(Boolean).join(' · ')
  const body = (
    <>
      <DateBadge time={entry.time} />
      <span className="visit-row-body">
        <strong>{title}</strong>
        <small>{subtitle}</small>
        <span className="visit-row-meta">
          {appointment ? <AppointmentBadge appointment={appointment} /> : <StatusPill tone="brand"><Receipt size={14} />По чеку</StatusPill>}
          {appointment?.status !== 'CANCELLED' && (
            <span className="visit-row-amount"><b>{appointment?.subscriptionId ? 'Абонемент' : money(paid)}</b>{earned > 0 && <small>+{bonuses(earned)}</small>}</span>
          )}
        </span>
      </span>
    </>
  )
  return (
    <div className="visit-history-row">
      {appointment ? <button type="button" className="visit-row" onClick={onOpen}>{body}</button> : <div className="visit-row">{body}</div>}
      {wash?.published && <button type="button" className="icon-button subtle brand" onClick={onRepeat} aria-label="Повторить"><Refresh size={20} /></button>}
    </div>
  )
}
