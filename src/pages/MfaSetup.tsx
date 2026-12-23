import {FormEvent, useEffect, useState} from 'react'
import {api} from '../api'
import {errorMessage} from '../format'
import type {MfaEnableAnswer, MfaSetupAnswer} from '../types'
import {t} from '../i18n'

/** Turn two-factor sign-in on: scan the QR code, confirm one code, then keep the recovery codes. */
export default function MfaSetup({start, onDone}: {start: () => Promise<MfaSetupAnswer>; onDone: (r: MfaEnableAnswer) => void}) {
  const [setup, setSetup] = useState<MfaSetupAnswer | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<MfaEnableAnswer | null>(null)

  useEffect(() => {
    let alive = true
    start().then(s => { if (alive) setSetup(s) }).catch(err => { if (alive) setError(errorMessage(err, 'Unable to start two-factor setup')) })
    return () => { alive = false }
  }, [start])

  async function confirm(e: FormEvent) {
    e.preventDefault()
    if (!setup) return
    setError('')
    setBusy(true)
    try {
      setResult(await api<MfaEnableAnswer>('/auth/mfa/enable', {method: 'POST', body: JSON.stringify({setup_token: setup.setup_token, code: code.replace(/\s/g, '')})}))
    } catch (err) {
      setError(errorMessage(err, 'Invalid two-factor code'))
    } finally {
      setBusy(false)
    }
  }

  if (result) return <div className="stack mfaBox">
    <div className="success">{t('Two-factor sign-in is on.')}</div>
    <p>{t('Keep these recovery codes somewhere safe. Each one works once if you lose your phone. They are shown only now.')}</p>
    <ul className="recoveryCodes">{result.recovery_codes.map(c => <li key={c}><code>{c}</code></li>)}</ul>
    <button type="button" onClick={() => onDone(result)}>{t('I have saved the codes')}</button>
  </div>

  return <form className="stack mfaBox" onSubmit={confirm}>
    {error && <div className="error">{error}</div>}
    <p>{t('1. Install an authenticator app (Google Authenticator, Microsoft Authenticator...) and scan this QR code.')}</p>
    {setup ? <>
      <img className="mfaQr" src={setup.qr} alt={t('QR code for the authenticator app')}/>
      <small>{t('Cannot scan? Type this key:')} <code>{setup.secret}</code></small>
    </> : !error && <p>{t('Loading...')}</p>}
    <label>{t('2. Enter the 6-digit code the app shows')}
      <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" value={code} onChange={e => setCode(e.target.value)} required/>
    </label>
    <button disabled={busy || !setup}>{busy ? t('Checking...') : t('Turn on')}</button>
  </form>
}
