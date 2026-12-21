import {useCan} from '../../auth'
import {isActive, money} from '../../format'
import {MasterDatalist, MasterSelect, useMasterData} from '../../masterData'
import type {Job360Ctx} from './useJob360'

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
      <div><b>Financial controls</b><span>Exact duplicates can be auto-voided without changing the first valid row.</span></div>
      <button className="warn" disabled={!!busy} onClick={() => void cleanup()}>{busy === 'cleanup' ? 'Cleaning...' : 'Clean exact duplicates'}</button>
    </div>}

    <div className="two">
      <section>
        <h3>Revenue</h3>
        {edit && <form className="stack" onSubmit={e => void add('revenue', e)}>
          <MasterSelect name="charge_code" label="Revenue charge code" items={list('charge_code', 'REVENUE')} fallback={['OFR', 'THC', 'DOC']}/>
          <input name="description" placeholder="Description"/>
          <input name="amount" type="number" step="0.01" placeholder="Amount" required/>
          <MasterSelect name="currency" label="Revenue currency" items={currencies} fallback={['USD', 'VND']} defaultValue={d.job.currency}/>
          <button disabled={!!busy}>Add revenue</button>
        </form>}
        {d.revenue_items.map(x => <div className={`compactRow ${x.status === 'VOID' ? 'voided' : ''}`} key={x.id}>
          <span><b>{x.charge_code}: {money(x.amount)} {x.currency}</b><small>{x.description || '—'} · {x.status}</small></span>
          <span className="rowActions">
            {edit && x.status !== 'VOID' && <button className="secondary" onClick={() => void editRevenue(x)}>Edit</button>}
            {voidLine && x.status !== 'VOID' && <button className="warn" onClick={() => void voidItem('revenue-items', x, 'revenue item')}>Void</button>}
          </span>
        </div>)}
      </section>
      <section>
        <h3>Cost</h3>
        {edit && <form className="stack" onSubmit={e => void add('cost', e)}>
          <MasterSelect name="charge_code" label="Cost charge code" items={list('charge_code', 'COST')} fallback={['OFR', 'THC', 'DOC']}/>
          <input name="supplier" placeholder="Supplier" list="suppliers"/>
          <MasterDatalist id="suppliers" items={list('supplier')}/>
          <input name="description" placeholder="Description"/>
          <input name="amount" type="number" step="0.01" placeholder="Amount" required/>
          <MasterSelect name="currency" label="Cost currency" items={currencies} fallback={['USD', 'VND']} defaultValue={d.job.currency}/>
          <button disabled={!!busy}>Add cost</button>
        </form>}
        {d.cost_items.map(x => <div className={`compactRow ${x.status === 'VOID' ? 'voided' : ''}`} key={x.id}>
          <span><b>{x.charge_code}: {money(x.amount)} {x.currency}</b><small>{x.supplier || '—'} · {x.status}</small></span>
          <span className="rowActions">
            {edit && x.status !== 'VOID' && <button className="secondary" onClick={() => void editCost(x)}>Edit</button>}
            {voidLine && x.status !== 'VOID' && <button className="warn" onClick={() => void voidItem('cost-items', x, 'cost item')}>Void</button>}
          </span>
        </div>)}
      </section>
    </div>

    <section>
      <h3>Invoices & Payments</h3>
      {edit && <form className="inlineForm" onSubmit={e => void add('invoice', e)}>
        <input name="invoice_number" placeholder="Invoice no. (empty: automatic)" aria-label="Invoice number"/>
        <input name="amount" type="number" step="0.01" placeholder="Amount" required/>
        <MasterSelect name="currency" label="Invoice currency" items={currencies} fallback={['USD', 'VND']} defaultValue={d.job.currency}/>
        <input name="due_date" type="date"/>
        <button disabled={!!busy}>Issue invoice</button>
      </form>}
      <div className="table invoiceTable">
        <div className="tr th"><span>Invoice</span><span>Amount</span><span>Paid</span><span>Status</span><span>Actions</span></div>
        {d.invoices.map(i => <div className={`tr ${i.status === 'VOID' ? 'voided' : ''}`} key={i.id}>
          <span>{i.invoice_number}</span>
          <span>{money(i.amount)} {i.currency}</span>
          <span>{money(i.paid)}</span>
          <span>{i.status}</span>
          <span className="rowActions">
            {edit && i.status !== 'VOID' && Number(i.paid) < Number(i.amount) && <button onClick={() => void pay(i)}>Record payment</button>}
            {voidInvoice && i.status !== 'VOID' && Number(i.paid) === 0 && <button className="warn" onClick={() => void voidItem('invoices', i, 'invoice')}>Void</button>}
          </span>
        </div>)}
      </div>
    </section>

    <div className="cards financeSummary">
      <div className="card"><span>Active Revenue lines</span><strong>{d.revenue_items.filter(isActive).length}</strong></div>
      <div className="card"><span>Active Cost lines</span><strong>{d.cost_items.filter(isActive).length}</strong></div>
      <div className="card"><span>Invoiced</span><strong>${money(f.invoiced)}</strong></div>
      <div className="card"><span>Outstanding AR</span><strong>${money(f.outstanding_ar)}</strong></div>
    </div>
  </>
}
