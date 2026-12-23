import {FormEvent, useCallback, useEffect, useState} from 'react'
import {Link} from 'react-router-dom'
import {accessLogin, api, clearSignedOut, setToken, storeUser} from '../api'
import {errorMessage} from '../format'
import type {LoginResponse, MfaChallenge, MfaEnableAnswer, MfaSetupAnswer} from '../types'
import {LangSwitch, t} from '../i18n'
import MfaSetup from './MfaSetup'

function finish(r: LoginResponse) {
  setToken(r.access_token)
  storeUser(r.user)
  clearSignedOut()
  location.href = '/'
}

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [checking, setChecking] = useState(true)
  const [challenge, setChallenge] = useState<MfaChallenge | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const startSetup = useCallback(
    () => api<MfaSetupAnswer>('/auth/mfa/setup/pending', {method: 'POST', body: JSON.stringify({mfa_token: challenge?.mfa_token})}),
    [challenge],
  )

  // Behind Cloudflare Access (staging) the person has already proved their e-mail: sign in without a password.
  useEffect(() => {
    let alive = true
    accessLogin()
      .then(ok => { if (ok) location.href = '/'; else if (alive) setChecking(false) })
      .catch(err => { if (alive) { setError(errorMessage(err, 'Sign in failed')); setChecking(false) } })
    return () => { alive = false }
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const r = await api<LoginResponse | MfaChallenge>('/auth/login', {method: 'POST', body: JSON.stringify({email, password})})
      if ('mfa_required' in r) { setChallenge(r); setPassword('') } else finish(r)
    } catch (err) {
      setError(errorMessage(err, 'Sign in failed'))
    } finally {
      setBusy(false)
    }
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    if (!challenge) return
    setError('')
    setBusy(true)
    try {
      finish(await api<LoginResponse>('/auth/mfa/verify', {method: 'POST', body: JSON.stringify({mfa_token: challenge.mfa_token, code: code.trim()})}))
    } catch (err) {
      setError(errorMessage(err, 'Invalid two-factor code'))
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  function restart() { setChallenge(null); setCode(''); setError('') }

  function setupDone(r: MfaEnableAnswer) {
    if (r.session) finish(r.session)
    else restart()
  }

  if (challenge?.mfa_required === 'code') return <div className="login">
    <form onSubmit={verify}>
      <div className="logoBox">OSE</div>
      <h2>{t('Two-factor sign-in')}</h2>
      <p>{t('Enter the 6-digit code from your authenticator app, or one of your recovery codes.')}</p>
      {error && <div className="error">{error}</div>}
      <label>{t('Code')}<input autoFocus inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value)} required minLength={6} maxLength={20}/></label>
      <button disabled={busy}>{busy ? t('Checking...') : t('Sign in')}</button>
      <button type="button" className="linkButton" onClick={restart}>{t('Back')}</button>
    </form>
  </div>

  if (challenge?.mfa_required === 'setup') return <div className="login">
    <div className="loginPanel">
      <div className="logoBox">OSE</div>
      <h2>{t('Turn on two-factor sign-in')}</h2>
      <p>{t('Your role must use two-factor sign-in. Set it up once to continue.')}</p>
      <MfaSetup start={startSetup} onDone={setupDone}/>
      <button type="button" className="linkButton" onClick={restart}>{t('Back')}</button>
    </div>
  </div>

  if (checking) return <div className="login"><form><div className="logoBox">OSE</div><p>{t('Signing in...')}</p></form></div>

  return <div className="login">
    <form onSubmit={submit}>
      <div className="logoBox">OSE</div>
      <h2>{t('Logistics Management ERP')}</h2>
      <p>{t('Job-centric logistics management')}</p>
      <LangSwitch/>
      {error && <div className="error">{error}</div>}
      <label>{t('Email')}<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required/></label>
      <label>{t('Password')}<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required/></label>
      <button disabled={busy}>{t('Sign in')}</button>
      <Link to="/forgot-password">{t('Forgot password?')}</Link>
      {import.meta.env.DEV && <small>{t('Development: demo account is in the backend .env (DEMO_ADMIN_EMAIL / DEMO_ADMIN_PASSWORD)')}</small>}
    </form>
  </div>
}
