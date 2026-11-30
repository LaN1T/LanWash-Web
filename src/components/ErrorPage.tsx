import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import Refresh from './icons/Refresh'
import { Brand, Button } from './ui'

export type ErrorKind = 'offline' | 'forbidden' | 'not-found' | 'server' | 'unknown'

const startRoute = { CLIENT: '/washes', OWNER: '/owner', EMPLOYEE: '/employee', ADMIN: '/admin/applications' } as const

const content: Record<ErrorKind, { eyebrow: string; title: string; body: string }> = {
  offline: { eyebrow: 'Нет соединения', title: 'Нет соединения. Мойки подождут.', body: 'Проверьте интернет. Если связь есть, сервер может быть временно недоступен. Данные можно запросить ещё раз.' },
  forbidden: { eyebrow: 'Ошибка 403', title: 'Сюда доступа нет.', body: 'Эта страница относится к другой роли или чужой мойке. Вернитесь в свой кабинет — там всё необходимое.' },
  'not-found': { eyebrow: 'Ошибка 404', title: 'Страница не найдена. А мойки на месте.', body: 'Возможно, ссылка устарела или в адресе есть опечатка. Вернитесь в обзор или откройте расписание.' },
  server: { eyebrow: 'Ошибка сервера', title: 'Что-то пошло не так.', body: 'Не удалось загрузить данные. Попробуйте ещё раз через минуту. Если ошибка повторяется, напишите в поддержку.' },
  unknown: { eyebrow: 'Неизвестная ошибка', title: 'Не получилось показать страницу.', body: 'Обновите страницу. Если проблема не исчезнет, напишите в поддержку и укажите адрес этой страницы.' },
}

export default function ErrorPage({ kind, message, onRetry }: { kind: ErrorKind; message?: string; onRetry?: () => void }) {
  const { currentUser } = useAuth()
  const item = content[kind]
  const home = currentUser ? startRoute[currentUser.role] : '/'
  const schedule = currentUser?.role === 'CLIENT' ? '/washes' : currentUser?.role === 'EMPLOYEE' ? '/employee/schedule' : currentUser?.role === 'ADMIN' ? '/admin/schedule' : '/owner/schedule'
  return (
    <main className="error-page">
      <header className="error-page-brand"><Link to={home} aria-label="LanWash"><Brand business={currentUser?.role !== 'CLIENT'} /></Link></header>
      <div className="error-page-layout">
        <section className="error-page-content">
          <span className="error-page-eyebrow">{item.eyebrow}</span>
          <h1>{item.title}</h1>
          <p>{item.body}</p>
          {message && <small className="error-page-message">{message}</small>}
          <div className="error-page-actions">
            {onRetry && <Button onClick={onRetry}><Refresh size={19} />Повторить</Button>}
            <Link className={`button ${onRetry ? 'button-secondary' : 'button-primary'}`} to={home}>Вернуться в обзор</Link>
            {kind === 'not-found' && <Link className="button button-outline" to={schedule}>Открыть расписание</Link>}
            {kind === 'forbidden' && <Link className="button button-outline" to="/profile">Открыть профиль</Link>}
            {kind === 'server' && <a className="button button-outline" href="mailto:support@lanwash.ru">Написать в поддержку</a>}
          </div>
        </section>
      </div>
    </main>
  )
}
