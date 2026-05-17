import { useEffect, useMemo, useState } from 'react'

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
    label: 'New',
    detail: 'Tickets waiting for admin review',
    tone: 'border-rose-200 bg-rose-50 text-rose-700',
  },
  {
    key: 'in_progress',
    label: 'In Progress',
    detail: 'Tickets currently being handled',
    tone: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  {
    key: 'resolved',
    label: 'Resolved',
    detail: 'Tickets already completed',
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

async function dashboardRequest(path) {
  let response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: API_REQUEST_HEADERS,
    })
  } catch {
    throw new Error(`Cannot reach API at ${API_BASE_URL}.`)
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
    throw new Error(errorText || `Request failed with status ${response.status}.`)
  }

  return data
}

function formatDateTime(value) {
  if (!value) {
    return 'Unknown'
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

function escapePdfText(value) {
  return String(value ?? '')
    .replace(/[^\x20-\x7e]/g, '?')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function wrapPdfLine(value, maxLength = 88) {
  const words = String(value ?? '').split(/\s+/)
  const lines = []
  let currentLine = ''

  words.forEach((word) => {
    const nextLine = currentLine ? `${currentLine} ${word}` : word

    if (nextLine.length > maxLength && currentLine) {
      lines.push(currentLine)
      currentLine = word
      return
    }

    currentLine = nextLine
  })

  if (currentLine) {
    lines.push(currentLine)
  }

  return lines.length ? lines : ['']
}

function buildDashboardPdf(lines) {
  const pageHeight = 842
  const pageWidth = 595
  const marginLeft = 48
  const marginTop = 56
  const lineHeight = 16
  const contentLines = lines.flatMap((line) => wrapPdfLine(line))
  const pageContent = contentLines
    .slice(0, 45)
    .map((line, index) => {
      const y = pageHeight - marginTop - index * lineHeight
      return `BT /F1 10 Tf ${marginLeft} ${y} Td (${escapePdfText(line)}) Tj ET`
    })
    .join('\n')

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${contentLines.length ? pageContent.length : 0} >>\nstream\n${pageContent}\nendstream`,
  ]

  let pdf = '%PDF-1.4\n'
  const offsets = [0]

  objects.forEach((object, index) => {
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`
  })

  const xrefStart = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n`
  pdf += '0000000000 65535 f \n'
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`

  return new Blob([pdf], { type: 'application/pdf' })
}

function SatisfactionPage() {
  const [report, setReport] = useState(null)
  const [ticketStatusCounts, setTicketStatusCounts] = useState({
    new: 0,
    in_progress: 0,
    resolved: 0,
  })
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

  function getReportPath(filters = dateFilters) {
    const searchParams = new URLSearchParams()

    if (filters.from) {
      searchParams.set('from', filters.from)
    }

    if (filters.to) {
      searchParams.set('to', filters.to)
    }

    const query = searchParams.toString()
    return query ? `/satisfaction/report?${query}` : '/satisfaction/report'
  }

  async function loadReport({ silent = false, filters = dateFilters } = {}) {
    if (!silent) {
      setIsLoading(true)
    } else {
      setIsRefreshing(true)
    }

    try {
      const nextReport = await dashboardRequest(getReportPath(filters))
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
      const nextTickets = await dashboardRequest('/handoff/tickets')
      const normalizedTickets = Array.isArray(nextTickets) ? nextTickets : []
      setTicketStatusCounts(getTicketStatusCounts(normalizedTickets))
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
        const nextReport = await dashboardRequest(getReportPath())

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
        const nextTickets = await dashboardRequest('/handoff/tickets')

        if (!isMounted) {
          return
        }

        const normalizedTickets = Array.isArray(nextTickets) ? nextTickets : []
        setTicketStatusCounts(getTicketStatusCounts(normalizedTickets))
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
    { label: 'Votes Sent', value: total.toLocaleString(), detail: 'Total satisfaction submissions' },
    { label: 'Tickets', value: ticketCount.toLocaleString(), detail: 'Unique ticket/reference IDs' },
    { label: 'IDs Sent', value: senderIdCount.toLocaleString(), detail: 'Unique IDs from vote links' },
    {
      label: 'Avg rating',
      value: averageRating ? averageRating.toFixed(2) : '0.00',
      detail: `${positivePercent}% rated 4-5`,
    },
  ]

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
      setErrorMessage('To date cannot be earlier than from date.')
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
      setErrorMessage('Cannot copy the vote URL from this browser.')
    }
  }

  function handleExportPdf() {
    if (!report) {
      setErrorMessage('Load the dashboard before exporting PDF.')
      return
    }

    const exportedAt = new Intl.DateTimeFormat('en', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date())
    const fromLabel = dateFilters.from || 'All'
    const toLabel = dateFilters.to || 'All'
    const pdfLines = [
      'Dashboard Report',
      `Exported: ${exportedAt}`,
      `Date range: ${fromLabel} to ${toLabel}`,
      '',
      `Votes Sent: ${total}`,
      `Tickets: ${ticketCount}`,
      `New Tickets: ${ticketStatusCounts.new}`,
      `In Progress Tickets: ${ticketStatusCounts.in_progress}`,
      `Resolved Tickets: ${ticketStatusCounts.resolved}`,
      `IDs Sent: ${senderIdCount}`,
      `Average Rating: ${averageRating ? averageRating.toFixed(2) : '0.00'} / 5`,
      `Positive Rating: ${positivePercent}% rated 4-5`,
      '',
      'Rating Distribution',
      ...[5, 4, 3, 2, 1].map((score) => `${score} star: ${distribution[score] || 0}`),
      '',
      'Recent Feedback',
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

  return (
    <section className="space-y-5">
      <div className="page-panel p-4">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="font-semibold text-slate-900">Public vote link</div>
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
              Copy Link
            </button>
            <button
              type="button"
              onClick={handleRefreshDashboard}
              disabled={isRefreshing || isTicketSummaryRefreshing}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isRefreshing || isTicketSummaryRefreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>
      </div>

      <form className="page-panel p-4" onSubmit={handleApplyFilters}>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <div>
            <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
              From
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
              To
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
              Apply
            </button>
            <button
              type="button"
              onClick={handleClearFilters}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isLoading || !report}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
            >
              Export PDF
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
          Ticket summary unavailable: {ticketSummaryError}
        </div>
      ) : null}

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
          <div className="font-semibold text-slate-900">Rating distribution</div>
          <div className="mt-4 space-y-3 text-sm">
            {[5, 4, 3, 2, 1].map((score) => {
              const count = distribution[score] || 0
              const percent = total ? Math.round((count / total) * 100) : 0

              return (
                <div key={score} className="grid grid-cols-[3.5rem_1fr_3rem] items-center gap-3">
                  <div className="font-semibold text-slate-700">{score} star</div>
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
          <div className="font-semibold text-slate-900">Recent feedback</div>
          <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 text-left">Time</th>
                  <th className="px-3 py-2 text-left">Score</th>
                  <th className="px-3 py-2 text-left">Ticket / ID</th>
                  <th className="px-3 py-2 text-left">Comment</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr className="border-t border-slate-100">
                    <td className="px-3 py-3 text-slate-500" colSpan="4">
                      Loading satisfaction feedback...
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
                      No satisfaction feedback yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}

export default SatisfactionPage
