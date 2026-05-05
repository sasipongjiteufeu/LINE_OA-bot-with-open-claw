import { useEffect, useState } from 'react'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
)
const API_REQUEST_HEADERS = API_BASE_URL.includes('ngrok')
  ? { 'ngrok-skip-browser-warning': '1' }
  : {}

async function apiRequest(path, { method = 'GET', body } = {}) {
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

function formatDateTime(value) {
  if (!value) {
    return 'Not saved yet'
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

async function fetchRecentRecipients() {
  const data = await apiRequest('/line/recipients')
  return Array.isArray(data) ? data : []
}

function formatSourceType(value) {
  if (!value) {
    return 'Unknown'
  }

  return value.charAt(0).toUpperCase() + value.slice(1)
}

function BotHookPage({ onToast = () => {} }) {
  const [form, setForm] = useState({
    channelId: '',
    channelSecret: '',
  })
  const [testForm, setTestForm] = useState({
    to: '',
    message: 'LINE OA test from Bot Hook',
  })
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [showSecret, setShowSecret] = useState(false)
  const [isLoadingConfig, setIsLoadingConfig] = useState(true)
  const [isSavingConfig, setIsSavingConfig] = useState(false)
  const [isSendingTest, setIsSendingTest] = useState(false)
  const [remoteConfig, setRemoteConfig] = useState({
    channelId: '',
    hasChannelSecret: false,
    hasAccessToken: false,
    updatedAt: null,
  })
  const [lastSendResult, setLastSendResult] = useState(null)
  const [webhookRecipients, setWebhookRecipients] = useState([])
  const [isLoadingRecipients, setIsLoadingRecipients] = useState(true)

  useEffect(() => {
    let isMounted = true

    async function loadRemoteConfig() {
      setIsLoadingConfig(true)

      try {
        const config = await apiRequest('/line/config')
        if (!isMounted) return

        setRemoteConfig(config)
        setForm({
          channelId: config.channelId || '',
          channelSecret: config.channelSecret || '',
        })
      } catch (error) {
        if (!isMounted) return
        setErrorMessage(error.message)
      } finally {
        if (isMounted) {
          setIsLoadingConfig(false)
        }
      }
    }

    loadRemoteConfig()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    let isMounted = true

    async function loadRecentRecipients({ silent = false } = {}) {
      if (!silent) {
        setIsLoadingRecipients(true)
      }

      try {
        const recipients = await fetchRecentRecipients()
        if (!isMounted) return
        setWebhookRecipients(recipients)
      } catch (error) {
        if (!isMounted || silent) return
        setErrorMessage(error.message)
      } finally {
        if (isMounted && !silent) {
          setIsLoadingRecipients(false)
        }
      }
    }

    loadRecentRecipients()
    const intervalId = window.setInterval(() => {
      loadRecentRecipients({ silent: true })
    }, 5000)

    return () => {
      isMounted = false
      window.clearInterval(intervalId)
    }
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()

    const channelId = form.channelId.trim()
    const channelSecret = form.channelSecret.trim()

    if (!channelId || !channelSecret) {
      setErrorMessage('Please enter both Channel ID and Channel Secret.')
      setMessage('')
      return
    }

    setIsSavingConfig(true)
    setErrorMessage('')
    setMessage('')

    try {
      const config = await apiRequest('/line/config', {
        method: 'PUT',
        body: {
          channelId,
          channelSecret,
        },
      })

      setRemoteConfig(config)
      setForm({
        channelId: config.channelId || '',
        channelSecret: config.channelSecret || '',
      })
      setMessage('LINE channel settings saved to database.')
      onToast('LINE config saved')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSavingConfig(false)
    }
  }

  async function handleSendTest(event) {
    event.preventDefault()

    const to = testForm.to.trim()
    const testMessage = testForm.message.trim()

    if (!to || !testMessage) {
      setErrorMessage('Please enter both the recipient ID and test message.')
      setMessage('')
      return
    }

    setIsSendingTest(true)
    setErrorMessage('')
    setMessage('')

    try {
      const result = await apiRequest('/line/test-message', {
        method: 'POST',
        body: {
          channelId: form.channelId.trim() || undefined,
          channelSecret: form.channelSecret.trim() || undefined,
          to,
          message: testMessage,
          preferIssuedToken: Boolean(form.channelId.trim() && form.channelSecret.trim()),
        },
      })

      setLastSendResult(result)
      setMessage(`Sent test message to ${result.to}.`)
      onToast('Test message sent')
    } catch (error) {
      setLastSendResult(null)
      setErrorMessage(error.message)
    } finally {
      setIsSendingTest(false)
    }
  }

  async function handleRefreshRecipients() {
    setIsLoadingRecipients(true)

    try {
      setWebhookRecipients(await fetchRecentRecipients())
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsLoadingRecipients(false)
    }
  }

  async function handleCopyRecipient(recipientId) {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable')
      }

      await navigator.clipboard.writeText(recipientId)
      setErrorMessage('')
      setMessage(`Copied recipient ID ${recipientId}.`)
      onToast('Recipient ID copied')
    } catch {
      setErrorMessage('Cannot copy the recipient ID to the clipboard.')
    }
  }

  function handleUseRecipient(recipientId) {
    setTestForm((current) => ({
      ...current,
      to: recipientId,
    }))
    setErrorMessage('')
    setMessage(`Loaded recipient ID ${recipientId} into the test form.`)
    onToast('Recipient ID loaded')
  }

  return (
    <section className="grid grid-cols-1 gap-4">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,2.3fr)_minmax(19rem,1fr)]">
        <form className="page-panel p-5" onSubmit={handleSubmit}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="font-semibold text-slate-900">LINE Channel Settings</div>
              <div className="mt-1 text-sm text-slate-500">
                Save your channel credentials to MySQL through the Nest API, then use the manual
                test form below to push a text message from LINE OA.
              </div>
            </div>
            <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {isLoadingConfig ? 'Syncing' : 'Ready'}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Channel ID
              </label>
              <input
                type="text"
                value={form.channelId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    channelId: event.target.value,
                  }))
                }
                className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                placeholder="2000000000"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Channel Secret
              </label>
              <div className="mt-2 flex gap-2">
                <input
                  type={showSecret ? 'text' : 'password'}
                  value={form.channelSecret}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      channelSecret: event.target.value,
                    }))
                  }
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                  placeholder="Enter LINE channel secret"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((value) => !value)}
                  className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                >
                  {showSecret ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
            Manual test send will use the Channel ID and Channel Secret currently entered here to
            issue a fresh token when both are available. If either field is missing, the API falls
            back to `LINE_CHANNEL_ACCESS_TOKEN` on the server.
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                Backend Secret
              </div>
              <div className="mt-2 text-sm font-semibold text-slate-900">
                {remoteConfig.hasChannelSecret ? 'Saved' : 'Missing'}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                Access Token
              </div>
              <div className="mt-2 text-sm font-semibold text-slate-900">
                {remoteConfig.hasAccessToken ? 'Env Ready' : 'Issue On Send'}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                Last Sync
              </div>
              <div className="mt-2 text-sm font-semibold text-slate-900">
                {formatDateTime(remoteConfig.updatedAt)}
              </div>
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              disabled={isSavingConfig}
              className="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isSavingConfig ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>

        <div className="page-panel p-5">
          <div className="font-semibold text-slate-900">How To Test</div>
          <div className="mt-3 space-y-3 text-sm text-slate-600">
            <p>1. Save the Channel ID and Channel Secret once, or keep them filled in on this page.</p>
            <p>2. Use a real LINE user ID, group ID, or room ID in the manual test form.</p>
            <p>3. Send a text message and confirm it appears in your LINE OA chat.</p>
          </div>

          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            LINE push messages only work for users or groups that have already interacted with the
            OA and where your channel has permission to send messages.
          </div>

          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            API target: <span className="font-semibold">{API_BASE_URL}</span>
          </div>
        </div>
      </div>

      <div className="page-panel p-5 max-w-4xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="font-semibold text-slate-900">Recent Webhook Recipients</div>
            <div className="mt-1 text-sm text-slate-500">
              Point your public LINE webhook URL to
              <span className="font-semibold text-slate-700"> {API_BASE_URL}/line/webhook </span>
              and send a message to your OA to capture recipient IDs here.
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefreshRecipients}
            disabled={isLoadingRecipients}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
          >
            {isLoadingRecipients ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
          LINE requires a public HTTPS endpoint for webhooks. If you are testing locally, expose
          your API with a tunnel and keep the path as <span className="font-semibold">/line/webhook</span>.
        </div>

        {webhookRecipients.length ? (
          <div className="mt-4 grid grid-cols-1 gap-3">
            {webhookRecipients.map((recipient) => (
              <div
                key={`${recipient.sourceType}-${recipient.recipientId}`}
                className="rounded-2xl border border-slate-200 bg-white px-4 py-4"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                  <span>{formatSourceType(recipient.sourceType)}</span>
                  <span>{recipient.lastEventType}</span>
                  <span>{formatDateTime(recipient.lastSeenAt)}</span>
                </div>

                <div className="mt-3 break-all text-sm font-semibold text-slate-900">
                  {recipient.recipientId}
                </div>

                {recipient.userId && recipient.userId !== recipient.recipientId ? (
                  <div className="mt-2 break-all text-xs text-slate-500">
                    User ID: {recipient.userId}
                  </div>
                ) : null}

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleUseRecipient(recipient.recipientId)}
                    className="rounded-2xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
                  >
                    Use This ID
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyRecipient(recipient.recipientId)}
                    className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    Copy ID
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            {isLoadingRecipients
              ? 'Loading recent webhook recipients...'
              : 'No webhook recipients captured yet. Send a message to the OA after the webhook URL is set.'}
          </div>
        )}
      </div>

      <form className="page-panel p-5 max-w-4xl" onSubmit={handleSendTest}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="font-semibold text-slate-900">Manual Test Send</div>
            <div className="mt-1 text-sm text-slate-500">
              Send a plain text message from Bot Hook to verify your LINE OA connection end to end.
            </div>
          </div>
          <div className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
            Push Message
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.8fr)]">
          <div>
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
              Recipient ID
            </label>
            <input
              type="text"
              value={testForm.to}
              onChange={(event) =>
                setTestForm((current) => ({
                  ...current,
                  to: event.target.value,
                }))
              }
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
              placeholder="Uxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
            />
            <div className="mt-2 text-xs text-slate-500">
              Use a LINE user ID, group ID, or room ID that your OA can message.
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
              Test Message
            </label>
            <textarea
              rows="5"
              value={testForm.message}
              onChange={(event) =>
                setTestForm((current) => ({
                  ...current,
                  message: event.target.value,
                }))
              }
              className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
              placeholder="Type a message to send from LINE OA"
            />
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="submit"
            disabled={isSendingTest}
            className="rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-emerald-300"
          >
            {isSendingTest ? 'Sending...' : 'Send Test Message'}
          </button>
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

        {lastSendResult ? (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                Last Recipient
              </div>
              <div className="mt-2 break-all text-sm font-semibold text-slate-900">
                {lastSendResult.to}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                Token Source
              </div>
              <div className="mt-2 text-sm font-semibold text-slate-900">
                {lastSendResult.accessTokenSource}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                Sent At
              </div>
              <div className="mt-2 text-sm font-semibold text-slate-900">
                {formatDateTime(lastSendResult.sentAt)}
              </div>
            </div>
          </div>
        ) : null}
      </form>
    </section>
  )
}

export default BotHookPage
