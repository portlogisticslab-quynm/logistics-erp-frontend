import {FormEvent, useCallback, useEffect, useState} from 'react'
import {api} from '../api'
import {useSession} from '../auth'
import {errorMessage} from '../format'
import {ROLES} from '../types'
import type {ManagedUser} from '../types'

const ROLE_HELP: Record<string, string> = {
  admin: 'Everything, including users',
  manager: 'Sees everything, approves quotations, voids financial records',
  sales: 'Customers, quotations, own Jobs',
  ops: 'Shipments, containers, B/L, milestones, documents',
  accounting: 'Revenue, cost, invoices, payments',
  viewer: 'Read only',
}
const EMPTY = {email: '', full_name: '', role: 'ops', password: ''}

export default function UsersPage() {
  const {user: me} = useSession()
  const [rows, setRows] = useState<ManagedUser[]>([])
  const [f, setF] = useState(EMPTY)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')

  const load = useCallback(async () => {
    try {
      setRows(await api<ManagedUser[]>('/users'))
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
      const body = {email: f.email, full_name: f.full_name, role: f.role, password: f.password || null}
      const u = await api<ManagedUser & {temporary_password?: string}>('/users', {method: 'POST', body: JSON.stringify(body)})
      setF(EMPTY)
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
      <input type="password" autoComplete="new-password" placeholder="Password (empty: generate)" minLength={10} value={f.password} onChange={e => setF({...f, password: e.target.value})}/>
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
  </>
}
