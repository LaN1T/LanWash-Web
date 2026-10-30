import { CalendarDays, Map, UserRound, Wallet } from './Icon'
import { NavLink, Outlet } from 'react-router-dom'
import { Brand } from './ui'
import { useAuth } from '../auth/AuthContext'
import ThemeToggle from './ThemeToggle'

const navigation = [
  { to: '/washes', label: 'Мойки', icon: Map },
  { to: '/visits', label: 'Записи', icon: CalendarDays },
  { to: '/wallet', label: 'Кошелёк', icon: Wallet },
  { to: '/profile', label: 'Профиль', icon: UserRound },
]

export default function AppShell() {
  const { currentUser } = useAuth()
  return (
    <div className="app-shell">
      <aside className="desktop-sidebar">
        <NavLink to="/washes" aria-label="LanWash"><Brand /></NavLink>
        <nav>
          {navigation.filter((item) => item.to !== '/profile').map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => isActive ? 'active' : ''}>
              <Icon size={21} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <NavLink to="/profile" className={({ isActive }) => `sidebar-profile ${isActive ? 'active' : ''}`}>
          <UserRound size={22} /><span><strong>Профиль</strong><small>{currentUser?.name}</small></span>
        </NavLink>
      </aside>
      <main className="app-content"><Outlet /></main>
      <ThemeToggle />
      <nav className="mobile-navigation" aria-label="Основная навигация">
        {navigation.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => isActive ? 'active' : ''}>
            <Icon size={22} /><span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
