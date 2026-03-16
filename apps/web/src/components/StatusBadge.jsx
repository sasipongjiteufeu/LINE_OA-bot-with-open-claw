function StatusBadge({ children, tone }) {
  const styles = {
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-700',
  }

  return (
    <span className={`inline-flex rounded-lg px-2 py-1 ${styles[tone] ?? 'bg-slate-100 text-slate-700'}`}>
      {children}
    </span>
  )
}

export default StatusBadge