function SettingsPage() {
  return (
    <section className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <div className="page-panel p-5">
        <div className="font-semibold text-slate-900">ข้อความ fallback</div>
        <textarea
          className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          rows="5"
          defaultValue="ขออภัย ตอนนี้ยังไม่พบคำตอบที่ตรงกับคำถามของคุณ เจ้าหน้าที่จะเข้ามาดูแลต่อให้โดยเร็วที่สุด"
        />
      </div>

      <div className="page-panel p-5">
        <div className="font-semibold text-slate-900">นโยบายการเก็บล็อก</div>
        <div className="mt-3 space-y-3 text-sm text-slate-700">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            ระยะเวลาเก็บข้อมูล: 90 วัน
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            ปิดบังข้อมูลส่วนบุคคล: เปิดใช้งาน
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            โหมดดีบัก: ปิดใช้งาน
          </div>
        </div>
      </div>
    </section>
  )
}

export default SettingsPage
