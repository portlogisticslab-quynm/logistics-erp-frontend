import {FormEvent, useEffect, useState} from 'react'
import {useNavigate} from 'react-router-dom'
import {api, downloadFile} from '../api'
import {useCan} from '../auth'
import {errorMessage, money} from '../format'
import {DateFilter, FilterSelect, ListToolbar, Page, Pager, SearchBox, SortHeader, TableStatus, usePagedList} from '../list'
import {MasterDatalist, MasterSelect, useMasterData} from '../masterData'
import {useVatRates, vatOptions} from '../vat'
import type {Customer, Job, QuotationRow} from '../types'
import {DIRECTIONS, MODES} from './Jobs'
import {status, t} from '../i18n'

const STATUSES = ['DRAFT', 'APPROVED', 'WON']
const EMPTY_FORM = {quote_number: '', customer_id: '', origin: '', destination: '', mode: 'SEA', direction: 'EXP', currency: 'USD', expected_revenue: '', expected_cost: '', vat_code: ''}

export default function Quotations() {
  const list = usePagedList<QuotationRow>('/quotations')
  const [customers, setCustomers] = useState<Customer[]>([])
  const [f, setF] = useState(EMPTY_FORM)
  const [error, setError] = useState('')
  const can = useCan()
  const master = useMasterData()
  const vatRates = useVatRates()
  const navigate = useNavigate()
  const set = (key: keyof typeof EMPTY_FORM) => (e: {target: {value: string}}) => setF({...f, [key]: e.target.value})

  useEffect(() => {
    // Customers for the form and the filter, alphabetically (up to 200; the search box finds the rest).
    api<Page<Customer>>('/customers?page_size=200&sort=name')
      .then(p => setCustomers(Array.isArray(p?.items) ? p.items : []))
      .catch(e => setError(errorMessage(e, 'Unable to load customers')))
  }, [])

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
        body: JSON.stringify({...f, quote_number: f.quote_number.trim() || null, customer_id: Number(f.customer_id), expected_revenue: Number(f.expected_revenue || 0), expected_cost: Number(f.expected_cost || 0), vat_code: f.vat_code || null}),
      })
      setF({...f, quote_number: ''})
      await list.reload()
    })
  }

  const approve = (id: number) => guarded(async () => {
    await api(`/quotations/${id}/approve`, {method: 'POST'})
    await list.reload()
  })

  const printPdf = (r: QuotationRow) => guarded(() => downloadFile(`/quotations/${r.id}/pdf`, `Quotation_${r.quote_number}.pdf`))

  const convert = (id: number) => guarded(async () => {
    // The Job number comes from the company's numbering template.
    const job = await api<Job>(`/quotations/${id}/convert-to-job`, {method: 'POST', body: JSON.stringify({})})
    // The Job 360 page shows the credit warning; the customer going over its limit never blocks the Job.
    navigate(`/jobs/${job.id}`)
  })

  return <>
    <div className="pageTitle">
      <div>
        <h2>{t('Quotations')}</h2>
        <p>{t('Approved quotations convert directly to Jobs without duplicate entry.')}</p>
      </div>
    </div>
    {(error || list.error) && <div className="error">{error || list.error}</div>}
    {can('quotation.edit') && <form className="gridForm" onSubmit={submit}>
      <input placeholder={t('Quote number (empty: automatic)')} aria-label={t('Quote number')} value={f.quote_number} onChange={set('quote_number')}/>
      <select aria-label={t('Customer')} value={f.customer_id} onChange={set('customer_id')} required>
        <option value="">{t('Customer')}</option>
        {customers.map(c => <option key={c.id} value={c.id}>{c.code} - {c.name}</option>)}
      </select>
      <input placeholder={t('Origin (port code)')} aria-label={t('Origin')} list="ports" value={f.origin} onChange={set('origin')} required/>
      <input placeholder={t('Destination (port code)')} aria-label={t('Destination')} list="ports" value={f.destination} onChange={set('destination')} required/>
      <MasterDatalist id="ports" items={master('port')}/>
      <select aria-label={t('Mode')} value={f.mode} onChange={set('mode')}>{MODES.map(m => <option key={m} value={m}>{status(m)}</option>)}</select>
      <select aria-label={t('Direction')} value={f.direction} onChange={set('direction')}>{DIRECTIONS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select>
      <MasterSelect name="currency" label={t('Currency')} items={master('currency')} fallback={['USD', 'VND']} value={f.currency} onChange={v => setF({...f, currency: v})}/>
      <input type="number" placeholder={t('Expected revenue')} aria-label={t('Expected revenue')} value={f.expected_revenue} onChange={set('expected_revenue')}/>
      <select aria-label={t('VAT on revenue')} value={f.vat_code} onChange={e => setF({...f, vat_code: e.target.value})}>
        <option value="">{t('VAT: not estimated')}</option>
        {vatOptions(vatRates).map(([c, text]) => <option key={c} value={c}>{text}</option>)}
      </select>
      <input type="number" placeholder={t('Expected cost')} aria-label={t('Expected cost')} value={f.expected_cost} onChange={set('expected_cost')}/>
      <button>{t('Create quotation')}</button>
    </form>}
    <ListToolbar list={list}>
      <SearchBox list={list} placeholder={t('Search number, customer, origin, destination')}/>
      <FilterSelect list={list} name="status" label={t('Status')} options={STATUSES} statuses/>
      <FilterSelect list={list} name="mode" label={t('Mode')} options={MODES} statuses/>
      <FilterSelect list={list} name="customer_id" label={t('Customer')} options={customers.map(c => [String(c.id), c.name] as const)}/>
      <DateFilter list={list} name="date_from" label={t('Created from')}/>
      <DateFilter list={list} name="date_to" label={t('to')}/>
    </ListToolbar>
    <div className="table qtable">
      <div className="tr th">
        <SortHeader list={list} field="quote_number">{t('No.')}</SortHeader>
        <SortHeader list={list} field="customer">{t('Customer')}</SortHeader>
        <span>{t('Route')}</span><span>{t('Mode')}</span><span>{t('Expected GP')}</span>
        <SortHeader list={list} field="status">{t('Status')}</SortHeader>
        <span>{t('Actions')}</span>
      </div>
      <TableStatus loading={list.loading} count={list.rows.length} columns={7} empty={t('No quotations match')}/>
      {list.rows.map(r => <div className="tr" key={r.id}>
        <span>{r.quote_number}</span>
        <span>{r.customer_name || '—'}</span>
        <span>{r.origin} → {r.destination}</span>
        <span>{status(r.mode)}</span>
        <span>{money(Number(r.expected_revenue) - Number(r.expected_cost))} {r.currency}{r.expected_vat != null && <small className="fx">{t('Revenue {net} + VAT {vat} {currency}', {net: money(r.expected_revenue), vat: money(r.expected_vat), currency: r.currency})}</small>}</span>
        <span><i className={`status ${r.status.toLowerCase()}`}>{status(r.status)}</i></span>
        <span className="actions">
          <button className="secondary" onClick={() => void printPdf(r)}>{t('PDF')}</button>
          {r.status === 'DRAFT' && can('quotation.approve') && <button onClick={() => void approve(r.id)}>{t('Approve')}</button>}
          {r.status === 'APPROVED' && can('quotation.convert') && <button onClick={() => void convert(r.id)}>{t('Convert to Job')}</button>}
        </span>
      </div>)}
    </div>
    <Pager list={list} data={list.data}/>
  </>
}
