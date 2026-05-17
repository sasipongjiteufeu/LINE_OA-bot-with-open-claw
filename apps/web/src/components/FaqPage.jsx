import StatusBadge from './StatusBadge'
import { faqs } from '../data/dashboardData'

function FaqPage({ onToast }) {
  return (
    <section className="page-panel p-5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <input
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          placeholder="ค้นหาคีย์เวิร์ด/คำถาม..."
        />
        <select className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option>แท็กทั้งหมด</option>
          <option>ไปราชการ</option>
          <option>การเงิน</option>
        </select>
        <select className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option>สถานะทั้งหมด</option>
          <option>เผยแพร่</option>
          <option>ฉบับร่าง</option>
        </select>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 text-left">คำถาม / คีย์เวิร์ด</th>
              <th className="px-4 py-3 text-left">คำตอบย่อ</th>
              <th className="px-4 py-3 text-left">เอกสารที่ลิงก์</th>
              <th className="px-4 py-3 text-left">สถานะ</th>
              <th className="px-4 py-3 text-right">การทำงาน</th>
            </tr>
          </thead>
          <tbody>
            {faqs.map((faq) => (
              <tr key={faq.question} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium text-slate-900">{faq.question}</td>
                <td className="px-4 py-3 text-slate-700">{faq.answer}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    className="underline decoration-slate-300 underline-offset-4"
                    onClick={() => onToast(`เปิดเอกสารที่ลิงก์: ${faq.linkedDocument}`)}
                  >
                    {faq.linkedDocument}
                  </button>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge tone={faq.tone}>{faq.status}</StatusBadge>
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    className="rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50"
                    onClick={() => onToast(`แก้ไข FAQ: ${faq.question}`)}
                  >
                    แก้ไข
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs text-slate-500">
        เคล็ดลับ: FAQ ช่วยให้บอทตอบได้เร็วโดยไม่ต้องเรียก AI ทุกครั้ง เหมาะกับคำถามที่ซ้ำบ่อย
      </p>
    </section>
  )
}

export default FaqPage
