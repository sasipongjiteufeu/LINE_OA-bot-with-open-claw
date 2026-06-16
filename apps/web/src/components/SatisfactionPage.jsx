import { useEffect, useMemo, useRef, useState } from 'react'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
)
const API_REQUEST_HEADERS = API_BASE_URL.includes('ngrok')
  ? { 'ngrok-skip-browser-warning': '1' }
  : {}
const PAGE_SIZE = 12

const STATUS_LABELS = {
  new: 'ใหม่',
  in_progress: 'กำลังดำเนินการ',
  resolved: 'แก้ไขแล้ว',
}

const SENDER_TYPE_LABELS = {
  user: 'ผู้ใช้งาน LINE',
  admin: 'เจ้าหน้าที่',
  system: 'ระบบ',
}

async function dashboardRequest(path, { body } = {}) {
  let response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: body
        ? {
            'Content-Type': 'application/json',
            ...API_REQUEST_HEADERS,
          }
        : API_REQUEST_HEADERS,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new Error(`ไม่สามารถเชื่อมต่อ API ที่ ${API_BASE_URL}`)
  }

  const raw = await response.text()
  let data = null

  if (raw) {
    try {
      data = JSON.parse(raw)
    } catch {
      data = raw
    }
  }

  if (!response.ok) {
    const errorText = Array.isArray(data?.message)
      ? data.message.join(', ')
      : data?.message || (typeof data === 'string' ? data : '')
    throw new Error(errorText || `คำขอล้มเหลวด้วยสถานะ ${response.status}`)
  }

  return data
}

function formatDateTime(value) {
  if (!value) {
    return 'ไม่ทราบ'
  }

  try {
    return new Intl.DateTimeFormat('th-TH', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value))
  } catch {
    return value
  }
}

function formatDate(value) {
  if (!value) {
    return ''
  }

  try {
    return new Intl.DateTimeFormat('th-TH', {
      dateStyle: 'medium',
    }).format(new Date(`${value}T00:00:00`))
  } catch {
    return value
  }
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('th-TH')
}

function getReportPeriod(filters = {}) {
  if (filters.from && filters.to) {
    return `${formatDate(filters.from)} - ${formatDate(filters.to)}`
  }

  if (filters.from) {
    return `ตั้งแต่ ${formatDate(filters.from)}`
  }

  if (filters.to) {
    return `ถึง ${formatDate(filters.to)}`
  }

  return 'ข้อมูลทั้งหมด'
}

function wrapCanvasLine(context, value, maxWidth) {
  const words = String(value ?? '').split(/(\s+)/).filter(Boolean)
  const lines = []
  let currentLine = ''

  words.forEach((word) => {
    const nextLine = `${currentLine}${word}`

    if (context.measureText(nextLine).width > maxWidth && currentLine.trim()) {
      lines.push(currentLine)
      currentLine = word
      return
    }

    currentLine = nextLine
  })

  while (context.measureText(currentLine).width > maxWidth && currentLine.length > 1) {
    let splitIndex = currentLine.length - 1

    while (splitIndex > 1 && context.measureText(currentLine.slice(0, splitIndex)).width > maxWidth) {
      splitIndex -= 1
    }

    lines.push(currentLine.slice(0, splitIndex))
    currentLine = currentLine.slice(splitIndex)
  }

  if (currentLine) {
    lines.push(currentLine)
  }

  return lines.length ? lines : ['']
}

function createPdfBytes(parts) {
  const encoder = new TextEncoder()
  const encodedParts = parts.map((part) => (typeof part === 'string' ? encoder.encode(part) : part))
  const length = encodedParts.reduce((total, part) => total + part.length, 0)
  const bytes = new Uint8Array(length)
  let offset = 0

  encodedParts.forEach((part) => {
    bytes.set(part, offset)
    offset += part.length
  })

  return bytes
}

function base64ToBytes(value) {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }

  return bytes
}

function buildImagePdf(imageBytes, imageWidth, imageHeight) {
  const pageHeight = 842
  const pageWidth = 595
  const content = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im1 Do Q`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>`,
    createPdfBytes([
      `<< /Type /XObject /Subtype /Image /Width ${imageWidth} /Height ${imageHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${imageBytes.length} >>\nstream\n`,
      imageBytes,
      '\nendstream',
    ]),
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ]

  const pdfParts = ['%PDF-1.4\n']
  const offsets = [0]
  let byteLength = pdfParts[0].length

  objects.forEach((object, index) => {
    offsets.push(byteLength)
    const objectBytes = createPdfBytes([`${index + 1} 0 obj\n`, object, '\nendobj\n'])
    pdfParts.push(objectBytes)
    byteLength += objectBytes.length
  })

  const xrefStart = byteLength
  let xref = `xref\n0 ${objects.length + 1}\n`
  xref += '0000000000 65535 f \n'
  offsets.slice(1).forEach((offset) => {
    xref += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
  pdfParts.push(xref)

  return new Blob([createPdfBytes(pdfParts)], { type: 'application/pdf' })
}

function buildDashboardPdf(lines) {
  const scale = 2
  const width = 794
  const height = 1123
  const marginX = 56
  const marginY = 58
  const lineHeight = 24
  const canvas = document.createElement('canvas')

  canvas.width = width * scale
  canvas.height = height * scale

  const context = canvas.getContext('2d')
  context.scale(scale, scale)
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, width, height)
  context.fillStyle = '#0f172a'
  context.textBaseline = 'top'

  let y = marginY
  lines.forEach((line, index) => {
    context.font =
      index === 0
        ? '700 22px "Segoe UI", Tahoma, sans-serif'
        : '400 14px "Segoe UI", Tahoma, sans-serif'

    wrapCanvasLine(context, line, width - marginX * 2).forEach((wrappedLine) => {
      if (y + lineHeight > height - marginY) {
        return
      }

      context.fillText(wrappedLine, marginX, y)
      y += line ? lineHeight : lineHeight / 2
    })
  })

  const imageUrl = canvas.toDataURL('image/jpeg', 0.92)
  const imageBytes = base64ToBytes(imageUrl.split(',')[1])

  return buildImagePdf(imageBytes, canvas.width, canvas.height)
}

function copyComputedStyles(source, target) {
  const computedStyle = window.getComputedStyle(source)
  target.setAttribute('style', computedStyle.cssText)

  Array.from(source.children).forEach((sourceChild, index) => {
    const targetChild = target.children[index]

    if (targetChild) {
      copyComputedStyles(sourceChild, targetChild)
    }
  })
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = source
  })
}

function normalizeReportRows(report) {
  const feedbackRows = (report?.feedback || []).map((item) => ({
    id: `feedback-${item.id}`,
    createdAt: item.createdAt,
    type: 'คะแนนความพึงพอใจ',
    detail: `${item.rating} / 5${item.comment ? ` - ${item.comment}` : ''}`,
    relatedUser: item.reference || '-',
    status: item.rating >= 4 ? 'เชิงบวก' : item.rating <= 2 ? 'ต้องติดตาม' : 'ปานกลาง',
  }))
  const ticketRows = (report?.tickets || []).map((item) => ({
    id: `ticket-${item.id}`,
    createdAt: item.createdAt,
    type: 'ทิกเก็ตส่งต่อ',
    detail: item.message || '-',
    relatedUser: item.displayName || item.lineUserId || '-',
    status: STATUS_LABELS[item.status] || item.status || '-',
  }))
  const messageRows = (report?.messages || []).map((item) => ({
    id: `message-${item.id}`,
    createdAt: item.createdAt,
    type: `ข้อความ (${SENDER_TYPE_LABELS[item.senderType] || item.senderType || '-'})`,
    detail: item.message || '-',
    relatedUser: item.lineUserId || (item.ticketId ? `Ticket #${item.ticketId}` : '-'),
    status: item.senderType || '-',
  }))

  return [...feedbackRows, ...ticketRows, ...messageRows].sort(
    (left, right) => new Date(right.createdAt) - new Date(left.createdAt),
  )
}

function isDateInFilters(value, filters = {}) {
  if (!value) {
    return true
  }

  const timestamp = new Date(value).getTime()

  if (Number.isNaN(timestamp)) {
    return true
  }

  if (filters.from) {
    const fromTimestamp = new Date(`${filters.from}T00:00:00`).getTime()

    if (!Number.isNaN(fromTimestamp) && timestamp < fromTimestamp) {
      return false
    }
  }

  if (filters.to) {
    const toTimestamp = new Date(`${filters.to}T23:59:59.999`).getTime()

    if (!Number.isNaN(toTimestamp) && timestamp > toTimestamp) {
      return false
    }
  }

  return true
}

function countBy(items, getKey) {
  return items.reduce((counts, item) => {
    const key = getKey(item) || 'unknown'
    counts[key] = (counts[key] || 0) + 1
    return counts
  }, {})
}

function getUniqueLineUserCount(tickets = [], messages = [], feedback = []) {
  const users = new Set()

  tickets.forEach((ticket) => {
    if (ticket.lineUserId) {
      users.add(ticket.lineUserId)
    }
  })

  messages.forEach((message) => {
    if (message.lineUserId) {
      users.add(message.lineUserId)
    }
  })

  if (!users.size) {
    feedback.forEach((item) => {
      if (item.reference) {
        users.add(item.reference)
      }
    })
  }

  return users.size
}

function countNewUsers(tickets = [], filters = {}) {
  const firstTicketByUser = new Map()

  ;[...tickets]
    .sort((left, right) => new Date(left.createdAt) - new Date(right.createdAt))
    .forEach((ticket) => {
      if (ticket.lineUserId && !firstTicketByUser.has(ticket.lineUserId)) {
        firstTicketByUser.set(ticket.lineUserId, ticket)
      }
    })

  return Array.from(firstTicketByUser.values()).filter((ticket) =>
    isDateInFilters(ticket.createdAt, filters),
  ).length
}

async function fetchHandoffReportData(filters = {}) {
  const allTickets = await dashboardRequest('/handoff/tickets/list')
  const normalizedTickets = Array.isArray(allTickets) ? allTickets : []
  const filteredTickets = normalizedTickets.filter((ticket) =>
    isDateInFilters(ticket.createdAt, filters),
  )
  const messageGroups = await Promise.all(
    filteredTickets.map((ticket) =>
      dashboardRequest(`/handoff/tickets/${ticket.id}/messages`).catch(() => []),
    ),
  )
  const messages = messageGroups
    .flatMap((group) => (Array.isArray(group) ? group : []))
    .filter((message) => isDateInFilters(message.createdAt, filters))

  return {
    allTickets: normalizedTickets,
    tickets: filteredTickets,
    messages,
  }
}

function buildCompleteReport(baseReport = {}, handoffData = {}, filters = {}) {
  const feedback = Array.isArray(baseReport.feedback)
    ? baseReport.feedback
    : Array.isArray(baseReport.recentFeedback)
    ? baseReport.recentFeedback
    : []
  const tickets = Array.isArray(baseReport.tickets) && baseReport.tickets.length
    ? baseReport.tickets
    : handoffData.tickets || []
  const messages = Array.isArray(baseReport.messages) && baseReport.messages.length
    ? baseReport.messages
    : handoffData.messages || []
  const ticketStatuses = countBy(tickets, (ticket) => ticket.status || 'new')
  const messageTypes = countBy(messages, (message) => message.senderType || 'unknown')

  return {
    ...baseReport,
    filters: baseReport.filters || {
      from: filters.from || null,
      to: filters.to || null,
    },
    feedback,
    tickets,
    messages,
    ticketStatuses: {
      new: ticketStatuses.new || 0,
      in_progress: ticketStatuses.in_progress || 0,
      resolved: ticketStatuses.resolved || 0,
      ...ticketStatuses,
    },
    messageTypes: {
      user: messageTypes.user || 0,
      admin: messageTypes.admin || 0,
      system: messageTypes.system || 0,
      ...messageTypes,
    },
    senderIdCount: getUniqueLineUserCount(tickets, messages, feedback),
    messageCount: messages.length,
    newUserCount: countNewUsers(handoffData.allTickets || tickets, filters),
  }
}

function ReportHeader({ currentUser, generatedAt, period }) {
  const name = currentUser?.name || 'ระบบ'

  return (
    <section className="report-header rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
            LINE OA Dashboard Report
          </div>
          <h2 className="mt-2 text-2xl font-bold text-slate-950">รายงานสรุประบบ LINE</h2>
          <p className="mt-2 text-sm text-slate-600">ช่วงข้อมูล: {period}</p>
        </div>
        <dl className="grid gap-2 text-sm text-slate-700 sm:grid-cols-2 lg:min-w-[22rem]">
          <div>
            <dt className="text-xs font-semibold text-slate-500">ออกรายงานโดย</dt>
            <dd className="mt-1 font-semibold text-slate-900">{name}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold text-slate-500">วันที่ออกรายงาน</dt>
            <dd className="mt-1 font-semibold text-slate-900">{formatDateTime(generatedAt)}</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}

function ReportFilter({ filters, isLoading, onChange, onApply, onClear, onPrint, onExportPdf, onExportScreenshot }) {
  return (
    <form className="no-print page-panel p-4" onSubmit={onApply}>
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1fr_1fr_auto] xl:items-end">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              วันที่เริ่มต้น
            </span>
            <input
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(event) => onChange('from', event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-slate-500 focus:ring-4 focus:ring-slate-100"
            />
          </label>
          <label className="block">
            <span className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              วันที่สิ้นสุด
            </span>
            <input
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(event) => onChange('to', event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-slate-500 focus:ring-4 focus:ring-slate-100"
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={isLoading}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            แสดงรายงาน
          </button>
          <button
            type="button"
            onClick={onClear}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            ล้างค่า
          </button>
          <button
            type="button"
            onClick={onPrint}
            disabled={isLoading}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            Print / Save as PDF
          </button>
          <button
            type="button"
            onClick={onExportPdf}
            disabled={isLoading}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            Export PDF
          </button>
          <button
            type="button"
            onClick={onExportScreenshot}
            disabled={isLoading}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            Screenshot
          </button>
        </div>
      </div>
      <p className="mt-3 text-xs text-slate-500">
        หากไม่เลือกวันที่ ระบบจะแสดงข้อมูลทั้งหมดที่มีอยู่ในรายงาน
      </p>
    </form>
  )
}

function SummaryCards({ report }) {
  const messageTypes = report?.messageTypes || {}
  const ticketStatuses = report?.ticketStatuses || {}
  const total = report?.total || 0
  const positive = report?.positive || 0
  const positivePercent = total ? ((positive / total) * 100).toFixed(1) : '0.0'
  const cards = [
    { label: 'ผู้ใช้งานทั้งหมด', value: report?.senderIdCount, detail: 'นับจาก LINE user ID และข้อมูลอ้างอิงที่มี' },
    { label: 'ผู้ใช้งานใหม่', value: report?.newUserCount, detail: 'ผู้ใช้ที่พบครั้งแรกในช่วงรายงาน' },
    { label: 'ข้อความทั้งหมด', value: report?.messageCount, detail: `ผู้ใช้ ${formatNumber(messageTypes.user)} / เจ้าหน้าที่ ${formatNumber(messageTypes.admin)}` },
    { label: 'คำถาม/ทิกเก็ต', value: report?.tickets?.length, detail: `ใหม่ ${formatNumber(ticketStatuses.new)} / กำลังทำ ${formatNumber(ticketStatuses.in_progress)} / ปิดแล้ว ${formatNumber(ticketStatuses.resolved)}` },
    { label: 'คำตอบของ Bot/เจ้าหน้าที่', value: (messageTypes.admin || 0) + (messageTypes.system || 0), detail: 'รวมข้อความตอบกลับจากเจ้าหน้าที่และระบบ' },
    { label: 'คะแนนความพึงพอใจ', value: total, detail: `เฉลี่ย ${Number(report?.averageRating || 0).toFixed(2)} / 5, เชิงบวก ${positivePercent}%` },
  ]

  return (
    <section className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {cards.map((card) => (
        <article key={card.label} className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
            {card.label}
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-950">{formatNumber(card.value)}</div>
          <div className="mt-2 text-sm text-slate-600">{card.detail}</div>
        </article>
      ))}
    </section>
  )
}

function RatingDistribution({ report }) {
  const distribution = report?.distribution || {}
  const total = report?.total || 0

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 className="font-semibold text-slate-950">สรุปคะแนนความพึงพอใจ</h3>
      <div className="mt-4 space-y-3">
        {[5, 4, 3, 2, 1].map((score) => {
          const count = distribution[score] || 0
          const percent = total ? Math.round((count / total) * 100) : 0

          return (
            <div key={score} className="grid grid-cols-[4rem_1fr_4rem] items-center gap-3 text-sm">
              <div className="font-semibold text-slate-700">{score} ดาว</div>
              <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-slate-700" style={{ width: `${percent}%` }} />
              </div>
              <div className="text-right text-slate-600">{formatNumber(count)}</div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function StatusSummary({ report }) {
  const ticketStatuses = report?.ticketStatuses || {}
  const messageTypes = report?.messageTypes || {}
  const rows = [
    ['ทิกเก็ตใหม่', ticketStatuses.new || 0],
    ['ทิกเก็ตกำลังดำเนินการ', ticketStatuses.in_progress || 0],
    ['ทิกเก็ตแก้ไขแล้ว', ticketStatuses.resolved || 0],
    ['ข้อความจากผู้ใช้งาน', messageTypes.user || 0],
    ['ข้อความจากเจ้าหน้าที่', messageTypes.admin || 0],
    ['ข้อความจากระบบ', messageTypes.system || 0],
  ]

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 className="font-semibold text-slate-950">แยกตามประเภทข้อมูล</h3>
      <div className="mt-4 overflow-hidden rounded-lg border border-slate-200">
        <table className="w-full text-sm">
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label} className="border-t border-slate-100 first:border-t-0">
                <td className="px-3 py-2 text-slate-700">{label}</td>
                <td className="px-3 py-2 text-right font-semibold text-slate-950">{formatNumber(value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function ReportTable({ rows, page, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold text-slate-950">ตารางข้อมูลละเอียดทั้งหมด</h3>
          <p className="mt-1 text-sm text-slate-500">รวม feedback, ทิกเก็ต และข้อความตามช่วงวันที่ที่เลือก</p>
        </div>
        <div className="no-print text-sm text-slate-500">
          หน้า {currentPage} / {totalPages}
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
        <table className="report-table w-full min-w-[52rem] text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="w-14 px-3 py-3 text-left">ลำดับ</th>
              <th className="px-3 py-3 text-left">วันที่/เวลา</th>
              <th className="px-3 py-3 text-left">ประเภท</th>
              <th className="px-3 py-3 text-left">รายละเอียด</th>
              <th className="px-3 py-3 text-left">ผู้ใช้งานที่เกี่ยวข้อง</th>
              <th className="px-3 py-3 text-left">สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((row, index) => (
                <tr
                  key={row.id}
                  className={`border-t border-slate-100 align-top ${index >= currentPage * PAGE_SIZE || index < (currentPage - 1) * PAGE_SIZE ? 'print-only-row' : ''}`}
                >
                  <td className="px-3 py-3 text-slate-500">{index + 1}</td>
                  <td className="px-3 py-3 text-slate-700">{formatDateTime(row.createdAt)}</td>
                  <td className="px-3 py-3 font-medium text-slate-900">{row.type}</td>
                  <td className="max-w-md px-3 py-3 text-slate-700">{row.detail}</td>
                  <td className="px-3 py-3 text-slate-700">{row.relatedUser}</td>
                  <td className="px-3 py-3 text-slate-700">{row.status}</td>
                </tr>
              ))
            ) : (
              <tr className="border-t border-slate-100">
                <td className="px-3 py-8 text-center text-slate-500" colSpan="6">
                  ไม่พบข้อมูลในช่วงเวลาที่เลือก
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {rows.length > PAGE_SIZE ? (
        <div className="no-print mt-4 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage === 1}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            ก่อนหน้า
          </button>
          <button
            type="button"
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            disabled={currentPage === totalPages}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            ถัดไป
          </button>
        </div>
      ) : null}
    </section>
  )
}

function SatisfactionPage({ currentUser }) {
  const reportRef = useRef(null)
  const [report, setReport] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [generatedAt, setGeneratedAt] = useState(() => new Date().toISOString())
  const [dateFilters, setDateFilters] = useState({
    from: '',
    to: '',
  })
  const [page, setPage] = useState(1)

  const voteUrl = useMemo(() => {
    if (typeof window === 'undefined') {
      return '?view=satisfaction-vote'
    }

    return `${window.location.origin}${window.location.pathname}?view=satisfaction-vote`
  }, [])

  const reportRows = useMemo(() => normalizeReportRows(report), [report])
  const period = getReportPeriod(report?.filters || dateFilters)

  function getReportBody(filters = dateFilters) {
    return {
      ...(filters.from ? { from: filters.from } : {}),
      ...(filters.to ? { to: filters.to } : {}),
    }
  }

  async function loadReport({ silent = false, filters = dateFilters } = {}) {
    if (!silent) {
      setIsLoading(true)
    } else {
      setIsRefreshing(true)
    }

    try {
      const [nextReport, handoffData] = await Promise.all([
        dashboardRequest('/satisfaction/report', {
          body: getReportBody(filters),
        }),
        fetchHandoffReportData(filters),
      ])
      setReport(buildCompleteReport(nextReport, handoffData, filters))
      setGeneratedAt(new Date().toISOString())
      setPage(1)
      setErrorMessage('')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }

  useEffect(() => {
    let isMounted = true

    async function loadInitialReport() {
      try {
        const [nextReport, handoffData] = await Promise.all([
          dashboardRequest('/satisfaction/report', {
            body: getReportBody(),
          }),
          fetchHandoffReportData(dateFilters),
        ])

        if (!isMounted) {
          return
        }

        setReport(buildCompleteReport(nextReport, handoffData, dateFilters))
        setGeneratedAt(new Date().toISOString())
        setErrorMessage('')
      } catch (error) {
        if (isMounted) {
          setErrorMessage(error.message)
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadInitialReport()

    return () => {
      isMounted = false
    }
  }, [])

  function handleDateChange(field, value) {
    setDateFilters((current) => {
      if (field === 'from' && current.to && value && current.to < value) {
        return {
          from: value,
          to: value,
        }
      }

      if (field === 'to' && current.from && value && value < current.from) {
        return {
          ...current,
          to: current.from,
        }
      }

      return {
        ...current,
        [field]: value,
      }
    })
  }

  function handleApplyFilters(event) {
    event.preventDefault()

    if (dateFilters.from && dateFilters.to && dateFilters.to < dateFilters.from) {
      setErrorMessage('วันที่สิ้นสุดต้องไม่อยู่ก่อนวันที่เริ่มต้น')
      return
    }

    loadReport({ filters: dateFilters })
  }

  function handleClearFilters() {
    const emptyFilters = {
      from: '',
      to: '',
    }

    setDateFilters(emptyFilters)
    loadReport({ filters: emptyFilters })
  }

  async function handleCopyVoteUrl() {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable')
      }

      await navigator.clipboard.writeText(voteUrl)
    } catch {
      setErrorMessage('ไม่สามารถคัดลอกลิงก์โหวตจากเบราว์เซอร์นี้ได้')
    }
  }

  function handlePrint() {
    setGeneratedAt(new Date().toISOString())
    window.setTimeout(() => window.print(), 0)
  }

  function handleExportPdf() {
    if (!report) {
      setErrorMessage('กรุณาโหลดรายงานก่อนส่งออก PDF')
      return
    }

    const name = currentUser?.name || 'ระบบ'
    const pdfLines = [
      'รายงานสรุประบบ LINE',
      `ออกรายงานโดย: ${name}`,
      `วันที่ออกรายงาน: ${formatDateTime(new Date().toISOString())}`,
      `ช่วงข้อมูล: ${period}`,
      '',
      `ผู้ใช้งานทั้งหมด: ${formatNumber(report.senderIdCount)}`,
      `ผู้ใช้งานใหม่: ${formatNumber(report.newUserCount)}`,
      `ข้อความทั้งหมด: ${formatNumber(report.messageCount)}`,
      `คำถาม/ทิกเก็ต: ${formatNumber(report.tickets?.length)}`,
      `คำตอบของ Bot/เจ้าหน้าที่: ${formatNumber((report.messageTypes?.admin || 0) + (report.messageTypes?.system || 0))}`,
      `คะแนนความพึงพอใจ: ${formatNumber(report.total)} รายการ`,
      '',
      'รายการล่าสุด',
      ...reportRows.slice(0, 20).map((item, index) => {
        return `${index + 1}. ${formatDateTime(item.createdAt)} | ${item.type} | ${item.relatedUser} | ${item.status} | ${item.detail}`
      }),
    ]

    const blob = buildDashboardPdf(pdfLines)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const suffix = `${dateFilters.from || 'all'}-${dateFilters.to || 'all'}`
    link.href = url
    link.download = `dashboard-report-${suffix}.pdf`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  async function handleExportScreenshot() {
    if (!report) {
      setErrorMessage('กรุณาโหลดรายงานก่อนส่งออก screenshot')
      return
    }

    if (!reportRef.current) {
      setErrorMessage('ไม่พบพื้นที่รายงานสำหรับสร้าง screenshot')
      return
    }

    try {
      const sourceNode = reportRef.current
      const bounds = sourceNode.getBoundingClientRect()
      const width = Math.ceil(bounds.width)
      const height = Math.ceil(sourceNode.scrollHeight)
      const clone = sourceNode.cloneNode(true)

      copyComputedStyles(sourceNode, clone)
      clone.style.width = `${width}px`
      clone.style.height = `${height}px`
      clone.style.background = '#f8fafc'

      const serializedNode = new XMLSerializer().serializeToString(clone)
      const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
          <foreignObject width="100%" height="100%">
            <div xmlns="http://www.w3.org/1999/xhtml">${serializedNode}</div>
          </foreignObject>
        </svg>
      `
      const imageUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
      const image = await loadImage(imageUrl)
      const canvas = document.createElement('canvas')
      const scale = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = width * scale
      canvas.height = height * scale

      const context = canvas.getContext('2d')
      context.fillStyle = '#f8fafc'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.scale(scale, scale)
      context.drawImage(image, 0, 0)
      URL.revokeObjectURL(imageUrl)

      canvas.toBlob((blob) => {
        if (!blob) {
          setErrorMessage('ไม่สามารถสร้างไฟล์ screenshot ได้')
          return
        }

        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        const suffix = `${dateFilters.from || 'all'}-${dateFilters.to || 'all'}`
        link.href = url
        link.download = `dashboard-report-${suffix}.png`
        document.body.appendChild(link)
        link.click()
        link.remove()
        URL.revokeObjectURL(url)
      }, 'image/png')
    } catch {
      setErrorMessage('ไม่สามารถส่งออก screenshot จากเบราว์เซอร์นี้ได้')
    }
  }

  return (
    <section className="report-page space-y-5">
      <div className="no-print page-panel p-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="font-semibold text-slate-900">ลิงก์โหวตสาธารณะ</div>
            <div className="mt-2 break-all rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
              {voteUrl}
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={handleCopyVoteUrl}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              คัดลอกลิงก์
            </button>
            <button
              type="button"
              onClick={() => loadReport({ silent: true })}
              disabled={isRefreshing}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isRefreshing ? 'กำลังรีเฟรช...' : 'รีเฟรช'}
            </button>
          </div>
        </div>
      </div>

      <ReportFilter
        filters={dateFilters}
        isLoading={isLoading}
        onChange={handleDateChange}
        onApply={handleApplyFilters}
        onClear={handleClearFilters}
        onPrint={handlePrint}
        onExportPdf={handleExportPdf}
        onExportScreenshot={handleExportScreenshot}
      />

      {errorMessage ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </div>
      ) : null}

      {isLoading ? (
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
          กำลังโหลดข้อมูลรายงาน...
        </div>
      ) : (
        <div ref={reportRef} className="report-document space-y-5">
          <ReportHeader currentUser={currentUser} generatedAt={generatedAt} period={period} />
          <SummaryCards report={report} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <RatingDistribution report={report} />
            <StatusSummary report={report} />
          </div>
          <ReportTable rows={reportRows} page={page} onPageChange={setPage} />
        </div>
      )}
    </section>
  )
}

export default SatisfactionPage
