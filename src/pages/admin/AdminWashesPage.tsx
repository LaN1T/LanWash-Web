import '../../styles/admin.css'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../../api/client'
import type { Wash } from '../../api/types'
import { useSession } from '../../auth/AuthContext'
import { useAction } from '../../hooks/useAction'
import { formatPhone } from '../../utils/format'
import { Button, ConfirmDialog, EmptyState, ErrorMessage, StatusPill, useToast } from '../../components/ui'
import Clock from '../../components/icons/Clock'
import Flag from '../../components/icons/Flag'
import LocalCarWash from '../../components/icons/LocalCarWash'
import Pencil from '../../components/icons/Pencil'
import Search from '../../components/icons/Search'
import SearchOff from '../../components/icons/SearchOff'
import Star from '../../components/icons/Star'
import X from '../../components/icons/X'
import { MediaImage, PublicationPill, SwitchRow } from './parts'
import WashEditDialog from './WashEditDialog'

type Filter = 'all' | 'published' | 'hidden'

export default function AdminWashesPage() {
  const { snapshot } = useSession()
  const toast = useToast()
  const publish = useAction()
  const [params, setParams] = useSearchParams()
  // Переход из жалобы или заявки: мойка подсвечивается и прокручивается в видимую часть списка.
  const focusId = params.get('wash')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [unpublishId, setUnpublishId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [failedId, setFailedId] = useState<string | null>(null)

  const washes = snapshot.washes
  const publishedCount = washes.filter((wash) => wash.published).length
  const visible = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('ru')
    return washes.filter((wash) => {
      if (filter === 'published' && !wash.published) return false
      if (filter === 'hidden' && wash.published) return false
      return !normalized || `${wash.name} ${wash.address}`.toLocaleLowerCase('ru').includes(normalized)
    })
  }, [washes, query, filter])
  const owners = useMemo(() => new Map(snapshot.users.filter((user) => user.role === 'OWNER').map((user) => [user.id, user])), [snapshot.users])
  const openComplaints = useMemo(() => {
    const counts = new Map<string, number>()
    for (const complaint of snapshot.complaints) if (!complaint.resolved) counts.set(complaint.washId, (counts.get(complaint.washId) ?? 0) + 1)
    return counts
  }, [snapshot.complaints])
  const editing = washes.find((wash) => wash.id === editingId)
  const unpublishing = washes.find((wash) => wash.id === unpublishId)
  const neighbours = useMemo(() => washes.filter((wash) => wash.published && wash.id !== editingId).map((wash) => ({
    id: wash.id, latitude: wash.latitude, longitude: wash.longitude, title: `${wash.name}, ${wash.address}`, logoPath: wash.logoPath,
  })), [washes, editingId])
  const upcoming = unpublishing ? snapshot.appointments.filter((item) => item.washId === unpublishing.id && item.status === 'EXPECTED').length : 0

  useEffect(() => {
    if (!focusId) return
    document.getElementById(`wash-${focusId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, [focusId])

  function clearFocus() {
    if (focusId) setParams({}, { replace: true })
  }

  async function setPublished(wash: Wash, published: boolean) {
    setBusyId(wash.id)
    setFailedId(null)
    const done = await publish.run(() => api.setWashPublished(wash.id, published))
    setBusyId(null)
    if (done) {
      setUnpublishId(null)
      toast(published ? 'Мойка опубликована' : 'Мойка снята с карты')
    } else if (published) {
      setFailedId(wash.id)
    }
  }

  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: `Все · ${washes.length}` },
    { id: 'published', label: `На карте · ${publishedCount}` },
    { id: 'hidden', label: `Скрытые · ${washes.length - publishedCount}` },
  ]

  return (
    <div className="page admin-page">
      <header className="page-header">
        <h1>Мойки платформы</h1>
        <p>Опубликованные мойки отображаются на карте клиента.</p>
      </header>
      <div className="admin-toolbar">
        <label className="admin-search">
          <Search size={20} />
          <input value={query} onChange={(event) => { setQuery(event.target.value); clearFocus() }} placeholder="Название или адрес" aria-label="Поиск мойки" />
          {query && <button type="button" className="icon-button subtle" onClick={() => setQuery('')} aria-label="Очистить поиск"><X size={18} /></button>}
        </label>
        <div className="segmented admin-tabs" role="group" aria-label="Публикация">
          {filters.map((item) => (
            <button type="button" key={item.id} className={filter === item.id ? 'active' : ''} aria-pressed={filter === item.id}
              onClick={() => { setFilter(item.id); clearFocus() }}>{item.label}</button>
          ))}
        </div>
      </div>

      {washes.length === 0 ? (
        <EmptyState icon={<LocalCarWash size={28} />} title="Моек пока нет">Мойки появятся здесь после одобрения заявок.</EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState icon={<SearchOff size={28} />} title="Ничего не найдено">Попробуйте изменить запрос или фильтр.</EmptyState>
      ) : (
        <div className="admin-list">
          {visible.map((wash) => {
            const complaints = openComplaints.get(wash.id) ?? 0
            const owner = owners.get(wash.ownerId)
            return (
              <article id={`wash-${wash.id}`} key={wash.id} className={`surface admin-card ${wash.id === focusId ? 'admin-focus' : ''}`}>
                <div className="admin-card-head">
                  {wash.logoPath ? <MediaImage path={wash.logoPath} className="admin-logo" /> : <span className={`admin-tile ${wash.published ? 'brand' : ''}`}><LocalCarWash size={24} /></span>}
                  <span className="admin-card-title">
                    <strong>{wash.name}</strong>
                    <small>{wash.address}</small>
                  </span>
                </div>
                <div className="admin-pills">
                  <PublicationPill published={wash.published} />
                  <StatusPill>Постов: {wash.posts}</StatusPill>
                  <StatusPill><Clock size={14} />{wash.hours}</StatusPill>
                  {wash.reviewCount > 0 && <StatusPill><Star size={14} fill="currentColor" />{wash.rating.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</StatusPill>}
                  {complaints > 0 && <StatusPill tone="warning"><Flag size={14} />Жалоб: {complaints}</StatusPill>}
                </div>
                {owner && (
                  <p className="admin-card-owner">
                    Владелец: {owner.name}, <a className="text-link" href={`tel:${owner.phone}`}>{formatPhone(owner.phone)}</a>
                  </p>
                )}
                <div className="admin-switch-box">
                  <SwitchRow label="Видна клиентам на карте" checked={wash.published} disabled={publish.loading} loading={busyId === wash.id}
                    onChange={(checked) => {
                      if (checked) void setPublished(wash, true)
                      else { publish.setError(''); setUnpublishId(wash.id) }
                    }} />
                </div>
                {failedId === wash.id && publish.error && <ErrorMessage>{publish.error}</ErrorMessage>}
                <Button variant="secondary" type="button" className="admin-card-button" onClick={() => setEditingId(wash.id)} disabled={publish.loading}>
                  <Pencil size={19} />Изменить данные мойки
                </Button>
              </article>
            )
          })}
        </div>
      )}

      {editing && <WashEditDialog wash={editing} appointments={snapshot.appointments} pins={neighbours} onClose={() => setEditingId(null)} />}
      {unpublishing && (
        <ConfirmDialog title={`Снять «${unpublishing.name}» с карты?`} confirm="Снять с карты" danger loading={publish.loading}
          onConfirm={() => void setPublished(unpublishing, false)} onClose={() => setUnpublishId(null)}>
          <p>Мойка исчезнет с карты у клиентов. Вернуть публикацию можно в любой момент.</p>
          {upcoming > 0 && <p>Предстоящих записей: {upcoming} — они сохранятся.</p>}
          <ErrorMessage>{publish.error}</ErrorMessage>
        </ConfirmDialog>
      )}
    </div>
  )
}
