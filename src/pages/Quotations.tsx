import {FormEvent, useCallback, useEffect, useState} from 'react'
import {api} from '../api'
import {useCan} from '../auth'
import {errorMessage} from '../format'
import {MasterDatalist, MasterSelect, useMasterData} from '../masterData'
import type {Customer, Job, Quotation} from '../types'

const MODES = ['SEA', 'AIR', 'ROAD', 'RAIL', 'MULTIMODAL']
const DIRECTIONS = [['EXP', 'Export'], ['IMP', 'Import'], ['DOM', 'Domestic']]
const EMPTY_FORM = {quote_number: '', customer_id: '', origin: '', destination: '', mode: 'SEA', direction: 'EXP', currency: 'USD', expected_revenue: '', expected_cost: ''}

export default function Quotations() {
  const [rows, setRows] = useState<Quotation[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [f, setF] = useState(EMPTY_FORM)
  const [error, setError] = useState('')
  const can = useCan()
  const list = useMasterData()
  const set = (key: keyof typeof EMPTY_FORM) => (e: {target: {value: string}}) => setF({...f, [key]: e.target.value})

  const load = useCallback(async () => {
    try {
      const [q, c] = await Promise.all([api<Quotation[]>('/quotations'), api<Customer[]>('/customers')])
      setRows(q)
      setCustomers(c)
    } catch (e) {
      setError(errorMessage(e, 'Unable to load quotations'))
    }
  }, [])
  useEffect(() => { void load() }, [load])

  async function guarded(fn: () => Promise<unknown>) {
    try {
      setError('')
      await fn()
    } catch (e) {
      setError(errorMessage(e, 'Operation failed'))
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    void guarded(async () => {
      await api('/quotations', {
        method: 'POST',
        body: JSON.stringify({...f, quote_number: f.quote_number.trim() || null, customer_id: Number(f.customer_id), expected_revenue: Number(f.expected_revenue || 0), expected_cost: Number(f.expected_cost || 0)}),
      })
      setF({...f, quote_number: ''})
      await load()
    })
  }

  const approve = (id: number) => guarded(async () => {
    await api(`/quotations/${id}/approve`, {method: 'POST'})
    await load()
  })

  const convert = (id: number) => guarded(async () => {
    // The Job number comes from the company's numbering template.
    const job = await api<Job>(`/quotations/${id}/convert-to-job`, {method: 'POST', body: JSON.stringify({})})
    location.href = `/jobs/${job.id}`
  })

  return <>
    <div className="pageTitle">
      <div>
        <h2>Quotations</h2>
        <p>Approved quotations convert directly to Jobs without duplicate entry.</p>
      </div>
    </div>
    {error && <div className="error">{error}</div>}
    {can('quotation.edit') && <form className="gridForm" onSubmit={submit}>
      <input placeholder="Quote number (empty: automatic)" aria-label="Quote number" value={f.quote_number} onChange={set('quote_number')}/>
      <select aria-label="Customer" value={f.customer_id} onChange={set('customer_id')} required>
        <option value="">Customer</option>
        {customers.map(c => <option key={c.id} value={c.id}>{c.code} - {c.name}</option>)}
      </select>
      <input placeholder="Origin (port code)" aria-label="Origin" list="ports" value={f.origin} onChange={set('origin')} required/>
      <input placeholder="Destination (port code)" aria-label="Destination" list="ports" value={f.destination} onChange={set('destination')} required/>
      <MasterDatalist id="ports" items={list('port')}/>
      <select aria-label="Mode" value={f.mode} onChange={set('mode')}>{MODES.map(m => <option key={m}>{m}</option>)}</select>
      <select aria-label="Direction" value={f.direction} onChange={set('direction')}>{DIRECTIONS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
      <MasterSelect name="currency" label="Currency" items={list('currency')} fallback={['USD', 'VND']} value={f.currency} onChange={v => setF({...f, currency: v})}/>
      <input type="number" placeholder="Expected revenue" value={f.expected_revenue} onChange={set('expected_revenue')}/>
      <input type="number" placeholder="Expected cost" value={f.expected_cost} onChange={set('expected_cost')}/>
      <button>Create quotation</button>
    </form>}
    <div className="table qtable">
      <div className="tr th"><span>No.</span><span>Route</span><span>Mode</span><span>Expected GP</span><span>Status</span><span>Actions</span></div>
      {rows.map(r => <div className="tr" key={r.id}>
        <span>{r.quote_number}</span>
        <span>{r.origin} → {r.destination}</span>
        <span>{r.mode}</span>
        <span>${(Number(r.expected_revenue) - Number(r.expected_cost)).toLocaleString()}</span>
        <span><i className={`status ${r.status.toLowerCase()}`}>{r.status}</i></span>
        <span className="actions">
          {r.status === 'DRAFT' && can('quotation.approve') && <button onClick={() => void approve(r.id)}>Approve</button>}
          {r.status === 'APPROVED' && can('quotation.convert') && <button onClick={() => void convert(r.id)}>Convert to Job</button>}
        </span>
      </div>)}
    </div>
  </>
}
