import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Brand } from '../../components/ui'
import ThemeToggle from '../../components/ThemeToggle'
import '../../styles/business.css'

/** Анкета и «Мои заявки» без входа: без вкладок приложения, с логотипом, который ведёт ко входу в LanWash Бизнес. */
export default function GuestFrame({ children }: { children: ReactNode }) {
  return (
    <div className="business-guest">
      <header className="business-guest-bar">
        <Link to="/business" aria-label="Вход в LanWash Бизнес"><Brand /></Link>
      </header>
      {children}
      <ThemeToggle />
    </div>
  )
}
