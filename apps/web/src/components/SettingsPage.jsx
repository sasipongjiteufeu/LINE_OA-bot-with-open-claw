function SettingsPage() {
  return (
    <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <div className="page-panel p-5">
        <div className="font-semibold text-slate-900">Fallback message</div>
        <textarea
          className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          rows="5"
          defaultValue="ขออภัย ตอนนี้ยังไม่พบคำตอบที่ตรงกับคำถามของคุณ เจ้าหน้าที่จะเข้ามาดูแลต่อให้โดยเร็วที่สุด"
        />
      </div>

      <div className="page-panel p-5">
        <div className="font-semibold text-slate-900">Logging policy</div>
        <div className="mt-3 space-y-3 text-sm text-slate-700">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">Retention: 90 days</div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">PII masking: Enabled</div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">Debug mode: Disabled</div>
        </div>
      </div>
    </section>
  )
}

export default SettingsPage