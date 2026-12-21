import {isActive} from '../../format'
import {status, t} from '../../i18n'
import type {Job360Ctx} from './useJob360'

export default function OverviewTab({d}: Job360Ctx) {
  return <div className="overviewGrid">
    <section>
      <h3>{t('Job information')}</h3>
      <div className="detailGrid">
        <b>{t('Customer')}</b><span>{d.customer.name}</span>
        <b>{t('Mode')}</b><span>{status(d.job.mode)}{d.job.direction ? ` · ${status(d.job.direction)}` : ''}</span>
        <b>Incoterms</b><span>{d.job.incoterms || '—'}</span>
        <b>{t('Currency')}</b><span>{d.job.currency}</span>
        <b>{t('Quotation')}</b><span>{d.quotation?.quote_number || '—'}</span>
        <b>{t('Closing')}</b><span>{status(d.job.closing_status)}</span>
      </div>
    </section>
    <section>
      <h3>{t('Job completeness')}</h3>
      <div className="countGrid">
        <span><b>{d.shipments.filter(isActive).length}</b> {t('Shipments')}</span>
        <span><b>{d.bookings.length}</b> {t('Bookings')}</span>
        <span><b>{d.cargos.filter(isActive).length}</b> {t('Cargo')}</span>
        <span><b>{d.containers.length}</b> {t('Containers')}</span>
        <span><b>{d.bills.length}</b> B/L</span>
        <span><b>{d.documents.length}</b> {t('Documents')}</span>
        <span><b>{d.milestones.length}</b> {t('Milestones')}</span>
        <span><b>{d.invoices.filter(isActive).length}</b> {t('Invoices')}</span>
      </div>
    </section>
  </div>
}
