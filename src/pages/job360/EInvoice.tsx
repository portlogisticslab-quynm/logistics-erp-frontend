import {useCallback, useEffect, useState} from 'react'
import {api} from '../../api'
import {day, errorMessage, money} from '../../format'
import {t, tk} from '../../i18n'
import type {EInvoice, EInvoicePreview, Invoice} from '../../types'

const LOOKUP_URL = 'https://www.meinvoice.vn/tra-cuu/'
const STATES: Record<string, string> = {
  PENDING: tk('Sending'), WAITING_CODE: tk('Waiting for the tax office code'), ISSUED: tk('Issued'),
  FAILED: tk('Refused'), UNKNOWN: tk('No answer'), CANCELLED: tk('Cancelled in meInvoice'),
}
const state = (code: string) => t(STATES[code] ?? code)

// Texts of the API's preview (problems and warnings), listed so they get a Vietnamese translation
tk('Only invoices become e-invoices (not debit or credit notes)'); tk('The invoice is void or still a draft')
tk('Set the e-invoice series (ký hiệu) in Settings'); tk('Set the company tax code in Settings')
tk("Add the customer's address (Customers page)"); tk('The customer has no tax code: the e-invoice is issued to an individual buyer')
tk('This invoice has no revenue lines (typed amount): issue a new invoice from lines')

/** A problem or warning from the API, in the interface language. */
function problem(text: string) {
  const line = text.match(/^Line (.+) has no VAT rate$/)
  if (line) return t('Line {code} has no VAT rate', {code: line[1]})
  const rate = text.match(/^No exchange rate for (\S+) on (.+)$/)
  if (rate) return t('No exchange rate for {currency} on {date}', {currency: rate[1], date: day(rate[2])})
  return t(text)
}

/** "HĐĐT 1C26TYY-00000042 · Có mã CQT" under an invoice, with a SIMULATED tag for test invoices. */
export function EInvoiceBadge({e}: {e: EInvoice}) {
  const number = [e.series, e.number].filter(Boolean).join('-')
  return <small className={`einvoiceBadge ${e.status === 'FAILED' || e.status === 'UNKNOWN' ? 'fxMissing' : ''}`}>
    {e.simulated && <b className="simTag">{t('SIMULATED')}</b>}
    {t('E-invoice')} {number || ''} · {state(e.status)}
    {e.code ? ` · ${t('Tax office code')} ${e.code}` : ''}
  </small>
}

/** Preview, issue and status of an invoice's e-invoice (MISA meInvoice, or simulated on staging). */
export function EInvoiceDialog({jobId, invoice, onClose, onChanged}: {
  jobId: number; invoice: Invoice; onClose: () => void; onChanged: () => void
}) {
  const url = `/jobs/${jobId}/invoices/${invoice.id}/einvoice`
  const [p, setP] = useState<EInvoicePreview | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [confirming, setConfirming] = useState(false)

  const load = useCallback(async () => {
    try {
      setP(await api<EInvoicePreview>(url))
    } catch (e) {
      setError(errorMessage(e, 'Unable to load the e-invoice'))
    }
  }, [url])
  useEffect(() => { void load() }, [load])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function run(kind: 'issue' | 'refresh') {
    setBusy(kind)
    setError('')
    try {
      await api(kind === 'issue' ? url : `${url}/refresh`, {method: 'POST'})
      onChanged()
    } catch (e) {
      setError(errorMessage(e, kind === 'issue' ? 'Unable to issue the e-invoice' : 'Unable to check the e-invoice'))
      onChanged()
    } finally {
      setBusy('')
      setConfirming(false)
      await load()
    }
  }

  const simulated = p?.mode === 'simulated'
  const e = p?.einvoice
  const inv = p?.invoice
  const cur = inv?.currency ?? invoice.currency
  return <div className="modalBackdrop" onMouseDown={ev => { if (ev.target === ev.currentTarget) onClose() }}>
    <div className="modal einvoiceModal" role="dialog" aria-modal="true" aria-label={t('E-invoice of {no}', {no: invoice.invoice_number})}>
      <h3>{t('E-invoice of {no}', {no: invoice.invoice_number})}</h3>
      {simulated && <div className="simBanner">{t('SIMULATED: nothing is sent to MISA meInvoice and the invoice has no legal value. For trying the flow on staging only.')}</div>}
      {error && <div className="error">{error}</div>}
      {!p && !error && <p>{t('Loading...')}</p>}
      {e && <div className="einvoiceStatus">
        <b>{state(e.status)}</b>
        {(e.series || e.number) && <span>{t('Series')} {e.series} · {t('No.')} {e.number ?? '—'}{e.date ? ` · ${day(e.date)}` : ''}</span>}
        <span>{t('Tax office code')}: {e.code ?? t('not given yet')}</span>
        {e.lookup_code && <span>{t('Lookup code')}: <b>{e.lookup_code}</b>{!e.simulated && <> · <a href={LOOKUP_URL} target="_blank" rel="noreferrer">meinvoice.vn/tra-cuu</a></>}</span>}
        {e.error && <span className="fxMissing">{e.error}</span>}
        {e.status === 'UNKNOWN' && <span className="fxMissing">{t('meInvoice did not answer. Check in meInvoice whether the invoice was issued before sending it again.')}</span>}
      </div>}
      {p && p.problems.length > 0 && <div className="error"><b>{t('Cannot issue yet:')}</b><ul>{p.problems.map(x => <li key={x}>{problem(x)}</li>)}</ul></div>}
      {p && p.warnings.length > 0 && <ul className="warnList">{p.warnings.map(x => <li key={x}>{problem(x)}</li>)}</ul>}
      {inv && <div className="einvoicePreview">
        <span>{t('Buyer')}: <b>{inv.buyer.name || '—'}</b></span>
        <span>{t('Tax code')}: {inv.buyer.tax_code || '—'} · {t('Address')}: {inv.buyer.address || '—'}</span>
        <span>{t('Series')}: {inv.series || '—'} · {t('Date')}: {day(inv.date)}{cur !== 'VND' ? ` · ${cur} × ${money(inv.exchange_rate)}` : ''}</span>
        <div className="table">
          {inv.lines.map((l, n) => <div className="tr einvoiceLine" key={n}><span>{l.name}</span><span>{money(l.amount)} {cur}</span><span>{t('VAT')} {l.vat_rate}: {money(l.vat_amount)}</span></div>)}
        </div>
        <span>{t('Before VAT')} {money(inv.total_before_vat)} · {t('VAT')} {money(inv.total_vat)} · <b>{t('Total')} {money(inv.total)} {cur}</b></span>
        <small>{inv.total_in_words}</small>
        {inv.send_email && <small>{t('meInvoice e-mails the invoice to {email}', {email: inv.buyer.email ?? ''})}</small>}
      </div>}
      {confirming && <p className="warnText">{simulated
        ? t('Issue a simulated e-invoice? It is only a test.')
        : t('Issue the real e-invoice? It is signed and sent to the tax office: it cannot be deleted, only cancelled or replaced in meInvoice.')}</p>}
      <div className="modalActions">
        <button type="button" className="secondary" onClick={onClose}>{t('Close')}</button>
        {e?.lookup_code && ['WAITING_CODE', 'ISSUED', 'FAILED'].includes(e.status) &&
          <button type="button" className="secondary" disabled={!!busy} onClick={() => void run('refresh')}>{busy === 'refresh' ? t('Checking...') : t('Check status')}</button>}
        {p?.can_issue && !confirming && <button type="button" disabled={!!busy} onClick={() => setConfirming(true)}>{simulated ? t('Issue (simulated)') : t('Issue e-invoice')}</button>}
        {p?.can_issue && confirming && <button type="button" className={simulated ? '' : 'danger'} disabled={!!busy} onClick={() => void run('issue')}>{busy === 'issue' ? t('Issuing...') : t('Yes, issue')}</button>}
      </div>
    </div>
  </div>
}
