import { useEffect, useMemo, useState } from 'react'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
)
const API_REQUEST_HEADERS = API_BASE_URL.includes('ngrok')
  ? { 'ngrok-skip-browser-warning': '1' }
  : {}
const LIFF_ID = import.meta.env.VITE_LIFF_ID?.trim() || ''
const BOTNOI_HANDOFF_AGENT_TRIGGER_TEXT =
  import.meta.env.VITE_BOTNOI_HANDOFF_AGENT_TRIGGER_TEXT?.trim() || ''
const LIFF_SDK_URL = 'https://static.line-scdn.net/liff/edge/2/sdk.js'

let liffSdkPromise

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
    throw new Error(errorText || `API ${path} ส่งสถานะ ${response.status}`)
  }

  return data
}

function loadLiffSdk() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('LIFF โหลดได้เฉพาะในเบราว์เซอร์'))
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
          () => reject(new Error('ไม่สามารถโหลด LIFF SDK ได้')),
          { once: true },
        )
        return
      }

      const script = document.createElement('script')
      script.src = LIFF_SDK_URL
      script.async = true
      script.dataset.liffSdk = 'true'
      script.onload = () => resolve(window.liff)
      script.onerror = () => reject(new Error('ไม่สามารถโหลด LIFF SDK ได้'))
      document.head.appendChild(script)
    })
  }

  return liffSdkPromise
}

function readProfileFromIdToken(liff) {
  if (typeof liff.getDecodedIDToken !== 'function') {
    return null
  }

  const idToken = liff.getDecodedIDToken()

  if (!idToken?.sub) {
    return null
  }

  return {
    displayName: idToken.name || '',
    userId: idToken.sub,
    pictureUrl: idToken.picture || '',
  }
}

function readProfileFromContext(context) {
  if (!context?.userId) {
    return null
  }

  return {
    displayName: '',
    userId: context.userId,
    pictureUrl: '',
  }
}

function getLiffErrorMessage(error) {
  const code = error?.code ? `${error.code}: ` : ''
  const message = error instanceof Error ? error.message : String(error || 'ข้อผิดพลาด LIFF ที่ไม่ทราบสาเหตุ')

  return `${code}${message}`
}

async function sendBotnoiAgentTriggerFromLiff() {
  if (!BOTNOI_HANDOFF_AGENT_TRIGGER_TEXT) {
    return {
      ok: false,
      reason: 'VITE_BOTNOI_HANDOFF_AGENT_TRIGGER_TEXT is not configured.',
    }
  }

  if (typeof window === 'undefined' || typeof window.liff?.sendMessages !== 'function') {
    return {
      ok: false,
      reason: 'LIFF sendMessages is not available.',
    }
  }

  try {
    await window.liff.sendMessages([
      {
        type: 'text',
        text: BOTNOI_HANDOFF_AGENT_TRIGGER_TEXT,
      },
    ])

    return {
      ok: true,
    }
  } catch (error) {
    return {
      ok: false,
      reason: getLiffErrorMessage(error),
    }
  }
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
      ? 'กำลังเชื่อมต่อ LIFF และโหลดโปรไฟล์ LINE...'
      : 'ยังไม่ได้ตั้งค่า VITE_LIFF_ID จำเป็นต้องโหลดโปรไฟล์ LINE อัตโนมัติ',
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
        setIsInitializing(false)
        return
      }

      try {
        const liff = await loadLiffSdk()
        await liff.init({ liffId: LIFF_ID })

        const isInClient = Boolean(typeof liff.isInClient === 'function' && liff.isInClient())
        const isLoggedIn = Boolean(typeof liff.isLoggedIn !== 'function' || liff.isLoggedIn())

        if (!isLoggedIn && !isInClient) {
          liff.login()
          return
        }

        const context = typeof liff.getContext === 'function' ? liff.getContext() : null
        const nextForm = {
          displayName: '',
          lineUserId: '',
          pictureUrl: '',
          message: '',
          sourceType: 'liff',
        }

        if (typeof liff.getProfile === 'function') {
          const profile = await liff
            .getProfile()
            .catch(() => readProfileFromIdToken(liff) || readProfileFromContext(context))
          nextForm.displayName = profile?.displayName || ''
          nextForm.lineUserId = profile?.userId || ''
          nextForm.pictureUrl = profile?.pictureUrl || ''
        } else {
          const profile = readProfileFromIdToken(liff) || readProfileFromContext(context)
          nextForm.displayName = profile?.displayName || ''
          nextForm.lineUserId = profile?.userId || ''
          nextForm.pictureUrl = profile?.pictureUrl || ''
        }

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
        setCanCloseWindow(isInClient)
        setStatusNote(
          nextForm.lineUserId
            ? 'เชื่อมต่อ LIFF แล้ว ระบบโหลดโปรไฟล์ LINE อัตโนมัติสำเร็จ'
            : 'โหลด LIFF แล้ว แต่ไม่พบโปรไฟล์ LINE กรุณาเปิดลิงก์นี้จาก LINE',
        )
      } catch (error) {
        if (!isMounted) {
          return
        }

        setStatusNote('LIFF ยังไม่พร้อมใช้งาน กรุณาเปิดลิงก์นี้จาก LINE แล้วลองอีกครั้ง')
        setErrorMessage(getLiffErrorMessage(error))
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
      return 'กำลังส่ง...'
    }

    return 'ส่งให้แอดมิน'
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
      setErrorMessage('กรุณาอธิบายปัญหาก่อนส่งคำขอให้เจ้าหน้าที่')
      setSuccessMessage('')
      return
    }

    if (!form.lineUserId.trim()) {
      setErrorMessage('จำเป็นต้องมีโปรไฟล์ LINE กรุณาเปิดลิงก์นี้จาก LINE')
      setSuccessMessage('')
      return
    }

    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')

    try {
      const botnoiTrigger = await sendBotnoiAgentTriggerFromLiff()
      const ticket = await handoffRequest('/handoff/tickets', {
        method: 'POST',
        body: {
          displayName: form.displayName.trim() || 'ผู้ใช้ LINE',
          lineUserId: form.lineUserId.trim(),
          pictureUrl: form.pictureUrl.trim() || undefined,
          message: form.message.trim(),
          sourceType: form.sourceType,
        },
      })

      setForm((current) => ({
        ...current,
        message: '',
      }))
      setSuccessMessage(`ส่งคำขอให้แอดมินแล้ว เป็นทิกเก็ต #${ticket.id}`)
      onToast('ส่งคำขอให้แอดมินแล้ว')
      if (!botnoiTrigger.ok) {
        setErrorMessage(
          `Ticket #${ticket.id} was created, but Botnoi stop trigger failed: ${botnoiTrigger.reason}`,
        )
      }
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
            ส่งต่อผ่าน LIFF
          </div>

          <div className="mt-5">
            <h1 className="text-3xl font-bold text-slate-950">แจ้งปัญหาให้แอดมินทราบ</h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              หน้านี้ออกแบบสำหรับ LINE LIFF และจะส่งรายละเอียดปัญหาเข้าไปยังกล่องข้อความของแอดมินโดยตรง
            </p>
          </div>

          <div className="mt-5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
            {isInitializing ? 'กำลังเริ่มต้น LIFF...' : statusNote}
          </div>

          <form className="mt-6 grid grid-cols-1 gap-4" onSubmit={handleSubmit}>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                โปรไฟล์ LINE
              </div>
              <div className="mt-3 flex items-center gap-3">
                {form.pictureUrl ? (
                  <img
                    src={form.pictureUrl}
                    alt={form.displayName || 'โปรไฟล์ LINE'}
                    className="h-12 w-12 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-600">
                    {(form.displayName || 'L').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900">
                    {form.displayName || 'กำลังรอโปรไฟล์ LINE'}
                  </div>
                  <div className="mt-1 break-all text-xs text-slate-500">
                    {form.lineUserId || 'User ID จะโหลดอัตโนมัติจาก LIFF'}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                รายละเอียดปัญหา
              </label>
              <textarea
                rows="8"
                value={form.message}
                onChange={(event) => handleChange('message', event.target.value)}
                className="mt-2 w-full rounded-[1.75rem] border border-slate-200 bg-white px-4 py-4 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                placeholder="อธิบายปัญหา สิ่งที่บอทตอบ และสิ่งที่คุณคาดหวัง"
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
                disabled={isSubmitting || isInitializing || !form.lineUserId}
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
                  ปิด LIFF
                </button>
              ) : null}
            </div>
          </form>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-500">
            API ปลายทาง: {API_BASE_URL}
            {LIFF_ID
              ? ` | LIFF ID: ${LIFF_ID}`
              : ' | เพิ่ม VITE_LIFF_ID เพื่อเปิดการโหลดโปรไฟล์ LINE ที่จำเป็น'}
          </div>
        </div>
      </section>
    </main>
  )
}

export default HandoffIntakePage
