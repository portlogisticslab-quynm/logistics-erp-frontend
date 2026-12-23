import {FormEvent, useCallback, useEffect, useState} from 'react'
import {api} from '../api'
import {useSession} from '../auth'
import {errorMessage} from '../format'
import {ROLES} from '../types'
import type {LoginEvent, ManagedUser} from '../types'
import {dateTime} from '../format'
import {t, tk} from '../i18n'
import {useDialog} from '../dialog'

const ROLE_HELP: Record<string, string> = {
  admin: tk('Everything, including users'),
  manager: tk('Sees everything, approves quotations, voids financial records'),
  sales: tk('Customers, quotations, own Jobs'),
  ops: tk('Shipments, containers, B/L, milestones, documents'),
  accounting: tk('Revenue, cost, invoices, payments'),
  viewer: tk('Read only'),
}
const EMPTY = {email: '', full_name: '', role: 'ops', password: '', send_invite: true}

export default function UsersPage() {
  const {user: me} = useSession()
  const [rows, setRows] = useState<ManagedUser[]>([])
  const [events, setEvents] = useState<LoginEvent[]>([])
  const [f, setF] = useState(EMPTY)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    try {
      const [users, log] = await Promise.all([api<ManagedUser[]>('/users'), api<LoginEvent[]>('/users/login-events')])
      setRows(users)
      setEvents(log)
    } catch (e) {
      setError(errorMessage(e, 'Unable to load users'))
    }
  }, [])
  useEffect(() => { void load() }, [load])

  const dialog = useDialog()

  async function run(key: string, fn: () => Promise<string | void>) {
    setBusy(key)
    setError('')
    setNotice('')
    try {
      const msg = await fn()
      if (msg) setNotice(msg)
      await load()
    } catch (e) {
      setError(errorMessage(e, 'Operation failed'))
    } finally {
      setBusy('')
    }
  }

  function invite(e: FormEvent) {
    e.preventDefault()
    void run('invite', async () => {
      const body = {email: f.email, full_name: f.full_name, role: f.role, password: f.send_invite ? null : f.password || null, send_invite: f.send_invite}
      const u = await api<ManagedUser & {temporary_password?: string; invitation_sent?: boolean}>('/users', {method: 'POST', body: JSON.stringify(body)})
      setF(EMPTY)
      if (u.invitation_sent === true) return t('{email} created. An invitation e-mail with a link to set a password was sent (valid 72 hours).', {email: u.email})
      if (u.invitation_sent === false) throw new Error(t('{email} was created but the invitation e-mail could not be sent. Use Reset password to give a temporary password.', {email: u.email}))
      return u.temporary_password
        ? t('{email} created. Temporary password: {password} (shown once; the user must change it at first sign-in).', {email: u.email, password: u.temporary_password})
        : t('{email} created. The user must change the password at first sign-in.', {email: u.email})
    })
  }

  const update = (u: ManagedUser, data: Partial<ManagedUser>) =>
    run(`update-${u.id}`, async () => { await api(`/users/${u.id}`, {method: 'PATCH', body: JSON.stringify(data)}) })

  const reset = (u: ManagedUser) => run(`reset-${u.id}`, async () => {
    const r = await api<{temporary_password: string}>(`/users/${u.id}/reset-password`, {method: 'POST'})
    return t('New temporary password for {email}: {password} (shown once).', {email: u.email, password: r.temporary_password})
  })

  async function resetMfa(u: ManagedUser) {
    const ok = await dialog.confirm(t('Reset two-factor'), t('Turn off two-factor sign-in for {email} and sign them out everywhere? If their role requires it, they set it up again at the next sign-in.', {email: u.email}), {submit: t('Reset two-factor'), danger: true})
    if (!ok) return
    await run(`mfa-${u.id}`, async () => {
      await api(`/users/${u.id}/reset-mfa`, {method: 'POST'})
      return t('Two-factor sign-in reset for {email}.', {email: u.email})
    })
  }

  return <>
    {dialog.element}
    <div className="pageTitle">
      <div>
        <h2>{t('Users')}</h2>
        <p>{t('People of {company} and what each role may do.', {company: me?.company?.name || t('your company')})}</p>
      </div>
    </div>
    {error && <div className="error">{error}</div>}
    {notice && <div className="success" role="status">{notice}</div>}

    <form className="gridForm" onSubmit={invite}>
      <input type="email" placeholder={t('Email')} value={f.email} onChange={e => setF({...f, email: e.target.value})} required/>
      <input placeholder={t('Full name')} value={f.full_name} onChange={e => setF({...f, full_name: e.target.value})} required/>
      <select aria-label={t('Role')} value={f.role} onChange={e => setF({...f, role: e.target.value})}>
        {ROLES.map(r => <option key={r} value={r}>{r} - {t(ROLE_HELP[r])}</option>)}
      </select>
      <label className="check"><input type="checkbox" checked={f.send_invite} onChange={e => setF({...f, send_invite: e.target.checked})}/> {t('Send invitation e-mail')}</label>
      {!f.send_invite && <input type="password" autoComplete="new-password" placeholder={t('Password (empty: generate)')} minLength={10} value={f.password} onChange={e => setF({...f, password: e.target.value})}/>}
      <button disabled={!!busy}>{busy === 'invite' ? t('Creating...') : t('Add user')}</button>
    </form>

    <div className="table usertable">
      <div className="tr th"><span>{t('Name')}</span><span>{t('Email')}</span><span>{t('Role')}</span><span>{t('Status')}</span><span>{t('Actions')}</span></div>
      {rows.map(u => {
        const self = u.id === me?.id
        return <div className={`tr ${u.is_active ? '' : 'voided'}`} key={u.id}>
          <span>{u.full_name}{self && ` ${t('(you)')}`}</span>
          <span>{u.email}</span>
          <span>
            <select aria-label={t('Role of {email}', {email: u.email})} value={u.role} disabled={self || !!busy} onChange={e => void update(u, {role: e.target.value})}>
              {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </span>
          <span>{u.is_active ? (u.must_change_password ? t('Temporary password') : t('Active')) : t('Locked')}{u.totp_enabled_at && <small className="muted"> · {t('2FA on')}</small>}</span>
          <span className="rowActions">
            {!self && <button className="warn" disabled={!!busy} onClick={() => void update(u, {is_active: !u.is_active})}>{u.is_active ? t('Lock') : t('Unlock')}</button>}
            {!self && <button className="secondary" disabled={!!busy} onClick={() => void reset(u)}>{t('Reset password')}</button>}
            {!self && u.totp_enabled_at && <button className="secondary" disabled={!!busy} onClick={() => void resetMfa(u)}>{t('Reset two-factor')}</button>}
          </span>
        </div>
      })}
    </div>

    <section>
      <h3>{t('Sign-in log')}</h3>
      <div className="table logtable">
        <div className="tr th"><span>{t('Time')}</span><span>{t('Email')}</span><span>IP</span><span>{t('Result')}</span></div>
        {events.length === 0 && <div className="tr"><span>{t('No sign-ins yet')}</span></div>}
        {events.map(e => <div className={`tr ${e.success ? '' : 'failed'}`} key={e.id}>
          <span>{dateTime(e.created_at)}</span><span>{e.email}</span><span>{e.ip || '—'}</span>
          <span>{e.success ? (e.reason === 'access' ? t('Signed in (Cloudflare Access)') : t('Signed in')) : e.reason === 'access_unknown' ? t('No account (Cloudflare Access)') : e.reason === 'locked' ? t('Blocked (locked)') : e.reason === 'disabled' ? t('Account locked') : t('Wrong password')}</span>
        </div>)}
      </div>
    </section>
  </>
}
