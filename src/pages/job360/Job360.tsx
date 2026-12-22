import {useState} from 'react'
import {useParams} from 'react-router-dom'
import {byCurrency, dateTime, money, percent, vnd} from '../../format'
import ClosingTab from './ClosingTab'
import DocumentsTab from './DocumentsTab'
import FinanceTab from './FinanceTab'
import OperationsTab from './OperationsTab'
import OverviewTab from './OverviewTab'
import TimelineTab from './TimelineTab'
import {Job360Ctx, useJob360} from './useJob360'
import {status, t, tk} from '../../i18n'

type Tab = 'overview' | 'operations' | 'documents' | 'finance' | 'closing' | 'timeline'
const TABS: [Tab, string][] = [['overview', tk('Overview')], ['operations', tk('Operations')], ['documents', tk('Documents')], ['finance', tk('Finance')], ['closing', tk('Job closing')], ['timeline', tk('Timeline')]]

export default function Job360() {
  const {id} = useParams()
  const state = useJob360(id)
  const [tab, setTab] = useState<Tab>('overview')
  const {d, loading, message, error} = state

  if (loading && !d) return <p>{t('Loading Job 360...')}</p>
  if (!d) return <div className="error">{error || t('Job not found.')}</div>
  const ctx: Job360Ctx = {...state, d}
  const f = d.financials
  // Expected figures are in the Job currency; shown in VND too when that day's rate is known.
  const expected = (v: string | number, inVnd: string | number | null) =>
    `${money(v)} ${f.expected_currency}${inVnd != null && f.expected_currency !== 'VND' ? ` ≈ ${vnd(inVnd)}` : ''}`

  return <>
    <div className="jobHero">
      <div>
        <span className="eyebrow">JOB 360</span>
        <h2>{d.job.job_number}</h2>
        <p>{d.customer.code} · {d.customer.name} · {d.job.origin} → {d.job.destination}</p>
      </div>
      <div className="health">
        <span>{t('Mode')} <b>{status(d.job.mode)}</b></span>
        <span>{t('Operational')} <b>{status(d.job.operational_status)}</b></span>
        <span>{t('Docs')} <b>{status(d.job.documentation_status)}</b></span>
        <span>{t('Financial')} <b>{status(d.job.financial_status)}</b></span>
        {d.job.closing_status === 'CLOSED' && <span className="closedBadge">{t('Closed')}</span>}
      </div>
    </div>
    {d.job.closing_status === 'CLOSED' && <div className="closedBanner" role="status">{t('This Job was closed on {when}: charges, invoices and operations are locked. See the Job closing tab.', {when: dateTime(d.job.closed_at)})}</div>}
    {message && <div className="success">{message}</div>}
    {error && <div className="error pageAlert">{error}</div>}

    {d.credit?.over_limit && <div className="error pageAlert" role="alert">{t('{customer} is over its credit limit: owes and has in progress {exposure}, limit {limit}.', {customer: d.customer.name, exposure: vnd(d.credit.exposure), limit: vnd(d.credit.credit_limit)})}</div>}
    {f.missing_rates > 0 && <div className="error pageAlert" role="alert">{t('{n} line(s) have no exchange rate for their date and are not in the VND totals. Add the rate on the Exchange rates page.', {n: f.missing_rates})}</div>}
    {(f.no_vat_code ?? 0) > 0 && <div className="error pageAlert" role="alert">{t('{n} line(s) have no VAT code. Choose one when editing the line.', {n: f.no_vat_code ?? 0})}</div>}
    <div className="cards jobKpis">
      <div className="card"><span>{t('Actual Revenue')}</span><strong>{vnd(f.actual_revenue)}</strong><small>{byCurrency(f.revenue_by_currency) || '—'}</small>{f.revenue_total != null && <small>{t('Incl. VAT')} {vnd(f.revenue_total)}</small>}<small>{t('Expected')} {expected(f.expected_revenue, f.expected_revenue_vnd)}</small></div>
      <div className="card"><span>{t('Actual Cost')}</span><strong>{vnd(f.actual_cost)}</strong><small>{byCurrency(f.cost_by_currency) || '—'}</small><small>{t('Expected')} {expected(f.expected_cost, f.expected_cost_vnd)}</small></div>
      <div className="card"><span>{t('Gross Profit')}</span><strong>{vnd(f.gross_profit)}</strong><small>{t('Expected')} {expected(f.expected_profit, f.expected_profit_vnd)}</small></div>
      <div className="card"><span>{t('Margin')}</span><strong>{percent(f.profit_margin_pct)}</strong><small>{t('AR')} {vnd(f.outstanding_ar)}</small></div>
    </div>

    <div className="jobTabs">
      {TABS.map(([k, label]) => <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{t(label)}</button>)}
    </div>

    {tab === 'overview' && <OverviewTab {...ctx}/>}
    {tab === 'operations' && <OperationsTab {...ctx}/>}
    {tab === 'documents' && <DocumentsTab {...ctx}/>}
    {tab === 'finance' && <FinanceTab {...ctx}/>}
    {tab === 'closing' && <ClosingTab {...ctx}/>}
    {tab === 'timeline' && <TimelineTab {...ctx}/>}
    {state.dialog}
  </>
}
