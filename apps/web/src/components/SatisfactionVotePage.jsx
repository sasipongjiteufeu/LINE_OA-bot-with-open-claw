import { useMemo, useState } from 'react'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
)
const API_REQUEST_HEADERS = API_BASE_URL.includes('ngrok')
  ? { 'ngrok-skip-browser-warning': '1' }
  : {}

async function satisfactionRequest(path, { method = 'GET', body } = {}) {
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

function getReferenceFromUrl() {
  if (typeof window === 'undefined') {
    return ''
  }

  const searchParams = new URLSearchParams(window.location.search)
  return searchParams.get('ref')?.trim() || searchParams.get('ticket')?.trim() || ''
}

function SatisfactionVotePage({ onToast = () => {} }) {
  const [rating, setRating] = useState(0)
  const [hoverRating, setHoverRating] = useState(0)
  const [comment, setComment] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const reference = useMemo(() => getReferenceFromUrl(), [])
  const activeRating = hoverRating || rating

  async function handleSubmit(event) {
    event.preventDefault()

    if (!rating) {
      setErrorMessage('Please choose a rating from 1 to 5 stars.')
      setSuccessMessage('')
      return
    }

    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      await satisfactionRequest('/satisfaction/feedback', {
        method: 'POST',
        body: {
          rating,
          reference: reference || undefined,
          comment: comment.trim() || undefined,
          sourceType: 'public_link',
        },
      })

      setComment('')
      setSuccessMessage('Thank you. Your rating was submitted.')
      onToast('Satisfaction rating submitted')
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
            Satisfaction
          </div>

          <div className="mt-5">
            <h1 className="text-3xl font-bold text-slate-950">Rate your experience</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Choose a score from 1 to 5 stars. This page works from a normal link and does not use
              LIFF or LINE profile data.
            </p>
          </div>

          <div className="mt-6">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
              Rating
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
                    className={[
                      'h-12 w-12 rounded-full text-3xl leading-none transition focus:outline-none focus:ring-4 focus:ring-amber-100 sm:h-14 sm:w-14',
                      selected
                        ? 'bg-amber-400 text-white shadow-sm'
                        : 'bg-white text-slate-300 hover:bg-amber-50 hover:text-amber-300',
                    ].join(' ')}
                    aria-label={`Rate ${star} star${star === 1 ? '' : 's'}`}
                  >
                    ★
                  </button>
                )
              })}
            </div>
            <div className="mt-3 text-center text-sm font-semibold text-slate-700">
              {rating ? `${rating} out of 5` : 'No rating selected'}
            </div>
          </div>

          <div className="mt-5">
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
              Comment
            </label>
            <textarea
              rows="5"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              className="mt-2 w-full rounded-[1.5rem] border border-slate-200 bg-white px-4 py-4 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
              placeholder="Optional feedback"
            />
          </div>

          {reference ? (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
              Reference: {reference}
            </div>
          ) : null}

          {successMessage ? (
            <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {successMessage}
            </div>
          ) : null}

          {errorMessage ? (
            <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {errorMessage}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 w-full rounded-[1.2rem] bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isSubmitting ? 'Submitting...' : 'Submit Rating'}
          </button>

          <div className="mt-5 text-center text-xs text-slate-400">API target: {API_BASE_URL}</div>
        </form>
      </section>
    </main>
  )
}

export default SatisfactionVotePage
