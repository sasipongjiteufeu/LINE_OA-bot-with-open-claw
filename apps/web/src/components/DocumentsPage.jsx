import { useEffect, useRef, useState } from 'react'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
)
const API_REQUEST_HEADERS = API_BASE_URL.includes('ngrok')
  ? { 'ngrok-skip-browser-warning': '1' }
  : {}
const ACCEPTED_DOCUMENT_TYPES = '.pdf,.doc,.docx'

async function documentRequest(path, { method = 'GET', body } = {}) {
  let response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: API_REQUEST_HEADERS,
      body,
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

function formatFileSize(size) {
  if (!Number.isFinite(size) || size <= 0) {
    return '0 B'
  }

  const units = ['B', 'KB', 'MB', 'GB']
  const unitIndex = Math.min(Math.floor(Math.log(size) / Math.log(1024)), units.length - 1)
  const normalizedSize = size / 1024 ** unitIndex

  return `${normalizedSize.toFixed(normalizedSize >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`
}

function formatDocumentType(extension = '') {
  return extension.replace('.', '').toUpperCase() || 'FILE'
}

function toDocumentWithUrl(document) {
  return {
    ...document,
    downloadUrl: new URL(document.downloadPath, `${API_BASE_URL}/`).toString(),
  }
}

function DocumentsPage({ onToast = () => {}, onRegisterHeaderAction }) {
  const [documents, setDocuments] = useState([])
  const [selectedFile, setSelectedFile] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isUploading, setIsUploading] = useState(false)
  const [deletingDocumentId, setDeletingDocumentId] = useState('')
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const fileInputRef = useRef(null)

  useEffect(() => {
    let isMounted = true

    async function loadDocuments() {
      setIsLoading(true)

      try {
        const data = await documentRequest('/documents')
        if (!isMounted) {
          return
        }

        setDocuments(Array.isArray(data) ? data.map(toDocumentWithUrl) : [])
        setErrorMessage('')
      } catch (error) {
        if (!isMounted) {
          return
        }

        setErrorMessage(error.message)
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadDocuments()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    if (!onRegisterHeaderAction) {
      return undefined
    }

    onRegisterHeaderAction(() => () => {
      fileInputRef.current?.click()
    })

    return () => {
      onRegisterHeaderAction(null)
    }
  }, [onRegisterHeaderAction])

  function handleSelectFile(event) {
    const nextFile = event.target.files?.[0] || null

    setSelectedFile(nextFile)
    setMessage('')
    setErrorMessage('')
  }

  async function handleUploadDocument(event) {
    event.preventDefault()

    if (!selectedFile) {
      setErrorMessage('Please choose a PDF or Word document first.')
      setMessage('')
      return
    }

    const formData = new FormData()
    formData.append('file', selectedFile)

    setIsUploading(true)
    setErrorMessage('')
    setMessage('')

    try {
      const uploadedDocument = toDocumentWithUrl(
        await documentRequest('/documents', {
          method: 'POST',
          body: formData,
        }),
      )

      setDocuments((currentDocuments) => [uploadedDocument, ...currentDocuments])
      setSelectedFile(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      setMessage(`${uploadedDocument.originalName} uploaded successfully.`)
      onToast('Document uploaded')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsUploading(false)
    }
  }

  async function handleCopyLink(downloadUrl) {
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
        throw new Error('Clipboard unavailable')
      }

      await navigator.clipboard.writeText(downloadUrl)
      setErrorMessage('')
      setMessage('Download link copied to clipboard.')
      onToast('Download link copied')
    } catch {
      setErrorMessage('Cannot copy the download link from this browser.')
    }
  }

  async function handleDeleteDocument(document) {
    const shouldDelete = window.confirm(`Delete ${document.originalName}?`)

    if (!shouldDelete) {
      return
    }

    setDeletingDocumentId(document.id)
    setErrorMessage('')
    setMessage('')

    try {
      await documentRequest(`/documents/${document.id}`, {
        method: 'DELETE',
      })

      setDocuments((currentDocuments) =>
        currentDocuments.filter((currentDocument) => currentDocument.id !== document.id),
      )
      setMessage(`${document.originalName} deleted.`)
      onToast('Document deleted')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setDeletingDocumentId('')
    }
  }

  return (
    <section className="grid grid-cols-1 gap-4">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <form className="page-panel p-5" onSubmit={handleUploadDocument}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="font-semibold text-slate-900">Upload Document</div>
              <div className="mt-1 text-sm text-slate-500">
                Upload PDF, DOC, or DOCX files and the page will generate a direct download link
                you can share with anyone.
              </div>
            </div>
            <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              File Library
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_DOCUMENT_TYPES}
            className="hidden"
            onChange={handleSelectFile}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-5 flex w-full flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center transition hover:border-slate-400 hover:bg-white"
          >
            <span className="text-sm font-semibold text-slate-900">Choose document</span>
            <span className="mt-2 text-sm text-slate-500">
              Accepted file types: PDF, DOC, DOCX
            </span>
            <span className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-400">
              Max size 15 MB
            </span>
          </button>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
              Selected File
            </div>
            <div className="mt-2 text-sm font-semibold text-slate-900">
              {selectedFile ? selectedFile.name : 'No file selected'}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {selectedFile ? formatFileSize(selectedFile.size) : 'Pick a file to upload.'}
            </div>
          </div>

          <div className="mt-5 flex justify-end">
            <button
              type="submit"
              disabled={isUploading}
              className="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isUploading ? 'Uploading...' : 'Upload Document'}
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
        </form>

        <div className="page-panel p-5">
          <div className="font-semibold text-slate-900">Sharing Rules</div>
          <div className="mt-3 space-y-3 text-sm text-slate-600">
            <p>1. Upload a file from this page.</p>
            <p>2. Copy the generated download link for that file.</p>
            <p>3. Send the link to another user so they can download the same document.</p>
          </div>

          <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
            Download links point directly to the API, so they stay usable outside this dashboard as
            long as the API is reachable.
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                Total Docs
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{documents.length}</div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                API Target
              </div>
              <div className="mt-2 break-all text-sm font-semibold text-slate-900">
                {API_BASE_URL}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="page-panel p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="font-semibold text-slate-900">Document Library</div>
            <div className="mt-1 text-sm text-slate-500">
              Every uploaded document includes a download action, a copyable share link, and a
              delete action.
            </div>
          </div>

          <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {isLoading ? 'Loading' : `${documents.length} files`}
          </div>
        </div>

        {isLoading ? (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            Loading documents...
          </div>
        ) : documents.length ? (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[58rem] text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-left">Document</th>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-left">Size</th>
                  <th className="px-4 py-3 text-left">Uploaded</th>
                  <th className="px-4 py-3 text-left">Share Link</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((document) => (
                  <tr key={document.id} className="border-t border-slate-100 align-top">
                    <td className="px-4 py-3 font-medium text-slate-900">{document.originalName}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                        {formatDocumentType(document.extension)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{formatFileSize(document.size)}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatDateTime(document.uploadedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="max-w-xs break-all text-xs text-slate-500">
                        {document.downloadUrl}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <a
                          href={document.downloadUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                        >
                          Download
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(document.downloadUrl)}
                          className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                        >
                          Copy Link
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteDocument(document)}
                          disabled={deletingDocumentId === document.id}
                          className="rounded-xl border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                        >
                          {deletingDocumentId === document.id ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            No documents uploaded yet. Use the upload area above to add your first PDF or Word
            document.
          </div>
        )}
      </div>
    </section>
  )
}

export default DocumentsPage
