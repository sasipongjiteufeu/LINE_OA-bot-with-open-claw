import { useEffect, useMemo, useRef, useState } from 'react'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
)
const API_REQUEST_HEADERS = API_BASE_URL.includes('ngrok')
  ? { 'ngrok-skip-browser-warning': '1' }
  : {}

const TICKET_STATUS_METRICS = [
  {
    key: 'new',
    label: 'ใหม่',
    detail: 'ทิกเก็ตที่รอเจ้าหน้าที่ตรวจสอบ',
    tone: 'border-rose-200 bg-rose-50 text-rose-700',
  },
  {
    key: 'in_progress',
    label: 'กำลังดำเนินการ',
    detail: 'ทิกเก็ตที่อยู่ระหว่างดูแล',
    tone: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  {
    key: 'resolved',
    label: 'แก้ไขแล้ว',
    detail: 'ทิกเก็ตที่ดำเนินการเสร็จแล้ว',
    tone: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
]

function getTicketStatusCounts(tickets = []) {
  return tickets.reduce(
    (counts, ticket) => {
      const status = String(ticket?.status || 'new').trim().toLowerCase()

      if (status in counts) {
        counts[status] += 1
      }

      return counts
    },
    {
      new: 0,
      in_progress: 0,
      resolved: 0,
    },
  )
}

function getTicketAssigneeNames(value) {
  return String(value || '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
}

function getTicketAssigneeCounts(tickets = []) {
  return tickets.reduce((counts, ticket) => {
    const status = String(ticket?.status || 'new').trim().toLowerCase()

    if (status === 'resolved') {
      return counts
    }

    const assignees = getTicketAssigneeNames(ticket?.assignedTo)

    ;(assignees.length ? assignees : ['ระบบ']).forEach((assignedTo) => {
      counts[assignedTo] = (counts[assignedTo] || 0) + 1
    })

    return counts
  }, {})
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
    return new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value))
  } catch {
    return value
  }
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

function SatisfactionPage() {
  const reportRef = useRef(null)
  const [report, setReport] = useState(null)
  const [ticketStatusCounts, setTicketStatusCounts] = useState({
    new: 0,
    in_progress: 0,
    resolved: 0,
  })
  const [ticketAssigneeCounts, setTicketAssigneeCounts] = useState({})
  const [errorMessage, setErrorMessage] = useState('')
  const [ticketSummaryError, setTicketSummaryError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isTicketSummaryLoading, setIsTicketSummaryLoading] = useState(true)
  const [isTicketSummaryRefreshing, setIsTicketSummaryRefreshing] = useState(false)
  const [dateFilters, setDateFilters] = useState({
    from: '',
    to: '',
  })

  const voteUrl = useMemo(() => {
    if (typeof window === 'undefined') {
      return '?view=satisfaction-vote'
    }

    return `${window.location.origin}${window.location.pathname}?view=satisfaction-vote`
  }, [])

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
      const nextReport = await dashboardRequest('/satisfaction/report', {
        body: getReportBody(filters),
      })
      setReport(nextReport)
      setErrorMessage('')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }

  async function loadTicketSummary({ silent = false } = {}) {
    if (!silent) {
      setIsTicketSummaryLoading(true)
    } else {
      setIsTicketSummaryRefreshing(true)
    }

    try {
      const nextTickets = await dashboardRequest('/handoff/tickets/list')
      const normalizedTickets = Array.isArray(nextTickets) ? nextTickets : []
      setTicketStatusCounts(getTicketStatusCounts(normalizedTickets))
      setTicketAssigneeCounts(getTicketAssigneeCounts(normalizedTickets))
      setTicketSummaryError('')
    } catch (error) {
      setTicketSummaryError(error.message)
    } finally {
      setIsTicketSummaryLoading(false)
      setIsTicketSummaryRefreshing(false)
    }
  }

  function handleRefreshDashboard() {
    loadReport({ silent: true })
    loadTicketSummary({ silent: true })
  }

  useEffect(() => {
    let isMounted = true

    async function loadInitialReport() {
      try {
        const nextReport = await dashboardRequest('/satisfaction/report', {
          body: getReportBody(),
        })

        if (!isMounted) {
          return
        }

        setReport(nextReport)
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

  useEffect(() => {
    let isMounted = true

    async function loadInitialTicketSummary() {
      try {
        const nextTickets = await dashboardRequest('/handoff/tickets/list')

        if (!isMounted) {
          return
        }

        const normalizedTickets = Array.isArray(nextTickets) ? nextTickets : []
        setTicketStatusCounts(getTicketStatusCounts(normalizedTickets))
        setTicketAssigneeCounts(getTicketAssigneeCounts(normalizedTickets))
        setTicketSummaryError('')
      } catch (error) {
        if (isMounted) {
          setTicketSummaryError(error.message)
        }
      } finally {
        if (isMounted) {
          setIsTicketSummaryLoading(false)
        }
      }
    }

    loadInitialTicketSummary()

    return () => {
      isMounted = false
    }
  }, [])

  const total = report?.total || 0
  const ticketCount = report?.ticketCount || 0
  const senderIdCount = report?.senderIdCount || 0
  const positive = report?.positive || 0
  const averageRating = report?.averageRating || 0
  const distribution = report?.distribution || {}
  const recentFeedback = Array.isArray(report?.recentFeedback) ? report.recentFeedback : []
  const positivePercent = total ? ((positive / total) * 100).toFixed(1) : '0.0'
  const feedbackMetrics = [
    { label: 'คะแนนที่ส่ง', value: total.toLocaleString(), detail: 'จำนวนผลประเมินทั้งหมด' },
    { label: 'ทิกเก็ต', value: ticketCount.toLocaleString(), detail: 'รหัสทิกเก็ต/อ้างอิงที่ไม่ซ้ำ' },
    { label: 'รหัสผู้ใช้', value: senderIdCount.toLocaleString(), detail: 'รหัสที่ไม่ซ้ำจากลิงก์โหวต' },
    {
      label: 'คะแนนเฉลี่ย',
      value: averageRating ? averageRating.toFixed(2) : '0.00',
      detail: `${positivePercent}% ให้คะแนน 4-5`,
    },
  ]
  const ticketAssigneeRows = Object.entries(ticketAssigneeCounts)
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 8)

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

  function handleExportPdf() {
    if (!report) {
      setErrorMessage('กรุณาโหลดแดชบอร์ดก่อนส่งออก PDF')
      return
    }

    const exportedAt = new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date())
    const fromLabel = dateFilters.from || 'ทั้งหมด'
    const toLabel = dateFilters.to || 'ทั้งหมด'
    const pdfLines = [
      'รายงานแดชบอร์ด',
      `ส่งออกเมื่อ: ${exportedAt}`,
      `ช่วงวันที่: ${fromLabel} ถึง ${toLabel}`,
      '',
      `คะแนนที่ส่ง: ${total}`,
      `ทิกเก็ต: ${ticketCount}`,
      `ทิกเก็ตใหม่: ${ticketStatusCounts.new}`,
      `ทิกเก็ตกำลังดำเนินการ: ${ticketStatusCounts.in_progress}`,
      `ทิกเก็ตแก้ไขแล้ว: ${ticketStatusCounts.resolved}`,
      '',
      'ผู้รับงาน',
      ...(ticketAssigneeRows.length
        ? ticketAssigneeRows.map(([name, count]) => `${name}: ${count}`)
        : ['ไม่มีผู้รับงานที่มีทิกเก็ตเปิดอยู่']),
      `รหัสผู้ใช้: ${senderIdCount}`,
      `คะแนนเฉลี่ย: ${averageRating ? averageRating.toFixed(2) : '0.00'} / 5`,
      `คะแนนเชิงบวก: ${positivePercent}% ให้คะแนน 4-5`,
      '',
      'การกระจายคะแนน',
      ...[5, 4, 3, 2, 1].map((score) => `${score} ดาว: ${distribution[score] || 0}`),
      '',
      'ผลตอบรับล่าสุด',
      ...recentFeedback.slice(0, 12).map((item) => {
        const reference = item.reference || '-'
        const comment = item.comment || '-'
        return `${formatDateTime(item.createdAt)} | ${item.rating}/5 | ${reference} | ${comment}`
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
      setErrorMessage('กรุณาโหลดแดชบอร์ดก่อนส่งออก screenshot')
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
    <section className="space-y-5">
      <div className="page-panel p-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="font-semibold text-slate-900">ลิงก์โหวตสาธารณะ</div>
            <div className="mt-2 break-all rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
              {voteUrl}
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={handleCopyVoteUrl}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              คัดลอกลิงก์
            </button>
            <button
              type="button"
              onClick={handleRefreshDashboard}
              disabled={isRefreshing || isTicketSummaryRefreshing}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isRefreshing || isTicketSummaryRefreshing ? 'กำลังรีเฟรช...' : 'รีเฟรช'}
            </button>
          </div>
        </div>
      </div>

      <form className="page-panel p-4" onSubmit={handleApplyFilters}>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <div>
            <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              จากวันที่
            </label>
            <input
              type="date"
              value={dateFilters.from}
              max={dateFilters.to || undefined}
              onChange={(event) => handleDateChange('from', event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
            />
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              ถึงวันที่
            </label>
            <input
              type="date"
              value={dateFilters.to}
              min={dateFilters.from || undefined}
              onChange={(event) => handleDateChange('to', event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isLoading}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              ใช้ตัวกรอง
            </button>
            <button
              type="button"
              onClick={handleClearFilters}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              ล้าง
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isLoading || !report}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
            >
              ส่งออก PDF
            </button>
            <button
              type="button"
              onClick={handleExportScreenshot}
              disabled={isLoading || !report}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
            >
              Screenshot
            </button>
          </div>
        </div>
      </form>

      {errorMessage ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </div>
      ) : null}

      {ticketSummaryError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          ไม่สามารถโหลดสรุปทิกเก็ตได้: {ticketSummaryError}
        </div>
      ) : null}

      <div ref={reportRef} className="space-y-5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {TICKET_STATUS_METRICS.map((metric) => (
          <div key={metric.key} className={`rounded-2xl border px-4 py-4 ${metric.tone}`}>
            <div className="text-xs font-semibold uppercase tracking-[0.16em]">{metric.label}</div>
            <div className="mt-2 text-3xl font-bold">
              {isTicketSummaryLoading ? '...' : ticketStatusCounts[metric.key].toLocaleString()}
            </div>
            <div className="mt-1 text-xs">{metric.detail}</div>
          </div>
        ))}
      </div>

      <div className="page-panel p-4">
        <div className="font-semibold text-slate-900">ผู้รับงาน</div>
        <div className="mt-1 text-xs text-slate-500">ทิกเก็ตที่ยังเปิดอยู่ แยกตามผู้รับงาน</div>
        <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 text-left">ผู้รับงาน</th>
                <th className="px-3 py-2 text-right">Active tickets</th>
              </tr>
            </thead>
            <tbody>
              {isTicketSummaryLoading ? (
                <tr className="border-t border-slate-100">
                  <td className="px-3 py-3 text-slate-500" colSpan="2">
                    กำลังโหลดผู้รับงาน...
                  </td>
                </tr>
              ) : ticketAssigneeRows.length ? (
                ticketAssigneeRows.map(([name, count]) => (
                  <tr key={name} className="border-t border-slate-100">
                    <td className="px-3 py-2 font-medium text-slate-800">{name}</td>
                    <td className="px-3 py-2 text-right text-slate-700">{count.toLocaleString()}</td>
                  </tr>
                ))
              ) : (
                <tr className="border-t border-slate-100">
                  <td className="px-3 py-3 text-slate-500" colSpan="2">
                    ยังไม่มีผู้รับงานที่มีทิกเก็ตเปิดอยู่
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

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
          <div className="font-semibold text-slate-900">การกระจายคะแนน</div>
          <div className="mt-4 space-y-3 text-sm">
            {[5, 4, 3, 2, 1].map((score) => {
              const count = distribution[score] || 0
              const percent = total ? Math.round((count / total) * 100) : 0

              return (
                <div key={score} className="grid grid-cols-[3.5rem_1fr_3rem] items-center gap-3">
                  <div className="font-semibold text-slate-700">{score} ดาว</div>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <div className="text-right text-slate-500">{count}</div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="page-panel p-4">
          <div className="font-semibold text-slate-900">ผลตอบรับล่าสุด</div>
          <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 text-left">เวลา</th>
                  <th className="px-3 py-2 text-left">คะแนน</th>
                  <th className="px-3 py-2 text-left">ทิกเก็ต / ID</th>
                  <th className="px-3 py-2 text-left">ความคิดเห็น</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr className="border-t border-slate-100">
                    <td className="px-3 py-3 text-slate-500" colSpan="4">
                      กำลังโหลดผลตอบรับ...
                    </td>
                  </tr>
                ) : recentFeedback.length ? (
                  recentFeedback.map((item) => (
                    <tr key={item.id} className="border-t border-slate-100 align-top">
                      <td className="px-3 py-2">{formatDateTime(item.createdAt)}</td>
                      <td className="px-3 py-2">{item.rating} / 5</td>
                      <td className="px-3 py-2">{item.reference || '-'}</td>
                      <td className="px-3 py-2">{item.comment || '-'}</td>
                    </tr>
                  ))
                ) : (
                  <tr className="border-t border-slate-100">
                    <td className="px-3 py-3 text-slate-500" colSpan="4">
                      ยังไม่มีผลตอบรับความพึงพอใจ
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      </div>
    </section>
  )
}

export default SatisfactionPage
