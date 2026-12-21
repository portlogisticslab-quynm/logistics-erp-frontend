import {useEffect, useState} from 'react'
import {api} from '../api'
import {errorMessage, money} from '../format'
import type {DashboardSummary} from '../types'

export default function Dashboard() {
  const [d, setD] = useState<DashboardSummary | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api<DashboardSummary>('/dashboard/summary').then(setD).catch(e => setError(errorMessage(e, 'Unable to load dashboard')))
  }, [])

  if (error) return <div className="error">{error}</div>
  if (!d) return <p>Loading...</p>
  const cards: [string, string | number][] = [
    ['Customers', d.customers],
    ['Jobs', d.jobs],
    ['Shipments', d.shipments],
    ['Invoices', d.invoices],
    ['Actual Revenue', `$${money(d.actual_revenue)}`],
    ['Actual Cost', `$${money(d.actual_cost)}`],
    ['Gross Profit', `$${money(d.gross_profit)}`],
    ['Outstanding AR', `$${money(d.outstanding_receivables)}`],
  ]
  return <>
    <div className="pageTitle">
      <div>
        <h2>Executive Dashboard</h2>
        <p>Live data from the Job-centric operational database.</p>
      </div>
    </div>
    <div className="cards">
      {cards.map(([label, value]) => <div className="card" key={label}><span>{label}</span><strong>{value}</strong></div>)}
    </div>
  </>
}
