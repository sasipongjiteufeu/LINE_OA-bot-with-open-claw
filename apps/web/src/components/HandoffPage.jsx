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
    return 'กำลังดำเนินการ'
  }

  if (status === 'resolved') {
    return 'แก้ไขแล้ว'
  }

  if (status === 'new') {
    return 'ใหม่'
  }

  return status || 'ใหม่'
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

async function handoffRequest(path, { method = 'POST', body } = {}) {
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

function HandoffPage({ onToast = () => {}, currentUsername = '' }) {
  const [tickets, setTickets] = useState([])
  const [selectedTicketId, setSelectedTicketId] = useState(null)
  const [statusFilter, setStatusFilter] = useState('all')
  const [replyDraft, setReplyDraft] = useState('')
  const [assignedToDraft, setAssignedToDraft] = useState('')
  const [ticketMessages, setTicketMessages] = useState([])
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [isLoadingMessages, setIsLoadingMessages] = useState(false)
  const [isSendingReply, setIsSendingReply] = useState(false)
  const [updatingStatus, setUpdatingStatus] = useState('')
  const [isSavingAssignedTo, setIsSavingAssignedTo] = useState(false)
  const [deletingTicketId, setDeletingTicketId] = useState(null)
  const [deleteCandidate, setDeleteCandidate] = useState(null)

  useEffect(() => {
    let isMounted = true

    async function loadTickets({ silent = false } = {}) {
      if (!silent) {
        setIsLoading(true)
      } else if (isMounted) {
        setIsRefreshing(true)
      }

      try {
        const nextTickets = await handoffRequest('/handoff/tickets/list')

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
      setAssignedToDraft('')
      setTicketMessages([])
      return
    }

    setReplyDraft(
      `สวัสดี ${selectedTicket.displayName || 'ค่ะ/ครับ'}\n\nเจ้าหน้าที่ได้รับข้อความของคุณแล้ว และจะช่วยดูแลต่อจากตรงนี้`,
    )
    setAssignedToDraft(selectedTicket.assignedTo || currentUsername || '')
  }, [currentUsername, selectedTicket?.id])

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
      const nextTickets = await handoffRequest('/handoff/tickets/list')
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
      setMessage('คัดลอก LIFF handoff URL แล้ว')
      setErrorMessage('')
      onToast('คัดลอก LIFF URL แล้ว')
    } catch {
      setErrorMessage('ไม่สามารถคัดลอก LIFF handoff URL จากเบราว์เซอร์นี้ได้')
    }
  }

  async function handleCopyUserId() {
    if (!selectedTicket?.lineUserId) {
      setErrorMessage('ทิกเก็ตนี้ไม่มี LINE user ID')
      return
    }

    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable')
      }

      await navigator.clipboard.writeText(selectedTicket.lineUserId)
      setMessage(`คัดลอก LINE user ID ของทิกเก็ต #${selectedTicket.id} แล้ว`)
      setErrorMessage('')
      onToast('คัดลอก LINE user ID แล้ว')
    } catch {
      setErrorMessage('ไม่สามารถคัดลอก LINE user ID จากเบราว์เซอร์นี้ได้')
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
      setMessage(`ทิกเก็ต #${updatedTicket.id} ถูกเปลี่ยนเป็น${formatStatus(status)}แล้ว`)
      onToast(`ทิกเก็ต${formatStatus(status)}`)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setUpdatingStatus('')
    }
  }

  async function handleSaveAssignedTo() {
    if (!selectedTicket) {
      return
    }

    setIsSavingAssignedTo(true)
    setMessage('')
    setErrorMessage('')

    try {
      const updatedTicket = await handoffRequest(`/handoff/tickets/${selectedTicket.id}`, {
        method: 'PATCH',
        body: { assignedTo: assignedToDraft.trim() },
      })

      setTickets((currentTickets) =>
        currentTickets.map((ticket) => (ticket.id === updatedTicket.id ? updatedTicket : ticket)),
      )
      setSelectedTicketId(updatedTicket.id)
      setAssignedToDraft(updatedTicket.assignedTo || '')
      setMessage(`Ticket #${updatedTicket.id} assigned to ${updatedTicket.assignedTo || 'Nobody'}`)
      onToast('Ticket owner saved')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSavingAssignedTo(false)
    }
  }

  function handleOpenDeleteTicket(ticket) {
    setDeleteCandidate(ticket)
    setMessage('')
    setErrorMessage('')
  }

  function handleCloseDeleteTicket() {
    if (deletingTicketId) {
      return
    }

    setDeleteCandidate(null)
  }

  async function handleConfirmDeleteTicket() {
    if (!deleteCandidate) {
      return
    }

    const ticketToDelete = deleteCandidate
    const wasSelected = selectedTicketId === ticketToDelete.id

    setDeletingTicketId(ticketToDelete.id)
    setMessage('')
    setErrorMessage('')

    try {
      await handoffRequest(`/handoff/tickets/${ticketToDelete.id}`, {
        method: 'DELETE',
      })

      setTickets((currentTickets) => {
        return currentTickets.filter((ticket) => ticket.id !== ticketToDelete.id)
      })
      if (wasSelected) {
        const nextTicket = tickets.find((ticket) => ticket.id !== ticketToDelete.id)
        setSelectedTicketId(nextTicket?.id ?? null)
        setTicketMessages([])
      }
      setMessage(`Deleted ticket #${ticketToDelete.id}`)
      onToast('Ticket deleted')
      setDeleteCandidate(null)
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setDeletingTicketId(null)
    }
  }

  async function handleSendReply() {
    if (!selectedTicket) {
      return
    }

    const nextReply = replyDraft.trim()

    if (!nextReply) {
      setErrorMessage('กรุณากรอกข้อความตอบกลับ')
      return
    }

    if (!selectedTicket.lineUserId) {
      setErrorMessage('ทิกเก็ตนี้ไม่มี LINE user ID')
      return
    }

    setIsSendingReply(true)
    setMessage('')
    setErrorMessage('')

    try {
      if (!selectedTicket.assignedTo && currentUsername.trim()) {
        await handoffRequest(`/handoff/tickets/${selectedTicket.id}`, {
          method: 'PATCH',
          body: { assignedTo: currentUsername.trim() },
        })
      }

      const result = await handoffRequest(`/handoff/tickets/${selectedTicket.id}/reply`, {
        method: 'POST',
        body: { message: nextReply },
      })

      const [nextTickets, nextMessages] = await Promise.all([
        handoffRequest('/handoff/tickets/list'),
        handoffRequest(`/handoff/tickets/${selectedTicket.id}/messages`),
      ])

      setTickets(Array.isArray(nextTickets) ? nextTickets : [])
      setTicketMessages(Array.isArray(nextMessages) ? nextMessages : [])
      setReplyDraft('')
      setMessage(`ส่งข้อความตอบกลับถึง ${selectedTicket.displayName} แล้ว`)
      onToast('ส่งข้อความตอบกลับแล้ว')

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
    <>
    <section className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(22rem,1fr)]">
      <div className="page-panel p-5">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="text-lg font-bold text-slate-900">กล่องข้อความส่งต่อแบบสด</div>
            <div className="mt-1 max-w-2xl text-sm text-slate-600">
              ทิกเก็ตจากหน้า LIFF จะเข้ามาที่นี่ทันที และข้อความใหม่จาก LINE OA จะถูกแนบกับทิกเก็ตล่าสุดที่ยังเปิดอยู่ของผู้ใช้นั้น
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyLiffUrl}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              คัดลอก LIFF URL
            </button>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isRefreshing ? 'กำลังรีเฟรช...' : 'รีเฟรช'}
            </button>
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
          <div className="font-semibold text-sky-900">URL สำหรับรับเรื่องผ่าน LIFF</div>
          <div className="mt-2 break-all">{liffUrl}</div>
        </div>

        <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {isLoading ? 'กำลังโหลดทิกเก็ต' : `${tickets.length} ทิกเก็ตทั้งหมด`}
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
          >
            <option value="all">ทุกสถานะ</option>
            <option value="new">ใหม่</option>
            <option value="in_progress">กำลังดำเนินการ</option>
            <option value="resolved">แก้ไขแล้ว</option>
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
            กำลังโหลดทิกเก็ตส่งต่อ...
          </div>
        ) : filteredTickets.length ? (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[58rem] text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-left">ผู้ใช้</th>
                  <th className="px-4 py-3 text-left">รายละเอียดปัญหา</th>
                  <th className="px-4 py-3 text-left">ส่งเมื่อ</th>
                  <th className="px-4 py-3 text-left">อัปเดตเมื่อ</th>
                  <th className="px-4 py-3 text-left">Owner</th>
                  <th className="px-4 py-3 text-left">สถานะ</th>
                  <th className="px-4 py-3 text-right">การทำงาน</th>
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
                          {ticket.lineUserId || 'ไม่มี LINE user ID'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div className="max-w-xl whitespace-pre-wrap">{ticket.message}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{formatDateTime(ticket.createdAt)}</td>
                      <td className="px-4 py-3 text-slate-700">{formatDateTime(ticket.updatedAt)}</td>
                      <td className="px-4 py-3 text-slate-700">{ticket.assignedTo || 'Unassigned'}</td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={getHandoffTone(ticket.status)}>
                          {formatStatus(ticket.status)}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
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
                            เปิด
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenDeleteTicket(ticket)}
                            disabled={deletingTicketId === ticket.id}
                            className="rounded-lg border border-rose-200 px-3 py-1.5 text-sm font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                          >
                            {deletingTicketId === ticket.id ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            ยังไม่มีทิกเก็ตที่ตรงกับตัวกรองนี้
          </div>
        )}
      </div>

      <div className="page-panel p-5">
        <div className="text-lg font-bold text-slate-900">รายละเอียดทิกเก็ต</div>
        <div className="mt-1 text-sm text-slate-600">
          ส่งข้อความตอบกลับจากแผงแอดมิน และระบบจะส่งไปยังผู้ใช้ผ่าน LINE OA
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
                  ทิกเก็ต #{selectedTicket.id} | {formatDateTime(selectedTicket.createdAt)}
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3">
              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  สถานะ
                </label>
                <div className="mt-2">
                  <StatusBadge tone={getHandoffTone(selectedTicket.status)}>
                    {formatStatus(selectedTicket.status)}
                  </StatusBadge>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  Owner
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={assignedToDraft}
                    onChange={(event) => setAssignedToDraft(event.target.value)}
                    className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                    placeholder="Admin name"
                  />
                  <button
                    type="button"
                    onClick={handleSaveAssignedTo}
                    disabled={isSavingAssignedTo}
                    className="shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
                  >
                    {isSavingAssignedTo ? 'Saving...' : 'Save'}
                  </button>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {selectedTicket.assignedTo
                    ? `Taking care: ${selectedTicket.assignedTo}`
                    : 'No one is assigned yet'}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  LINE User ID
                </label>
                <div className="mt-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                  <div className="break-all">{selectedTicket.lineUserId || 'ไม่ได้รับจาก LIFF'}</div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  บทสนทนา
                </label>
                <div className="mt-2 max-h-[24rem] overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  {isLoadingMessages ? (
                    <div className="text-sm text-slate-500">กำลังโหลดบทสนทนา...</div>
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
                                {isAdmin ? 'แอดมิน' : 'ผู้ใช้'}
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
                      ยังไม่มีข้อความสนทนา ข้อความแรกจาก LIFF จะแสดงที่นี่หลังรีเฟรช
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                  ข้อความตอบกลับ
                </label>
                <textarea
                  rows="5"
                  value={replyDraft}
                  onChange={(event) => setReplyDraft(event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                  placeholder="พิมพ์ข้อความที่จะส่งถึงผู้ใช้ใน LINE OA"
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
                {isSendingReply ? 'กำลังส่ง...' : 'ส่งข้อความไปที่ LINE'}
              </button>
              <button
                type="button"
                onClick={handleCopyUserId}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                คัดลอก LINE User ID
              </button>
              <button
                type="button"
                onClick={() => handleOpenDeleteTicket(selectedTicket)}
                disabled={deletingTicketId === selectedTicket.id}
                className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
              >
                {deletingTicketId === selectedTicket.id ? 'Deleting...' : 'Delete ticket'}
              </button>
              <button
                type="button"
                onClick={() => handleUpdateStatus('new')}
                disabled={updatingStatus !== ''}
                className="rounded-xl border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
              >
                {updatingStatus === 'new' ? 'กำลังบันทึก...' : 'เปลี่ยนเป็นใหม่'}
              </button>
              <button
                type="button"
                onClick={() => handleUpdateStatus('in_progress')}
                disabled={updatingStatus !== ''}
                className="rounded-xl border border-amber-200 px-4 py-2 text-sm font-semibold text-amber-700 transition hover:border-amber-300 hover:bg-amber-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
              >
                {updatingStatus === 'in_progress' ? 'กำลังบันทึก...' : 'เปลี่ยนเป็นกำลังดำเนินการ'}
              </button>
              <button
                type="button"
                onClick={() => handleUpdateStatus('resolved')}
                disabled={updatingStatus !== ''}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-emerald-300"
              >
                {updatingStatus === 'resolved' ? 'กำลังบันทึก...' : 'ปิดทิกเก็ต'}
              </button>
            </div>
          </>
        ) : (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            เลือกทิกเก็ตจากตารางเพื่อดูรายละเอียดที่นี่
          </div>
        )}
      </div>
    </section>
    {deleteCandidate ? (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-4 py-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-ticket-title"
      >
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
          <div id="delete-ticket-title" className="text-lg font-bold text-slate-900">
            Delete ticket #{deleteCandidate.id}?
          </div>
          <div className="mt-2 text-sm text-slate-600">
            This will permanently delete the ticket and its conversation history.
          </div>
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <div className="font-semibold text-slate-900">{deleteCandidate.displayName}</div>
            <div className="mt-1 max-h-24 overflow-hidden whitespace-pre-wrap">{deleteCandidate.message}</div>
          </div>
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={handleCloseDeleteTicket}
              disabled={Boolean(deletingTicketId)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteTicket}
              disabled={Boolean(deletingTicketId)}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:bg-rose-300"
            >
              {deletingTicketId ? 'Deleting...' : 'Delete'}
            </button>
          </div>
        </div>
      </div>
    ) : null}
    </>
  )
}

export default HandoffPage
