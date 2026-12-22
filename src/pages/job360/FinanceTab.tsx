import {useCan} from '../../auth'
import {byCurrency, day, isActive, money, vnd} from '../../format'
import type {Fx, Invoice, Payment, RevenueItem} from '../../types'
import {useVatRates, vatOptions} from '../../vat'
import {MasterDatalist, MasterSelect, useMasterData} from '../../masterData'
import type {Job360Ctx} from './useJob360'
import {status, t} from '../../i18n'

/** "100 USD × 25.000 = 2.500.000 VND", or a warning when that day has no rate yet. */
/** "VAT 8%: 160,000 VND" (or in the line currency while no rate), or a warning when no VAT code is chosen. */
function VatLine({x}: {x: RevenueItem}) {
  if (!x.vat_code) return <small className="fxMissing">{t('No VAT code')}</small>
  const label = x.vat_code === 'KCT' || x.vat_code === 'KKKNT' ? x.vat_code : `${money(x.vat_rate ?? 0)}%`
  const amount = x.vat_amount_vnd != null ? vnd(x.vat_amount_vnd) : `${money(x.vat_amount ?? 0)} ${x.currency}`
  return <small className="fx">{t('VAT {code} {rate}: {amount}', {code: x.vat_code, rate: label, amount})}</small>
}

/** Totals heading: before VAT · VAT · including VAT. */
function totalsLine(net: string | number, vat: string | number | undefined, total: string | number | undefined) {
  return t('{net} + VAT {vat} = {total}', {net: vnd(net), vat: vnd(vat ?? 0), total: vnd(total ?? net)})
}

function VatSelect({label}: {label: string}) {
  const rows = useVatRates()
  return <select name="vat_code" aria-label={label} defaultValue="">
    <option value="">{t('VAT: charge code default')}</option>
    {vatOptions(rows).map(([c, text]) => <option key={c} value={c}>{text}</option>)}
  </select>
}

function Converted({x}: {x: Fx & {amount: string | number; currency: string}}) {
  if (x.currency === 'VND') return null
  if (x.amount_vnd == null) return <small className="fxMissing">{t('No exchange rate for {date}', {date: day(x.fx_date)})}</small>
  return <small className="fx">× {money(x.fx_rate)} = {vnd(x.amount_vnd)}{x.fx_locked ? ` · ${t('rate locked')}` : ''}</small>
}

export default function FinanceTab(ctx: Job360Ctx) {
  const {d, busy, add, cleanup, editRevenue, editCost, voidItem, pay, issueInvoice, creditNote} = ctx
  const can = useCan()
  const edit = can('finance.edit')
  const voidLine = can('finance.void')
  const voidInvoice = can('invoice.void')
  const list = useMasterData()
  const currencies = list('currency')
  const f = d.financials
  const numbers = new Map(d.invoices.map(i => [i.id, i.invoice_number]))
  const open = d.revenue_items.filter(x => x.status !== 'VOID' && !x.invoice_id)
  const currencyCodes = currencies.length ? currencies.map(c => c.code) : ['USD', 'VND']
  return <>
    {edit && <div className="financeToolbar">
      <div><b>{t('Financial controls')}</b><span>{t('Exact duplicates can be auto-voided without changing the first valid row.')}</span></div>
      <button className="warn" disabled={!!busy} onClick={() => void cleanup()}>{busy === 'cleanup' ? t('Cleaning...') : t('Clean exact duplicates')}</button>
    </div>}

    <div className="two">
      <section>
        <h3>{t('Revenue')} <small>{totalsLine(f.actual_revenue, f.revenue_vat, f.revenue_total)}{byCurrency(f.revenue_by_currency) ? ` · ${byCurrency(f.revenue_by_currency)}` : ''}</small></h3>
        {edit && <form className="stack" onSubmit={e => void add('revenue', e)}>
          <MasterSelect name="charge_code" label={t('Revenue charge code')} items={list('charge_code', 'REVENUE')} fallback={['OFR', 'THC', 'DOC']}/>
          <input name="description" placeholder={t('Description')} aria-label={t('Revenue description')}/>
          <input name="amount" type="number" step="0.01" min="0.01" placeholder={t('Amount')} aria-label={t('Revenue amount')} required/>
          <MasterSelect name="currency" label={t('Revenue currency')} items={currencies} fallback={['USD', 'VND']} defaultValue={d.job.currency}/>
          <VatSelect label={t('Revenue VAT')}/>
          <button disabled={!!busy}>{t('Add revenue')}</button>
        </form>}
        {d.revenue_items.map(x => <div className={`compactRow ${x.status === 'VOID' ? 'voided' : ''}`} key={x.id}>
          <span><b>{x.charge_code}: {money(x.amount)} {x.currency}</b><Converted x={x}/><VatLine x={x}/><small>{x.description || '—'} · {status(x.status)}{x.invoice_id ? ` · ${t('on {no}', {no: numbers.get(x.invoice_id) ?? `#${x.invoice_id}`})}` : ''}</small></span>
          <span className="rowActions">
            {edit && x.status !== 'VOID' && !x.invoice_id && <button className="secondary" onClick={() => void editRevenue(x)}>{t('Edit')}</button>}
            {voidLine && x.status !== 'VOID' && !x.invoice_id && <button className="warn" onClick={() => void voidItem('revenue-items', x, t('revenue item'))}>{t('Void')}</button>}
          </span>
        </div>)}
      </section>
      <section>
        <h3>{t('Cost')} <small>{totalsLine(f.actual_cost, f.cost_vat, f.cost_total)}{byCurrency(f.cost_by_currency) ? ` · ${byCurrency(f.cost_by_currency)}` : ''}</small></h3>
        {edit && <form className="stack" onSubmit={e => void add('cost', e)}>
          <MasterSelect name="charge_code" label={t('Cost charge code')} items={list('charge_code', 'COST')} fallback={['OFR', 'THC', 'DOC']}/>
          <input name="supplier" placeholder={t('Supplier')} aria-label={t('Supplier')} list="suppliers"/>
          <MasterDatalist id="suppliers" items={list('supplier')}/>
          <input name="description" placeholder={t('Description')} aria-label={t('Cost description')}/>
          <input name="amount" type="number" step="0.01" min="0.01" placeholder={t('Amount')} aria-label={t('Cost amount')} required/>
          <MasterSelect name="currency" label={t('Cost currency')} items={currencies} fallback={['USD', 'VND']} defaultValue={d.job.currency}/>
          <VatSelect label={t('Cost VAT')}/>
          <button disabled={!!busy}>{t('Add cost')}</button>
        </form>}
        {d.cost_items.map(x => <div className={`compactRow ${x.status === 'VOID' ? 'voided' : ''}`} key={x.id}>
          <span><b>{x.charge_code}: {money(x.amount)} {x.currency}</b><Converted x={x}/><VatLine x={x}/><small>{x.supplier || '—'} · {status(x.status)}</small></span>
          <span className="rowActions">
            {edit && x.status !== 'VOID' && <button className="secondary" onClick={() => void editCost(x)}>{t('Edit')}</button>}
            {voidLine && x.status !== 'VOID' && <button className="warn" onClick={() => void voidItem('cost-items', x, t('cost item'))}>{t('Void')}</button>}
          </span>
        </div>)}
      </section>
    </div>

    <section>
      <h3>{t('Invoices & Payments')}</h3>
      {edit && <form className="invoiceForm" onSubmit={e => void issueInvoice(e)}>
        <fieldset className="lineChoice">
          <legend>{t('Revenue lines not yet invoiced')}</legend>
          {open.length === 0 && <small>{t('Every active revenue line is on an invoice.')}</small>}
          {open.map(x => <label key={x.id}>
            <input type="checkbox" name="line" value={x.id}/>
            {x.charge_code}: {money(x.amount)} {x.currency}{x.description ? ` · ${x.description}` : ''}
          </label>)}
        </fieldset>
        <div className="inlineForm">
          <select name="kind" aria-label={t('Document type')} defaultValue="INVOICE">
            <option value="INVOICE">{t('Invoice')}</option>
            <option value="DEBIT_NOTE">{t('Debit note')}</option>
          </select>
          <input name="invoice_number" placeholder={t('Invoice no. (empty: automatic)')} aria-label={t('Invoice number')}/>
          <label className="dateFilter">{t('Issue date')}<input name="issue_date" type="date"/></label>
          <label className="dateFilter">{t('Due date')}<input name="due_date" type="date"/></label>
          <button disabled={!!busy || open.length === 0}>{t('Issue')}</button>
        </div>
        <small>{t('One currency per invoice. The exchange rate and VAT of the issue date are fixed on the invoice.')}</small>
      </form>}
      <div className="table invoiceTable">
        <div className="tr th"><span>{t('Invoice')}</span><span>{t('Amount')}</span><span>{t('Paid')}</span><span>{t('Status')}</span><span>{t('Actions')}</span></div>
        {d.invoices.map(i => <InvoiceRow key={i.id} i={i} numbers={numbers} edit={edit} voidInvoice={voidInvoice}
          onPay={() => void pay(i, currencyCodes)} onCredit={() => void creditNote(i)} onVoid={() => void voidItem('invoices', i, t('invoice'))}/>)}
      </div>
    </section>

    <div className="cards financeSummary">
      <div className="card"><span>{t('Active Revenue lines')}</span><strong>{d.revenue_items.filter(isActive).length}</strong></div>
      <div className="card"><span>{t('Active Cost lines')}</span><strong>{d.cost_items.filter(isActive).length}</strong></div>
      <div className="card"><span>{t('Invoiced (incl. VAT)')}</span><strong>{vnd(f.invoiced)}</strong></div>
      {Number(f.credited ?? 0) !== 0 && <div className="card"><span>{t('Credit notes')}</span><strong>{vnd(f.credited ?? 0)}</strong></div>}
      <div className="card"><span>{t('Payments received')}</span><strong>{vnd(f.payments_received)}</strong></div>
      <div className="card"><span>{t('Outstanding AR')}</span><strong>{vnd(f.outstanding_ar)}</strong></div>
      {Number(f.fx_difference ?? 0) !== 0 && <div className="card"><span>{t('Exchange difference')}</span><strong>{vnd(f.fx_difference ?? 0)}</strong></div>}
      {(f.uninvoiced_lines ?? 0) > 0 && <div className="card"><span>{t('Not yet invoiced')}</span><strong>{vnd(f.uninvoiced_revenue ?? 0)}</strong><small>{t('{n} line(s)', {n: f.uninvoiced_lines ?? 0})}</small></div>}
    </div>
  </>
}

/** "1,300,000 VND → 50 USD · exchange difference +50,000 VND · VCB 123" */
function PaymentLine({p, currency}: {p: Payment; currency: string}) {
  const received = p.paid_currency && p.paid_currency !== currency ? `${money(p.paid_amount ?? 0)} ${p.paid_currency} → ` : ''
  const diff = Number(p.fx_diff_vnd ?? 0)
  return <small className="fx">
    {day(p.paid_at.slice(0, 10))}: {received}{money(p.amount)} {currency}
    {diff !== 0 ? ` · ${t('exchange difference {amount}', {amount: `${diff > 0 ? '+' : ''}${vnd(diff)}`})}` : ''}
    {p.reference ? ` · ${p.reference}` : ''}
  </small>
}

function InvoiceRow({i, numbers, edit, voidInvoice, onPay, onCredit, onVoid}: {
  i: Invoice; numbers: Map<number, string>; edit: boolean; voidInvoice: boolean
  onPay: () => void; onCredit: () => void; onVoid: () => void
}) {
  const credit = i.kind === 'CREDIT_NOTE'
  const live = i.status !== 'VOID'
  const outstanding = Number(i.outstanding ?? Number(i.amount) - Number(i.paid))
  const hasVat = i.vat_amount != null && Number(i.vat_amount) !== 0
  return <div className={`tr ${live ? '' : 'voided'}`}>
    <span>
      <b>{i.invoice_number}</b>
      <small>{status(i.kind ?? 'INVOICE')}{i.issue_date ? ` · ${day(i.issue_date)}` : ''}</small>
      {credit && i.credit_of_id && <small>{t('reduces {no}', {no: numbers.get(i.credit_of_id) ?? `#${i.credit_of_id}`})}{i.reason ? `: ${i.reason}` : ''}</small>}
    </span>
    <span>
      {credit ? '−' : ''}{money(i.total ?? i.amount)} {i.currency}
      {hasVat && <small className="fx">{t('{net} + VAT {vat}', {net: money(i.amount), vat: money(i.vat_amount ?? 0)})}</small>}
      <Converted x={{...i, amount: i.total ?? i.amount, amount_vnd: i.total_vnd ?? i.amount_vnd}}/>
    </span>
    <span>
      {credit ? '—' : money(i.paid)}
      {!credit && Number(i.credited ?? 0) > 0 && <small>{t('credited {amount}', {amount: money(i.credited ?? 0)})}</small>}
      {!credit && live && <small>{t('outstanding {amount}', {amount: money(outstanding)})}</small>}
      {(i.payments ?? []).map(p => <PaymentLine key={p.id} p={p} currency={i.currency}/>)}
    </span>
    <span>{status(i.status)}{i.due_date ? ` · ${t('due')} ${day(i.due_date)}` : ''}</span>
    <span className="rowActions">
      {edit && live && !credit && outstanding > 0 && <button onClick={onPay}>{t('Record payment')}</button>}
      {edit && live && !credit && outstanding > 0 && <button className="secondary" onClick={onCredit}>{t('Credit note')}</button>}
      {voidInvoice && live && Number(i.paid) === 0 && <button className="warn" onClick={onVoid}>{t('Void')}</button>}
    </span>
  </div>
}
