import {FormEvent, useState} from 'react'
import {Link} from 'react-router-dom'
import {api, setToken, storeUser} from '../api'
import {errorMessage} from '../format'
import type {LoginResponse} from '../types'
import {LangSwitch, t} from '../i18n'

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
      storeUser(r.user)
      location.href = '/'
    } catch (err) {
      setError(errorMessage(err, 'Sign in failed'))
    }
  }

  return <div className="login">
    <form onSubmit={submit}>
      <div className="logoBox">OSE</div>
      <h2>{t('Logistics Management ERP')}</h2>
      <p>{t('Job-centric logistics management')}</p>
      <LangSwitch/>
      {error && <div className="error">{error}</div>}
      <label>{t('Email')}<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required/></label>
      <label>{t('Password')}<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required/></label>
      <button>{t('Sign in')}</button>
      <Link to="/forgot-password">{t('Forgot password?')}</Link>
      {import.meta.env.DEV && <small>{t('Development: demo account is in the backend .env (DEMO_ADMIN_EMAIL / DEMO_ADMIN_PASSWORD)')}</small>}
    </form>
  </div>
}
