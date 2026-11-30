import { useState } from 'react'
import { useSession } from '../../auth/AuthContext'
import Info from '../../components/icons/Info'
import Pencil from '../../components/icons/Pencil'
import { Button } from '../../components/ui'
import { DAY_MILLIS, plural } from '../../domain/time'
import { rulesFor } from '../../domain/loyalty'
import { useNow } from '../../hooks/useNow'
import { money, number } from '../../utils/format'
import LoyaltyDialog from './LoyaltyDialog'
import { BackLink, ownerIdOf } from './OwnerCommon'

export default function OwnerLoyaltyPage() {
  const { snapshot, currentUser } = useSession()
  const now = useNow()
  const ownerId = ownerIdOf(currentUser)
  const rules = rulesFor(snapshot, ownerId)
  const [editing, setEditing] = useState(false)
  const lots = snapshot.bonusLots.filter((lot) => lot.ownerId === ownerId && lot.remaining > 0 && lot.expiresAt > now)
  const outstanding = lots.reduce((sum, lot) => sum + lot.remaining, 0)
  const expiring = lots.filter((lot) => lot.expiresAt <= now + 7 * DAY_MILLIS).reduce((sum, lot) => sum + lot.remaining, 0)
  const cashbackExample = Math.floor(1000 * rules.cashbackPercent / 100)

  return (
    <div className="page owner-page">
      <BackLink to="/owner/manage">Управление</BackLink>
      <header className="page-header page-header-row">
        <span><h1>Программа лояльности</h1><p>Один бонусный кошелёк на всех мойках сети</p></span>
        <Button variant="secondary" onClick={() => setEditing(true)}><Pencil size={19} />Изменить правила</Button>
      </header>

      <section className="loyalty-example">
        <span>Например, при оплате 1 000 ₽</span>
        <strong>Клиент получит {number(cashbackExample)} {plural(cashbackExample, 'бонус', 'бонуса', 'бонусов')}</strong>
        <p>Сможет списать до {money(1000 * rules.maxSpendPercent / 100)} при следующем визите. Бонусы действуют {rules.validityDays} {plural(rules.validityDays, 'день', 'дня', 'дней')}.</p>
      </section>

      <section className="section-block owner-metrics">
        <div className="surface metric-tile"><strong>{rules.cashbackPercent}%</strong><span>Кешбэк с денежной части</span></div>
        <div className="surface metric-tile"><strong>{rules.maxSpendPercent}%</strong><span>Максимум оплаты бонусами</span></div>
        <div className="surface metric-tile"><strong>{rules.validityDays}</strong><span>Дней действуют бонусы</span></div>
      </section>

      <section className="section-block">
        <h2>Бонусы клиентов сейчас</h2>
        <div className="surface loyalty-balance">
          <div><span>Доступно к списанию</span><strong>{number(outstanding)}</strong></div>
          <div><span>Сгорит в ближайшие 7 дней</span><strong>{number(expiring)}</strong></div>
        </div>
      </section>

      <div className="manage-info-note"><Info size={20} /><p>Кешбэк начисляется только на деньги. Новые правила применяются к следующим начислениям, уже выданные бонусы сохраняют срок действия.</p></div>
      {editing && <LoyaltyDialog rules={rules} onClose={() => setEditing(false)} />}
    </div>
  )
}
