import { useEffect, useState } from 'react'
import Car from '../components/icons/Car'
import Check from '../components/icons/Check'
import Lock from '../components/icons/Lock'
import LogOut from '../components/icons/LogOut'
import Moon from '../components/icons/Moon'
import Pencil from '../components/icons/Pencil'
import Plus from '../components/icons/Plus'
import QrCode from '../components/icons/QrCode'
import Sun from '../components/icons/Sun'
import Trash2 from '../components/icons/Trash2'
import UserRound from '../components/icons/UserRound'
import { useAuth } from '../auth/AuthContext'
import { api } from '../api/client'
import { Button, EmptyState, ErrorMessage, Field } from '../components/ui'
import { formatPhone } from '../utils/format'
import { phoneDigits, phoneText } from '../utils/phone'
import PasswordStrength, { passwordScore } from '../components/PasswordStrength'
import CarForm from '../components/CarForm'
import QrDialog from '../components/QrDialog'
import { setThemeMode, themePreference, type ThemeMode } from '../utils/theme'

export default function ProfilePage() {
  const { currentUser, snapshot, logout, refresh } = useAuth()
  const [theme, setTheme] = useState<ThemeMode>(themePreference)
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState(false)
  const [showQr, setShowQr] = useState(false)
  const [name, setName] = useState(currentUser?.name ?? '')
  const [phone, setPhone] = useState(() => phoneDigits(currentUser?.phone ?? ''))
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [repeatPassword, setRepeatPassword] = useState('')
  const [showPasswordForm, setShowPasswordForm] = useState(false)
  const [showCarForm, setShowCarForm] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const cars = snapshot?.cars.filter((car) => car.userId === currentUser?.id) ?? []

  useEffect(() => {
    setThemeMode(theme)
    if (theme !== 'system') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => setThemeMode('system')
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [theme])

  async function perform(action: () => Promise<unknown>, success: string) {
    setLoading(true)
    setError('')
    setMessage('')
    try {
      await action()
      await refresh()
      setMessage(success)
      return true
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось сохранить изменения')
      return false
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="page profile-page">
      <header className="page-header"><h1>Профиль</h1><p>Аккаунт и автомобили</p></header>
      <ErrorMessage>{error}</ErrorMessage>
      {message && <div className="success-message" role="status"><Check size={18} />{message}</div>}
      <section className="surface profile-card">
        <span className="profile-avatar"><UserRound size={30} /></span>
        <div><h2>{currentUser?.name}</h2><p>{formatPhone(currentUser?.phone ?? '')}</p></div>
        <button className="icon-button" onClick={() => { setEditing(!editing); setName(currentUser?.name ?? ''); setPhone(phoneDigits(currentUser?.phone ?? '')) }} aria-label="Изменить профиль"><Pencil size={19} /></button>
      </section>
      {editing && <form className="surface profile-form" onSubmit={async (event) => { event.preventDefault(); if (await perform(() => api.updateProfile(name.trim(), `+7${phone}`), 'Профиль обновлён')) setEditing(false) }}>
        <Field label="Имя" name="name" value={name} onChange={(event) => setName(event.target.value.slice(0, 60))} icon={<UserRound size={20} />} required />
        <Field label="Телефон" name="phone" value={phoneText(phone)} onChange={(event) => setPhone(phoneDigits(event.target.value))} inputMode="tel" required />
        <Button type="submit" loading={loading} disabled={name.trim().length < 2 || phone.length !== 10}>Сохранить изменения</Button>
      </form>}
      <section className="section-block"><h2>Личный QR</h2><button className="surface settings-row profile-qr-row" onClick={() => setShowQr(true)}><QrCode size={24} /><span><strong>Показать QR для кассы</strong><small>Открыть, скачать или поделиться изображением</small></span></button></section>

      <section className="section-block">
        <div className="section-heading"><h2>Мои машины</h2><button className="icon-button" onClick={() => setShowCarForm(!showCarForm)} aria-label="Добавить автомобиль"><Plus size={21} /></button></div>
        {showCarForm && <CarForm loading={loading} onAdd={async (brand, model, plate, region) => {
          const saved = await perform(() => api.addCar(brand, model, plate, region), 'Автомобиль добавлен')
          if (saved) setShowCarForm(false)
          return saved
        }} />}
        {cars.length === 0 ? <EmptyState icon={<Car size={28} />} title="Гараж пуст">Добавьте автомобиль, чтобы использовать его при записи.</EmptyState> : <div className="surface group-list">{cars.map((car) => <div className="car-row" key={car.id}><Car size={22} /><div><strong>{car.brand} {car.model}</strong><p>{car.plate} {car.region}</p></div>{car.isDefault ? <span className="status-pill success">Основная</span> : <button className="car-default" disabled={loading} onClick={() => perform(() => api.setDefaultCar(car.id), 'Основной автомобиль изменён')}>Сделать основной</button>}<button className="icon-button subtle" disabled={loading} onClick={() => { if (window.confirm(`Удалить ${car.brand} ${car.model}?`)) void perform(() => api.deleteCar(car.id), 'Автомобиль удалён') }} aria-label={`Удалить ${car.brand} ${car.model}`}><Trash2 size={18} /></button></div>)}</div>}
      </section>

      <section className="section-block"><h2>Безопасность</h2><div className="surface group-list"><button className="settings-row" onClick={() => setShowPasswordForm(!showPasswordForm)}><Lock size={21} /><span>Сменить пароль</span></button>{showPasswordForm && <form className="profile-form inset-form" onSubmit={async (event) => { event.preventDefault(); if (await perform(() => api.changePassword(currentPassword, newPassword), 'Пароль обновлён')) { setShowPasswordForm(false); setCurrentPassword(''); setNewPassword(''); setRepeatPassword('') } }}><Field label="Текущий пароль" name="currentPassword" type="password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} autoComplete="current-password" required /><Field label="Новый пароль" name="newPassword" type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} autoComplete="new-password" required /><PasswordStrength password={newPassword} /><Field label="Повторите пароль" name="repeatPassword" type="password" value={repeatPassword} onChange={(event) => setRepeatPassword(event.target.value)} autoComplete="new-password" error={repeatPassword && repeatPassword !== newPassword ? 'Пароли не совпадают' : undefined} required /><Button type="submit" loading={loading} disabled={!currentPassword || passwordScore(newPassword) !== 4 || newPassword !== repeatPassword}>Сменить пароль</Button></form>}</div></section>
      <section className="section-block"><h2>Тема</h2><div className="segmented theme-picker"><button className={theme === 'light' ? 'active' : ''} onClick={() => setTheme('light')}><Sun size={18} />Светлая</button><button className={theme === 'system' ? 'active' : ''} onClick={() => setTheme('system')}>Как на устройстве</button><button className={theme === 'dark' ? 'active' : ''} onClick={() => setTheme('dark')}><Moon size={18} />Тёмная</button></div></section>
      <Button variant="danger" loading={loading} onClick={async () => { setLoading(true); try { await logout() } finally { setLoading(false) } }}><LogOut size={19} />Выйти из аккаунта</Button>
      {showQr && currentUser && <QrDialog name={currentUser.name} onClose={() => setShowQr(false)} />}
    </div>
  )
}
