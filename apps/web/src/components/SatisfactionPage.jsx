import { feedbackMetrics, recentFeedback } from '../data/dashboardData'

function SatisfactionPage() {
  return (
    <section className="space-y-5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        {feedbackMetrics.map((metric) => (
          <div key={metric.label} className="page-panel p-4">
            <div className="text-xs text-slate-500">{metric.label}</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{metric.value}</div>
            <div className="mt-1 text-xs text-slate-500">{metric.detail}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="page-panel p-4">
          <div className="font-semibold text-slate-900">Top failed intents</div>
          <div className="mt-3 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span>เอกสารเฉพาะทาง / ไม่พบในระบบ</span>
              <span className="text-slate-500">84</span>
            </div>
            <div className="flex items-center justify-between">
              <span>ขั้นตอนการเงิน / เบิกจ่ายซับซ้อน</span>
              <span className="text-slate-500">61</span>
            </div>
            <div className="flex items-center justify-between">
              <span>ติดต่อเจ้าหน้าที่</span>
              <span className="text-slate-500">29</span>
            </div>
          </div>
        </div>

        <div className="page-panel p-4">
          <div className="font-semibold text-slate-900">Recent feedback</div>
          <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 text-left">Time</th>
                  <th className="px-3 py-2 text-left">User</th>
                  <th className="px-3 py-2 text-left">Score</th>
                  <th className="px-3 py-2 text-left">Context</th>
                </tr>
              </thead>
              <tbody>
                {recentFeedback.map((item) => (
                  <tr key={`${item.user}-${item.time}`} className="border-t border-slate-100">
                    <td className="px-3 py-2">{item.time}</td>
                    <td className="px-3 py-2">{item.user}</td>
                    <td className="px-3 py-2">{item.score}</td>
                    <td className="px-3 py-2">{item.context}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}

export default SatisfactionPage