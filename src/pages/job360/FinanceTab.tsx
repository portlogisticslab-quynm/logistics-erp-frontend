import {isActive, money} from '../../format'
import type {Job360Ctx} from './useJob360'

export default function FinanceTab(ctx: Job360Ctx) {
  const {d, busy, add, cleanup, editRevenue, editCost, voidItem, remove, pay} = ctx
  const f = d.financials
  return <>
    <div className="financeToolbar">
      <div><b>Financial controls</b><span>Exact duplicates can be auto-voided without changing the first valid row.</span></div>
      <button className="warn" disabled={!!busy} onClick={() => void cleanup()}>{busy === 'cleanup' ? 'Cleaning...' : 'Clean exact duplicates'}</button>
    </div>

    <div className="two">
      <section>
        <h3>Revenue</h3>
        <form className="stack" onSubmit={e => void add('revenue', e)}>
          <input name="charge_code" placeholder="Charge code" required/>
          <input name="description" placeholder="Description"/>
          <input name="amount" type="number" step="0.01" placeholder="Amount" required/>
          <input name="currency" defaultValue={d.job.currency}/>
          <button disabled={!!busy}>Add revenue</button>
        </form>
        {d.revenue_items.map(x => <div className={`compactRow ${x.status === 'VOID' ? 'voided' : ''}`} key={x.id}>
          <span><b>{x.charge_code}: {money(x.amount)} {x.currency}</b><small>{x.description || '—'} · {x.status}</small></span>
          <span className="rowActions">
            <button className="secondary" onClick={() => void editRevenue(x)}>Edit</button>
            {x.status !== 'VOID' && <button className="warn" onClick={() => void voidItem('revenue-items', x, 'revenue item')}>Void</button>}
            <button className="danger" onClick={() => void remove('revenue-items', x, 'revenue item')}>Delete</button>
          </span>
        </div>)}
      </section>
      <section>
        <h3>Cost</h3>
        <form className="stack" onSubmit={e => void add('cost', e)}>
          <input name="charge_code" placeholder="Charge code" required/>
          <input name="supplier" placeholder="Supplier"/>
          <input name="description" placeholder="Description"/>
          <input name="amount" type="number" step="0.01" placeholder="Amount" required/>
          <input name="currency" defaultValue={d.job.currency}/>
          <button disabled={!!busy}>Add cost</button>
        </form>
        {d.cost_items.map(x => <div className={`compactRow ${x.status === 'VOID' ? 'voided' : ''}`} key={x.id}>
          <span><b>{x.charge_code}: {money(x.amount)} {x.currency}</b><small>{x.supplier || '—'} · {x.status}</small></span>
          <span className="rowActions">
            <button className="secondary" onClick={() => void editCost(x)}>Edit</button>
            {x.status !== 'VOID' && <button className="warn" onClick={() => void voidItem('cost-items', x, 'cost item')}>Void</button>}
            <button className="danger" onClick={() => void remove('cost-items', x, 'cost item')}>Delete</button>
          </span>
        </div>)}
      </section>
    </div>

    <section>
      <h3>Invoices & Payments</h3>
      <form className="inlineForm" onSubmit={e => void add('invoice', e)}>
        <input name="invoice_number" placeholder="Invoice no." required/>
        <input name="amount" type="number" step="0.01" placeholder="Amount" required/>
        <input name="currency" defaultValue={d.job.currency}/>
        <input name="due_date" type="date"/>
        <button disabled={!!busy}>Issue invoice</button>
      </form>
      <div className="table invoiceTable">
        <div className="tr th"><span>Invoice</span><span>Amount</span><span>Paid</span><span>Status</span><span>Actions</span></div>
        {d.invoices.map(i => <div className={`tr ${i.status === 'VOID' ? 'voided' : ''}`} key={i.id}>
          <span>{i.invoice_number}</span>
          <span>{money(i.amount)} {i.currency}</span>
          <span>{money(i.paid)}</span>
          <span>{i.status}</span>
          <span className="rowActions">
            {i.status !== 'VOID' && Number(i.paid) < Number(i.amount) && <button onClick={() => void pay(i)}>Record payment</button>}
            {i.status !== 'VOID' && Number(i.paid) === 0 && <button className="warn" onClick={() => void voidItem('invoices', i, 'invoice')}>Void</button>}
            {Number(i.paid) === 0 && <button className="danger" onClick={() => void remove('invoices', i, 'invoice')}>Delete</button>}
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
