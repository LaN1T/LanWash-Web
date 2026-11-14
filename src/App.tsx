import { lazy, Suspense, useEffect } from 'react'
import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import type { Role } from './api/types'
import { AuthProvider, useAuth } from './auth/AuthContext'
import AppShell from './components/AppShell'
import { Brand, Button, ErrorMessage, PageLoading, ToastProvider } from './components/ui'
import AuthPage from './pages/AuthPage'
import CookieNotice from './components/CookieNotice'

// Экраны каждой роли грузятся отдельными чанками: клиент не скачивает код кассы и администратора, и наоборот.
const WashesPage = lazy(() => import('./pages/WashesPage'))
const WashDetailsPage = lazy(() => import('./pages/WashDetailsPage'))
const BookingPage = lazy(() => import('./pages/BookingPage'))
const VisitsPage = lazy(() => import('./pages/VisitsPage'))
const WalletPage = lazy(() => import('./pages/WalletPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const PaymentReturnPage = lazy(() => import('./pages/PaymentReturnPage'))
const OwnerDashboardPage = lazy(() => import('./pages/owner/OwnerDashboardPage'))
const OwnerWashesPage = lazy(() => import('./pages/owner/OwnerWashesPage'))
const OwnerWashPage = lazy(() => import('./pages/owner/OwnerWashPage'))
const OwnerClientsPage = lazy(() => import('./pages/owner/OwnerClientsPage'))
const OwnerJournalPage = lazy(() => import('./pages/owner/OwnerJournalPage'))
const OwnerNetworkPage = lazy(() => import('./pages/owner/OwnerNetworkPage'))
const ApplyPage = lazy(() => import('./pages/business/ApplyPage'))
const ApplicationsPage = lazy(() => import('./pages/business/ApplicationsPage'))
const EmployeeTodayPage = lazy(() => import('./pages/employee/EmployeeTodayPage'))
const EmployeeReceiptsPage = lazy(() => import('./pages/employee/EmployeeReceiptsPage'))
const EmployeeScanPage = lazy(() => import('./pages/employee/EmployeeScanPage'))
const AdminApplicationsPage = lazy(() => import('./pages/admin/AdminApplicationsPage'))
const AdminApplicationPage = lazy(() => import('./pages/admin/AdminApplicationPage'))
const AdminWashesPage = lazy(() => import('./pages/admin/AdminWashesPage'))
const AdminComplaintsPage = lazy(() => import('./pages/admin/AdminComplaintsPage'))

export const startRoute: Record<Role, string> = {
  CLIENT: '/washes',
  OWNER: '/owner',
  EMPLOYEE: '/employee',
  ADMIN: '/admin/applications',
}

/** Параметр ?theme= после первой загрузки убирает theme.js; здесь — при переходах внутри приложения. */
function ThemeUrlCleanup() {
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (!params.has('theme')) return
    params.delete('theme')
    const search = params.toString()
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '', hash: location.hash }, { replace: true })
  }, [location, navigate])

  return null
}

const page = (element: ReactNode) => <Suspense fallback={<PageLoading />}>{element}</Suspense>

function roleRoutes(role: Role) {
  switch (role) {
    case 'CLIENT':
      return <>
        <Route path="/washes" element={page(<WashesPage />)} />
        <Route path="/washes/:washId" element={page(<WashDetailsPage />)} />
        <Route path="/booking/:washId" element={page(<BookingPage />)} />
        <Route path="/visits" element={page(<VisitsPage />)} />
        <Route path="/wallet" element={page(<WalletPage />)} />
        <Route path="/payments/:paymentId" element={page(<PaymentReturnPage />)} />
      </>
    case 'OWNER':
      return <>
        <Route path="/owner" element={page(<OwnerDashboardPage />)} />
        <Route path="/owner/washes" element={page(<OwnerWashesPage />)} />
        <Route path="/owner/washes/:washId" element={page(<OwnerWashPage />)} />
        <Route path="/owner/clients" element={page(<OwnerClientsPage />)} />
        <Route path="/owner/journal" element={page(<OwnerJournalPage />)} />
        <Route path="/owner/network" element={page(<OwnerNetworkPage />)} />
        <Route path="/owner/applications" element={page(<ApplicationsPage />)} />
        <Route path="/owner/apply" element={page(<ApplyPage />)} />
        <Route path="/payments/:paymentId" element={page(<PaymentReturnPage />)} />
      </>
    case 'EMPLOYEE':
      return <>
        <Route path="/employee" element={page(<EmployeeTodayPage />)} />
        <Route path="/employee/receipts" element={page(<EmployeeReceiptsPage />)} />
        <Route path="/employee/scan" element={page(<EmployeeScanPage />)} />
      </>
    case 'ADMIN':
      return <>
        <Route path="/admin/applications" element={page(<AdminApplicationsPage />)} />
        <Route path="/admin/applications/:applicationId" element={page(<AdminApplicationPage />)} />
        <Route path="/admin/washes" element={page(<AdminWashesPage />)} />
        <Route path="/admin/complaints" element={page(<AdminComplaintsPage />)} />
      </>
  }
}

function Root() {
  const { status, error, currentUser, snapshot, retry } = useAuth()
  if (status === 'loading' || (status === 'authenticated' && (!snapshot || !currentUser))) {
    return <div className="app-loading"><Brand /><span>Загружаем LanWash…</span></div>
  }
  if (status === 'offline') {
    return (
      <div className="app-loading app-offline">
        <Brand />
        <h1>Не удалось загрузить данные</h1>
        <p>Проверьте интернет. Если связь есть, сервер может быть временно недоступен.</p>
        {error && <small>{error}</small>}
        <Button onClick={retry}>Повторить</Button>
      </div>
    )
  }
  if (status === 'unauthenticated' || !currentUser) {
    return (
      <Routes>
        <Route path="/business/apply" element={page(<ApplyPage />)} />
        <Route path="/business/applications" element={page(<ApplicationsPage />)} />
        <Route path="/business/*" element={<AuthPage app="business" />} />
        <Route path="*" element={<AuthPage app="client" />} />
      </Routes>
    )
  }
  return (
    <>
      {error && <div className="global-error"><ErrorMessage>{error}<button onClick={retry}>Повторить</button></ErrorMessage></div>}
      <Routes>
        <Route element={<AppShell />}>
          {roleRoutes(currentUser.role)}
          <Route path="/profile" element={page(<ProfilePage />)} />
          <Route path="*" element={<Navigate to={startRoute[currentUser.role]} replace />} />
        </Route>
      </Routes>
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeUrlCleanup />
      <ToastProvider>
        <AuthProvider><Root /></AuthProvider>
        <CookieNotice />
      </ToastProvider>
    </BrowserRouter>
  )
}
