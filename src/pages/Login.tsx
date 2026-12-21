import {FormEvent, useState} from 'react'
import {api, setToken} from '../api'
import {errorMessage} from '../format'
import type {LoginResponse} from '../types'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try {
      const r = await api<LoginResponse>('/auth/login', {method: 'POST', body: JSON.stringify({email, password})})
      setToken(r.access_token)
      localStorage.setItem('user', JSON.stringify(r.user))
      location.href = '/'
    } catch (err) {
      setError(errorMessage(err, 'Sign in failed'))
    }
  }

  return <div className="login">
    <form onSubmit={submit}>
      <div className="logoBox">OSE</div>
      <h2>Logistics Management ERP</h2>
      <p>Job-centric logistics management</p>
      {error && <div className="error">{error}</div>}
      <label>Email<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required/></label>
      <label>Password<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required/></label>
      <button>Sign in</button>
      {import.meta.env.DEV && <small>Development: demo account is in the backend .env (DEMO_ADMIN_EMAIL / DEMO_ADMIN_PASSWORD)</small>}
    </form>
  </div>
}
