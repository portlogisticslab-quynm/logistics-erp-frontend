import {FormEvent, useCallback, useEffect, useState} from 'react'
import {api} from '../api'
import {useSession} from '../auth'
import {errorMessage} from '../format'
import {ROLES} from '../types'
import type {LoginEvent, ManagedUser} from '../types'
import {dateTime} from '../format'

const ROLE_HELP: Record<string, string> = {
  admin: 'Everything, including users',
  manager: 'Sees everything, approves quotations, voids financial records',
  sales: 'Customers, quotations, own Jobs',
  ops: 'Shipments, containers, B/L, milestones, documents',
  accounting: 'Revenue, cost, invoices, payments',
  viewer: 'Read only',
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
      if (u.invitation_sent === true) return `${u.email} created. An invitation e-mail with a link to set a password was sent (valid 72 hours).`
      if (u.invitation_sent === false) throw new Error(`${u.email} was created but the invitation e-mail could not be sent. Use Reset password to give a temporary password.`)
      return u.temporary_password
        ? `${u.email} created. Temporary password: ${u.temporary_password} (shown once; the user must change it at first sign-in).`
        : `${u.email} created. The user must change the password at first sign-in.`
    })
  }

  const update = (u: ManagedUser, data: Partial<ManagedUser>) =>
    run(`update-${u.id}`, async () => { await api(`/users/${u.id}`, {method: 'PATCH', body: JSON.stringify(data)}) })

  const reset = (u: ManagedUser) => run(`reset-${u.id}`, async () => {
    const r = await api<{temporary_password: string}>(`/users/${u.id}/reset-password`, {method: 'POST'})
    return `New temporary password for ${u.email}: ${r.temporary_password} (shown once).`
  })

  return <>
    <div className="pageTitle">
      <div>
        <h2>Users</h2>
        <p>People of {me?.company?.name || 'your company'} and what each role may do.</p>
      </div>
    </div>
    {error && <div className="error">{error}</div>}
    {notice && <div className="success" role="status">{notice}</div>}

    <form className="gridForm" onSubmit={invite}>
      <input type="email" placeholder="Email" value={f.email} onChange={e => setF({...f, email: e.target.value})} required/>
      <input placeholder="Full name" value={f.full_name} onChange={e => setF({...f, full_name: e.target.value})} required/>
      <select aria-label="Role" value={f.role} onChange={e => setF({...f, role: e.target.value})}>
        {ROLES.map(r => <option key={r} value={r}>{r} - {ROLE_HELP[r]}</option>)}
      </select>
      <label className="check"><input type="checkbox" checked={f.send_invite} onChange={e => setF({...f, send_invite: e.target.checked})}/> Send invitation e-mail</label>
      {!f.send_invite && <input type="password" autoComplete="new-password" placeholder="Password (empty: generate)" minLength={10} value={f.password} onChange={e => setF({...f, password: e.target.value})}/>}
      <button disabled={!!busy}>{busy === 'invite' ? 'Creating...' : 'Add user'}</button>
    </form>

    <div className="table usertable">
      <div className="tr th"><span>Name</span><span>Email</span><span>Role</span><span>Status</span><span>Actions</span></div>
      {rows.map(u => {
        const self = u.id === me?.id
        return <div className={`tr ${u.is_active ? '' : 'voided'}`} key={u.id}>
          <span>{u.full_name}{self && ' (you)'}</span>
          <span>{u.email}</span>
          <span>
            <select aria-label={`Role of ${u.email}`} value={u.role} disabled={self || !!busy} onChange={e => void update(u, {role: e.target.value})}>
              {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </span>
          <span>{u.is_active ? (u.must_change_password ? 'Temporary password' : 'Active') : 'Locked'}</span>
          <span className="rowActions">
            {!self && <button className="warn" disabled={!!busy} onClick={() => void update(u, {is_active: !u.is_active})}>{u.is_active ? 'Lock' : 'Unlock'}</button>}
            {!self && <button className="secondary" disabled={!!busy} onClick={() => void reset(u)}>Reset password</button>}
          </span>
        </div>
      })}
    </div>

    <section>
      <h3>Sign-in log</h3>
      <div className="table logtable">
        <div className="tr th"><span>Time</span><span>Email</span><span>IP</span><span>Result</span></div>
        {events.length === 0 && <div className="tr"><span>No sign-ins yet</span></div>}
        {events.map(e => <div className={`tr ${e.success ? '' : 'failed'}`} key={e.id}>
          <span>{dateTime(e.created_at)}</span><span>{e.email}</span><span>{e.ip || '—'}</span>
          <span>{e.success ? 'Signed in' : e.reason === 'locked' ? 'Blocked (locked)' : e.reason === 'disabled' ? 'Account locked' : 'Wrong password'}</span>
        </div>)}
      </div>
    </section>
  </>
}
