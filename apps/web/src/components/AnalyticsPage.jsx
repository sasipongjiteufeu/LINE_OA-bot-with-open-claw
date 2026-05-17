import KeywordCard from './KeywordCard'
import { metrics } from '../data/dashboardData'

function AnalyticsPage() {
  return (
    <section className="space-y-5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="page-panel p-4">
            <div className="text-xs text-slate-500">{metric.label}</div>
            <div className="mt-2 text-3xl font-bold text-slate-900">{metric.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="page-panel p-5 xl:col-span-2">
          <div className="font-semibold text-slate-900">คีย์เวิร์ดยอดนิยม</div>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <KeywordCard label="ขอเอกสารไปราชการ" value="468" />
            <KeywordCard label="เบิกค่าเดินทาง" value="391" />
            <KeywordCard label="ติดต่อเจ้าหน้าที่" value="204" />
            <KeywordCard label="คู่มือใช้งาน" value="146" />
          </div>
        </div>

        <div className="page-panel p-5">
          <div className="font-semibold text-slate-900">ประสิทธิภาพ FAQ</div>
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
            <div className="flex items-center justify-between">
              <span>ตอบสำเร็จด้วย FAQ</span>
              <span className="font-semibold">61%</span>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span>ส่งต่อให้เจ้าหน้าที่</span>
              <span className="font-semibold">14%</span>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <span>ใช้คำตอบ fallback</span>
              <span className="font-semibold">25%</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default AnalyticsPage
