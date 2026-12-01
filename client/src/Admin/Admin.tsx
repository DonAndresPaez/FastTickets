import { useEffect, useState, type SubmitEvent } from 'react'
import { http, getErrorMessage } from '../api/http'
import AdminDashboard from './AdminDashboard'

interface AdminUser {
  id: string
  firstName: string
  lastName: string
  email: string
}

function Admin() {
  const [admin, setAdmin] = useState<AdminUser | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    http
      .get<{ admin: AdminUser }>('/admin/me')
      .then(({ data }) => setAdmin(data.admin))
      .catch(() => setAdmin(null))
      .finally(() => setCheckingSession(false))
  }, [])

  const handleLogin = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const { data } = await http.post<{ admin: AdminUser }>('/admin/login', { email, password })
      setAdmin(data.admin)
      setPassword('')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    setError('')
    setLoading(true)
    try {
      await http.post('/admin/logout')
      setAdmin(null)
      setPassword('')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  if (checkingSession) return null

  return (
    <div className="min-h-screen bg-[#f3f3f3] text-zinc-900 font-sans">
      <header className="bg-[#15151e] border-b border-zinc-800 px-6 py-4 flex items-center justify-between">
        <img src="/logo.svg" width="130" alt="Logo" />
        <div className="flex items-center gap-4 text-sm font-semibold text-zinc-300">
          {admin && <span>{admin.firstName} {admin.lastName}</span>}
          <a href="/" className="hover:text-white">Customer Login</a>
          {admin && (
            <button onClick={handleLogout} disabled={loading} className="hover:text-white disabled:opacity-60">
              Logout
            </button>
          )}
        </div>
      </header>
      <nav className="bg-[#2d2d37] text-white text-center py-3 text-sm font-semibold border-b-4 border-[#e10600]">
        {admin ? 'Admin Dashboard' : 'Admin Login'}
      </nav>
      {admin ? (
        <>
          {error && <p role="alert" className="text-center text-sm text-red-600 mt-4">{error}</p>}
          <AdminDashboard />
        </>
      ) : (
        <main className="max-w-xl mx-auto px-6 py-12 space-y-6">
          <h1 className="text-3xl font-extrabold uppercase tracking-wide">ADMIN LOGIN</h1>
          <hr className="border-zinc-300" />
          <form onSubmit={handleLogin} className="space-y-6">
            <label className="block space-y-2 text-sm font-medium text-zinc-700">
              <span>Email address</span>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" className="w-full px-4 py-3 rounded-lg border border-zinc-400 bg-white focus:outline-none focus:ring-2 focus:ring-[#e10600]" />
            </label>
            <label className="block space-y-2 text-sm font-medium text-zinc-700">
              <span>Password</span>
              <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className="w-full px-4 py-3 rounded-lg border border-zinc-400 bg-white focus:outline-none focus:ring-2 focus:ring-[#e10600]" />
            </label>
            {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}
            <button type="submit" disabled={loading} className="bg-[#e10600] hover:bg-red-700 text-white font-bold py-2.5 px-6 rounded text-sm uppercase tracking-wider transition-colors disabled:opacity-60">
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>
        </main>
      )}
    </div>
  )
}

export default Admin
