import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './auth/AuthContext'
import AppShell from './components/AppShell'
import { Brand, ErrorMessage } from './components/ui'
import AuthPage from './pages/AuthPage'
import WashesPage from './pages/WashesPage'
import WashDetailsPage from './pages/WashDetailsPage'
import VisitsPage from './pages/VisitsPage'
import WalletPage from './pages/WalletPage'
import ProfilePage from './pages/ProfilePage'
import BookingPage from './pages/BookingPage'
import CookieNotice from './components/CookieNotice'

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

function ProtectedApp() {
  const { status, error, refresh } = useAuth()
  if (status === 'loading') return <div className="app-loading"><Brand /><span>Загружаем LanWash…</span></div>
  if (status === 'unauthenticated') return <AuthPage />
  return (
    <>
      {error && <div className="global-error"><ErrorMessage>{error}<button onClick={() => void refresh()}>Повторить</button></ErrorMessage></div>}
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/washes" element={<WashesPage />} />
          <Route path="/washes/:washId" element={<WashDetailsPage />} />
          <Route path="/booking/:washId" element={<BookingPage />} />
          <Route path="/visits" element={<VisitsPage />} />
          <Route path="/wallet" element={<WalletPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/washes" replace />} />
        </Route>
      </Routes>
    </>
  )
}

export default function App() {
  return <BrowserRouter><ThemeUrlCleanup /><AuthProvider><ProtectedApp /></AuthProvider><CookieNotice /></BrowserRouter>
}
