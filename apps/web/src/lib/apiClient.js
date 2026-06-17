export const API_BASE_URL =
  (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '') ||
  'http://localhost:3000'
export const API_REQUEST_HEADERS = API_BASE_URL.includes('ngrok')
  ? { 'ngrok-skip-browser-warning': '1' }
  : {}

export function getApiUrl(path = '') {
  if (/^(https?:)?\/\//i.test(path)) {
    return path
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  return `${API_BASE_URL}${normalizedPath}`
}

export function getApiConnectionError() {
  return `ไม่สามารถเชื่อมต่อระบบหลังบ้านได้ กรุณาตรวจสอบ API URL หรือสถานะเซิร์ฟเวอร์ (${API_BASE_URL})`
}

export async function apiRequest(path, { method = 'POST', body, headers = {} } = {}) {
  let response
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const requestHeaders = {
    ...(body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...API_REQUEST_HEADERS,
    ...headers,
  }

  try {
    response = await fetch(getApiUrl(path), {
      method,
      headers: requestHeaders,
      credentials: 'include',
      body: body && !isFormData ? JSON.stringify(body) : body,
    })
  } catch {
    throw new Error(getApiConnectionError())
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
