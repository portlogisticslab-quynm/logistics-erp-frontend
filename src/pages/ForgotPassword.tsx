import {FormEvent, useState} from 'react'
import {Link} from 'react-router-dom'
import {api} from '../api'
import {errorMessage} from '../format'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await api('/auth/forgot-password', {method: 'POST', body: JSON.stringify({email})})
      setSent(true)
    } catch (err) {
      setError(errorMessage(err, 'Request failed'))
    } finally {
      setBusy(false)
    }
  }

  return <div className="login">
    <form onSubmit={submit}>
      <div className="logoBox">OSE</div>
      <h2>Forgot password</h2>
      {sent
        ? <div className="success" role="status">If {email} has an account, a link to set a new password is on its way. The link works for 30 minutes.</div>
        : <>
          <p>Enter your e-mail and we will send you a link to set a new password.</p>
          {error && <div className="error">{error}</div>}
          <label>Email<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required/></label>
          <button disabled={busy}>{busy ? 'Sending...' : 'Send link'}</button>
        </>}
      <Link to="/login">Back to sign in</Link>
    </form>
  </div>
}
