import { useEffect, useRef, useState } from 'react'
import { apiRequest, getApiUrl } from '../lib/apiClient'

const ACCEPTED_DOCUMENT_TYPES = '.pdf,.doc,.docx'
const ROOT_PATH = '/'

async function documentRequest(path, { method = 'POST', body } = {}) {
  return apiRequest(path, { method, body })
}

function formatDateTime(value) {
  if (!value) {
    return 'ไม่ทราบ'
  }

  try {
    return new Intl.DateTimeFormat('th-TH', {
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

function normalizePath(value = ROOT_PATH) {
  const parts = String(value || ROOT_PATH)
    .split('/')
    .map((part) => part.trim())
    .filter(Boolean)

  return parts.length ? `/${parts.join('/')}` : ROOT_PATH
}

function getParentPath(path = ROOT_PATH) {
  const parts = normalizePath(path).split('/').filter(Boolean)

  if (parts.length <= 1) {
    return ROOT_PATH
  }

  return `/${parts.slice(0, -1).join('/')}`
}

function toDocumentWithUrl(document) {
  return {
    ...document,
    path: normalizePath(document.path),
    downloadUrl: getApiUrl(document.downloadPath),
  }
}

function DocumentsPage({ onToast = () => {} }) {
  const [currentPath, setCurrentPath] = useState(ROOT_PATH)
  const [breadcrumbs, setBreadcrumbs] = useState([{ name: 'เอกสาร', path: ROOT_PATH }])
  const [categories, setCategories] = useState([])
  const [documents, setDocuments] = useState([])
  const [selectedFile, setSelectedFile] = useState(null)
  const [categoryName, setCategoryName] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isUploading, setIsUploading] = useState(false)
  const [isCreatingCategory, setIsCreatingCategory] = useState(false)
  const [deletingCategoryId, setDeletingCategoryId] = useState('')
  const [deletingDocumentId, setDeletingDocumentId] = useState('')
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const fileInputRef = useRef(null)

  useEffect(() => {
    let isMounted = true

    async function loadDocuments() {
      setIsLoading(true)

      try {
        const data = await documentRequest('/documents/list', {
          body: { path: currentPath },
        })

        if (!isMounted) {
          return
        }

        setCurrentPath(normalizePath(data?.path))
        setBreadcrumbs(Array.isArray(data?.breadcrumbs) ? data.breadcrumbs : [])
        setCategories(Array.isArray(data?.categories) ? data.categories : [])
        setDocuments(Array.isArray(data?.documents) ? data.documents.map(toDocumentWithUrl) : [])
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

    loadDocuments()

    return () => {
      isMounted = false
    }
  }, [currentPath])

  function handleSelectFile(event) {
    const nextFile = event.target.files?.[0] || null

    setSelectedFile(nextFile)
    setMessage('')
    setErrorMessage('')
  }

  async function reloadCurrentPath() {
    const data = await documentRequest('/documents/list', {
      body: { path: currentPath },
    })

    setBreadcrumbs(Array.isArray(data?.breadcrumbs) ? data.breadcrumbs : [])
    setCategories(Array.isArray(data?.categories) ? data.categories : [])
    setDocuments(Array.isArray(data?.documents) ? data.documents.map(toDocumentWithUrl) : [])
  }

  async function handleCreateCategory(event) {
    event.preventDefault()

    const name = categoryName.trim()

    if (!name) {
      setErrorMessage('กรุณากรอกชื่อหมวดหมู่')
      setMessage('')
      return
    }

    setIsCreatingCategory(true)
    setErrorMessage('')
    setMessage('')

    try {
      await documentRequest('/documents/categories/create', {
        body: {
          name,
          parentPath: currentPath,
        },
      })
      setCategoryName('')
      await reloadCurrentPath()
      setMessage(`สร้างหมวดหมู่ ${name} แล้ว`)
      onToast('สร้างหมวดหมู่เอกสารแล้ว')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsCreatingCategory(false)
    }
  }

  async function handleDeleteCategory(category) {
    if (deletingCategoryId) {
      return
    }

    const shouldDelete = window.confirm(
      `ต้องการลบหมวดหมู่ "${category.name}" หรือไม่?\n\nลบได้เฉพาะหมวดหมู่ที่ไม่มีเอกสารหรือหมวดหมู่ย่อย`,
    )

    if (!shouldDelete) {
      return
    }

    setDeletingCategoryId(category.id)
    setErrorMessage('')
    setMessage('')

    try {
      await documentRequest(`/documents/categories/${encodeURIComponent(category.id)}`, {
        method: 'DELETE',
      })

      setCategories((currentCategories) =>
        currentCategories.filter((currentCategory) => currentCategory.id !== category.id),
      )
      setMessage(`ลบหมวดหมู่ ${category.name} แล้ว`)
      onToast('ลบหมวดหมู่แล้ว')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setDeletingCategoryId('')
    }
  }

  async function handleUploadDocument(event) {
    event.preventDefault()

    if (!selectedFile) {
      setErrorMessage('กรุณาเลือกเอกสาร PDF หรือ Word ก่อน')
      setMessage('')
      return
    }

    const formData = new FormData()
    formData.append('file', selectedFile)
    formData.append('path', currentPath)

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
      setMessage(`อัปโหลด ${uploadedDocument.originalName} ไปยัง ${currentPath} สำเร็จ`)
      onToast('อัปโหลดเอกสารแล้ว')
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
      setMessage('คัดลอกลิงก์ดาวน์โหลดแล้ว')
      onToast('คัดลอกลิงก์แล้ว')
    } catch {
      setErrorMessage('ไม่สามารถคัดลอกลิงก์ดาวน์โหลดจากเบราว์เซอร์นี้ได้')
    }
  }

  async function handleDeleteDocument(document) {
    const shouldDelete = window.confirm(`ต้องการลบ ${document.originalName} หรือไม่`)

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
      setMessage(`ลบ ${document.originalName} แล้ว`)
      onToast('ลบเอกสารแล้ว')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setDeletingDocumentId('')
    }
  }

  const isRootPath = currentPath === ROOT_PATH

  return (
    <section className="grid grid-cols-1 gap-4">
      <div className="page-panel p-5">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="text-lg font-bold text-slate-900">เอกสาร</div>
            <div className="mt-1 text-sm text-slate-600">
              จัดเก็บเอกสารเป็นหมวดหมู่และอัปโหลดไฟล์เข้าตาม path ที่เลือก
            </div>
          </div>
          <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {isLoading ? 'กำลังโหลด' : `${categories.length} หมวดหมู่ / ${documents.length} ไฟล์`}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          {breadcrumbs.map((item, index) => (
            <button
              key={`${item.path}-${index}`}
              type="button"
              onClick={() => setCurrentPath(normalizePath(item.path))}
              className="rounded-full border border-slate-200 px-3 py-1 font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              {item.name}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <div className="grid grid-cols-1 gap-4">
          <form className="page-panel p-5" onSubmit={handleCreateCategory}>
            <div className="font-semibold text-slate-900">สร้างหมวดหมู่</div>
            <div className="mt-1 text-sm text-slate-500">ตำแหน่งปัจจุบัน: {currentPath}</div>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                value={categoryName}
                onChange={(event) => setCategoryName(event.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                placeholder="ชื่อหมวดหมู่"
              />
              <button
                type="submit"
                disabled={isCreatingCategory}
                className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {isCreatingCategory ? 'กำลังสร้าง...' : 'สร้างหมวดหมู่'}
              </button>
            </div>
          </form>

          <form className="page-panel p-5" onSubmit={handleUploadDocument}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-semibold text-slate-900">อัปโหลดเอกสาร</div>
                <div className="mt-1 text-sm text-slate-500">
                  อัปโหลดเอกสารไปยังหมวดหมู่ปัจจุบัน
                </div>
              </div>
              <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                {currentPath}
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
              className="mt-5 flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition hover:border-slate-400 hover:bg-white"
            >
              <span className="text-sm font-semibold text-slate-900">เลือกเอกสาร</span>
              <span className="mt-2 text-sm text-slate-500">รองรับไฟล์ PDF, DOC, DOCX</span>
              <span className="mt-1 text-xs uppercase tracking-[0.18em] text-slate-400">
                ขนาดสูงสุด 15 MB
              </span>
            </button>

            <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <div className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">
                ไฟล์ที่เลือก
              </div>
              <div className="mt-2 text-sm font-semibold text-slate-900">
                {selectedFile ? selectedFile.name : 'ยังไม่ได้เลือกไฟล์'}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {selectedFile ? formatFileSize(selectedFile.size) : `จะอัปโหลดเข้า ${currentPath}`}
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={isUploading}
                className="rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {isUploading ? 'กำลังอัปโหลด...' : 'อัปโหลดเอกสาร'}
              </button>
            </div>
          </form>
        </div>

        <div className="page-panel p-5">
          <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="font-semibold text-slate-900">คลังเอกสาร</div>
              <div className="mt-1 text-sm text-slate-500">
                แสดงหมวดหมู่ย่อยและเอกสารใน path ปัจจุบัน
              </div>
            </div>
            {!isRootPath ? (
              <button
                type="button"
                onClick={() => setCurrentPath(getParentPath(currentPath))}
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                ย้อนกลับ
              </button>
            ) : null}
          </div>

          {message ? (
            <div role="status" className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {message}
            </div>
          ) : null}

          {errorMessage ? (
            <div role="alert" className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {errorMessage}
            </div>
          ) : null}

          {isLoading ? (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              กำลังโหลดข้อมูลเอกสาร...
            </div>
          ) : (
            <>
              <div className="mt-4">
                <div className="text-sm font-semibold text-slate-900">หมวดหมู่</div>
                {categories.length ? (
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {categories.map((category) => (
                      <div
                        key={category.id}
                        className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                      >
                        <button
                          type="button"
                          onClick={() => setCurrentPath(normalizePath(category.path))}
                          disabled={deletingCategoryId === category.id}
                          className="w-full px-4 py-3 text-left transition hover:bg-slate-50 focus-visible:outline-offset-[-2px] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <div className="break-words font-semibold text-slate-900">{category.name}</div>
                          <div className="mt-1 break-all text-xs text-slate-500">{category.path}</div>
                          <div className="mt-2 text-xs font-semibold text-slate-600">
                            {category.fileCount || 0} ไฟล์
                          </div>
                        </button>
                        <div className="flex justify-end border-t border-slate-100 px-4 py-2">
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(category)}
                            disabled={Boolean(deletingCategoryId)}
                            aria-label={`ลบหมวดหมู่ ${category.name}`}
                            className="rounded-xl border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                          >
                            {deletingCategoryId === category.id ? 'กำลังลบ...' : 'ลบหมวดหมู่'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                    ยังไม่มีหมวดหมู่ย่อย
                  </div>
                )}
              </div>

              <div className="mt-6">
                <div className="text-sm font-semibold text-slate-900">เอกสาร</div>
                {documents.length ? (
                  <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
                    <table className="w-full min-w-[58rem] text-sm">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="px-4 py-3 text-left">เอกสาร</th>
                          <th className="px-4 py-3 text-left">ประเภท</th>
                          <th className="px-4 py-3 text-left">ขนาด</th>
                          <th className="px-4 py-3 text-left">อัปโหลดเมื่อ</th>
                          <th className="px-4 py-3 text-left">Path</th>
                          <th className="px-4 py-3 text-right">การทำงาน</th>
                        </tr>
                      </thead>
                      <tbody>
                        {documents.map((document) => (
                          <tr key={document.id} className="border-t border-slate-100 align-top">
                            <td className="px-4 py-3 font-medium text-slate-900">
                              {document.originalName}
                            </td>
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
                                {document.path}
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
                                  ดาวน์โหลด
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleCopyLink(document.downloadUrl)}
                                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                                >
                                  คัดลอกลิงก์
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteDocument(document)}
                                  disabled={deletingDocumentId === document.id}
                                  className="rounded-xl border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                                >
                                  {deletingDocumentId === document.id ? 'กำลังลบ...' : 'ลบ'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                    ยังไม่มีเอกสารในหมวดหมู่นี้
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

export default DocumentsPage
