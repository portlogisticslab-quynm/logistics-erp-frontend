import {FormEvent, useCallback, useEffect, useState} from 'react'
import {api} from '../api'
import {useCan} from '../auth'
import {errorMessage} from '../format'
import {refreshMasterData} from '../masterData'
import type {MasterItem, MasterKind} from '../types'

const KINDS: [MasterKind, string][] = [
  ['port', 'Ports & airports'], ['carrier', 'Carriers'], ['supplier', 'Suppliers'],
  ['charge_code', 'Charge codes'], ['container_type', 'Container types'], ['currency', 'Currencies'],
]
const CATEGORIES: Partial<Record<MasterKind, string[]>> = {
  port: ['SEA', 'AIR', 'INLAND'], carrier: ['SEA', 'AIR', 'ROAD'], charge_code: ['BOTH', 'REVENUE', 'COST'],
}
const EMPTY = {code: '', name: '', category: '', country: ''}

export default function MasterData() {
  const canEdit = useCan()('masterdata.edit')
  const [kind, setKind] = useState<MasterKind>('port')
  const [rows, setRows] = useState<MasterItem[]>([])
  const [q, setQ] = useState('')
  const [f, setF] = useState(EMPTY)
  const [names, setNames] = useState<Record<number, string>>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({kind, include_inactive: String(canEdit)})
      if (q.trim()) params.set('q', q.trim())
      setRows(await api<MasterItem[]>(`/master-data?${params}`))
      setNames({})
    } catch (e) {
      setError(errorMessage(e, 'Unable to load the list'))
    }
  }, [kind, q, canEdit])
  useEffect(() => { void load() }, [load])

  async function run(fn: () => Promise<unknown>, msg: string) {
    setError('')
    setNotice('')
    try {
      await fn()
      refreshMasterData()
      await load()
      setNotice(msg)
    } catch (e) {
      setError(errorMessage(e, 'Operation failed'))
    }
  }

  function add(e: FormEvent) {
    e.preventDefault()
    const body = {kind, code: f.code, name: f.name, category: f.category || null, country: f.country || null}
    void run(async () => { await api('/master-data', {method: 'POST', body: JSON.stringify(body)}); setF(EMPTY) }, `${f.code.toUpperCase()} added.`)
  }

  const patch = (x: MasterItem, data: Partial<MasterItem>, msg: string) =>
    run(() => api(`/master-data/${x.id}`, {method: 'PATCH', body: JSON.stringify(data)}), msg)

  const categories = CATEGORIES[kind]
  return <>
    <div className="pageTitle">
      <div>
        <h2>Master data</h2>
        <p>Lists used in forms. Codes never change; items no longer used are deactivated, not deleted.</p>
      </div>
    </div>
    <div className="jobTabs">
      {KINDS.map(([k, label]) => <button key={k} className={k === kind ? 'active' : ''} onClick={() => { setKind(k); setQ('') }}>{label}</button>)}
    </div>
    {error && <div className="error">{error}</div>}
    {notice && <div className="success" role="status">{notice}</div>}

    <div className="inlineForm">
      <input placeholder="Search code or name" aria-label="Search" value={q} onChange={e => setQ(e.target.value)}/>
    </div>
    {canEdit && <form className="inlineForm" onSubmit={add}>
      <input placeholder={kind === 'port' ? 'UN/LOCODE, e.g. VNHPH' : 'Code'} aria-label="Code" value={f.code} onChange={e => setF({...f, code: e.target.value})} required/>
      <input placeholder="Name" aria-label="Name" value={f.name} onChange={e => setF({...f, name: e.target.value})} required/>
      {categories && <select aria-label="Category" value={f.category} onChange={e => setF({...f, category: e.target.value})}>
        <option value="">Category</option>{categories.map(c => <option key={c}>{c}</option>)}
      </select>}
      {(kind === 'port' || kind === 'carrier' || kind === 'supplier') && <input placeholder="Country (VN)" aria-label="Country" maxLength={2} value={f.country} onChange={e => setF({...f, country: e.target.value})}/>}
      <button>Add</button>
    </form>}

    <div className="table mastertable">
      <div className="tr th"><span>Code</span><span>Name</span><span>Category</span><span>Country</span><span>Status</span></div>
      {rows.length === 0 && <div className="tr"><span>Nothing here yet</span></div>}
      {rows.map(x => {
        const changed = names[x.id] !== undefined && names[x.id] !== x.name
        return <div className={`tr ${x.is_active ? '' : 'voided'}`} key={x.id}>
          <span><b>{x.code}</b></span>
          <span>{canEdit
            ? <span className="rowActions">
              <input aria-label={`Name of ${x.code}`} value={names[x.id] ?? x.name} onChange={e => setNames({...names, [x.id]: e.target.value})}/>
              {changed && <button className="secondary" onClick={() => void patch(x, {name: names[x.id]}, `${x.code} renamed.`)}>Save</button>}
            </span>
            : x.name}</span>
          <span>{x.category || '—'}</span>
          <span>{x.country || '—'}</span>
          <span>{canEdit
            ? <button className="warn" onClick={() => void patch(x, {is_active: !x.is_active}, `${x.code} ${x.is_active ? 'deactivated' : 'activated'}.`)}>{x.is_active ? 'Deactivate' : 'Activate'}</button>
            : (x.is_active ? 'Active' : 'Inactive')}</span>
        </div>
      })}
    </div>
  </>
}
