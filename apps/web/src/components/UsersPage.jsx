import { useEffect, useState } from 'react'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000').replace(
  /\/$/,
  '',
)
const API_REQUEST_HEADERS = API_BASE_URL.includes('ngrok')
  ? { 'ngrok-skip-browser-warning': '1' }
  : {}
const EMPTY_FORM = {
  name: '',
  password: '',
  username: '',
}

async function loginRequest(path, { method = 'POST', body } = {}) {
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
    throw new Error(`Cannot connect to API at ${API_BASE_URL}`)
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

    throw new Error(errorText || `Request failed with status ${response.status}`)
  }

  return data
}

function formatDateTime(value) {
  if (!value) {
    return 'Never'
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

function UsersPage({ onToast = () => {} }) {
  const [users, setUsers] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingUserId, setEditingUserId] = useState('')
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [deletingUserId, setDeletingUserId] = useState('')

  const isEditing = Boolean(editingUserId)

  useEffect(() => {
    let isMounted = true

    async function loadUsers() {
      setIsLoading(true)

      try {
        const data = await loginRequest('/login/list')
        if (!isMounted) return

        setUsers(Array.isArray(data) ? data : [])
        setErrorMessage('')
      } catch (error) {
        if (!isMounted) return
        setErrorMessage(error.message)
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadUsers()

    return () => {
      isMounted = false
    }
  }, [])

  function handleCancelEdit() {
    setEditingUserId('')
    setForm(EMPTY_FORM)
    setErrorMessage('')
    setMessage('')
  }

  async function handleDeleteUser(user) {
    const shouldDelete = window.confirm(`Delete login user "${user.username}"?`)

    if (!shouldDelete) {
      return
    }

    setDeletingUserId(user.id)
    setErrorMessage('')
    setMessage('')

    try {
      await loginRequest(`/login/${user.id}`, {
        method: 'DELETE',
      })

      setUsers((currentUsers) => currentUsers.filter((currentUser) => currentUser.id !== user.id))
      if (editingUserId === user.id) {
        handleCancelEdit()
      }
      setMessage(`Deleted ${user.username}`)
      onToast('Login user deleted')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setDeletingUserId('')
    }
  }

  function handleEditUser(user) {
    setEditingUserId(user.id)
    setForm({
      name: user.name || '',
      password: '',
      username: user.username,
    })
    setErrorMessage('')
    setMessage('')
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const username = form.username.trim()
    const name = form.name.trim()
    const password = form.password

    if (!username) {
      setErrorMessage('Username is required.')
      setMessage('')
      return
    }

    if (!isEditing && !password) {
      setErrorMessage('Password is required.')
      setMessage('')
      return
    }

    setIsSaving(true)
    setErrorMessage('')
    setMessage('')

    try {
      const savedUser = await loginRequest(isEditing ? `/login/${editingUserId}` : '/login', {
        method: isEditing ? 'PATCH' : 'POST',
        body: {
          name,
          username,
          ...(password ? { password } : {}),
        },
      })

      setUsers((currentUsers) => {
        if (!isEditing) {
          return [savedUser, ...currentUsers]
        }

        return currentUsers.map((currentUser) =>
          currentUser.id === savedUser.id ? savedUser : currentUser,
        )
      })
      setEditingUserId('')
      setForm(EMPTY_FORM)
      setMessage(isEditing ? `Updated ${savedUser.username}` : `Added ${savedUser.username}`)
      onToast(isEditing ? 'Login user updated' : 'Login user added')
    } catch (error) {
      setErrorMessage(error.message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="grid grid-cols-1 gap-4">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(22rem,0.8fr)_minmax(0,1.4fr)]">
        <form className="page-panel p-5" onSubmit={handleSubmit}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="font-semibold text-slate-900">
                {isEditing ? 'Edit Login User' : 'Add Login User'}
              </div>
              <div className="mt-1 text-sm text-slate-500">
                Usernames are encrypted in MySQL. Passwords are stored as salted hashes and are
                never shown again after saving.
              </div>
            </div>
            <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {isEditing ? 'Editing' : 'New'}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4">
            <div>
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                ชื่อ
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                placeholder="ชื่อผู้รับงาน"
              />
              <div className="mt-2 text-xs text-slate-500">
                ใช้เป็นชื่อผู้รับงานเมื่อแอดมินรับงานหรือปิดทิกเก็ต ถ้าเว้นว่างจะใช้ ระบบ
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Username
              </label>
              <input
                type="text"
                value={form.username}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    username: event.target.value,
                  }))
                }
                className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                placeholder="admin@example.com"
              />
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                Password
              </label>
              <input
                type="password"
                value={form.password}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    password: event.target.value,
                  }))
                }
                className="mt-2 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-slate-400 focus:ring-4 focus:ring-slate-100"
                placeholder={isEditing ? 'Leave blank to keep current password' : 'At least 8 characters'}
              />
              <div className="mt-2 text-xs text-slate-500">
                {isEditing
                  ? 'Enter a new password only when you want to replace the current one.'
                  : 'Minimum password length is 8 characters.'}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            {isEditing ? (
              <button
                type="button"
                onClick={handleCancelEdit}
                className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
              >
                Cancel
              </button>
            ) : null}
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isSaving ? 'Saving...' : isEditing ? 'Save Changes' : 'Add User'}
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
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="font-semibold text-slate-900">Stored Login Users</div>
              <div className="mt-1 text-sm text-slate-500">
                Manage the credentials saved in the backend database.
              </div>
            </div>
            <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {isLoading ? 'Loading' : `${users.length} users`}
            </div>
          </div>

          {isLoading ? (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              Loading login users...
            </div>
          ) : users.length ? (
            <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full min-w-[46rem] text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 text-left">ชื่อ</th>
                    <th className="px-4 py-3 text-left">Username</th>
                    <th className="px-4 py-3 text-left">Password</th>
                    <th className="px-4 py-3 text-left">Updated</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id} className="border-t border-slate-100 align-top">
                      <td className="px-4 py-3 font-medium text-slate-900">{user.name || 'ระบบ'}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{user.username}</td>
                      <td className="px-4 py-3 text-slate-500">Encrypted hash stored</td>
                      <td className="px-4 py-3 text-slate-700">{formatDateTime(user.updatedAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditUser(user)}
                            className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(user)}
                            disabled={deletingUserId === user.id}
                            className="rounded-xl border border-rose-200 px-3 py-2 text-sm font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                          >
                            {deletingUserId === user.id ? 'Deleting...' : 'Delete'}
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
              No login users yet. Add the first username and password from the form.
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

export default UsersPage
