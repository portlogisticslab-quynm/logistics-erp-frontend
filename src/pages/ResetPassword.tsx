import {FormEvent, useState} from 'react'
import {Link, useSearchParams} from 'react-router-dom'
import {api} from '../api'
import {errorMessage} from '../format'
import {t} from '../i18n'

const MIN_LENGTH = 10

/** Target of the password-reset and invitation e-mails: /reset-password?token=... */
export default function ResetPassword() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [doneFor, setDoneFor] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (next.length < MIN_LENGTH) return setError(t('The password needs at least {n} characters.', {n: MIN_LENGTH}))
    if (next !== confirm) return setError(t('The two passwords do not match.'))
    setBusy(true)
    try {
      const r = await api<{email: string}>('/auth/reset-password', {method: 'POST', body: JSON.stringify({token, new_password: next})})
      setDoneFor(r.email)
    } catch (err) {
      setError(errorMessage(err, 'Unable to set the password'))
    } finally {
      setBusy(false)
    }
  }

  return <div className="login">
    <form onSubmit={submit}>
      <div className="logoBox">OSE</div>
      <h2>{t('Set a new password')}</h2>
      {doneFor
        ? <div className="success" role="status">{t('Password set for {email}. You can sign in now.', {email: doneFor})}</div>
        : !token
          ? <div className="error">{t('This link is incomplete. Ask for a new one.')}</div>
          : <>
            {error && <div className="error">{error}</div>}
            <label>{t('New password')}<input type="password" autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} required/></label>
            <label>{t('Repeat new password')}<input type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} required/></label>
            <button disabled={busy}>{busy ? t('Saving...') : t('Set password')}</button>
          </>}
      <Link to="/login">{t('Go to sign in')}</Link>
    </form>
  </div>
}
