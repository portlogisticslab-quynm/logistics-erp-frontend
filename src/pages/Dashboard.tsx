import {useEffect, useState} from 'react'
import {api} from '../api'
import {errorMessage, money} from '../format'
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
    [t('Actual Revenue'), `$${money(d.actual_revenue)}`],
    [t('Actual Cost'), `$${money(d.actual_cost)}`],
    [t('Gross Profit'), `$${money(d.gross_profit)}`],
    [t('Outstanding AR'), `$${money(d.outstanding_receivables)}`],
  ]
  return <>
    <div className="pageTitle">
      <div>
        <h2>{t('Executive Dashboard')}</h2>
        <p>{t('Live data from the Job-centric operational database.')}</p>
      </div>
    </div>
    <div className="cards">
      {cards.map(([label, value]) => <div className="card" key={label}><span>{label}</span><strong>{value}</strong></div>)}
    </div>
  </>
}
