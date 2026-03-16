function SidebarNav({ items, activePage, onChange }) {
  return (
    <nav className="mt-8 space-y-2 text-sm">
      {items.map((item) => {
        const active = item.key === activePage

        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(item.key)}
            className={[
              'nav-btn w-full rounded-xl px-3 py-2 text-left transition',
              active
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
            ].join(' ')}
          >
            {item.label}
          </button>
        )
      })}
    </nav>
  )
}

export default SidebarNav