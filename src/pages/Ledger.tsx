import {Fragment, useCallback, useEffect, useState} from 'react'
import {Link} from 'react-router-dom'
import {api, downloadFile} from '../api'
import {useDialog} from '../dialog'
import {day, errorMessage, money, vnd} from '../format'
import type {AgeBucket, Ageing, AgedRow} from '../types'
import {status, t, tk} from '../i18n'

type Side = 'receivables' | 'payables'
const BUCKETS: [AgeBucket, string][] = [
  ['not_due', tk('Not yet due')], ['d0_30', tk('0–30 days')], ['d31_60', tk('31–60 days')],
  ['d61_90', tk('61–90 days')], ['over_90', tk('Over 90 days')],
]

/** Receivables (customers) and payables (suppliers) in VND, aged by days past the due date. */
export default function Ledger() {
  const [side, setSide] = useState<Side>('receivables')
  const [asOf, setAsOf] = useState('')
  const [data, setData] = useState<Ageing | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const dialog = useDialog()

  const load = useCallback(async () => {
    try {
      setError('')
      setData(await api<Ageing>(`/ledger/${side}${asOf ? `?as_of=${asOf}` : ''}`))
    } catch (e) {
      setError(errorMessage(e, 'Unable to load the ledger'))
    }
  }, [side, asOf])
  useEffect(() => { void load() }, [load])

  async function setLimit(row: AgedRow) {
    const values = await dialog.form(t('Credit limit of {name}', {name: row.name}), [
      {name: 'credit_limit', label: t('Credit limit in VND (0 = no limit)'), type: 'number', step: '1', min: 0, value: row.credit_limit ?? 0, required: true},
    ])
    if (!values) return
    try {
      await api(`/customers/${row.id}/credit-limit`, {method: 'PUT', body: JSON.stringify({credit_limit: Number(values.credit_limit)})})
      setNotice(t('Credit limit saved.'))
      await load()
    } catch (e) {
      setError(errorMessage(e, 'Unable to save the credit limit'))
    }
  }

  const receivable = side === 'receivables'
  return <>
    <div className="pageTitle">
      <div>
        <h2>{t('Receivables & payables')}</h2>
        <p>{t('What customers owe and what is owed to suppliers, in VND, by days past the due date.')}</p>
      </div>
    </div>
    {error && <div className="error">{error}</div>}
    {notice && <div className="success" role="status">{notice}</div>}
    <div className="listToolbar">
      <div className="jobTabs opTabs">
        <button className={receivable ? 'active' : ''} onClick={() => { setSide('receivables'); setOpen(null) }}>{t('Receivables')}</button>
        <button className={receivable ? '' : 'active'} onClick={() => { setSide('payables'); setOpen(null) }}>{t('Payables')}</button>
      </div>
      <label className="dateFilter">{t('As of')}<input type="date" value={asOf} onChange={e => setAsOf(e.target.value)} aria-label={t('As of')}/></label>
      <button type="button" className="secondary exportButton" onClick={() => {
        setError('')
        downloadFile(`/ledger/${side}?format=xlsx${asOf ? `&as_of=${asOf}` : ''}`, `${side}.xlsx`).catch(e => setError(errorMessage(e, 'Unable to export the list')))
      }}>{t('Export Excel')}</button>
    </div>
    {data && data.missing_rates > 0 && <div className="error" role="alert">{t('{n} invoice(s) have no exchange rate yet and are not in these totals.', {n: data.missing_rates})}</div>}
    {data && <div className="table ageTable">
      <div className="tr th">
        <span>{receivable ? t('Customer') : t('Supplier')}</span>
        {BUCKETS.map(([k, label]) => <span key={k}>{t(label)}</span>)}
        <span>{t('Total')}</span>
      </div>
      {data.rows.length === 0 && <div className="tr"><span>{receivable ? t('No customer owes anything.') : t('Nothing is owed to suppliers.')}</span></div>}
      {data.rows.map(r => <Fragment key={r.id}>
        <div className="tr clickable" onClick={() => setOpen(open === r.id ? null : r.id)}>
          <span>
            <b>{r.code ? `${r.code} · ` : ''}{r.name}</b>
            {receivable && <small>
              {Number(r.credit_limit ?? 0) > 0 ? t('limit {amount}', {amount: vnd(r.credit_limit)}) : t('no credit limit')}
              {' '}<button className="linkButton" onClick={e => { e.stopPropagation(); void setLimit(r) }}>{t('Change')}</button>
            </small>}
          </span>
          {BUCKETS.map(([k]) => <span key={k} className={k !== 'not_due' && Number(r[k]) > 0 ? 'overdue' : ''}>{Number(r[k]) ? vnd(r[k]) : '—'}</span>)}
          <span><b>{vnd(r.total)}</b></span>
        </div>
        {open === r.id && <div className="ageDetail">
          {r.invoices.map(i => <div key={i.id}>
            <Link to={`/jobs/${i.job_id}`}>{i.job_number}</Link> · <b>{i.invoice_number}</b>{i.kind && i.kind !== 'INVOICE' ? ` (${status(i.kind)})` : ''}
            {' · '}{t('issued {date}', {date: day(i.issue_date)})} · {t('due {date}', {date: day(i.due_date)})}
            {' · '}{money(i.outstanding)} {i.currency} = {vnd(i.outstanding_vnd)}
            {i.days_overdue > 0 && <span className="overdue"> · {t('{n} days overdue', {n: i.days_overdue})}</span>}
          </div>)}
        </div>}
      </Fragment>)}
      <div className="tr th">
        <span>{t('Total')}</span>
        {BUCKETS.map(([k]) => <span key={k}>{vnd(data.totals[k])}</span>)}
        <span>{vnd(data.totals.total)}</span>
      </div>
    </div>}
    {dialog.element}
  </>
}
