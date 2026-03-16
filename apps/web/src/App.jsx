import { useEffect, useMemo, useState } from 'react'
import './App.css'
import AnalyticsPage from './components/AnalyticsPage'
import BotHookPage from './components/BotHookPage'
import DocumentsPage from './components/DocumentsPage'
import FaqPage from './components/FaqPage'
import HandoffPage from './components/HandoffPage'
import PageHeader from './components/PageHeader'
import SatisfactionPage from './components/SatisfactionPage'
import SettingsPage from './components/SettingsPage'
import SidebarNav from './components/SidebarNav'
import ToastChip from './components/ToastChip'
import UsersPage from './components/UsersPage'
import { navItems, pageMeta, tickets } from './data/dashboardData'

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

function App() {
  const [activePage, setActivePage] = useState('documents')
  const [toastMessage, setToastMessage] = useState('')
  const [selectedTicket, setSelectedTicket] = useState(tickets[0])

  useEffect(() => {
    if (!toastMessage) {
      return undefined
    }

    const timer = window.setTimeout(() => setToastMessage(''), 2400)
    return () => window.clearTimeout(timer)
  }, [toastMessage])

  const page = pageMeta[activePage]
  const ActivePage = pageComponents[activePage]

  const activePageProps = useMemo(() => {
    if (activePage === 'handoff') {
      return {
        onToast: setToastMessage,
        selectedTicket,
        onSelectTicket: setSelectedTicket,
      }
    }

    if (activePage === 'documents' || activePage === 'faq' || activePage === 'bothook') {
      return {
        onToast: setToastMessage,
      }
    }

    return {}
  }, [activePage, selectedTicket])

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
        <PageHeader page={page} onAction={setToastMessage} />
        <div className="space-y-6">
          <ActivePage {...activePageProps} />
        </div>
      </main>

      <ToastChip message={toastMessage} />
    </div>
  )
}

export default App