import { useEffect, useMemo, useState } from 'react'
import { API_BASE_URL, API_REQUEST_HEADERS } from '../lib/apiClient'

async function satisfactionRequest(path, { method = 'POST', body } = {}) {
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
      credentials: 'include',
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

function getReferenceFromUrl() {
  if (typeof window === 'undefined') {
    return {
      reference: '',
      ticketId: '',
      token: '',
    }
  }

  const searchParams = new URLSearchParams(window.location.search)
  return {
    reference: searchParams.get('ref')?.trim() || searchParams.get('ticket')?.trim() || '',
    ticketId: searchParams.get('ticketId')?.trim() || '',
    token: searchParams.get('token')?.trim() || '',
  }
}

function SatisfactionVotePage({ onToast = () => {} }) {
  const [rating, setRating] = useState(0)
  const [hoverRating, setHoverRating] = useState(0)
  const [comment, setComment] = useState('')
  const [staffOptions, setStaffOptions] = useState([])
  const [selectedStaffId, setSelectedStaffId] = useState('')
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [voteInfo, setVoteInfo] = useState(null)
  const [isLoadingVote, setIsLoadingVote] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const urlState = useMemo(() => getReferenceFromUrl(), [])
  const reference = urlState.ticketId ? `ticket-${urlState.ticketId}` : urlState.reference
  const token = urlState.token
  const isTokenFlow = Boolean(token)
  const activeRating = hoverRating || rating
  const isSubmitted = isTokenFlow && Boolean(voteInfo?.submitted)
  const isInputDisabled = isSubmitting || isLoadingVote || isSubmitted || Boolean(loadError)
    || !staffOptions.length || (isTokenFlow && !voteInfo)

  useEffect(() => {
    let isMounted = true

    async function loadVote() {
      setIsLoadingVote(true)
      setLoadError('')

      try {
        const [staff, result] = await Promise.all([
          satisfactionRequest('/satisfaction/staff', { method: 'GET' }),
          token
            ? satisfactionRequest(`/satisfaction/vote/${encodeURIComponent(token)}`, {
                method: 'GET',
              })
            : Promise.resolve(null),
        ])

        if (!isMounted) {
          return
        }

        setStaffOptions(Array.isArray(staff) ? staff : [])
        setVoteInfo(result)
        if (result?.submitted) {
          setSuccessMessage('รายการนี้ได้รับการประเมินแล้ว')
        }
      } catch (error) {
        if (isMounted) {
          setLoadError(error.message || 'ไม่สามารถโหลดข้อมูลแบบประเมินได้')
        }
      } finally {
        if (isMounted) {
          setIsLoadingVote(false)
        }
      }
    }

    loadVote()

    return () => {
      isMounted = false
    }
  }, [token, loadAttempt])

  async function handleSubmit(event) {
    event.preventDefault()

    if (isSubmitting) {
      return
    }

    if (isSubmitted) {
      setErrorMessage('รายการนี้ได้รับการประเมินแล้ว')
      return
    }

    if (isInputDisabled) {
      return
    }

    if (!staffOptions.some((staff) => staff.id === selectedStaffId)) {
      setErrorMessage('กรุณาเลือกเจ้าหน้าที่ที่ต้องการให้คะแนน')
      setSuccessMessage('')
      return
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setErrorMessage('กรุณาเลือกคะแนน 1 ถึง 5 ดาว')
      setSuccessMessage('')
      return
    }

    const trimmedComment = comment.trim()
    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      if (isTokenFlow) {
        await satisfactionRequest(`/satisfaction/vote/${encodeURIComponent(token)}`, {
          method: 'POST',
          body: {
            rating,
            staffId: selectedStaffId,
            ...(trimmedComment ? { comment: trimmedComment } : {}),
          },
        })

        setVoteInfo((current) => (current ? { ...current, submitted: true } : current))
      } else {
        await satisfactionRequest('/satisfaction/feedback', {
          body: {
            rating,
            staffId: selectedStaffId,
            sourceType: 'public_link',
            ...(trimmedComment ? { comment: trimmedComment } : {}),
          },
        })
      }

      setComment('')
      setSuccessMessage('ขอบคุณ ระบบบันทึกแบบประเมินของคุณแล้ว')
      onToast('ส่งแบบประเมินแล้ว')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="standalone-shell">
      <section className="mx-auto flex min-h-screen w-full max-w-2xl items-center px-4 py-8 sm:px-6">
        <form
          onSubmit={handleSubmit}
          className="w-full rounded-[2rem] border border-slate-200 bg-white/95 p-5 shadow-[0_30px_80px_rgba(15,23,42,0.16)] sm:p-8"
        >
          <div className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-amber-800">
            ความพึงพอใจ
          </div>

          <div className="mt-5">
            <h1 className="text-3xl font-bold text-slate-950">แบบประเมินความพึงพอใจ</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              กรุณาประเมินความพึงพอใจต่อการให้บริการ เพื่อใช้เป็นข้อมูลในการปรับปรุงการให้บริการให้ดียิ่งขึ้น
            </p>
          </div>

          {isLoadingVote ? (
            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              กำลังโหลดข้อมูลแบบประเมิน...
            </div>
          ) : voteInfo ? (
            <div className="mt-5 grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
              <div>Ticket #{voteInfo.ticketId}</div>
              <div>ผู้ให้บริการ: {voteInfo.providerNames || 'เจ้าหน้าที่ผู้ดูแลระบบ'}</div>
            </div>
          ) : null}

          {loadError ? (
            <div role="alert" className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <p>{loadError}</p>
              <button
                type="button"
                onClick={() => setLoadAttempt((current) => current + 1)}
                disabled={isLoadingVote}
                className="mt-2 font-semibold underline underline-offset-4 disabled:cursor-not-allowed"
              >
                ลองโหลดอีกครั้ง
              </button>
            </div>
          ) : null}

          {!isSubmitted ? (
            <div className="mt-6">
              <label htmlFor="satisfaction-staff" className="text-sm font-semibold text-slate-700">
                เจ้าหน้าที่ที่ต้องการให้คะแนน
              </label>
              <select
                id="satisfaction-staff"
                name="staffId"
                value={selectedStaffId}
                onChange={(event) => {
                  setSelectedStaffId(event.target.value)
                  setErrorMessage('')
                  setSuccessMessage('')
                }}
                disabled={isInputDisabled}
                required
                aria-describedby="satisfaction-staff-help"
                className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100 disabled:cursor-not-allowed disabled:bg-slate-50"
              >
                <option value="">
                  {isLoadingVote ? 'กำลังโหลดรายชื่อเจ้าหน้าที่...' : 'กรุณาเลือกชื่อเจ้าหน้าที่'}
                </option>
                {staffOptions.map((staff) => (
                  <option key={staff.id} value={staff.id}>{staff.name}</option>
                ))}
              </select>
              <p id="satisfaction-staff-help" className="mt-2 text-xs leading-5 text-slate-500">
                {!isLoadingVote && !loadError && !staffOptions.length
                  ? 'ยังไม่มีรายชื่อเจ้าหน้าที่สำหรับประเมิน กรุณาติดต่อผู้ดูแลระบบ'
                  : 'เลือกชื่อเจ้าหน้าที่ผู้ให้บริการที่คุณต้องการประเมิน'}
              </p>
            </div>
          ) : null}

          <div className="mt-6">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
              คะแนน 1-5 ดาว
            </label>
            <div
              className="mt-3 flex justify-center gap-2 rounded-[1.5rem] border border-slate-200 bg-slate-50 px-3 py-5"
              onMouseLeave={() => setHoverRating(0)}
            >
              {[1, 2, 3, 4, 5].map((star) => {
                const selected = star <= activeRating

                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    disabled={isInputDisabled}
                    className={[
                      'h-12 w-12 rounded-full text-3xl leading-none transition focus:outline-none focus:ring-4 focus:ring-amber-100 sm:h-14 sm:w-14',
                      selected
                        ? 'bg-amber-400 text-white shadow-sm'
                        : 'bg-white text-slate-300 hover:bg-amber-50 hover:text-amber-300',
                    ].join(' ')}
                    aria-label={`ให้ ${star} ดาว`}
                  >
                    ★
                  </button>
                )
              })}
            </div>
            <div className="mt-3 text-center text-sm font-semibold text-slate-700">
              {rating ? `${rating} จาก 5` : 'ยังไม่ได้เลือกคะแนน'}
            </div>
          </div>

          <div className="mt-5">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
              ความคิดเห็นเพิ่มเติม
            </label>
            <textarea
              rows="5"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              disabled={isInputDisabled}
              maxLength={1000}
              className="mt-2 w-full rounded-[1.5rem] border border-slate-200 bg-white px-4 py-4 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
              placeholder="แสดงความคิดเห็นเพิ่มเติม (ไม่บังคับ)"
            />
          </div>

          {reference ? (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
              อ้างอิง: {reference}
            </div>
          ) : null}

          {successMessage ? (
            <div role="status" className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {successMessage}
            </div>
          ) : null}

          {errorMessage ? (
            <div role="alert" className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {errorMessage}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isInputDisabled}
            className="mt-6 w-full rounded-[1.2rem] bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isSubmitting ? 'กำลังส่ง...' : 'ส่งแบบประเมิน'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default SatisfactionVotePage
