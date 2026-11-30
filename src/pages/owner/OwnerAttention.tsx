import { Link } from 'react-router-dom'
import { useSession } from '../../auth/AuthContext'
import CheckCircle from '../../components/icons/CheckCircle'
import ChevronRight from '../../components/icons/ChevronRight'
import Info from '../../components/icons/Info'
import Warning from '../../components/icons/Warning'
import { DAY_MILLIS, plural } from '../../domain/time'
import { useNow } from '../../hooks/useNow'
import { ownerIdOf, ownerWashes } from './OwnerCommon'

type AttentionItem = { id: string; title: string; detail: string; to: string; urgent: boolean }

export default function OwnerAttention() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const ownerId = ownerIdOf(currentUser)
  const washes = ownerWashes(snapshot, ownerId)
  const items: AttentionItem[] = []

  if (washes.length === 0) {
    items.push({ id: 'first-wash', title: 'Добавьте первую мойку', detail: 'После модерации она появится на карте клиентов.', to: '/owner/apply', urgent: false })
  }
  for (const wash of washes) {
    const services = snapshot.services.filter((service) => service.washId === wash.id)
    const employees = snapshot.employees.filter((employee) => employee.washId === wash.id && employee.active)
    if (!wash.published) items.push({ id: `published-${wash.id}`, title: `«${wash.name}» не опубликована`, detail: 'Проверьте статус модерации — клиенты пока не видят мойку.', to: `/owner/washes/${wash.id}`, urgent: true })
    if (!services.some((service) => !service.extra && service.enabled)) items.push({ id: `service-${wash.id}`, title: `Добавьте основную услугу в «${wash.name}»`, detail: 'Без неё клиенты не смогут записаться.', to: `/owner/washes/${wash.id}`, urgent: true })
    if (!wash.description || !wash.coverPath) items.push({ id: `profile-${wash.id}`, title: `Заполните карточку «${wash.name}»`, detail: 'Описание и фото помогают клиенту выбрать мойку.', to: `/owner/washes/${wash.id}`, urgent: false })
    if (employees.length === 0) items.push({ id: `employee-${wash.id}`, title: `Добавьте сотрудника в «${wash.name}»`, detail: 'Сотрудник сможет принимать визиты и заявки по чекам.', to: `/owner/washes/${wash.id}#employees`, urgent: false })
  }

  const pendingReceipts = snapshot.receiptClaims.filter((claim) => claim.approved === null && washes.some((wash) => wash.id === claim.washId))
  if (pendingReceipts.length > 0) {
    items.push({ id: 'receipts', title: `${pendingReceipts.length} ${plural(pendingReceipts.length, 'чек ждёт', 'чека ждут', 'чеков ждут')} кассира`,
      detail: 'Проверьте, что у мойки есть активный сотрудник.', to: `/owner/washes/${pendingReceipts[0].washId}#employees`, urgent: true })
  }
  const expiring = snapshot.subscriptions.filter((item) => item.ownerId === ownerId && item.remainingVisits > 0 && item.expiresAt > now && item.expiresAt <= now + 7 * DAY_MILLIS).length
  if (expiring > 0) items.push({ id: 'subscriptions', title: `${expiring} ${plural(expiring, 'абонемент истекает', 'абонемента истекают', 'абонементов истекают')} за 7 дней`,
    detail: 'Посмотрите остатки посещений и активность клиентов.', to: '/owner/manage/subscriptions', urgent: false })

  return (
    <section className="section-block owner-attention">
      <h2>Требует внимания</h2>
      {items.length === 0 ? (
        <div className="surface attention-clear"><CheckCircle size={23} /><div><strong>Всё под контролем</strong><p>Настройки моек заполнены, срочных задач нет.</p></div></div>
      ) : (
        <div className="attention-list">
          {items.slice(0, 5).map((item) => (
            <Link className={`surface attention-row ${item.urgent ? 'urgent' : ''}`} to={item.to} key={item.id}>
              {item.urgent ? <Warning size={21} /> : <Info size={21} />}
              <span><strong>{item.title}</strong><small>{item.detail}</small></span>
              <ChevronRight size={19} />
            </Link>
          ))}
          {items.length > 5 && <Link className="text-action attention-more" to="/owner/washes">Ещё {items.length - 5} {plural(items.length - 5, 'задача', 'задачи', 'задач')}</Link>}
        </div>
      )}
    </section>
  )
}
