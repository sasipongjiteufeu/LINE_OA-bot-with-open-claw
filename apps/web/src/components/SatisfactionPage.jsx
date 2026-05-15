import { useEffect, useMemo, useState } from 'react'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
)
const API_REQUEST_HEADERS = API_BASE_URL.includes('ngrok')
  ? { 'ngrok-skip-browser-warning': '1' }
  : {}

async function satisfactionRequest(path) {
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

function SatisfactionPage() {
  const [report, setReport] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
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
      const nextReport = await satisfactionRequest(getReportPath(filters))
      setReport(nextReport)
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
        const nextReport = await satisfactionRequest(getReportPath())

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
    setDateFilters((current) => ({
      ...current,
      [field]: value,
    }))
  }

  function handleApplyFilters(event) {
    event.preventDefault()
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
              onClick={() => loadReport({ silent: true })}
              disabled={isRefreshing}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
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
          </div>
        </div>
      </form>

      {errorMessage ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </div>
      ) : null}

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
