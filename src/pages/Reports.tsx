import {useCallback, useEffect, useState} from 'react'
import {Link} from 'react-router-dom'
import {api, downloadFile} from '../api'
import {useCan} from '../auth'
import {errorMessage, money, vnd} from '../format'
import type {ProfitReport, VolumeReport} from '../types'
import {status, t, tk} from '../i18n'
import {DIRECTIONS, MODES} from './Jobs'

type Kind = 'profit' | 'volume'
const GROUPS: Record<Kind, [string, string][]> = {
  profit: [['job', tk('Job')], ['customer', tk('Customer')], ['route', tk('Route')], ['sales', tk('Salesperson')], ['month', tk('Month')]],
  volume: [['month', tk('Month')], ['customer', tk('Customer')], ['route', tk('Route')], ['mode', tk('Mode')]],
}

function lastMonth() {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Invoices of a month as an Excel file of sales vouchers to import into MISA (accounting roles). */
function MisaExport() {
  const [month, setMonth] = useState(lastMonth)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<Record<string, string> | null>(null)

  async function download() {
    const [y, m] = month.split('-').map(Number)
    if (!y || !m) return
    const last = new Date(y, m, 0).getDate()
    const from = `${month}-01`
    const to = `${month}-${String(last).padStart(2, '0')}`
    setBusy(true); setError(''); setDone(null)
    try {
      const headers = await downloadFile(`/reports/misa-sales?date_from=${from}&date_to=${to}`, `misa-${month}.xlsx`)
      const summary = headers.get('X-Export-Summary') || ''
      setDone(Object.fromEntries(summary.split(',').filter(Boolean).map(kv => kv.split('='))))
    } catch (e) {
      setError(errorMessage(e, 'Unable to export the list'))
    } finally {
      setBusy(false)
    }
  }

  return <div className="card misaExport">
    <div>
      <h3>{t('Export to MISA')}</h3>
      <p>{t('Invoices and debit notes of the month as sales vouchers for MISA (Sales → Import from Excel). Accounts 131 / 5113 / 33311. Credit notes are on a separate sheet to enter by hand.')}</p>
    </div>
    <div className="misaExportActions">
      <label className="dateFilter">{t('Month')}<input type="month" aria-label={t('Month')} value={month} onChange={e => setMonth(e.target.value)}/></label>
      <button type="button" disabled={busy || !month} onClick={() => void download()}>{busy ? t('Exporting…') : t('Download MISA file')}</button>
    </div>
    {error && <div className="error">{error}</div>}
    {done && <div className="notice" role="status">
      {t('{vouchers} voucher(s), {rows} row(s), {credit} credit note(s).', {vouchers: done.vouchers ?? '0', rows: done.rows ?? '0', credit: done.credit_notes ?? '0'})}
      {Number(done.rows_with_notes) > 0 && <> {t('{n} row(s) to check before importing: see the Note column.', {n: done.rows_with_notes})}</>}
    </div>}
  </div>
}

/** Profit (VND before VAT) and volume (Jobs, containers, TEU) of the Jobs created in a period. */
export default function Reports() {
  const can = useCan()
  const [kind, setKind] = useState<Kind>('profit')
  const [groupBy, setGroupBy] = useState('job')
  const [filters, setFilters] = useState({date_from: '', date_to: '', mode: '', direction: ''})
  const [profit, setProfit] = useState<ProfitReport | null>(null)
  const [volume, setVolume] = useState<VolumeReport | null>(null)
  const [error, setError] = useState('')

  const query = useCallback((extra: Record<string, string> = {}) => {
    const q = new URLSearchParams({group_by: groupBy, ...extra})
    for (const [k, v] of Object.entries(filters)) if (v) q.set(k, v)
    return q.toString()
  }, [groupBy, filters])

  useEffect(() => {
    let live = true
    setError('')
    const path = `/reports/${kind}?${query()}`
    const request = kind === 'profit' ? api<ProfitReport>(path).then(r => { if (live) setProfit(r) }) : api<VolumeReport>(path).then(r => { if (live) setVolume(r) })
    request.catch(e => { if (live) setError(errorMessage(e, 'Unable to load the report')) })
    return () => { live = false }
  }, [kind, query])

  function choose(next: Kind) {
    setKind(next)
    setGroupBy(GROUPS[next][0][0])
  }

  async function exportXlsx() {
    try {
      setError('')
      await downloadFile(`/reports/${kind}?${query({format: 'xlsx'})}`, `${kind}.xlsx`)
    } catch (e) {
      setError(errorMessage(e, 'Unable to export the list'))
    }
  }

  const set = (key: keyof typeof filters) => (e: {target: {value: string}}) => setFilters({...filters, [key]: e.target.value})
  const p = kind === 'profit' && profit?.group_by === groupBy ? profit : null
  const v = kind === 'volume' && volume?.group_by === groupBy ? volume : null
  return <>
    <div className="pageTitle">
      <div>
        <h2>{t('Reports')}</h2>
        <p>{t('Jobs created in the period. Profit in VND before VAT, at the exchange rate of each line.')}</p>
      </div>
    </div>
    {can('ledger.view') && <MisaExport/>}
    {error && <div className="error">{error}</div>}
    <div className="listToolbar">
      <div className="jobTabs opTabs">
        <button className={kind === 'profit' ? 'active' : ''} onClick={() => choose('profit')}>{t('Profit')}</button>
        <button className={kind === 'volume' ? 'active' : ''} onClick={() => choose('volume')}>{t('Volume')}</button>
      </div>
      <select aria-label={t('Group by')} value={groupBy} onChange={e => setGroupBy(e.target.value)}>
        {GROUPS[kind].map(([value, label]) => <option key={value} value={value}>{t('By {group}', {group: t(label).toLowerCase()})}</option>)}
      </select>
      <select aria-label={t('Mode')} value={filters.mode} onChange={set('mode')}>
        <option value="">{t('Mode: all')}</option>{MODES.map(m => <option key={m} value={m}>{status(m)}</option>)}
      </select>
      <select aria-label={t('Direction')} value={filters.direction} onChange={set('direction')}>
        <option value="">{t('Direction: all')}</option>{DIRECTIONS.map(([d, label]) => <option key={d} value={d}>{t(label)}</option>)}
      </select>
      <label className="dateFilter">{t('Created from')}<input type="date" aria-label={t('Created from')} value={filters.date_from} onChange={set('date_from')}/></label>
      <label className="dateFilter">{t('to')}<input type="date" aria-label={t('to')} value={filters.date_to} onChange={set('date_to')}/></label>
      <button type="button" className="secondary exportButton" onClick={() => void exportXlsx()}>{t('Export Excel')}</button>
    </div>
    {p && p.totals.lines_without_rate > 0 && <div className="error" role="alert">{t('{n} charge line(s) have no exchange rate yet and are not in these totals.', {n: p.totals.lines_without_rate})}</div>}
    {p && <div className="table reportTable profitTable">
      <div className="tr th">
        <span>{t(GROUPS.profit.find(([k]) => k === groupBy)?.[1] ?? 'Group')}</span><span>{t('Jobs')}</span><span>{t('Revenue')}</span>
        <span>{t('Cost')}</span><span>{t('Gross profit')}</span><span>{t('Margin')}</span>
      </div>
      {p.rows.length === 0 && <div className="tr"><span>{t('No Jobs in this period.')}</span></div>}
      {[...p.rows, p.totals].map(r => <div className={`tr ${r.key === 'total' ? 'totalRow' : ''}`} key={r.key}>
        <span>{groupBy === 'job' && r.job_id ? <><Link to={`/jobs/${r.job_id}`}>{r.label}</Link><small>{r.customer_name} · {r.route}</small></> : (r.key === 'total' ? t('Total') : r.label)}</span>
        <span>{r.jobs}</span><span>{vnd(r.revenue_vnd)}</span><span>{vnd(r.cost_vnd)}</span>
        <span className={Number(r.gross_profit_vnd) < 0 ? 'overdue' : ''}>{vnd(r.gross_profit_vnd)}</span>
        <span>{r.margin_pct == null ? '—' : `${money(r.margin_pct)}%`}</span>
      </div>)}
    </div>}
    {v && <div className="table reportTable volumeTable">
      <div className="tr th">
        <span>{t(GROUPS.volume.find(([k]) => k === groupBy)?.[1] ?? 'Group')}</span><span>{t('Jobs')}</span><span>{t('Containers')}</span>
        <span>TEU</span><span>{t('Gross weight (kg)')}</span><span>{t('Volume (m³)')}</span>
      </div>
      {v.rows.length === 0 && <div className="tr"><span>{t('No Jobs in this period.')}</span></div>}
      {[...v.rows, v.totals].map(r => <div className={`tr ${r.key === 'total' ? 'totalRow' : ''}`} key={r.key}>
        <span>{r.key === 'total' ? t('Total') : groupBy === 'mode' ? status(r.label) : r.label}</span>
        <span>{r.jobs}</span><span>{r.containers}</span><span>{money(r.teu)}</span><span>{money(r.gross_weight_kg)}</span><span>{money(r.volume_cbm)}</span>
      </div>)}
    </div>}
  </>
}
