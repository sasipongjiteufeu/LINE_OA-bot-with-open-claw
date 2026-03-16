function BotHookPage({ onToast }) {
  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="page-panel p-5">
        <div className="font-semibold text-slate-900">LINE API Key</div>

        <div className="mt-3">
          <label className="text-xs text-slate-600">API Line Base</label>
          <input
            type="password"
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            placeholder="xxxxx.xxxxx.xxx.xxx.xxxx"
          />
        </div>

        <button
          type="button"
          className="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          onClick={() => onToast('Connect API Key from LINE')}
        >
          Connect API Key from LINE
        </button>

        <div className="mt-2 text-xs text-slate-500">
          Use header: Authorization: Bearer &lt;token&gt;
        </div>
      </div>

      <div className="page-panel p-5">
        <div className="font-semibold text-slate-900">Test search</div>
        <div className="mt-2">
          <input
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            placeholder="พิมพ์คำถาม เช่น ขอเอกสารไปราชการ"
          />
          <button
            type="button"
            className="mt-2 w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            onClick={() => onToast('Run search /api/bot/search')}
          >
            Run
          </button>
        </div>
      </div>
    </section>
  )
}

export default BotHookPage