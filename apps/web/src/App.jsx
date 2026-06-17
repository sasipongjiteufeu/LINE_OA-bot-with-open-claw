import { useEffect, useState } from 'react'
import './App.css'
import DocumentsPage from './components/DocumentsPage'
import HandoffPage from './components/HandoffPage'
import HandoffIntakePage from './components/HandoffIntakePage'
import LineReportPage from './components/LineReportPage'
import PageHeader from './components/PageHeader'
import SatisfactionVotePage from './components/SatisfactionVotePage'
import SidebarNav from './components/SidebarNav'
import ToastChip from './components/ToastChip'
import UsersPage from './components/UsersPage'
import { navItems, pageMeta } from './data/dashboardData'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
)
const API_REQUEST_HEADERS = API_BASE_URL.includes('ngrok')
  ? { 'ngrok-skip-browser-warning': '1' }
  : {}
const AUTH_STORAGE_KEY = 'lineoa-dashboard-authenticated'
const AUTH_NAME_STORAGE_KEY = 'lineoa-dashboard-name'
const AUTH_USER_STORAGE_KEY = 'lineoa-dashboard-user'
const LIFF_ID = import.meta.env.VITE_LIFF_ID?.trim() || ''

const pageComponents = {
  documents: DocumentsPage,
  handoff: HandoffPage,
  satisfaction: LineReportPage,
  users: UsersPage,
}

function isLikelyLineClient() {
  if (typeof navigator === 'undefined') {
    return false
  }

  const userAgent = navigator.userAgent || ''

  return /Line\/|LIFF|LIFFSDK/i.test(userAgent)
}

function hasLiffLaunchParams(searchParams) {
  return [
    'liff.state',
    'liff.referrer',
    'liffClientId',
    'access_token',
    'id_token',
    'code',
  ].some((key) => searchParams.has(key))
}

function getStandaloneView() {
  if (typeof window === 'undefined') {
    return ''
  }

  const searchParams = new URLSearchParams(window.location.search)
  const view = searchParams.get('view')?.trim().toLowerCase() || ''
  const hash = window.location.hash.replace(/^#/, '').trim().toLowerCase()

  if (
    view === 'handoff-intake' ||
    view === 'handoff-liff' ||
    hash === 'handoff-intake' ||
    hash === 'handoff-liff'
  ) {
    return 'handoff-intake'
  }

  if (
    view === 'satisfaction-vote' ||
    view === 'satisfaction' ||
    hash === 'satisfaction-vote' ||
    hash === 'satisfaction'
  ) {
    return 'satisfaction-vote'
  }

  if (LIFF_ID && (hasLiffLaunchParams(searchParams) || isLikelyLineClient())) {
    return 'handoff-intake'
  }

  return ''
}

async function authenticateDashboardUser(username, password) {
  let response

  try {
    response = await fetch(`${API_BASE_URL}/login/authenticate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...API_REQUEST_HEADERS,
      },
      body: JSON.stringify({ username, password }),
    })
  } catch {
    throw new Error(`Cannot connect to API at ${API_BASE_URL}`)
  }

  const data = await response.json().catch(() => null)

  if (!response.ok) {
    const errorText = Array.isArray(data?.message)
      ? data.message.join(', ')
      : data?.message || ''
    throw new Error(errorText || `Login failed with status ${response.status}`)
  }

  if (!data?.authenticated) {
    return null
  }

  return data.user || { name: null, username }
}

function normalizeDashboardUser(user = {}) {
  return {
    id: user.id || '',
    name: user.name || 'ระบบ',
    username: user.username || '',
  }
}

function readStoredDashboardUser() {
  if (typeof window === 'undefined') {
    return normalizeDashboardUser()
  }

  const storedUser = window.localStorage.getItem(AUTH_USER_STORAGE_KEY)

  if (storedUser) {
    try {
      return normalizeDashboardUser(JSON.parse(storedUser))
    } catch {
      window.localStorage.removeItem(AUTH_USER_STORAGE_KEY)
    }
  }

  return normalizeDashboardUser({
    name: window.localStorage.getItem(AUTH_NAME_STORAGE_KEY),
  })
}

function LoginPage({ onLogin, onToast = () => {} }) {
  const [form, setForm] = useState({
    username: '',
    password: '',
  })
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()

    const username = form.username.trim()
    const password = form.password

    if (!username || !password) {
      setErrorMessage('Username and password are required.')
      return
    }

    setIsSubmitting(true)
    setErrorMessage('')

    try {
      const authenticatedUser = await authenticateDashboardUser(username, password)

      if (!authenticatedUser) {
        setErrorMessage('Invalid username or password.')
        return
      }

      onLogin(normalizeDashboardUser({ ...authenticatedUser, username }))
      onToast('Logged in')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="standalone-shell">
      <section className="mx-auto flex min-h-screen w-full max-w-md items-center px-4 py-8 sm:px-6">
        <form
          className="w-full rounded-[1.5rem] border border-slate-200 bg-white/95 p-6 shadow-[0_30px_80px_rgba(15,23,42,0.14)]"
          onSubmit={handleSubmit}
        >
          <div className="text-2xl font-bold text-slate-950">Dashboard Login</div>
          <div className="mt-2 text-sm text-slate-600">Sign in before using the admin pages.</div>

          <div className="mt-6 grid grid-cols-1 gap-4">
            <div>
              <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                Username
              </label>
              <input
                type="text"
                value={form.username}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    username: event.target.value,
                  }))
                }
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                autoComplete="username"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                Password
              </label>
              <input
                type="password"
                value={form.password}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    password: event.target.value,
                  }))
                }
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                autoComplete="current-password"
              />
            </div>
          </div>

          {errorMessage ? (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {errorMessage}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 w-full rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isSubmitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  )
}

function App() {
  const [activePage, setActivePage] = useState('documents')
  const [toastMessage, setToastMessage] = useState('')
  const [headerAction, setHeaderAction] = useState(null)
  const [standaloneView, setStandaloneView] = useState(() => getStandaloneView())
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    if (typeof window === 'undefined') {
      return false
    }

    return window.localStorage.getItem(AUTH_STORAGE_KEY) === 'true'
  })
  const [dashboardUser, setDashboardUser] = useState(() => readStoredDashboardUser())

  useEffect(() => {
    if (!toastMessage) {
      return undefined
    }

    const timer = window.setTimeout(() => setToastMessage(''), 2400)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  useEffect(() => {
    setHeaderAction(null)
  }, [activePage])

  useEffect(() => {
    function syncStandaloneView() {
      setStandaloneView(getStandaloneView())
    }

    window.addEventListener('hashchange', syncStandaloneView)
    window.addEventListener('popstate', syncStandaloneView)

    return () => {
      window.removeEventListener('hashchange', syncStandaloneView)
      window.removeEventListener('popstate', syncStandaloneView)
    }
  }, [])

  const activePageProps =
    activePage === 'documents'
      ? {
          onRegisterHeaderAction: setHeaderAction,
          onToast: setToastMessage,
        }
        : activePage === 'handoff' || activePage === 'users'
        ? {
            onToast: setToastMessage,
            currentAssigneeName: dashboardUser.name,
          }
        : activePage === 'satisfaction'
        ? {
            currentUser: dashboardUser,
          }
        : {}

  if (standaloneView === 'handoff-intake') {
    return (
      <>
        <HandoffIntakePage onToast={setToastMessage} />
        <ToastChip message={toastMessage} />
      </>
    )
  }

  if (standaloneView === 'satisfaction-vote') {
    return (
      <>
        <SatisfactionVotePage onToast={setToastMessage} />
        <ToastChip message={toastMessage} />
      </>
    )
  }

  if (!isAuthenticated) {
    return (
      <>
        <LoginPage
          onLogin={(user) => {
            const nextUser = normalizeDashboardUser(user)
            window.localStorage.setItem(AUTH_STORAGE_KEY, 'true')
            window.localStorage.setItem(AUTH_NAME_STORAGE_KEY, nextUser.name)
            window.localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(nextUser))
            setDashboardUser(nextUser)
            setIsAuthenticated(true)
          }}
          onToast={setToastMessage}
        />
        <ToastChip message={toastMessage} />
      </>
    )
  }

  const page = pageMeta[activePage]
  const ActivePage = pageComponents[activePage]

  function handleHeaderAction() {
    if (typeof headerAction === 'function') {
      headerAction()
      return
    }

    if (page?.action) {
      setToastMessage(`การทำงานตัวอย่าง: ${page.action}`)
    }
  }

  function handleLogout() {
    window.localStorage.removeItem(AUTH_STORAGE_KEY)
    window.localStorage.removeItem(AUTH_NAME_STORAGE_KEY)
    window.localStorage.removeItem(AUTH_USER_STORAGE_KEY)
    setDashboardUser(normalizeDashboardUser())
    setIsAuthenticated(false)
    setToastMessage('Logged out')
  }

  return (
    <div className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <div>
          <div className="text-lg font-bold text-slate-900">ระบบจัดการ LINE Bot</div>
          <div className="mt-1 text-sm text-slate-500">โปรเจกต์ลูกค้า</div>
        </div>

        <SidebarNav items={navItems} activePage={activePage} onChange={setActivePage} />
      </aside>

      <main className="dashboard-main">
        <PageHeader
          page={page}
          currentUser={dashboardUser}
          onAction={handleHeaderAction}
          onLogout={handleLogout}
        />
        <div className="space-y-6">
          <ActivePage {...activePageProps} />
        </div>
      </main>

      <ToastChip message={toastMessage} />
    </div>
  )
}

export default App
