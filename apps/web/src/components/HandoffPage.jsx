import StatusBadge from './StatusBadge'
import { tickets } from '../data/dashboardData'

function HandoffPage({ onToast, selectedTicket, onSelectTicket }) {
  return (
    <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <div className="page-panel p-5 lg:col-span-2">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-lg font-bold text-slate-900">Handoff Inbox</div>
            <div className="mt-1 text-sm text-slate-600">
              คำถามที่บอทยังตอบไม่ได้จะถูกส่งต่อให้เจ้าหน้าที่ พร้อมใช้สร้าง FAQ ย้อนกลับได้
            </div>
          </div>

          <select className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
            <option>All</option>
            <option>Unassigned</option>
            <option>In progress</option>
            <option>Resolved</option>
          </select>
        </div>

        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left">User</th>
                <th className="px-4 py-3 text-left">Question</th>
                <th className="px-4 py-3 text-left">Time</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((ticket) => {
                const active = selectedTicket.user === ticket.user

                return (
                  <tr key={`${ticket.user}-${ticket.time}`} className="border-t border-slate-100">
                    <td className="px-4 py-3 font-medium text-slate-900">{ticket.user}</td>
                    <td className="px-4 py-3">{ticket.question}</td>
                    <td className="px-4 py-3">{ticket.time}</td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={ticket.tone}>{ticket.status}</StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        className={[
                          'rounded-lg border px-3 py-1.5',
                          active
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 hover:bg-slate-50',
                        ].join(' ')}
                        onClick={() => onSelectTicket(ticket)}
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-xs text-slate-500">
          TOR mapping: ถ้าบอทยังตอบไม่ได้ ระบบต้องส่งต่อให้เจ้าหน้าที่พร้อมติดตามสถานะการตอบกลับ
        </p>
      </div>

      <div className="page-panel p-5">
        <div className="text-lg font-bold text-slate-900">Ticket</div>
        <div className="mt-1 text-sm text-slate-600">ตอบกลับผู้ใช้และแปลงคำตอบที่ดีเป็น FAQ ได้ทันที</div>

        <div className="mt-4">
          <label className="text-xs text-slate-600">User</label>
          <div className="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
            {selectedTicket.user}
          </div>
        </div>

        <div className="mt-3">
          <label className="text-xs text-slate-600">Question</label>
          <div className="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
            {selectedTicket.question}
          </div>
        </div>

        <div className="mt-3">
          <label className="text-xs text-slate-600">Staff Reply</label>
          <textarea
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            rows="5"
            placeholder="พิมพ์คำตอบเจ้าหน้าที่..."
          />
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2">
          <button
            type="button"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            onClick={() => onToast(`Send reply to ${selectedTicket.user}`)}
          >
            Send reply to LINE
          </button>
          <button
            type="button"
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50"
            onClick={() => onToast(`Convert ticket to FAQ: ${selectedTicket.user}`)}
          >
            Convert to FAQ
          </button>
          <button
            type="button"
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm hover:bg-slate-50"
            onClick={() => onToast(`Link document for ${selectedTicket.user}`)}
          >
            Link Document
          </button>
        </div>
      </div>
    </section>
  )
}

export default HandoffPage