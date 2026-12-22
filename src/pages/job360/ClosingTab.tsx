import {useCallback, useEffect, useState} from 'react'
import {api} from '../../api'
import {useCan} from '../../auth'
import {dateTime, errorMessage} from '../../format'
import type {ClosingState} from '../../types'
import type {Job360Ctx} from './useJob360'
import {t, tk} from '../../i18n'

// Labels of the checklist points as the API sends them (translated here).
export const CLOSING_LABELS = [
  tk('Revenue lines entered'), tk('Cost lines entered'), tk('Every revenue line is invoiced'), tk('Every line has an exchange rate'),
  tk('Documents attached'), tk('Supplier invoices recorded for every cost line'), tk('Customer invoices paid'), tk('Suppliers paid'),
]

/** The checklist before closing the Job, and closing / reopening it. */
export default function ClosingTab({d, busy, closeJob, reopenJob}: Job360Ctx) {
  const can = useCan()
  const [state, setState] = useState<ClosingState | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    try {
      setError('')
      setState(await api<ClosingState>(`/jobs/${d.job.id}/closing`))
    } catch (e) {
      setError(errorMessage(e, 'Unable to load the closing checklist'))
    }
  }, [d.job.id])
  // Reload when the Job changes (a line added, the Job closed or reopened).
  useEffect(() => { void load() }, [load, d])

  if (error) return <div className="error">{error}</div>
  if (!state) return <p>{t('Loading...')}</p>
  const closed = state.closing_status === 'CLOSED'
  const blocking = state.items.filter(i => i.blocking)
  const warnings = state.items.filter(i => !i.blocking)
  const row = (i: ClosingState['items'][number]) => <li key={i.key} className={i.ok ? 'ok' : i.blocking ? 'bad' : 'warn'}>
    <span aria-hidden="true">{i.ok ? '✓' : i.blocking ? '✗' : '!'}</span> {t(i.label)}
    {!i.ok && i.count > 0 && i.key !== 'revenue' && i.key !== 'cost' && i.key !== 'documents' && <small> ({t('{n} left', {n: i.count})})</small>}
  </li>

  return <div className="panel closingPanel">
    {closed
      ? <p className="closedNote" role="status">{t('Closed on {when} by {who}. Charges, invoices and operations can no longer be changed.', {when: dateTime(state.closed_at), who: state.closed_by || '—'})}</p>
      : <p className="hint">{t('A Job can be closed once every point below marked ✗ is done. Points marked ! are reminders only.')}</p>}
    <h3>{t('Must be done')}</h3>
    <ul className="checklist">{blocking.map(row)}</ul>
    <h3>{t('Worth checking')}</h3>
    <ul className="checklist">{warnings.map(row)}</ul>
    <div className="actions">
      {!closed && can('job.close') && <button disabled={!state.can_close || busy === 'closing'} onClick={() => void closeJob()}>{t('Close Job')}</button>}
      {closed && can('job.reopen') && <button className="secondary" disabled={busy === 'closing'} onClick={() => void reopenJob()}>{t('Reopen Job')}</button>}
      {closed && !can('job.reopen') && <small>{t('Only a manager can reopen a closed Job.')}</small>}
    </div>
  </div>
}
