import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import type { ComponentType } from 'react'
import type { AppSnapshot, Role, User } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { Brand } from './ui'
import CalendarDays from './icons/CalendarDays'
import Flag from './icons/Flag'
import Insights from './icons/Insights'
import Inventory from './icons/Inventory'
import LocalCarWash from './icons/LocalCarWash'
import MapPin from './icons/MapPin'
import Receipt from './icons/Receipt'
import Settings from './icons/Settings'
import Today from './icons/Today'
import UserRound from './icons/UserRound'
import Wallet from './icons/Wallet'

type Destination = {
  to: string
  label: string
  icon: ComponentType<{ size?: number }>
  end?: boolean
  /** Вложенные экраны, на которых вкладка тоже подсвечена (журнал — из обзора, сеть и заявки — из моек). */
  also?: string[]
  badge?: (snapshot: AppSnapshot, user: User) => number
}

// Вкладки ролей — как в Android-приложениях: стартовая первая, «Профиль» последняя, у вкладок с работой — счётчики.
const destinations: Record<Role, Destination[]> = {
  CLIENT: [
    { to: '/washes', label: 'Мойки', icon: MapPin },
    { to: '/visits', label: 'Записи', icon: CalendarDays },
    { to: '/wallet', label: 'Кошелёк', icon: Wallet },
  ],
  OWNER: [
    { to: '/owner', label: 'Обзор', icon: Insights, end: true, also: ['/owner/journal', '/owner/branding'] },
    { to: '/owner/schedule', label: 'Расписание', icon: CalendarDays },
    { to: '/owner/manage', label: 'Управление', icon: Settings, also: ['/owner/washes', '/owner/clients', '/owner/manage/loyalty', '/owner/manage/subscriptions', '/owner/branding', '/owner/network', '/owner/applications', '/owner/apply', '/owner/events', '/owner/reviews'] },
  ],
  EMPLOYEE: [
    { to: '/employee', label: 'Сегодня', icon: Today, end: true },
    { to: '/employee/schedule', label: 'Расписание', icon: CalendarDays },
    {
      to: '/employee/receipts', label: 'Чеки', icon: Receipt,
      badge: (snapshot, user) => snapshot.receiptClaims.filter((claim) => claim.washId === user.washId && claim.approved === null).length,
    },
  ],
  ADMIN: [
    {
      to: '/admin/applications', label: 'Заявки', icon: Inventory,
      badge: (snapshot) => snapshot.washApplications.filter((application) => application.status === 'PENDING').length,
    },
    { to: '/admin/washes', label: 'Мойки', icon: LocalCarWash },
    { to: '/admin/schedule', label: 'Расписание', icon: CalendarDays },
    { to: '/admin/invoices', label: 'Счета', icon: Receipt },
    {
      to: '/admin/complaints', label: 'Жалобы', icon: Flag,
      badge: (snapshot) => snapshot.complaints.filter((complaint) => !complaint.resolved).length,
    },
  ],
}

const profile: Destination = { to: '/profile', label: 'Профиль', icon: UserRound }

export default function AppShell() {
  const { currentUser, snapshot } = useAuth()
  const { pathname } = useLocation()
  // Новый экран открывается сверху, а не на прокрутке предыдущего.
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  if (!currentUser || !snapshot) return null
  const nested = (tab: Destination) => tab.also?.some((path) => pathname === path || pathname.startsWith(`${path}/`)) ?? false
  const tabs = destinations[currentUser.role]
  const count = (tab: Destination) => tab.badge?.(snapshot, currentUser) ?? 0
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">К основному содержимому</a>
      <aside className="desktop-sidebar">
        <NavLink to={tabs[0].to} aria-label="LanWash"><Brand business={currentUser.role !== 'CLIENT'} /></NavLink>
        <nav aria-label="Разделы">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const badge = count(tab)
            return (
              <NavLink key={tab.to} to={tab.to} end={tab.end} className={({ isActive }) => isActive || nested(tab) ? 'active' : ''}>
                <Icon size={21} /><span>{tab.label}</span>{badge > 0 && <b className="nav-badge" aria-label={`${badge} новых`}>{badge}</b>}
              </NavLink>
            )
          })}
        </nav>
        <NavLink to="/profile" className={({ isActive }) => `sidebar-profile ${isActive ? 'active' : ''}`}>
          <UserRound size={22} /><span><strong>Профиль</strong><small>{currentUser.name}</small></span>
        </NavLink>
      </aside>
      <main className="app-content" id="main-content" tabIndex={-1}><Outlet /></main>
      <nav className="mobile-navigation" aria-label="Основная навигация">
        {[...tabs, profile].map((tab) => {
          const Icon = tab.icon
          const badge = count(tab)
          return (
            <NavLink key={tab.to} to={tab.to} end={tab.end} className={({ isActive }) => isActive || nested(tab) ? 'active' : ''}>
              <span className="nav-icon"><Icon size={22} />{badge > 0 && <b className="nav-badge" aria-label={`${badge} новых`}>{badge}</b>}</span><span>{tab.label}</span>
            </NavLink>
          )
        })}
      </nav>
    </div>
  )
}
