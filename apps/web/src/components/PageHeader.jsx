function PageHeader({ page, currentUser, onAction, onLogout }) {
  const displayName = currentUser?.name || 'ระบบ'
  const username = currentUser?.username || ''

  return (
    <header className="dashboard-header">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{page.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{page.description}</p>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {page.action ? (
          <button
            type="button"
            onClick={onAction}
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            + {page.action}
          </button>
        ) : null}
        <div className="min-w-0 rounded-xl border border-slate-200 bg-white/90 px-4 py-2 text-right shadow-sm">
          <div className="max-w-48 truncate text-sm font-semibold text-slate-900">{displayName}</div>
          {username ? (
            <div className="max-w-48 truncate text-xs text-slate-500">@{username}</div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
        >
          Log out
        </button>
      </div>
    </header>
  )
}

export default PageHeader
