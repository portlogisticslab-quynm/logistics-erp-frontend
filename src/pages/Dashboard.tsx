import {useEffect, useState} from 'react'
import {api} from '../api'
import {errorMessage, vnd} from '../format'
import type {DashboardSummary} from '../types'
import {t} from '../i18n'

export default function Dashboard() {
  const [d, setD] = useState<DashboardSummary | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api<DashboardSummary>('/dashboard/summary').then(setD).catch(e => setError(errorMessage(e, 'Unable to load dashboard')))
  }, [])

  if (error) return <div className="error">{error}</div>
  if (!d) return <p>{t('Loading...')}</p>
  const cards: [string, string | number][] = [
    [t('Customers'), d.customers],
    [t('Jobs'), d.jobs],
    [t('Shipments'), d.shipments],
    [t('Invoices'), d.invoices],
    [t('Actual Revenue'), vnd(d.actual_revenue)],
    [t('Actual Cost'), vnd(d.actual_cost)],
    [t('Gross Profit'), vnd(d.gross_profit)],
    [t('Outstanding AR'), vnd(d.outstanding_receivables)],
    ...(d.outstanding_payables != null ? [[t('Outstanding AP'), vnd(d.outstanding_payables)] as [string, string]] : []),
  ]
  return <>
    <div className="pageTitle">
      <div>
        <h2>{t('Executive Dashboard')}</h2>
        <p>{t('Live data from the Job-centric operational database.')}</p>
      </div>
    </div>
    {d.missing_rates > 0 && <div className="error" role="alert">{t('{n} line(s) have no exchange rate for their date and are not in the VND totals. Add the rate on the Exchange rates page.', {n: d.missing_rates})}</div>}
    <div className="cards">
      {cards.map(([label, value]) => <div className="card" key={label}><span>{label}</span><strong>{value}</strong></div>)}
    </div>
  </>
}
