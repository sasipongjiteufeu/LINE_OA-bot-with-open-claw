import { useEffect, useMemo, useState } from 'react'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
)
const API_REQUEST_HEADERS = API_BASE_URL.includes('ngrok')
  ? { 'ngrok-skip-browser-warning': '1' }
  : {}
const LIFF_ID = import.meta.env.VITE_LIFF_ID?.trim() || ''
const LIFF_SDK_URL = 'https://static.line-scdn.net/liff/edge/2/sdk.js'

let liffSdkPromise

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

function loadLiffSdk() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('LIFF can only load in a browser.'))
  }

  if (window.liff) {
    return Promise.resolve(window.liff)
  }

  if (!liffSdkPromise) {
    liffSdkPromise = new Promise((resolve, reject) => {
      const existingScript = document.querySelector('script[data-liff-sdk="true"]')

      if (existingScript) {
        existingScript.addEventListener('load', () => resolve(window.liff), { once: true })
        existingScript.addEventListener(
          'error',
          () => reject(new Error('Cannot load the LIFF SDK.')),
          { once: true },
        )
        return
      }

      const script = document.createElement('script')
      script.src = LIFF_SDK_URL
      script.async = true
      script.dataset.liffSdk = 'true'
      script.onload = () => resolve(window.liff)
      script.onerror = () => reject(new Error('Cannot load the LIFF SDK.'))
      document.head.appendChild(script)
    })
  }

  return liffSdkPromise
}

function HandoffIntakePage({ onToast = () => {} }) {
  const [form, setForm] = useState({
    displayName: '',
    lineUserId: '',
    pictureUrl: '',
    message: '',
    sourceType: 'liff',
  })
  const [statusNote, setStatusNote] = useState(
    LIFF_ID
      ? 'Connecting to LIFF and loading the LINE profile...'
      : 'VITE_LIFF_ID is not set. The form still works, but LINE profile data will not auto-fill.',
  )
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isInitializing, setIsInitializing] = useState(Boolean(LIFF_ID))
  const [canCloseWindow, setCanCloseWindow] = useState(false)

  useEffect(() => {
    let isMounted = true

    async function initializeLiff() {
      if (!LIFF_ID) {
        return
      }

      try {
        const liff = await loadLiffSdk()
        await liff.init({ liffId: LIFF_ID })

        const nextForm = {
          displayName: '',
          lineUserId: '',
          pictureUrl: '',
          message: '',
          sourceType: 'liff',
        }

        if (typeof liff.isLoggedIn === 'function' && liff.isLoggedIn()) {
          const profile = await liff.getProfile()
          nextForm.displayName = profile.displayName || ''
          nextForm.lineUserId = profile.userId || ''
          nextForm.pictureUrl = profile.pictureUrl || ''
        }

        const context = typeof liff.getContext === 'function' ? liff.getContext() : null
        if (context?.type) {
          nextForm.sourceType = `liff_${context.type}`
        }

        if (!isMounted) {
          return
        }

        setForm((current) => ({
          ...current,
          ...nextForm,
        }))
        setCanCloseWindow(Boolean(typeof liff.isInClient === 'function' && liff.isInClient()))
        setStatusNote(
          nextForm.lineUserId
            ? 'Connected to LIFF. The LINE profile fields were filled automatically.'
            : 'LIFF loaded, but no LINE profile was available. The user can still type and submit.',
        )
      } catch (error) {
        if (!isMounted) {
          return
        }

        setStatusNote('LIFF is unavailable right now. The user can still submit the form manually.')
        setErrorMessage(error.message)
      } finally {
        if (isMounted) {
          setIsInitializing(false)
        }
      }
    }

    initializeLiff()

    return () => {
      isMounted = false
    }
  }, [])

  const submitLabel = useMemo(() => {
    if (isSubmitting) {
      return 'Sending...'
    }

    return 'Send To Admin'
  }, [isSubmitting])

  function handleChange(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (!form.message.trim()) {
      setErrorMessage('Please describe what happened before sending the handoff request.')
      setSuccessMessage('')
      return
    }

    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const ticket = await handoffRequest('/handoff/tickets', {
        method: 'POST',
        body: {
          displayName: form.displayName.trim() || 'LINE User',
          lineUserId: form.lineUserId.trim() || undefined,
          pictureUrl: form.pictureUrl.trim() || undefined,
          message: form.message.trim(),
          sourceType: form.sourceType,
        },
      })

      setForm((current) => ({
        ...current,
        message: '',
      }))
      setSuccessMessage(`Your request was sent to admin as ticket #${ticket.id}.`)
      onToast('Handoff submitted')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleCloseWindow() {
    if (typeof window !== 'undefined' && window.liff?.closeWindow) {
      window.liff.closeWindow()
    }
  }

  return (
    <main className="standalone-shell">
      <section className="mx-auto flex min-h-screen w-full max-w-3xl items-center px-4 py-8 sm:px-6">
        <div className="w-full rounded-[2rem] border border-slate-200 bg-white/95 p-5 shadow-[0_30px_80px_rgba(15,23,42,0.16)] sm:p-8">
          <div className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-sky-800">
            LIFF Handoff
          </div>

          <div className="mt-5">
            <h1 className="text-3xl font-bold text-slate-950">Tell admin what happened</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              This screen is designed for the LINE LIFF flow. It uses the full mobile width and
              sends the user report straight into the admin handoff inbox.
            </p>
          </div>

          <div className="mt-5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
            {isInitializing ? 'Initializing LIFF...' : statusNote}
          </div>

          <form className="mt-6 grid grid-cols-1 gap-4" onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                  Display Name
                </label>
                <input
                  type="text"
                  value={form.displayName}
                  onChange={(event) => handleChange('displayName', event.target.value)}
                  className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                  placeholder="LINE User"
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                  LINE User ID
                </label>
                <input
                  type="text"
                  value={form.lineUserId}
                  onChange={(event) => handleChange('lineUserId', event.target.value)}
                  readOnly={Boolean(form.lineUserId)}
                  className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100 read-only:cursor-not-allowed read-only:bg-slate-100"
                  placeholder="Auto-filled from LIFF when available"
                />
                <div className="mt-2 text-xs text-slate-500">
                  {form.lineUserId
                    ? 'This ID was filled by LIFF and locked so LINE replies can map back to the same ticket.'
                    : 'If LIFF is unavailable, the form can still submit, but later LINE replies may not map back automatically.'}
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                What Happened
              </label>
              <textarea
                rows="8"
                value={form.message}
                onChange={(event) => handleChange('message', event.target.value)}
                className="mt-2 w-full rounded-[1.75rem] border border-slate-200 bg-white px-4 py-4 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                placeholder="Describe the problem, what the bot said, and what you expected instead."
              />
            </div>

            {successMessage ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {successMessage}
              </div>
            ) : null}

            {errorMessage ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {errorMessage}
              </div>
            ) : null}

            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 rounded-[1.2rem] bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {submitLabel}
              </button>

              {canCloseWindow ? (
                <button
                  type="button"
                  onClick={handleCloseWindow}
                  className="rounded-[1.2rem] border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                >
                  Close LIFF
                </button>
              ) : null}
            </div>
          </form>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-500">
            API target: {API_BASE_URL}
            {LIFF_ID
              ? ` | LIFF ID: ${LIFF_ID}`
              : ' | Add VITE_LIFF_ID to enable automatic LINE profile loading.'}
          </div>
        </div>
      </section>
    </main>
  )
}

export default HandoffIntakePage
