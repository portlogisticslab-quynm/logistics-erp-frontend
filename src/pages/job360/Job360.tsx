import {useState} from 'react'
import {useParams} from 'react-router-dom'
import {money, percent} from '../../format'
import DocumentsTab from './DocumentsTab'
import FinanceTab from './FinanceTab'
import OperationsTab from './OperationsTab'
import OverviewTab from './OverviewTab'
import TimelineTab from './TimelineTab'
import {Job360Ctx, useJob360} from './useJob360'
import {status, t, tk} from '../../i18n'

type Tab = 'overview' | 'operations' | 'documents' | 'finance' | 'timeline'
const TABS: [Tab, string][] = [['overview', tk('Overview')], ['operations', tk('Operations')], ['documents', tk('Documents')], ['finance', tk('Finance')], ['timeline', tk('Timeline')]]

export default function Job360() {
  const {id} = useParams()
  const state = useJob360(id)
  const [tab, setTab] = useState<Tab>('overview')
  const {d, loading, message, error} = state

  if (loading && !d) return <p>{t('Loading Job 360...')}</p>
  if (!d) return <div className="error">{error || t('Job not found.')}</div>
  const ctx: Job360Ctx = {...state, d}
  const f = d.financials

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
      </div>
    </div>
    {message && <div className="success">{message}</div>}
    {error && <div className="error pageAlert">{error}</div>}

    <div className="cards jobKpis">
      <div className="card"><span>{t('Actual Revenue')}</span><strong>{money(f.actual_revenue)} {d.job.currency}</strong><small>{t('Expected')} {money(f.expected_revenue)}</small></div>
      <div className="card"><span>{t('Actual Cost')}</span><strong>{money(f.actual_cost)} {d.job.currency}</strong><small>{t('Expected')} {money(f.expected_cost)}</small></div>
      <div className="card"><span>{t('Gross Profit')}</span><strong>{money(f.gross_profit)} {d.job.currency}</strong><small>{t('Expected')} {money(f.expected_profit)}</small></div>
      <div className="card"><span>{t('Margin')}</span><strong>{percent(f.profit_margin_pct)}</strong><small>{t('AR')} {money(f.outstanding_ar)}</small></div>
    </div>

    <div className="jobTabs">
      {TABS.map(([k, label]) => <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{t(label)}</button>)}
    </div>

    {tab === 'overview' && <OverviewTab {...ctx}/>}
    {tab === 'operations' && <OperationsTab {...ctx}/>}
    {tab === 'documents' && <DocumentsTab {...ctx}/>}
    {tab === 'finance' && <FinanceTab {...ctx}/>}
    {tab === 'timeline' && <TimelineTab {...ctx}/>}
    {state.dialog}
  </>
}
