import { useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import type { Car as CarModel, Role } from '../api/types'
import { roleTitle } from '../api/types'
import { useSession } from '../auth/AuthContext'
import { useAction } from '../hooks/useAction'
import { useNow } from '../hooks/useNow'
import { completedVisits } from '../domain/loyalty'
import { isValidPassword, PASSWORD_RULE, textLength } from '../domain/validation'
import { plural } from '../domain/time'
import { formatPhone } from '../utils/format'
import { phoneDigits, phoneText } from '../utils/phone'
import { themePreference } from '../utils/theme'
import type { ThemeMode } from '../utils/theme'
import { Brand, Button, ConfirmDialog, Dialog, EmptyState, ErrorMessage, Field, SectionHeading, StatusPill, useToast } from '../components/ui'
import AdminPanel from '../components/icons/AdminPanel'
import Badge from '../components/icons/Badge'
import Car from '../components/icons/Car'
import ChevronRight from '../components/icons/ChevronRight'
import Eye from '../components/icons/Eye'
import EyeOff from '../components/icons/EyeOff'
import Info from '../components/icons/Info'
import Lock from '../components/icons/Lock'
import LogOut from '../components/icons/LogOut'
import Phone from '../components/icons/Phone'
import Plus from '../components/icons/Plus'
import QrCode from '../components/icons/QrCode'
import Settings from '../components/icons/Settings'
import Star from '../components/icons/Star'
import Storefront from '../components/icons/Storefront'
import Trash2 from '../components/icons/Trash2'
import UserRound from '../components/icons/UserRound'
import Warning from '../components/icons/Warning'
import PasswordStrength from '../components/PasswordStrength'
import QrDialog from '../components/QrDialog'
import { openCookieSettings } from '../components/CookieNotice'
import AddCarDialog from '../components/client/AddCarDialog'
import { Avatar, Note, RegistrationPlate } from '../components/client/parts'
import { carTitle, networkName, washCount } from '../components/client/format'
import { applyTheme } from '../components/client/theme'
import '../styles/client.css'

type Sheet = 'name' | 'phone' | 'password' | 'logout' | 'about' | 'qr' | 'car' | null

const roleIcons: Record<Role, ComponentType<{ size?: number }>> = { CLIENT: Car, OWNER: Storefront, EMPLOYEE: Badge, ADMIN: AdminPanel }

/** Уровень «Постоянный клиент» растёт каждые 10 визитов, как в Android. */
const LEVEL_VISITS = 10

const themes: { mode: ThemeMode; label: string }[] = [
  { mode: 'system', label: 'Системная' },
  { mode: 'light', label: 'Светлая' },
  { mode: 'dark', label: 'Тёмная' },
]

/** Профиль — общий для всех ролей. Клиенту — ещё личный QR, машины и уровень; бизнесу — роль и место работы. */
export default function ProfilePage() {
  const { snapshot, currentUser, logout } = useSession()
  const now = useNow()
  const navigate = useNavigate()
  const toast = useToast()
  const [sheet, setSheet] = useState<Sheet>(null)
  const [theme, setTheme] = useState<ThemeMode>(themePreference)
  const [deleteCarId, setDeleteCarId] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  const carAction = useAction()
  const client = currentUser.role === 'CLIENT'
  const RoleIcon = roleIcons[currentUser.role]
  const cars = snapshot.cars.filter((car) => car.userId === currentUser.id).sort((a, b) => Number(b.isDefault) - Number(a.isDefault))
  const visits = client ? completedVisits(snapshot).filter((visit) => visit.userId === currentUser.id && visit.completedAt <= now).length : 0
  const toNextLevel = LEVEL_VISITS - (visits % LEVEL_VISITS)
  const deleting = cars.find((car) => car.id === deleteCarId) ?? null

  function chooseTheme(mode: ThemeMode) {
    setTheme(mode)
    applyTheme(mode)
  }

  async function makePrimary(car: CarModel) {
    if (await carAction.run(() => api.setDefaultCar(car.id))) toast('Основная машина изменена')
  }

  async function deleteCar(car: CarModel) {
    if (await carAction.run(() => api.deleteCar(car.id))) {
      toast('Машина удалена')
      setDeleteCarId(null)
    }
  }

  async function signOut() {
    // После выхода — на вход своего приложения: бизнес-роли входят на /business, клиенты — на главной.
    const target = currentUser.role === 'CLIENT' ? '/' : '/business'
    setLeaving(true)
    try {
      await logout()
      navigate(target, { replace: true })
    } finally {
      setLeaving(false)
    }
  }

  return (
    <div className="page profile-page client-screen">
      <header className="page-header"><h1>Профиль</h1></header>

      <section className="surface profile-card">
        <div className="profile-identity">
          <Avatar name={currentUser.name} size={64} />
          <div>
            <h2>{currentUser.name}</h2>
            <p>{formatPhone(currentUser.phone)}</p>
            <StatusPill tone="brand"><RoleIcon size={14} />{roleTitle[currentUser.role]}</StatusPill>
          </div>
        </div>
        {client ? (
          <div className="profile-level">
            <div><strong>Постоянный клиент</strong><span>{visits} {plural(visits, 'визит', 'визита', 'визитов')}</span></div>
            <span className="level-track" role="progressbar" aria-valuemin={0} aria-valuemax={LEVEL_VISITS} aria-valuenow={visits % LEVEL_VISITS}
              aria-label="Прогресс до следующего уровня"><i style={{ width: `${((visits % LEVEL_VISITS) / LEVEL_VISITS) * 100}%` }} /></span>
            <small>До следующего уровня: {toNextLevel} {plural(toNextLevel, 'визит', 'визита', 'визитов')}</small>
          </div>
        ) : <WorkPlace />}
      </section>

      {client && (
        <>
          <div className="surface group-list profile-menu">
            <MenuRow icon={<QrCode size={22} />} title="Личный QR для кассы" subtitle="Для оплаты визита и начисления бонусов" onClick={() => setSheet('qr')} />
          </div>

          <section className="section-block">
            <SectionHeading title="Мои машины" action={cars.length > 0
              ? <button type="button" className="text-action" onClick={() => setSheet('car')}><Plus size={18} />Добавить</button> : undefined} />
            {cars.length === 0 ? (
              <div className="garage-empty">
                <EmptyState icon={<Car size={28} />} title="В гараже пока пусто">Добавьте машину, чтобы не вводить данные при каждом визите.</EmptyState>
                <Button onClick={() => setSheet('car')}><Plus size={19} />Добавить машину</Button>
              </div>
            ) : (
              <>
                <p className="section-hint">Основная машина выбирается при записи</p>
                <ErrorMessage>{!deleting ? carAction.error : ''}</ErrorMessage>
                <div className="garage-list">
                  {cars.map((car) => (
                    <article key={car.id} className={`surface garage-car ${car.isDefault ? 'primary' : ''}`}>
                      <div className="garage-car-head">
                        <span className="client-icon-tile"><Car size={22} /></span>
                        <strong>{carTitle(car)}</strong>
                        {car.isDefault && <StatusPill tone="brand"><Star size={14} fill="currentColor" />Основная</StatusPill>}
                      </div>
                      <RegistrationPlate plate={car.plate} region={car.region} large />
                      <div className="garage-car-actions">
                        {!car.isDefault && <Button variant="secondary" disabled={carAction.loading} onClick={() => void makePrimary(car)}>Сделать основной</Button>}
                        <Button variant="ghost" className="danger-text" disabled={carAction.loading} onClick={() => { carAction.setError(''); setDeleteCarId(car.id) }}>
                          <Trash2 size={18} />Удалить
                        </Button>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        </>
      )}

      <section className="section-block">
        <SectionHeading title="Основные данные" />
        <div className="surface group-list profile-menu">
          <MenuRow icon={<UserRound size={22} />} title="Имя" subtitle={currentUser.name} onClick={() => setSheet('name')} />
          <MenuRow icon={<Phone size={22} />} title="Телефон" subtitle={`${formatPhone(currentUser.phone)} · это ваш логин`} onClick={() => setSheet('phone')} />
          <MenuRow icon={<Lock size={22} />} title="Сменить пароль" onClick={() => setSheet('password')} />
        </div>
      </section>

      <section className="section-block">
        <SectionHeading title="Оформление" />
        <div className="surface profile-theme">
          <span className="field-label" id="theme-label">Тема</span>
          <div className="segmented" role="radiogroup" aria-labelledby="theme-label">
            {themes.map((item) => (
              <button type="button" role="radio" aria-checked={theme === item.mode} key={item.mode} className={theme === item.mode ? 'active' : ''}
                onClick={() => chooseTheme(item.mode)}>{item.label}</button>
            ))}
          </div>
        </div>
      </section>

      <section className="section-block">
        <div className="surface group-list profile-menu">
          <MenuRow icon={<Settings size={22} />} title="Cookie и аналитика" subtitle="Яндекс Метрика — только с вашего согласия" onClick={openCookieSettings} />
          <MenuRow icon={<Info size={22} />} title="О приложении" onClick={() => setSheet('about')} />
          <MenuRow icon={<LogOut size={22} />} title="Выйти из аккаунта" danger onClick={() => setSheet('logout')} />
        </div>
      </section>
      <p className="profile-footnote">{client ? 'Аккаунт и записи хранятся на сервере LanWash' : 'Данные мойки хранятся на сервере LanWash'}</p>

      {sheet === 'qr' && <QrDialog name={currentUser.name} onClose={() => setSheet(null)} />}
      {sheet === 'car' && <AddCarDialog onClose={() => setSheet(null)} />}
      {sheet === 'name' && <NameDialog onClose={() => setSheet(null)} />}
      {sheet === 'phone' && <PhoneDialog onClose={() => setSheet(null)} />}
      {sheet === 'password' && <PasswordDialog client={client} onClose={() => setSheet(null)} />}
      {sheet === 'about' && (
        <Dialog className="client-screen" onClose={() => setSheet(null)} labelledBy="about-title">
          <div className="about-app">
            <Brand compact />
            <h2 id="about-title">{client ? 'LanWash' : 'LanWash Бизнес'}</h2>
            <p>{client ? 'Запись на автомойки рядом с вами' : 'Записи, оплаты, бонусы и команда вашей мойки.'}</p>
            <nav aria-label="Документы">
              <a href="https://lanwash.ru/privacy.html" target="_blank" rel="noopener noreferrer">Политика конфиденциальности</a>
              <a href="https://lanwash.ru/terms.html" target="_blank" rel="noopener noreferrer">Пользовательское соглашение</a>
            </nav>
          </div>
        </Dialog>
      )}
      {sheet === 'logout' && (
        <ConfirmDialog className="client-screen" title="Выйти из аккаунта?" confirm="Выйти из аккаунта" danger loading={leaving} onConfirm={() => void signOut()} onClose={() => setSheet(null)}>
          <p>{client
            ? 'Машины, записи и бонусы сохранены в вашем аккаунте — войти можно снова в любой момент.'
            : 'Данные мойки хранятся на сервере — войти можно снова в любой момент.'}</p>
        </ConfirmDialog>
      )}
      {deleting && (
        snapshot.appointments.some((item) => item.carId === deleting.id && item.status === 'EXPECTED') ? (
          <ConfirmDialog className="client-screen" title="Удалить машину?" confirm="Открыть записи" onConfirm={() => navigate('/visits')} onClose={() => setDeleteCarId(null)}>
            <Note tone="warning" icon={<Warning size={20} />}>Сначала отмените активные записи этого автомобиля</Note>
          </ConfirmDialog>
        ) : (
          <ConfirmDialog className="client-screen" title="Удалить машину?" confirm="Удалить" danger loading={carAction.loading} onConfirm={() => void deleteCar(deleting)}
            onClose={() => { setDeleteCarId(null); carAction.setError('') }}>
            <p>Машина исчезнет из гаража. Данные прошлых визитов сохранятся.</p>
            <div className="appointment-car"><strong>{carTitle(deleting)}</strong><RegistrationPlate plate={deleting.plate} region={deleting.region} /></div>
            <ErrorMessage>{carAction.error}</ErrorMessage>
          </ConfirmDialog>
        )
      )}
    </div>
  )
}

/** Где работает сотрудник, сколько моек у владельца, модерация — у администратора. */
function WorkPlace() {
  const { snapshot, currentUser } = useSession()
  let place = ''
  if (currentUser.role === 'EMPLOYEE') {
    const employee = snapshot.employees.find((item) => item.userId === currentUser.id)
    const wash = snapshot.washes.find((item) => item.id === currentUser.washId)
    place = [employee?.position, wash?.name].filter(Boolean).join(' · ')
  } else if (currentUser.role === 'OWNER') {
    const ownerId = currentUser.ownerId ?? currentUser.id
    const count = snapshot.washes.filter((wash) => wash.ownerId === ownerId).length
    place = [networkName(snapshot, ownerId), washCount(count)].filter(Boolean).join(' · ')
  } else place = 'Модерация платформы'
  return place ? <Note icon={<Storefront size={20} />}>{place}</Note> : null
}

function MenuRow({ icon, title, subtitle, danger = false, onClick }: { icon: ReactNode; title: string; subtitle?: string; danger?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`settings-row menu-row ${danger ? 'danger' : ''}`} onClick={onClick}>
      <span className="client-icon-tile">{icon}</span>
      <span className="menu-row-text"><strong>{title}</strong>{subtitle && <small>{subtitle}</small>}</span>
      {!danger && <ChevronRight size={20} />}
    </button>
  )
}

function NameDialog({ onClose }: { onClose: () => void }) {
  const { currentUser } = useSession()
  const { run, loading, error } = useAction()
  const toast = useToast()
  const [name, setName] = useState(currentUser.name)
  const length = textLength(name.trim())
  const valid = length >= 2 && length <= 60 && name.trim() !== currentUser.name

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!valid) return
    if (await run(() => api.updateProfile(name.trim(), currentUser.phone))) {
      toast('Сохранено')
      onClose()
    }
  }

  return (
    <Dialog className="client-screen" title="Изменить имя" onClose={onClose} locked={loading}>
      <form className="dialog-stack" onSubmit={save}>
        <Field label="Имя" name="name" value={name} onChange={(event) => setName(event.target.value.slice(0, 60))} autoComplete="name"
          icon={<UserRound size={20} />} disabled={loading} required error={name && length < 2 ? 'Введите имя от 2 до 60 символов' : undefined} />
        <ErrorMessage>{error}</ErrorMessage>
        <Button type="submit" loading={loading} disabled={!valid}>Сохранить</Button>
      </form>
    </Dialog>
  )
}

function PhoneDialog({ onClose }: { onClose: () => void }) {
  const { currentUser } = useSession()
  const { run, loading, error } = useAction()
  const toast = useToast()
  const [phone, setPhone] = useState(() => phoneDigits(currentUser.phone))
  const valid = phone.length === 10 && `+7${phone}` !== currentUser.phone

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!valid) return
    if (await run(() => api.updateProfile(currentUser.name, `+7${phone}`))) {
      toast('Сохранено')
      onClose()
    }
  }

  return (
    <Dialog className="client-screen" title="Изменить телефон" description="Входить в приложение нужно будет по новому номеру." onClose={onClose} locked={loading}>
      <form className="dialog-stack" onSubmit={save}>
        <Field label="Телефон" name="phone" value={phoneText(phone)} onChange={(event) => setPhone(phoneDigits(event.target.value))} inputMode="tel"
          autoComplete="tel" placeholder="+7 (___) ___-__-__" icon={<Phone size={20} />} disabled={loading} required />
        <ErrorMessage>{error}</ErrorMessage>
        <Button type="submit" loading={loading} disabled={!valid}>Сохранить</Button>
      </form>
    </Dialog>
  )
}

function PasswordDialog({ client, onClose }: { client: boolean; onClose: () => void }) {
  const { run, loading, error } = useAction()
  const toast = useToast()
  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [visible, setVisible] = useState(false)
  const valid = current.length > 0 && isValidPassword(password) && password === repeat
  const type = visible ? 'text' : 'password'

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!valid) return
    if (await run(() => api.changePassword(current, password))) {
      toast('Пароль обновлён')
      onClose()
    }
  }

  return (
    <Dialog className="client-screen" title="Сменить пароль" onClose={onClose} locked={loading}>
      <form className="dialog-stack" onSubmit={save}>
        <Field label="Текущий пароль" name="currentPassword" type={type} value={current} onChange={(event) => setCurrent(event.target.value)}
          autoComplete="current-password" icon={<Lock size={20} />} disabled={loading} required maxLength={128}
          trailing={<button className="password-toggle" type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}>
            {visible ? <EyeOff size={20} /> : <Eye size={20} />}</button>} />
        <Field label="Новый пароль" name="newPassword" type={type} value={password} onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password" icon={<Lock size={20} />} disabled={loading} required maxLength={128} />
        <PasswordStrength password={password} />
        {password && !isValidPassword(password) && <p className="field-hint">{PASSWORD_RULE}, без пробелов.</p>}
        <Field label="Повторите пароль" name="repeatPassword" type={type} value={repeat} onChange={(event) => setRepeat(event.target.value)}
          autoComplete="new-password" icon={<Lock size={20} />} disabled={loading} required maxLength={128}
          error={repeat && repeat !== password ? 'Пароли не совпадают' : undefined} />
        <Note icon={<Info size={20} />}>
          {client ? 'Вход на других устройствах закроется, а личный QR для кассы сменится.' : 'Вход на других устройствах закроется.'}
        </Note>
        <ErrorMessage>{error}</ErrorMessage>
        <Button type="submit" loading={loading} disabled={!valid}>Сохранить</Button>
      </form>
    </Dialog>
  )
}
