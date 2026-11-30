import { useSession } from '../../auth/AuthContext'
import CardMembership from '../../components/icons/CardMembership'
import Groups from '../../components/icons/Groups'
import History from '../../components/icons/History'
import LocalCarWash from '../../components/icons/LocalCarWash'
import QrCode from '../../components/icons/QrCode'
import Reviews from '../../components/icons/Reviews'
import Sell from '../../components/icons/Sell'
import { rulesFor } from '../../domain/loyalty'
import { useNow } from '../../hooks/useNow'
import { NavRow, ownerIdOf } from './OwnerCommon'

export default function OwnerManagePage() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const ownerId = ownerIdOf(currentUser)
  const rules = rulesFor(snapshot, ownerId)
  const plans = snapshot.subscriptionPlans.filter((plan) => plan.ownerId === ownerId)
  const onSale = plans.filter((plan) => plan.active).length
  const activeSubscriptions = snapshot.subscriptions.filter((item) => item.ownerId === ownerId && item.expiresAt > now && item.remainingVisits > 0).length

  return (
    <div className="page owner-page">
      <header className="page-header">
        <h1>Управление</h1>
        <p>Мойки, клиенты, правила продаж и материалы</p>
      </header>
      <div className="surface group-list manage-list">
        <NavRow to="/owner/washes" icon={<LocalCarWash size={22} />} title="Мойки"
          subtitle="Профили, услуги, сотрудники и тариф «Сеть»" />
        <NavRow to="/owner/clients" icon={<Groups size={22} />} title="Клиенты"
          subtitle="База, посещения, бонусы и абонементы клиентов" />
        <NavRow to="/owner/events" icon={<History size={22} />} title="События"
          subtitle="Чеки, неявки, ближайшие записи и сроки" />
        <NavRow to="/owner/reviews" icon={<Reviews size={22} />} title="Отзывы"
          subtitle="Оценки клиентов и публичные ответы владельца" />
        <NavRow to="/owner/manage/loyalty" icon={<Sell size={22} />} title="Программа лояльности"
          subtitle={`${rules.cashbackPercent}% кешбэк · до ${rules.maxSpendPercent}% бонусами · ${rules.validityDays} дней`} />
        <NavRow to="/owner/manage/subscriptions" icon={<CardMembership size={22} />} title="Абонементы"
          subtitle={`${onSale} в продаже · ${activeSubscriptions} активных у клиентов`} />
        <NavRow to="/owner/branding" icon={<QrCode size={22} />} title="Брендирование"
          subtitle="6 готовых PDF-листовок с QR на клиентское приложение" />
      </div>
      <p className="manage-footnote">Сотрудники и услуги настраиваются в карточке каждой мойки. Журнал оплат находится в обзоре.</p>
    </div>
  )
}
