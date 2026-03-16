import StatusBadge from './StatusBadge'
import { documents } from '../data/dashboardData'

function DocumentsPage({ onToast }) {
  return (
    <section className="page-panel p-5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <input
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
          placeholder="ค้นหาเอกสาร / keyword..."
        />
        <select className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option>All Categories</option>
          <option>ไปราชการ</option>
          <option>การเงิน</option>
          <option>บุคคล</option>
        </select>
        <select className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option>All Tags</option>
          <option>แบบฟอร์ม</option>
          <option>ระเบียบ</option>
          <option>คู่มือ</option>
        </select>
        <select className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm">
          <option>All Status</option>
          <option>Published</option>
          <option>Draft</option>
        </select>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 text-left">Title</th>
              <th className="px-4 py-3 text-left">Category</th>
              <th className="px-4 py-3 text-left">Tags</th>
              <th className="px-4 py-3 text-left">Updated</th>
              <th className="px-4 py-3 text-left">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {documents.map((document) => (
              <tr key={document.title} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium text-slate-900">{document.title}</td>
                <td className="px-4 py-3">{document.category}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex rounded-lg bg-slate-100 px-2 py-1">{document.tag}</span>
                </td>
                <td className="px-4 py-3">{document.updated}</td>
                <td className="px-4 py-3">
                  <StatusBadge tone={document.tone}>{document.status}</StatusBadge>
                </td>
                <td className="space-x-2 px-4 py-3 text-right">
                  <button
                    type="button"
                    className="rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50"
                    onClick={() => onToast(`View document: ${document.title}`)}
                  >
                    View
                  </button>
                  <button
                    type="button"
                    className="rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50"
                    onClick={() => onToast(`Edit document: ${document.title}`)}
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default DocumentsPage