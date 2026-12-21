import {FormEvent, useState} from 'react'
import {api} from '../api'
import {useSession} from '../auth'
import {errorMessage} from '../format'
import type {User} from '../types'
import {t} from '../i18n'

const MIN_LENGTH = 10

export default function ChangePassword({required = false}: {required?: boolean}) {
  const {setUser} = useSession()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setDone(false)
    if (next.length < MIN_LENGTH) return setError(t('The new password needs at least {n} characters.', {n: MIN_LENGTH}))
    if (next !== confirm) return setError(t('The two new passwords do not match.'))
    setBusy(true)
    try {
      const u = await api<User>('/auth/change-password', {method: 'POST', body: JSON.stringify({current_password: current, new_password: next})})
      setUser(u)
      setCurrent(''); setNext(''); setConfirm('')
      setDone(true)
    } catch (err) {
      setError(errorMessage(err, 'Unable to change password'))
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="pageTitle">
      <div>
        <h2>{t('Change password')}</h2>
        <p>{required ? t('You signed in with a temporary password. Choose your own password to continue.') : t('Use at least 10 characters.')}</p>
      </div>
    </div>
    {error && <div className="error">{error}</div>}
    {done && <div className="success">{t('Password changed.')}</div>}
    <form className="stack narrowForm" onSubmit={submit}>
      <label>{t('Current password')}<input type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} required/></label>
      <label>{t('New password')}<input type="password" autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} required/></label>
      <label>{t('Repeat new password')}<input type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} required/></label>
      <button disabled={busy}>{busy ? t('Saving...') : t('Change password')}</button>
    </form>
  </>
}
