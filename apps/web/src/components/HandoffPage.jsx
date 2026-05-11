import { useEffect, useMemo, useState } from 'react'
import StatusBadge from './StatusBadge'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
)
const API_REQUEST_HEADERS = API_BASE_URL.includes('ngrok')
  ? { 'ngrok-skip-browser-warning': '1' }
  : {}
const LIFF_ID = import.meta.env.VITE_LIFF_ID?.trim() || ''

function getHandoffTone(status) {
  if (status === 'resolved') {
    return 'emerald'
  }

  if (status === 'in_progress') {
    return 'amber'
  }

  return 'rose'
}

function formatStatus(status) {
  if (status === 'in_progress') {
    return 'In Progress'
  }

  return status ? status.charAt(0).toUpperCase() + status.slice(1) : 'New'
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

async function handoffRequest(path, { method = 'GET', body } = {}) {
  let response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: body
        ? {
            'Content-Type': 'application/json',
            ...API_REQUEST_HEADERS,
          }
        : API_REQUEST_HEADERS,
      body: body ? JSON.stringify(body) : undefined,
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

function HandoffPage({ onToast = () => {} }) {
  const [tickets, setTickets] = useState([])
  const [selectedTicketId, setSelectedTicketId] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [replyDraft, setReplyDraft] = useState('')
  const [ticketMessages, setTicketMessages] = useState([])
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isLoadingMessages, setIsLoadingMessages] = useState(false)
  const [isSendingReply, setIsSendingReply] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState('')

  useEffect(() => {
    let isMounted = true

    async function loadTickets({ silent = false } = {}) {
      if (!silent) {
        setIsLoading(true)
      } else if (isMounted) {
        setIsRefreshing(true)
      }

      try {
        const nextTickets = await handoffRequest('/handoff/tickets')

        if (!isMounted) {
          return
        }

        const normalizedTickets = Array.isArray(nextTickets) ? nextTickets : []
        setTickets(normalizedTickets)
        setSelectedTicketId((currentId) => {
          if (normalizedTickets.some((ticket) => ticket.id === currentId)) {
            return currentId
          }

          return normalizedTickets[0]?.id ?? null
        })
        setErrorMessage('')
      } catch (error) {
        if (!isMounted) {
          return
        }

        setErrorMessage(error.message)
      } finally {
        if (isMounted) {
          setIsLoading(false)
          setIsRefreshing(false)
        }
      }
    }

    loadTickets()
    const intervalId = window.setInterval(() => {
      loadTickets({ silent: true })
    }, 5000)

    return () => {
      isMounted = false
      window.clearInterval(intervalId)
    }
  }, [])

  const filteredTickets = useMemo(() => {
    if (statusFilter === 'all') {
      return tickets
    }

    return tickets.filter((ticket) => ticket.status === statusFilter)
  }, [statusFilter, tickets])

  const selectedTicket =
    tickets.find((ticket) => ticket.id === selectedTicketId) || filteredTickets[0] || null

  const liffUrl = useMemo(() => {
    if (LIFF_ID) {
      return `https://liff.line.me/${LIFF_ID}`
    }

    if (typeof window === 'undefined') {
      return '?view=handoff-intake'
    }

    return `${window.location.origin}${window.location.pathname}?view=handoff-intake`
  }, [])

  useEffect(() => {
    if (!selectedTicket) {
      setReplyDraft('')
      setTicketMessages([])
      return
    }

    setReplyDraft(
      `Hello ${selectedTicket.displayName || 'there'},\n\nI am the admin. I received your message and will help you here.`,
    )
  }, [selectedTicket?.id])

  useEffect(() => {
    if (!selectedTicket?.id) {
      return undefined
    }

    let isMounted = true

    async function loadMessages({ silent = false } = {}) {
      if (!silent && isMounted) {
        setIsLoadingMessages(true)
      }

      try {
        const nextMessages = await handoffRequest(`/handoff/tickets/${selectedTicket.id}/messages`)

        if (!isMounted) {
          return
        }

        setTicketMessages(Array.isArray(nextMessages) ? nextMessages : [])
      } catch (error) {
        if (!isMounted || silent) {
          return
        }

        setErrorMessage(error.message)
      } finally {
        if (isMounted && !silent) {
          setIsLoadingMessages(false)
        }
      }
    }

    loadMessages()
    const intervalId = window.setInterval(() => {
      loadMessages({ silent: true })
    }, 4000)

    return () => {
      isMounted = false
      window.clearInterval(intervalId)
    }
  }, [selectedTicket?.id])

  async function handleRefresh() {
    setIsRefreshing(true)

    try {
      const nextTickets = await handoffRequest('/handoff/tickets')
      const normalizedTickets = Array.isArray(nextTickets) ? nextTickets : []
      setTickets(normalizedTickets)
      setSelectedTicketId((currentId) => {
        if (normalizedTickets.some((ticket) => ticket.id === currentId)) {
          return currentId
        }

        return normalizedTickets[0]?.id ?? null
      })

      if (selectedTicket?.id) {
        const nextMessages = await handoffRequest(`/handoff/tickets/${selectedTicket.id}/messages`)
        setTicketMessages(Array.isArray(nextMessages) ? nextMessages : [])
      }

      setErrorMessage('')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsRefreshing(false)
    }
  }

  async function handleCopyLiffUrl() {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable')
      }

      await navigator.clipboard.writeText(liffUrl)
      setMessage('LIFF handoff URL copied to clipboard.')
      setErrorMessage('')
      onToast('LIFF URL copied')
    } catch {
      setErrorMessage('Cannot copy the LIFF handoff URL from this browser.')
    }
  }

  async function handleCopyUserId() {
    if (!selectedTicket?.lineUserId) {
      setErrorMessage('This ticket does not include a LINE user ID.')
      return
    }

    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable')
      }

      await navigator.clipboard.writeText(selectedTicket.lineUserId)
      setMessage(`Copied LINE user ID for ticket #${selectedTicket.id}.`)
      setErrorMessage('')
      onToast('LINE user ID copied')
    } catch {
      setErrorMessage('Cannot copy the LINE user ID from this browser.')
    }
  }

  async function handleUpdateStatus(status) {
    if (!selectedTicket) {
      return
    }

    setUpdatingStatus(status)
    setMessage('')
    setErrorMessage('')

    try {
      const updatedTicket = await handoffRequest(`/handoff/tickets/${selectedTicket.id}`, {
        method: 'PATCH',
        body: { status },
      })

      setTickets((currentTickets) =>
        currentTickets.map((ticket) => (ticket.id === updatedTicket.id ? updatedTicket : ticket)),
      )
      setSelectedTicketId(updatedTicket.id)
      setMessage(`Ticket #${updatedTicket.id} marked ${formatStatus(status)}.`)
      onToast(`Ticket ${formatStatus(status)}`)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setUpdatingStatus('')
    }
  }

  async function handleSendReply() {
    if (!selectedTicket) {
      return
    }

    const nextReply = replyDraft.trim()

    if (!nextReply) {
      setErrorMessage('Reply message is required.')
      return
    }

    if (!selectedTicket.lineUserId) {
      setErrorMessage('This ticket does not include a LINE user ID.')
      return
    }

    setIsSendingReply(true)
    setMessage('')
    setErrorMessage('')

    try {
      const result = await handoffRequest(`/handoff/tickets/${selectedTicket.id}/reply`, {
        method: 'POST',
        body: { message: nextReply },
      })

      const [nextTickets, nextMessages] = await Promise.all([
        handoffRequest('/handoff/tickets'),
        handoffRequest(`/handoff/tickets/${selectedTicket.id}/messages`),
      ])

      setTickets(Array.isArray(nextTickets) ? nextTickets : [])
      setTicketMessages(Array.isArray(nextMessages) ? nextMessages : [])
      setReplyDraft('')
      setMessage(`Reply sent to ${selectedTicket.displayName}.`)
      onToast('Reply sent to LINE')

      if (result?.handoffMessage?.ticketId) {
        setSelectedTicketId(result.handoffMessage.ticketId)
      }
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSendingReply(false)
    }
  }

  return (
    <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(22rem,1fr)]">
      <div className="page-panel p-5">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="text-lg font-bold text-slate-900">Live Handoff Inbox</div>
            <div className="mt-1 max-w-2xl text-sm text-slate-600">
              Tickets created from the LIFF intake screen land here immediately. New user messages
              sent to the LINE OA webhook will be attached to the latest open ticket for that user.
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyLiffUrl}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              Copy LIFF URL
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
          <div className="font-semibold text-sky-900">LIFF intake URL</div>
          <div className="mt-2 break-all">{liffUrl}</div>
        </div>

        <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {isLoading ? 'Loading tickets' : `${tickets.length} total tickets`}
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
          >
            <option value="all">All statuses</option>
            <option value="new">New</option>
            <option value="in_progress">In progress</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>

        {message ? (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {message}
          </div>
        ) : null}

        {errorMessage ? (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMessage}
          </div>
        ) : null}

        {isLoading ? (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            Loading handoff tickets...
          </div>
        ) : filteredTickets.length ? (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[52rem] text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-left">User</th>
                  <th className="px-4 py-3 text-left">What Happened</th>
                  <th className="px-4 py-3 text-left">Submitted</th>
                  <th className="px-4 py-3 text-left">Updated</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTickets.map((ticket) => {
                  const active = selectedTicket?.id === ticket.id

                  return (
                    <tr key={ticket.id} className="border-t border-slate-100 align-top">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{ticket.displayName}</div>
                        <div className="mt-1 text-xs text-slate-500">
                          {ticket.lineUserId || 'No LINE user ID'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div className="max-w-xl whitespace-pre-wrap">{ticket.message}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{formatDateTime(ticket.createdAt)}</td>
                      <td className="px-4 py-3 text-slate-700">{formatDateTime(ticket.updatedAt)}</td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={getHandoffTone(ticket.status)}>
                          {formatStatus(ticket.status)}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          className={[
                            'rounded-lg border px-3 py-1.5 text-sm font-semibold transition',
                            active
                              ? 'border-slate-900 bg-slate-900 text-white'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-50',
                          ].join(' ')}
                          onClick={() => setSelectedTicketId(ticket.id)}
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
        ) : (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            No tickets match the current filter yet.
          </div>
        )}
      </div>

      <div className="page-panel p-5">
        <div className="text-lg font-bold text-slate-900">Ticket Detail</div>
        <div className="mt-1 text-sm text-slate-600">
          Send live replies from the admin panel and they will be pushed to the user through your
          LINE OA.
        </div>

        {selectedTicket ? (
          <>
            <div className="mt-5 flex items-center gap-3">
              {selectedTicket.pictureUrl ? (
                <img
                  src={selectedTicket.pictureUrl}
                  alt={selectedTicket.displayName}
                  className="h-12 w-12 rounded-full border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-600">
                  {(selectedTicket.displayName || 'L').slice(0, 1).toUpperCase()}
                </div>
              )}

              <div>
                <div className="font-semibold text-slate-900">{selectedTicket.displayName}</div>
                <div className="mt-1 text-xs text-slate-500">
                  Ticket #{selectedTicket.id} | {formatDateTime(selectedTicket.createdAt)}
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3">
              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  Status
                </label>
                <div className="mt-2">
                  <StatusBadge tone={getHandoffTone(selectedTicket.status)}>
                    {formatStatus(selectedTicket.status)}
                  </StatusBadge>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  LINE User ID
                </label>
                <div className="mt-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                  <div className="break-all">{selectedTicket.lineUserId || 'Not provided by LIFF'}</div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  Conversation
                </label>
                <div className="mt-2 max-h-[24rem] overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  {isLoadingMessages ? (
                    <div className="text-sm text-slate-500">Loading conversation...</div>
                  ) : ticketMessages.length ? (
                    <div className="space-y-3">
                      {ticketMessages.map((ticketMessage) => {
                        const isAdmin = ticketMessage.senderType === 'admin'

                        return (
                          <div
                            key={ticketMessage.id}
                            className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}
                          >
                            <div
                              className={[
                                'max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm',
                                isAdmin
                                  ? 'bg-slate-900 text-white'
                                  : 'border border-slate-200 bg-white text-slate-800',
                              ].join(' ')}
                            >
                              <div
                                className={[
                                  'text-[11px] font-semibold uppercase tracking-[0.16em]',
                                  isAdmin ? 'text-slate-300' : 'text-slate-400',
                                ].join(' ')}
                              >
                                {isAdmin ? 'Admin' : 'User'}
                              </div>
                              <div className="mt-2 whitespace-pre-wrap">{ticketMessage.message}</div>
                              <div
                                className={[
                                  'mt-2 text-[11px]',
                                  isAdmin ? 'text-slate-300' : 'text-slate-400',
                                ].join(' ')}
                              >
                                {formatDateTime(ticketMessage.createdAt)}
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="text-sm text-slate-500">
                      No conversation messages yet. The first LIFF message will appear here after
                      refresh.
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  Reply Message
                </label>
                <textarea
                  rows="5"
                  value={replyDraft}
                  onChange={(event) => setReplyDraft(event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                  placeholder="Type a reply that will be sent to the user in LINE OA."
                />
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={handleSendReply}
                disabled={isSendingReply || !selectedTicket.lineUserId}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {isSendingReply ? 'Sending...' : 'Send Reply To LINE'}
              </button>
              <button
                type="button"
                onClick={handleCopyUserId}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                Copy LINE User ID
              </button>
              <button
                type="button"
                onClick={() => handleUpdateStatus('new')}
                disabled={updatingStatus !== ''}
                className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
              >
                {updatingStatus === 'new' ? 'Saving...' : 'Mark As New'}
              </button>
              <button
                type="button"
                onClick={() => handleUpdateStatus('in_progress')}
                disabled={updatingStatus !== ''}
                className="rounded-xl border border-amber-200 px-4 py-2 text-sm font-semibold text-amber-700 transition hover:border-amber-300 hover:bg-amber-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
              >
                {updatingStatus === 'in_progress' ? 'Saving...' : 'Mark In Progress'}
              </button>
              <button
                type="button"
                onClick={() => handleUpdateStatus('resolved')}
                disabled={updatingStatus !== ''}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-emerald-300"
              >
                {updatingStatus === 'resolved' ? 'Saving...' : 'Resolve Ticket'}
              </button>
            </div>
          </>
        ) : (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            Select a ticket from the table to review it here.
          </div>
        )}
      </div>
    </section>
  )
}

export default HandoffPage
