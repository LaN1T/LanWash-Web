import { useState } from 'react'
import { Eye, EyeOff, Lock, Phone, UserRound } from '../components/Icon'
import { useAuth } from '../auth/AuthContext'
import type { User } from '../api/types'
import { phoneDigits, phoneText } from '../utils/phone'
import { Brand, Button, ErrorMessage, Field } from '../components/ui'
import PasswordStrength, { passwordScore } from '../components/PasswordStrength'
import ThemeToggle from '../components/ThemeToggle'

export default function AuthPage() {
  const { login, register } = useAuth()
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

  const score = passwordScore(password)
  const valid = phone.length === 10 && password.length > 0 &&
    (!registration || (name.trim().length >= 2 && score === 4 && password === repeat && consent && termsAccepted))

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!valid || loading) return
    setLoading(true)
    setError('')
    setAccounts([])
    try {
      if (registration) await register(name.trim(), `+7${phone}`, password)
      else {
        const choices = await login(`+7${phone}`, password)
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
      await login(`+7${phone}`, password, userId)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось выполнить вход')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <ThemeToggle />
      <section className="auth-hero">
        <img className="auth-watermark" src="/logo-white.png" alt="" />
        <Brand />
        <div>
          <h1>{registration ? 'Регистрация' : <>Чистая машина.<br />Больше выгоды.</>}</h1>
          <p>{registration ? 'Один аккаунт для записей, автомобилей и бонусов.' : 'Мойки рядом, удобная запись и бонусы за каждый визит.'}</p>
        </div>
      </section>
      <section className="auth-panel">
        <div className="segmented" aria-label="Авторизация">
          <button className={!registration ? 'active' : ''} onClick={() => { setRegistration(false); setError('') }}>Войти</button>
          <button className={registration ? 'active' : ''} onClick={() => { setRegistration(true); setError('') }}>Зарегистрироваться</button>
        </div>
        <form onSubmit={submit}>
          {registration && (
            <Field label="Имя" name="name" value={name} onChange={(e) => setName(e.target.value.slice(0, 60))}
              autoComplete="name" icon={<UserRound size={20} />} disabled={loading} required />
          )}
          <Field label="Телефон" name="phone" value={phoneText(phone)} onChange={(e) => setPhone(phoneDigits(e.target.value))}
            inputMode="tel" autoComplete="tel" placeholder="+7 (___) ___-__-__" icon={<Phone size={20} />} disabled={loading} required />
          <Field label={registration ? 'Новый пароль' : 'Пароль'} name="password" type={visible ? 'text' : 'password'}
            value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={registration ? 'new-password' : 'current-password'}
            icon={<Lock size={20} />} disabled={loading} required
            trailing={<button className="password-toggle" type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Скрыть пароль' : 'Показать пароль'}>{visible ? <EyeOff size={20} /> : <Eye size={20} />}</button>} />
          {registration && (
            <>
              <PasswordStrength password={password} />
              <Field label="Повторите пароль" name="repeat" type={visible ? 'text' : 'password'} value={repeat}
                onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" icon={<Lock size={20} />}
                error={repeat && repeat !== password ? 'Пароли не совпадают' : undefined} disabled={loading} required />
              <label className="consent">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} disabled={loading} />
                <span>Даю <a href="https://lanwash.ru/consent.html" target="_blank" rel="noreferrer">согласие на обработку персональных данных</a></span>
              </label>
              <label className="consent">
                <input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} disabled={loading} />
                <span>Принимаю <a href="https://lanwash.ru/terms.html" target="_blank" rel="noreferrer">пользовательское соглашение</a></span>
              </label>
            </>
          )}
          <ErrorMessage>{error}</ErrorMessage>
          {accounts.length > 0 && (
            <div className="account-picker">
              <p>Выберите аккаунт для входа</p>
              {accounts.map((account) => <Button type="button" variant="secondary" key={account.id} onClick={() => chooseAccount(account.id)} disabled={loading}>{account.name}</Button>)}
            </div>
          )}
          <Button type="submit" className="auth-submit" disabled={!valid} loading={loading}>
            {registration ? 'Создать аккаунт' : 'Войти'}
          </Button>
        </form>
      </section>
    </main>
  )
}
