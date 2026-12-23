import {FormEvent, useCallback, useState} from 'react'
import {api} from '../api'
import {useSession} from '../auth'
import {errorMessage} from '../format'
import type {MfaSetupAnswer, User} from '../types'
import {t} from '../i18n'
import MfaSetup from './MfaSetup'

/** Account > two-factor sign-in: turn it on, or off when the role does not require it. */
export default function TwoFactor() {
  const {user, setUser} = useSession()
  const [setting, setSetting] = useState(false)
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const start = useCallback(() => api<MfaSetupAnswer>('/auth/mfa/setup', {method: 'POST'}), [])
  const mfa = user?.mfa

  async function reload(message: string) {
    setUser(await api<User>('/auth/me'))
    setNotice(message)
  }

  async function disable(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api('/auth/mfa/disable', {method: 'POST', body: JSON.stringify({password, code: code.trim()})})
      setPassword(''); setCode('')
      await reload(t('Two-factor sign-in is off.'))
    } catch (err) {
      setError(errorMessage(err, 'Unable to turn off two-factor sign-in'))
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="pageTitle">
      <div>
        <h2>{t('Two-factor sign-in')}</h2>
        <p>{t('After your password, the app also asks for a code from an authenticator app on your phone.')}</p>
      </div>
    </div>
    {error && <div className="error">{error}</div>}
    {notice && <div className="success">{notice}</div>}
    {mfa?.enabled ? <>
      <section className="narrowForm">
        <p><b>{t('Status')}:</b> {t('On')}</p>
        <p>{t('Recovery codes left: {n}', {n: mfa.recovery_left})}</p>
        {mfa.required && <p className="muted">{t('Your role must use two-factor sign-in, so it cannot be turned off. If you lose your phone, ask an administrator to reset it.')}</p>}
      </section>
      {!mfa.required && <form className="stack narrowForm" onSubmit={disable}>
        <h3>{t('Turn off')}</h3>
        <label>{t('Password')}<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required/></label>
        <label>{t('Code')}<input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e => setCode(e.target.value)} required minLength={6} maxLength={20}/></label>
        <button className="warn" disabled={busy}>{t('Turn off')}</button>
      </form>}
    </> : setting
      ? <div className="narrowForm"><MfaSetup start={start} onDone={() => { setSetting(false); void reload(t('Two-factor sign-in is on.')) }}/></div>
      : <section className="narrowForm">
        <p><b>{t('Status')}:</b> {t('Off')}</p>
        {mfa?.required && <p className="muted">{t('Your role must use two-factor sign-in.')}</p>}
        <button onClick={() => { setNotice(''); setSetting(true) }}>{t('Turn on')}</button>
      </section>}
  </>
}
