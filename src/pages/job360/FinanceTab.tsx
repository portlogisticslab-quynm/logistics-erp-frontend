import {useCan} from '../../auth'
import {byCurrency, day, isActive, money, vnd} from '../../format'
import type {Fx, RevenueItem} from '../../types'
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
  const {d, busy, add, cleanup, editRevenue, editCost, voidItem, pay} = ctx
  const can = useCan()
  const edit = can('finance.edit')
  const voidLine = can('finance.void')
  const voidInvoice = can('invoice.void')
  const list = useMasterData()
  const currencies = list('currency')
  const f = d.financials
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
          <span><b>{x.charge_code}: {money(x.amount)} {x.currency}</b><Converted x={x}/><VatLine x={x}/><small>{x.description || '—'} · {status(x.status)}</small></span>
          <span className="rowActions">
            {edit && x.status !== 'VOID' && <button className="secondary" onClick={() => void editRevenue(x)}>{t('Edit')}</button>}
            {voidLine && x.status !== 'VOID' && <button className="warn" onClick={() => void voidItem('revenue-items', x, t('revenue item'))}>{t('Void')}</button>}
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
      {edit && <form className="inlineForm" onSubmit={e => void add('invoice', e)}>
        <input name="invoice_number" placeholder={t('Invoice no. (empty: automatic)')} aria-label={t('Invoice number')}/>
        <input name="amount" type="number" step="0.01" min="0.01" placeholder={t('Amount')} aria-label={t('Invoice amount')} required/>
        <MasterSelect name="currency" label={t('Invoice currency')} items={currencies} fallback={['USD', 'VND']} defaultValue={d.job.currency}/>
        <label className="dateFilter">{t('Due date')}<input name="due_date" type="date"/></label>
        <button disabled={!!busy}>{t('Issue invoice')}</button>
      </form>}
      <div className="table invoiceTable">
        <div className="tr th"><span>{t('Invoice')}</span><span>{t('Amount')}</span><span>{t('Paid')}</span><span>{t('Status')}</span><span>{t('Actions')}</span></div>
        {d.invoices.map(i => <div className={`tr ${i.status === 'VOID' ? 'voided' : ''}`} key={i.id}>
          <span>{i.invoice_number}</span>
          <span>{money(i.amount)} {i.currency}<Converted x={i}/></span>
          <span>{money(i.paid)}</span>
          <span>{status(i.status)}{i.due_date ? ` · ${t('due')} ${day(i.due_date)}` : ''}</span>
          <span className="rowActions">
            {edit && i.status !== 'VOID' && Number(i.paid) < Number(i.amount) && <button onClick={() => void pay(i)}>{t('Record payment')}</button>}
            {voidInvoice && i.status !== 'VOID' && Number(i.paid) === 0 && <button className="warn" onClick={() => void voidItem('invoices', i, t('invoice'))}>{t('Void')}</button>}
          </span>
        </div>)}
      </div>
    </section>

    <div className="cards financeSummary">
      <div className="card"><span>{t('Active Revenue lines')}</span><strong>{d.revenue_items.filter(isActive).length}</strong></div>
      <div className="card"><span>{t('Active Cost lines')}</span><strong>{d.cost_items.filter(isActive).length}</strong></div>
      <div className="card"><span>{t('Invoiced')}</span><strong>{vnd(f.invoiced)}</strong></div>
      <div className="card"><span>{t('Outstanding AR')}</span><strong>{vnd(f.outstanding_ar)}</strong></div>
    </div>
  </>
}
