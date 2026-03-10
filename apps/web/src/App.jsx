import { useMemo, useState } from 'react'

const NAV_ITEMS = [
  {
    key: 'documents',
    label: 'Documents',
    title: 'Documents',
    description: 'Upload and manage source documents for your LINE OA bot.',
  },
  {
    key: 'faq',
    label: 'FAQ / Q&A',
    title: 'FAQ / Q&A',
    description: 'Maintain keyword-based answers for fast responses.',
  },
  {
    key: 'handoff',
    label: 'Handoff Inbox',
    title: 'Handoff Inbox',
    description: 'Review chats that require staff follow-up.',
  },
  {
    key: 'satisfaction',
    label: 'Satisfaction',
    title: 'Satisfaction',
    description: 'Track user feedback and quality trends.',
  },
  {
    key: 'analytics',
    label: 'Analytics',
    title: 'Analytics',
    description: 'See usage, keyword hits, and response performance.',
  },
  {
    key: 'bothook',
    label: 'Bot Hook',
    title: 'Bot Hook',
    description: 'Configure API connection for the chatbot backend.',
  },
  {
    key: 'users',
    label: 'Users & Roles',
    title: 'Users & Roles',
    description: 'Manage backoffice users and permissions.',
  },
  {
    key: 'settings',
    label: 'Settings',
    title: 'Settings',
    description: 'Configure global project settings.',
  },
]

const DOCUMENT_ROWS = [
  {
    title: 'Leave Request Form',
    category: 'HR',
    tags: 'Form',
    updatedAt: '2026-02-24',
    status: 'Published',
  },
  {
    title: 'Travel Expense Policy',
    category: 'Finance',
    tags: 'Policy',
    updatedAt: '2026-02-22',
    status: 'Draft',
  },
]

const FAQ_ROWS = [
  {
    question: 'How can I request leave?',
    answer: 'Open the leave form and submit it to your manager.',
    linkDoc: 'Leave Request Form',
    status: 'Published',
  },
  {
    question: 'How do I reimburse travel expenses?',
    answer: 'Follow the travel expense policy and attach receipts.',
    linkDoc: 'Travel Expense Policy',
    status: 'Draft',
  },
]

function DocumentsPage() {
  return (
    <section className="space-y-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <input
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          placeholder="Search documents / keywords..."
        />
        <select className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option>All Categories</option>
          <option>HR</option>
          <option>Finance</option>
          <option>Operations</option>
        </select>
        <select className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option>All Tags</option>
          <option>Form</option>
          <option>Policy</option>
          <option>Guide</option>
        </select>
        <select className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option>All Status</option>
          <option>Published</option>
          <option>Draft</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 text-left">Title</th>
              <th className="px-4 py-3 text-left">Category</th>
              <th className="px-4 py-3 text-left">Tags</th>
              <th className="px-4 py-3 text-left">Updated</th>
              <th className="px-4 py-3 text-left">Status</th>
            </tr>
          </thead>
          <tbody>
            {DOCUMENT_ROWS.map((row) => (
              <tr key={row.title} className="border-t">
                <td className="px-4 py-3 font-medium">{row.title}</td>
                <td className="px-4 py-3">{row.category}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex rounded-lg bg-slate-100 px-2 py-1">{row.tags}</span>
                </td>
                <td className="px-4 py-3">{row.updatedAt}</td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-lg px-2 py-1 ${
                      row.status === 'Published'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {row.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function FaqPage() {
  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">FAQ / Q&A</h2>
          <p className="mt-1 text-sm text-slate-600">
            Match user keywords with quick answers and linked documents.
          </p>
        </div>
        <button className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">
          + New FAQ
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <input
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          placeholder="Search question or keyword..."
        />
        <select className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option>All Tags</option>
          <option>HR</option>
          <option>Finance</option>
        </select>
        <select className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option>All Status</option>
          <option>Published</option>
          <option>Draft</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 text-left">Question / Keyword</th>
              <th className="px-4 py-3 text-left">Answer</th>
              <th className="px-4 py-3 text-left">Linked Doc</th>
              <th className="px-4 py-3 text-left">Status</th>
            </tr>
          </thead>
          <tbody>
            {FAQ_ROWS.map((row) => (
              <tr key={row.question} className="border-t">
                <td className="px-4 py-3 font-medium">{row.question}</td>
                <td className="px-4 py-3 text-slate-700">{row.answer}</td>
                <td className="px-4 py-3 underline">{row.linkDoc}</td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-lg px-2 py-1 ${
                      row.status === 'Published'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {row.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function PlaceholderPage({ title, text }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{text}</p>
    </section>
  )
}

function App() {
  const [activePage, setActivePage] = useState('documents')
  const activeConfig = useMemo(
    () => NAV_ITEMS.find((item) => item.key === activePage) ?? NAV_ITEMS[0],
    [activePage],
  )

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="flex min-h-screen">
        <aside className="w-64 border-r border-slate-200 bg-white p-4">
          <div className="text-lg font-bold">LINE Bot Backoffice</div>
          <div className="mt-1 text-sm text-slate-500">Customer Project</div>

          <nav className="mt-6 space-y-1 text-sm">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActivePage(item.key)}
                className={`w-full rounded-lg px-3 py-2 text-left hover:bg-slate-100 ${
                  activePage === item.key ? 'bg-slate-100 font-semibold' : ''
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </aside>

        <main className="flex-1 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold">{activeConfig.title}</h1>
              <p className="mt-1 text-sm text-slate-600">{activeConfig.description}</p>
            </div>
            {activePage === 'documents' && (
              <button className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">
                + Upload
              </button>
            )}
          </div>

          <div className="mt-6">
            {activePage === 'documents' && <DocumentsPage />}
            {activePage === 'faq' && <FaqPage />}
            {activePage === 'handoff' && (
              <PlaceholderPage
                title="Handoff Inbox"
                text="Queue tickets that need a human reply and convert solved answers into FAQ."
              />
            )}
            {activePage === 'satisfaction' && (
              <PlaceholderPage
                title="Satisfaction Report"
                text="Track positive and negative feedback, plus average user rating."
              />
            )}
            {activePage === 'analytics' && (
              <PlaceholderPage
                title="Analytics"
                text="Show DAU, top intents, FAQ hit rate, and average response time."
              />
            )}
            {activePage === 'bothook' && (
              <PlaceholderPage
                title="Bot Hook"
                text="Connect your LINE OA API credentials and test bot search endpoint."
              />
            )}
            {activePage === 'users' && (
              <PlaceholderPage
                title="Users & Roles"
                text="Manage admin/editor access for the backoffice."
              />
            )}
            {activePage === 'settings' && (
              <PlaceholderPage
                title="Settings"
                text="Set project-level options, fallback behavior, and logging."
              />
            )}
          </div>
        </main>
      </div>
    </div>
  )
}

export default App
