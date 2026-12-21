import {isActive} from '../../format'
import type {Job360Ctx} from './useJob360'

export default function OverviewTab({d}: Job360Ctx) {
  return <div className="overviewGrid">
    <section>
      <h3>Job information</h3>
      <div className="detailGrid">
        <b>Customer</b><span>{d.customer.name}</span>
        <b>Mode</b><span>{d.job.mode}</span>
        <b>Incoterms</b><span>{d.job.incoterms || '—'}</span>
        <b>Currency</b><span>{d.job.currency}</span>
        <b>Quotation</b><span>{d.quotation?.quote_number || '—'}</span>
        <b>Closing</b><span>{d.job.closing_status}</span>
      </div>
    </section>
    <section>
      <h3>Job completeness</h3>
      <div className="countGrid">
        <span><b>{d.shipments.filter(isActive).length}</b> Shipments</span>
        <span><b>{d.bookings.length}</b> Bookings</span>
        <span><b>{d.cargos.filter(isActive).length}</b> Cargo</span>
        <span><b>{d.containers.length}</b> Containers</span>
        <span><b>{d.bills.length}</b> B/L</span>
        <span><b>{d.documents.length}</b> Documents</span>
        <span><b>{d.milestones.length}</b> Milestones</span>
        <span><b>{d.invoices.filter(isActive).length}</b> Invoices</span>
      </div>
    </section>
  </div>
}
