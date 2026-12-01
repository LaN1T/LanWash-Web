import { lazy, Suspense, useEffect } from 'react'
import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import type { Role } from './api/types'
import { AuthProvider, useAuth } from './auth/AuthContext'
import AppShell from './components/AppShell'
import { Brand, ErrorMessage, PageLoading, ToastProvider } from './components/ui'
import AuthPage from './pages/AuthPage'
import CookieNotice from './components/CookieNotice'
import ErrorPage from './components/ErrorPage'
import AppErrorBoundary from './components/AppErrorBoundary'
import { syncAnalytics } from './analytics'
import { authRedirectPath } from './domain/navigation'

// Экраны каждой роли грузятся отдельными чанками: клиент не скачивает код кассы и администратора, и наоборот.
const WashesPage = lazy(() => import('./pages/WashesPage'))
const WashDetailsPage = lazy(() => import('./pages/WashDetailsPage'))
const BookingPage = lazy(() => import('./pages/BookingPage'))
const VisitsPage = lazy(() => import('./pages/VisitsPage'))
const WalletPage = lazy(() => import('./pages/WalletPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const PaymentReturnPage = lazy(() => import('./pages/PaymentReturnPage'))
const SchedulePage = lazy(() => import('./pages/schedule/SchedulePage'))
const OwnerDashboardPage = lazy(() => import('./pages/owner/OwnerDashboardPage'))
const OwnerWashesPage = lazy(() => import('./pages/owner/OwnerWashesPage'))
const OwnerWashPage = lazy(() => import('./pages/owner/OwnerWashPage'))
const OwnerClientsPage = lazy(() => import('./pages/owner/OwnerClientsPage'))
const OwnerClientPage = lazy(() => import('./pages/owner/OwnerClientPage'))
const OwnerJournalPage = lazy(() => import('./pages/owner/OwnerJournalPage'))
const OwnerNetworkPage = lazy(() => import('./pages/owner/OwnerNetworkPage'))
const OwnerBrandingPage = lazy(() => import('./pages/owner/OwnerBrandingPage'))
const OwnerManagePage = lazy(() => import('./pages/owner/OwnerManagePage'))
const OwnerLoyaltyPage = lazy(() => import('./pages/owner/OwnerLoyaltyPage'))
const OwnerPlansPage = lazy(() => import('./pages/owner/OwnerPlansPage'))
const OwnerEventsPage = lazy(() => import('./pages/owner/OwnerEventsPage'))
const OwnerReviewsPage = lazy(() => import('./pages/owner/OwnerReviewsPage'))
const ApplyPage = lazy(() => import('./pages/business/ApplyPage'))
const ApplicationsPage = lazy(() => import('./pages/business/ApplicationsPage'))
const EmployeeTodayPage = lazy(() => import('./pages/employee/EmployeeTodayPage'))
const EmployeeReceiptsPage = lazy(() => import('./pages/employee/EmployeeReceiptsPage'))
const EmployeeScanPage = lazy(() => import('./pages/employee/EmployeeScanPage'))
const AdminApplicationsPage = lazy(() => import('./pages/admin/AdminApplicationsPage'))
const AdminApplicationPage = lazy(() => import('./pages/admin/AdminApplicationPage'))
const AdminWashesPage = lazy(() => import('./pages/admin/AdminWashesPage'))
const AdminComplaintsPage = lazy(() => import('./pages/admin/AdminComplaintsPage'))
const AdminInvoicesPage = lazy(() => import('./pages/admin/AdminInvoicesPage'))

/** Параметр ?theme= после первой загрузки убирает theme.js; здесь — при переходах внутри приложения. */
function ThemeUrlCleanup() {
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => { syncAnalytics(location.pathname) }, [location.pathname])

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
        <Route path="/owner/schedule" element={page(<SchedulePage />)} />
        <Route path="/owner/washes" element={page(<OwnerWashesPage />)} />
        <Route path="/owner/washes/:washId" element={page(<OwnerWashPage />)} />
        <Route path="/owner/clients" element={page(<OwnerClientsPage />)} />
        <Route path="/owner/clients/:clientId" element={page(<OwnerClientPage />)} />
        <Route path="/owner/journal" element={page(<OwnerJournalPage />)} />
        <Route path="/owner/network" element={page(<OwnerNetworkPage />)} />
        <Route path="/owner/branding" element={page(<OwnerBrandingPage />)} />
        <Route path="/owner/manage" element={page(<OwnerManagePage />)} />
        <Route path="/owner/manage/loyalty" element={page(<OwnerLoyaltyPage />)} />
        <Route path="/owner/manage/subscriptions" element={page(<OwnerPlansPage />)} />
        <Route path="/owner/events" element={page(<OwnerEventsPage />)} />
        <Route path="/owner/reviews" element={page(<OwnerReviewsPage />)} />
        <Route path="/owner/applications" element={page(<ApplicationsPage />)} />
        <Route path="/owner/apply" element={page(<ApplyPage />)} />
        <Route path="/payments/:paymentId" element={page(<PaymentReturnPage />)} />
      </>
    case 'EMPLOYEE':
      return <>
        <Route path="/employee" element={page(<EmployeeTodayPage />)} />
        <Route path="/employee/schedule" element={page(<SchedulePage />)} />
        <Route path="/employee/receipts" element={page(<EmployeeReceiptsPage />)} />
        <Route path="/employee/scan" element={page(<EmployeeScanPage />)} />
      </>
    case 'ADMIN':
      return <>
        <Route path="/admin/applications" element={page(<AdminApplicationsPage />)} />
        <Route path="/admin/applications/:applicationId" element={page(<AdminApplicationPage />)} />
        <Route path="/admin/washes" element={page(<AdminWashesPage />)} />
        <Route path="/admin/schedule" element={page(<SchedulePage />)} />
        <Route path="/admin/invoices" element={page(<AdminInvoicesPage />)} />
        <Route path="/admin/complaints" element={page(<AdminComplaintsPage />)} />
      </>
  }
}

function routeErrorKind(pathname: string, role: Role) {
  const required = pathname.startsWith('/owner') ? 'OWNER' : pathname.startsWith('/employee') ? 'EMPLOYEE' : pathname.startsWith('/admin') ? 'ADMIN' : null
  return required && required !== role ? 'forbidden' : 'not-found'
}

function Root() {
  const { status, error, currentUser, snapshot, retry } = useAuth()
  const location = useLocation()
  if (status === 'loading' || (status === 'authenticated' && (!snapshot || !currentUser))) {
    return <div className="app-loading" role="status"><div className="app-loading-brand"><Brand /><span className="app-loading-caption">Ваша мойка. Ваша выгода.</span></div><span className="app-loading-progress" aria-hidden="true"><i /></span><span className="app-loading-note">Открываем LanWash…</span></div>
  }
  if (status === 'offline') return <ErrorPage kind="offline" message={error ?? undefined} onRetry={retry} />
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
  const redirect = authRedirectPath(location.pathname, currentUser.role)
  if (redirect) return <Navigate to={redirect} replace />
  return (
    <>
      {error && <div className="global-error"><ErrorMessage>{error}<button onClick={retry}>Повторить</button></ErrorMessage></div>}
      <Routes>
        <Route element={<AppShell />}>
          {roleRoutes(currentUser.role)}
          <Route path="/profile" element={page(<ProfilePage />)} />
          <Route path="*" element={<ErrorPage kind={routeErrorKind(location.pathname, currentUser.role)} />} />
        </Route>
      </Routes>
    </>
  )
}

export default function App() {
  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <ThemeUrlCleanup />
        <ToastProvider>
          <AuthProvider><Root /></AuthProvider>
          <CookieNotice />
        </ToastProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  )
}
