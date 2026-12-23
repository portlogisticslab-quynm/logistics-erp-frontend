import {useState} from 'react'
import {useCan, useSession} from '../../auth'
import {byCurrency, day, isActive, money, vnd} from '../../format'
import type {Fx, Invoice, Payment, PurchaseInvoice, RevenueItem} from '../../types'
import {useVatRates, vatOptions} from '../../vat'
import {MasterDatalist, MasterSelect, useMasterData} from '../../masterData'
import type {Job360Ctx} from './useJob360'
import {status, t} from '../../i18n'
import {EInvoiceBadge, EInvoiceDialog} from './EInvoice'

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
  const {d, busy, add, cleanup, editRevenue, editCost, voidItem, pay, reversePayment, issueInvoice, creditNote, recordPurchase, generate} = ctx
  const can = useCan()
  const {user} = useSession()
  const [einvoiceOf, setEinvoiceOf] = useState<Invoice | null>(null)
  const einvoice = can('einvoice.issue') && !!user?.einvoice_mode && user.einvoice_mode !== 'off'
  const edit = can('finance.edit')
  const voidLine = can('finance.void')
  const voidInvoice = can('invoice.void')
  // reversing a payment changes the Job's numbers: not on a closed Job (reopen it first)
  const reverse = voidInvoice && d.job.closing_status !== 'CLOSED'
  const print = can('document.edit')
  const list = useMasterData()
  const currencies = list('currency')
  const f = d.financials
  const numbers = new Map(d.invoices.map(i => [i.id, i.invoice_number]))
  const open = d.revenue_items.filter(x => x.status !== 'VOID' && !x.invoice_id)
  const currencyCodes = currencies.length ? currencies.map(c => c.code) : ['USD', 'VND']
  const purchases = d.purchase_invoices ?? []
  const purchaseNumbers = new Map(purchases.map(p => [p.id, `${p.supplier_name} ${p.invoice_number}`]))
  const supplierList = list('supplier')
  const openCosts = d.cost_items.filter(x => x.status !== 'VOID' && !x.purchase_invoice_id)
  return <>
    {edit && <div className="financeToolbar">
      <div><b>{t('Financial controls')}</b><span>{t('Exact duplicates can be auto-voided without changing the first valid row.')}</span></div>
      <button className="warn" disabled={!!busy} onClick={() => void cleanup()}>{busy === 'cleanup' ? t('Cleaning...') : t('Clean exact duplicates')}</button>
    </div>}

    <div className="two">
      <section>
        <h3>{t('Revenue')} <small>{totalsLine(f.actual_revenue, f.revenue_vat, f.revenue_total)}{byCurrency(f.revenue_by_currency) ? ` · ${byCurrency(f.revenue_by_currency)}` : ''}</small></h3>
        {Number(f.credited_revenue ?? 0) !== 0 && <small className="muted">{t('Lines {lines} less credit notes {credit} (before VAT)', {lines: vnd(f.revenue_lines ?? 0), credit: vnd(f.credited_revenue ?? 0)})}</small>}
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
          <span><b>{x.charge_code}: {money(x.amount)} {x.currency}</b><Converted x={x}/><VatLine x={x}/>
            <small>{x.supplier || '—'}{x.supplier && !x.supplier_id ? ` (${t('not in the supplier list')})` : ''} · {status(x.status)}{x.purchase_invoice_id ? ` · ${t('on {no}', {no: purchaseNumbers.get(x.purchase_invoice_id) ?? `#${x.purchase_invoice_id}`})}` : ''}</small></span>
          <span className="rowActions">
            {edit && x.status !== 'VOID' && !x.purchase_invoice_id && <button className="secondary" onClick={() => void editCost(x)}>{t('Edit')}</button>}
            {voidLine && x.status !== 'VOID' && !x.purchase_invoice_id && <button className="warn" onClick={() => void voidItem('cost-items', x, t('cost item'))}>{t('Void')}</button>}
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
          onPrint={print ? () => void generate('debit_note', i.id) : undefined} printing={busy === 'generate'}
          onPay={() => void pay(i, currencyCodes)} onCredit={() => void creditNote(i)} onVoid={() => void voidItem('invoices', i, t('invoice'))}
          onReverse={reverse ? p => void reversePayment(i, p) : undefined}
          onEInvoice={einvoice ? () => setEinvoiceOf(i) : undefined}/>)}
      </div>
    </section>

    <section>
      <h3>{t('Supplier invoices')}</h3>
      {edit && <form className="invoiceForm" onSubmit={e => void recordPurchase(e)}>
        <fieldset className="lineChoice">
          <legend>{t('Cost lines without a supplier invoice')}</legend>
          {openCosts.length === 0 && <small>{t('Every active cost line is on a supplier invoice.')}</small>}
          {openCosts.map(x => <label key={x.id}>
            <input type="checkbox" name="cost" value={x.id}/>
            {x.charge_code}: {money(x.amount)} {x.currency}{x.supplier ? ` · ${x.supplier}` : ''}
          </label>)}
        </fieldset>
        <div className="inlineForm">
          <select name="supplier_id" aria-label={t('Supplier of the invoice')} defaultValue="">
            <option value="">{t('Supplier...')}</option>
            {supplierList.map(x => <option key={x.id} value={x.id}>{x.code} - {x.name}</option>)}
          </select>
          <input name="invoice_number" placeholder={t('Supplier invoice no.')} aria-label={t('Supplier invoice no.')} required/>
          <label className="dateFilter">{t('Issue date')}<input name="issue_date" type="date"/></label>
          <label className="dateFilter">{t('Due date')}<input name="due_date" type="date"/></label>
          <button disabled={!!busy || openCosts.length === 0}>{t('Record')}</button>
        </div>
        {supplierList.length === 0 && <small>{t('Add your suppliers on the Master data page first.')}</small>}
      </form>}
      <div className="table invoiceTable">
        <div className="tr th"><span>{t('Supplier invoice')}</span><span>{t('Amount')}</span><span>{t('Paid')}</span><span>{t('Status')}</span><span>{t('Actions')}</span></div>
        {purchases.length === 0 && <div className="tr"><span>{t('No supplier invoices yet')}</span></div>}
        {purchases.map(p => <PurchaseRow key={p.id} p={p} edit={edit} voidInvoice={voidInvoice}
          onPay={() => void pay(p, currencyCodes, true)} onVoid={() => void voidItem('purchase-invoices', p, t('supplier invoice'))}
          onReverse={reverse ? x => void reversePayment(p, x, true) : undefined}/>)}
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
      {Number(f.supplier_invoiced ?? 0) !== 0 && <div className="card"><span>{t('Owed to suppliers')}</span><strong>{vnd(f.outstanding_ap ?? 0)}</strong><small>{t('billed {amount}', {amount: vnd(f.supplier_invoiced ?? 0)})}</small></div>}
      {(f.uninvoiced_lines ?? 0) > 0 && <div className="card"><span>{t('Not yet invoiced')}</span><strong>{vnd(f.uninvoiced_revenue ?? 0)}</strong><small>{t('{n} line(s)', {n: f.uninvoiced_lines ?? 0})}</small></div>}
    </div>
    {einvoiceOf && <EInvoiceDialog jobId={d.job.id} invoice={einvoiceOf} onClose={() => setEinvoiceOf(null)} onChanged={() => void ctx.reload()}/>}
  </>
}

/** "1,300,000 VND → 50 USD · exchange difference +50,000 VND · VCB 123" */
function PaymentLine({p, currency, onReverse}: {p: Payment; currency: string; onReverse?: (p: Payment) => void}) {
  const received = p.paid_currency && p.paid_currency !== currency ? `${money(p.paid_amount ?? 0)} ${p.paid_currency} → ` : ''
  const diff = Number(p.fx_diff_vnd ?? 0)
  const reversed = !!p.voided_at
  return <small className={`fx paymentLine ${reversed ? 'reversed' : ''}`}>
    <span className="paymentText">
      {day(p.paid_at.slice(0, 10))}: {received}{money(p.amount)} {currency}
      {diff !== 0 ? ` · ${t('exchange difference {amount}', {amount: `${diff > 0 ? '+' : ''}${vnd(diff)}`})}` : ''}
      {p.reference ? ` · ${p.reference}` : ''}
    </span>
    {reversed && <em> {t('reversed: {reason}', {reason: p.void_reason ?? ''})}</em>}
    {!reversed && onReverse && <button type="button" className="linkButton" onClick={() => onReverse(p)}>{t('Reverse')}</button>}
  </small>
}

function InvoiceRow({i, numbers, edit, voidInvoice, onPay, onCredit, onVoid, onPrint, printing, onEInvoice, onReverse}: {
  i: Invoice; numbers: Map<number, string>; edit: boolean; voidInvoice: boolean
  onPay: () => void; onCredit: () => void; onVoid: () => void; onPrint?: () => void; printing?: boolean
  onEInvoice?: () => void; onReverse?: (p: Payment) => void
}) {
  // A real e-invoice still in force: void it only after it is cancelled in meInvoice
  const legal = !!i.einvoice && !i.einvoice.simulated && ['PENDING', 'WAITING_CODE', 'ISSUED', 'UNKNOWN'].includes(i.einvoice.status)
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
      {(i.payments ?? []).map(p => <PaymentLine key={p.id} p={p} currency={i.currency} onReverse={live ? onReverse : undefined}/>)}
    </span>
    <span>{status(i.status)}{i.due_date ? ` · ${t('due')} ${day(i.due_date)}` : ''}{i.einvoice && <EInvoiceBadge e={i.einvoice}/>}</span>
    <span className="rowActions">
      {onEInvoice && (i.kind ?? 'INVOICE') === 'INVOICE' && (live || i.einvoice) && <button className="secondary" onClick={onEInvoice}>{t('E-invoice')}</button>}
      {onPrint && live && !credit && <button className="secondary" disabled={printing} onClick={onPrint}>{t('Print debit note')}</button>}
      {edit && live && !credit && outstanding > 0 && <button onClick={onPay}>{t('Record payment')}</button>}
      {edit && live && !credit && outstanding > 0 && <button className="secondary" onClick={onCredit}>{t('Credit note')}</button>}
      {voidInvoice && live && !legal && Number(i.paid) === 0 && <button className="warn" onClick={onVoid}>{t('Void')}</button>}
    </span>
  </div>
}

function PurchaseRow({p, edit, voidInvoice, onPay, onVoid, onReverse}: {
  p: PurchaseInvoice; edit: boolean; voidInvoice: boolean; onPay: () => void; onVoid: () => void
  onReverse?: (x: Payment) => void
}) {
  const live = p.status !== 'VOID'
  const owed = Number(p.outstanding)
  return <div className={`tr ${live ? '' : 'voided'}`}>
    <span><b>{p.supplier_name}</b><small>{p.invoice_number} · {day(p.issue_date)}</small></span>
    <span>
      {money(p.total)} {p.currency}
      {p.vat_amount != null && Number(p.vat_amount) !== 0 && <small className="fx">{t('{net} + VAT {vat}', {net: money(p.amount), vat: money(p.vat_amount)})}</small>}
      <Converted x={{...p, amount: p.total, amount_vnd: p.total_vnd ?? p.amount_vnd}}/>
    </span>
    <span>
      {money(p.paid)}
      {live && <small>{t('owed {amount}', {amount: money(owed)})}</small>}
      {p.payments.map(x => <PaymentLine key={x.id} p={x} currency={p.currency} onReverse={live ? onReverse : undefined}/>)}
    </span>
    <span>{status(p.status)}{p.due_date ? ` · ${t('due')} ${day(p.due_date)}` : ''}</span>
    <span className="rowActions">
      {edit && live && owed > 0 && <button onClick={onPay}>{t('Pay')}</button>}
      {voidInvoice && live && Number(p.paid) === 0 && <button className="warn" onClick={onVoid}>{t('Void')}</button>}
    </span>
  </div>
}
