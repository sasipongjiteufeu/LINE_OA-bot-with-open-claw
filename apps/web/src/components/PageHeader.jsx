function PageHeader({ page, onAction }) {
  return (
    <header className="dashboard-header">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{page.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{page.description}</p>
      </div>

      {page.action ? (
        <button
          type="button"
          onClick={() => onAction(`Mock action: ${page.action}`)}
          className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          + {page.action}
        </button>
      ) : null}
    </header>
  )
}

export default PageHeader