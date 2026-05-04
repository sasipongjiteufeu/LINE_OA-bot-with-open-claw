import { useEffect, useMemo, useState } from 'react'
import './App.css'
import AnalyticsPage from './components/AnalyticsPage'
import BotHookPage from './components/BotHookPage'
import DocumentsPage from './components/DocumentsPage'
import FaqPage from './components/FaqPage'
import HandoffPage from './components/HandoffPage'
import HandoffIntakePage from './components/HandoffIntakePage'
import PageHeader from './components/PageHeader'
import SatisfactionPage from './components/SatisfactionPage'
import SettingsPage from './components/SettingsPage'
import SidebarNav from './components/SidebarNav'
import ToastChip from './components/ToastChip'
import UsersPage from './components/UsersPage'
import { navItems, pageMeta } from './data/dashboardData'

const pageComponents = {
  documents: DocumentsPage,
  faq: FaqPage,
  handoff: HandoffPage,
  satisfaction: SatisfactionPage,
  analytics: AnalyticsPage,
  bothook: BotHookPage,
  users: UsersPage,
  settings: SettingsPage,
}

function getStandaloneView() {
  if (typeof window === 'undefined') {
    return ''
  }

  const view = new URLSearchParams(window.location.search).get('view')?.trim().toLowerCase() || ''
  const hash = window.location.hash.replace(/^#/, '').trim().toLowerCase()

  if (
    view === 'handoff-intake' ||
    view === 'handoff-liff' ||
    hash === 'handoff-intake' ||
    hash === 'handoff-liff'
  ) {
    return 'handoff-intake'
  }

  return ''
}

function App() {
  const [activePage, setActivePage] = useState('documents')
  const [toastMessage, setToastMessage] = useState('')
  const [headerAction, setHeaderAction] = useState(null)
  const [standaloneView, setStandaloneView] = useState(() => getStandaloneView())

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

  if (standaloneView === 'handoff-intake') {
    return (
      <>
        <HandoffIntakePage onToast={setToastMessage} />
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
      setToastMessage(`Mock action: ${page.action}`)
    }
  }

  const activePageProps = useMemo(() => {
    if (activePage === 'documents') {
      return {
        onRegisterHeaderAction: setHeaderAction,
        onToast: setToastMessage,
      }
    }

    if (activePage === 'faq' || activePage === 'handoff' || activePage === 'bothook') {
      return {
        onToast: setToastMessage,
      }
    }

    return {}
  }, [activePage])

  return (
    <div className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <div>
          <div className="text-lg font-bold text-slate-900">LINE Bot Backoffice</div>
          <div className="mt-1 text-sm text-slate-500">Customer Project</div>
        </div>

        <SidebarNav items={navItems} activePage={activePage} onChange={setActivePage} />
      </aside>

      <main className="dashboard-main">
        <PageHeader page={page} onAction={handleHeaderAction} />
        <div className="space-y-6">
          <ActivePage {...activePageProps} />
        </div>
      </main>

      <ToastChip message={toastMessage} />
    </div>
  )
}

export default App
