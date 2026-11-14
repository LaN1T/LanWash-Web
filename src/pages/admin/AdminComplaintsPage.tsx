import '../../styles/admin.css'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api/client'
import { useSession } from '../../auth/AuthContext'
import { useAction } from '../../hooks/useAction'
import { relativeDayTime } from '../../domain/time'
import { Button, ConfirmDialog, EmptyState, ErrorMessage, StatusPill, useToast } from '../../components/ui'
import Check from '../../components/icons/Check'
import Flag from '../../components/icons/Flag'
import LocalCarWash from '../../components/icons/LocalCarWash'
import TaskAlt from '../../components/icons/TaskAlt'

export default function AdminComplaintsPage() {
  const { snapshot } = useSession()
  const toast = useToast()
  const resolve = useAction()
  const [showResolved, setShowResolved] = useState(false)
  const [resolveId, setResolveId] = useState<string | null>(null)
  const { open, resolved } = useMemo(() => {
    const sorted = [...snapshot.complaints].sort((a, b) => b.createdAt - a.createdAt)
    return { open: sorted.filter((complaint) => !complaint.resolved), resolved: sorted.filter((complaint) => complaint.resolved) }
  }, [snapshot.complaints])
  const washes = useMemo(() => new Map(snapshot.washes.map((wash) => [wash.id, wash])), [snapshot.washes])
  const list = showResolved ? resolved : open
  const resolving = snapshot.complaints.find((complaint) => complaint.id === resolveId)

  async function confirmResolve() {
    if (!resolving) return
    if (await resolve.run(() => api.resolveComplaint(resolving.id))) {
      setResolveId(null)
      toast('Жалоба отмечена обработанной')
    }
  }

  return (
    <div className="page admin-page">
      <header className="page-header">
        <h1>Жалобы</h1>
        <p>Открытых жалоб: {open.length}</p>
      </header>
      <div className="segmented admin-tabs" role="group" aria-label="Жалобы">
        <button type="button" className={showResolved ? '' : 'active'} aria-pressed={!showResolved} onClick={() => setShowResolved(false)}>Открытые · {open.length}</button>
        <button type="button" className={showResolved ? 'active' : ''} aria-pressed={showResolved} onClick={() => setShowResolved(true)}>Решённые</button>
      </div>
      {list.length === 0 ? (
        showResolved
          ? <EmptyState icon={<TaskAlt size={28} />} title="Жалоб пока нет">Обработанные жалобы появятся здесь.</EmptyState>
          : <EmptyState icon={<TaskAlt size={28} />} title="Жалоб пока нет">Новые жалобы клиентов на мойки появятся здесь.</EmptyState>
      ) : (
        <div className="admin-list">
          {list.map((complaint) => {
            const wash = washes.get(complaint.washId)
            return (
              <article key={complaint.id} className="surface admin-card">
                <div className="admin-card-head">
                  <span className={`admin-tile ${complaint.resolved ? 'success' : 'warning'}`}>{complaint.resolved ? <Check size={24} /> : <Flag size={24} />}</span>
                  <span className="admin-card-title">
                    <strong>{complaint.title}</strong>
                    <small>{relativeDayTime(complaint.createdAt)}</small>
                  </span>
                </div>
                {wash && (
                  <Link className="admin-complaint-wash" to={`/admin/washes?wash=${encodeURIComponent(wash.id)}`}>
                    <LocalCarWash size={18} /><span><strong>{wash.name}</strong><small>{wash.address}</small></span>
                  </Link>
                )}
                <p className="admin-complaint-text">{complaint.description}</p>
                {complaint.resolved
                  ? <StatusPill tone="success"><Check size={14} />Обработана</StatusPill>
                  : (
                    <Button variant="secondary" type="button" className="admin-card-button" disabled={resolve.loading}
                      onClick={() => { resolve.setError(''); setResolveId(complaint.id) }}>
                      Отметить обработанной
                    </Button>
                  )}
              </article>
            )
          })}
        </div>
      )}
      {resolving && !resolving.resolved && (
        <ConfirmDialog title="Отметить жалобу решённой?" confirm="Отметить обработанной" loading={resolve.loading}
          onConfirm={() => void confirmResolve()} onClose={() => setResolveId(null)}>
          <p>«{resolving.title}» перейдёт в решённые. Вернуть жалобу в открытые нельзя.</p>
          <ErrorMessage>{resolve.error}</ErrorMessage>
        </ConfirmDialog>
      )}
    </div>
  )
}
