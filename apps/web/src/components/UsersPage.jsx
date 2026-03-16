function UsersPage() {
  return (
    <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
      <div className="page-panel p-5">
        <div className="text-sm text-slate-500">Role</div>
        <div className="mt-2 text-xl font-bold text-slate-900">Admin</div>
        <p className="mt-2 text-sm text-slate-600">จัดการเอกสาร, FAQ, การตั้งค่าระบบ และสิทธิ์ผู้ใช้ทั้งหมด</p>
      </div>

      <div className="page-panel p-5">
        <div className="text-sm text-slate-500">Role</div>
        <div className="mt-2 text-xl font-bold text-slate-900">Editor</div>
        <p className="mt-2 text-sm text-slate-600">ดูแลเนื้อหาเอกสารและคำตอบ FAQ โดยไม่แตะการตั้งค่าระบบหลัก</p>
      </div>

      <div className="page-panel p-5">
        <div className="font-semibold text-slate-900">Active users</div>
        <div className="mt-3 space-y-3 text-sm text-slate-700">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <span>Ploy S.</span>
            <span>Admin</span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <span>Nat T.</span>
            <span>Editor</span>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <span>Ann P.</span>
            <span>Editor</span>
          </div>
        </div>
      </div>
    </section>
  )
}

export default UsersPage