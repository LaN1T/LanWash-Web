import { useState } from 'react'
import { Link } from 'react-router-dom'
import Eye from '../components/icons/Eye'
import EyeOff from '../components/icons/EyeOff'
import Lock from '../components/icons/Lock'
import Phone from '../components/icons/Phone'
import UserRound from '../components/icons/UserRound'
import { useAuth } from '../auth/AuthContext'
import type { AppKind } from '../auth/AuthContext'
import type { User } from '../api/types'
import { roleTitle } from '../api/types'
import { phoneDigits, phoneText } from '../utils/phone'
import { Brand, Button, ErrorMessage, Field } from '../components/ui'
import PasswordStrength from '../components/PasswordStrength'
import ThemeToggle from '../components/ThemeToggle'
import { isValidPassword, PASSWORD_RULE } from '../domain/validation'
import { savedApplicationIds } from '../utils/applications'

/**
 * Вход. Клиенты входят и регистрируются на главной, владельцы, сотрудники и администратор — на /business,
 * как в двух Android-приложениях: сервер пускает в каждое только его роли.
 */
export default function AuthPage({ app }: { app: AppKind }) {
  const { login, register } = useAuth()
  const business = app === 'business'
  const [registration, setRegistration] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [repeat, setRepeat] = useState('')
  const [consent, setConsent] = useState(false)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [visible, setVisible] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [accounts, setAccounts] = useState<User[]>([])
  const signingUp = registration && !business
  const hasApplications = business && savedApplicationIds().length > 0

  const valid = phone.length === 10 && password.length > 0 &&
    (!signingUp || (name.trim().length >= 2 && isValidPassword(password) && password === repeat && consent && termsAccepted))

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!valid || loading) return
    setLoading(true)
    setError('')
    setAccounts([])
    try {
      if (signingUp) await register(name.trim(), `+7${phone}`, password)
      else {
        const choices = await login(app, `+7${phone}`, password)
        if (choices?.length) setAccounts(choices)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось выполнить вход')
    } finally {
      setLoading(false)
    }
  }

  async function chooseAccount(userId: string) {
    setLoading(true)
    setError('')
    try {
      await login(app, `+7${phone}`, password, userId)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось выполнить вход')
    } finally {
      setLoading(false)
    }
  }

  function switchMode(next: boolean) {
    setRegistration(next)
    setError('')
    setAccounts([])
  }

  return (
    <main className="auth-page">
      <ThemeToggle />
      <section className="auth-hero">
        <img className="auth-watermark" src="/logo-white.png" alt="" />
        <Brand business={business} />
        <div>
          {!business && <h1>{signingUp ? 'Регистрация' : <>Чистая машина.<br />Больше выгоды.</>}</h1>}
          <p>{business
            ? 'Для владельцев моек, сотрудников и администратора платформы.'
            : signingUp ? 'Один аккаунт для записей, автомобилей и бонусов.' : 'Мойки рядом, удобная запись и бонусы за каждый визит.'}</p>
        </div>
      </section>
      <section className="auth-panel">
        {!business && (
          <div className="segmented" aria-label="Авторизация">
            <button type="button" className={!registration ? 'active' : ''} onClick={() => switchMode(false)}>Войти</button>
            <button type="button" className={registration ? 'active' : ''} onClick={() => switchMode(true)}>Зарегистрироваться</button>
          </div>
        )}
        <form onSubmit={submit}>
          {signingUp && (
            <Field label="Имя" name="name" value={name} onChange={(e) => setName(e.target.value.slice(0, 60))}
              autoComplete="name" icon={<UserRound size={20} />} disabled={loading} required />
          )}
          <Field label="Телефон" name="phone" value={phoneText(phone)} onChange={(e) => setPhone(phoneDigits(e.target.value))}
            inputMode="tel" autoComplete="tel" placeholder="+7 (___) ___-__-__" icon={<Phone size={20} />} disabled={loading} required />
          <Field label={signingUp ? 'Новый пароль' : 'Пароль'} name="password" type={visible ? 'text' : 'password'}
            value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={signingUp ? 'new-password' : 'current-password'}
            icon={<Lock size={20} />} disabled={loading} required maxLength={128}
            trailing={<button className="password-toggle" type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}>{visible ? <EyeOff size={20} /> : <Eye size={20} />}</button>} />
          {signingUp && (
            <>
              <PasswordStrength password={password} />
              {password && !isValidPassword(password) && <p className="field-hint">{PASSWORD_RULE}, без пробелов.</p>}
              <Field label="Повторите пароль" name="repeat" type={visible ? 'text' : 'password'} value={repeat}
                onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" icon={<Lock size={20} />}
                error={repeat && repeat !== password ? 'Пароли не совпадают' : undefined} disabled={loading} required maxLength={128} />
              <label className="consent">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={loading} />
                <span>Даю <a href="https://lanwash.ru/consent.html" target="_blank" rel="noopener noreferrer">согласие на обработку персональных данных</a></span>
              </label>
              <label className="consent">
                <input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} disabled={loading} />
                <span>Принимаю <a href="https://lanwash.ru/terms.html" target="_blank" rel="noopener noreferrer">пользовательское соглашение</a></span>
              </label>
            </>
          )}
          <ErrorMessage>{error}</ErrorMessage>
          {accounts.length > 0 && (
            <div className="account-picker">
              <p>Этот телефон и пароль подходят к нескольким аккаунтам. Выберите, куда войти.</p>
              {accounts.map((account) => (
                <Button type="button" variant="secondary" key={account.id} onClick={() => chooseAccount(account.id)} disabled={loading}>
                  {business ? `${roleTitle[account.role]} · ${account.name}` : account.name}
                </Button>
              ))}
            </div>
          )}
          <Button type="submit" className="auth-submit" disabled={!valid} loading={loading}>
            {signingUp ? 'Создать аккаунт' : 'Войти'}
          </Button>
        </form>
        <nav className="auth-links" aria-label="Другие действия">
          {business ? (
            <>
              <Link className="button button-secondary" to="/business/apply">Подключить мойку</Link>
              {hasApplications && <Link className="button button-ghost" to="/business/applications">Мои заявки</Link>}
              <p>Владелец входит по паролю, который выдаётся после одобрения заявки, сотрудник — по паролю от владельца.</p>
              <Link className="text-link" to="/">Я клиент — войти в LanWash</Link>
            </>
          ) : (
            <Link className="text-link" to="/business">Владелец или сотрудник мойки? Вход в LanWash Бизнес</Link>
          )}
        </nav>
      </section>
    </main>
  )
}
