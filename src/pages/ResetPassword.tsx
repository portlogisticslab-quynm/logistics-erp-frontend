import {FormEvent, useState} from 'react'
import {Link, useSearchParams} from 'react-router-dom'
import {api} from '../api'
import {errorMessage} from '../format'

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
    if (next.length < MIN_LENGTH) return setError(`The password needs at least ${MIN_LENGTH} characters.`)
    if (next !== confirm) return setError('The two passwords do not match.')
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
      <h2>Set a new password</h2>
      {doneFor
        ? <div className="success" role="status">Password set for {doneFor}. You can sign in now.</div>
        : !token
          ? <div className="error">This link is incomplete. Ask for a new one.</div>
          : <>
            {error && <div className="error">{error}</div>}
            <label>New password<input type="password" autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} required/></label>
            <label>Repeat new password<input type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} required/></label>
            <button disabled={busy}>{busy ? 'Saving...' : 'Set password'}</button>
          </>}
      <Link to="/login">Go to sign in</Link>
    </form>
  </div>
}
