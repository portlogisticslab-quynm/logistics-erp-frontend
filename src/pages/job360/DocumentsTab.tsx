import {useState} from 'react'
import {useCan} from '../../auth'
import {dateTime} from '../../format'
import {status, t} from '../../i18n'
import {DOCUMENT_STATUSES} from '../../statuses'
import {ACCEPT_ATTRIBUTE, MAX_UPLOAD_MB} from '../../uploads'
import type {Job360Data, PrintTemplate} from '../../types'
import type {Job360Ctx} from './useJob360'

const DOCUMENT_TYPES = ['BOOKING', 'BOOKING_CONFIRMATION', 'ARRIVAL_NOTICE', 'HBL', 'MBL', 'INVOICE', 'DEBIT_NOTE', 'PACKING_LIST', 'CUSTOMS', 'POD', 'OTHER']

const TEMPLATES: [PrintTemplate, string][] = [
  ['booking_confirmation', 'Booking confirmation'],
  ['arrival_notice', 'Arrival notice'],
  ['hbl', 'House B/L'],
  ['debit_note', 'Debit note'],
]

/** What each document is printed for: a booking, a shipment (optional), an HBL, or an invoice / debit note. */
function references(d: Job360Data, template: PrintTemplate): [number, string][] {
  switch (template) {
    case 'booking_confirmation': return d.bookings.map(b => [b.id, b.booking_number])
    case 'arrival_notice': return d.shipments.filter(s => s.status !== 'VOID').map(s => [s.id, s.shipment_number])
    case 'hbl': return d.bills.filter(b => b.bl_type === 'HBL').map(b => [b.id, b.bl_number])
    case 'debit_note': return d.invoices.filter(i => i.status !== 'VOID' && i.kind !== 'CREDIT_NOTE').map(i => [i.id, i.invoice_number])
  }
}

function PrintForm({d, busy, generate}: Pick<Job360Ctx, 'd' | 'busy' | 'generate'>) {
  const [template, setTemplate] = useState<PrintTemplate>('booking_confirmation')
  const [ref, setRef] = useState('')
  const refs = references(d, template)
  const optional = template === 'arrival_notice'
  const chosen = refs.some(([id]) => String(id) === ref) ? ref : (refs[0] ? String(refs[0][0]) : '')
  const missing = !optional && refs.length === 0
  return <form className="inlineForm printForm" onSubmit={e => { e.preventDefault(); void generate(template, chosen ? Number(chosen) : null) }}>
    <select aria-label={t('Document to print')} value={template} onChange={e => { setTemplate(e.target.value as PrintTemplate); setRef('') }}>
      {TEMPLATES.map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}
    </select>
    {refs.length > 0 && <select aria-label={t('Print for')} value={chosen} onChange={e => setRef(e.target.value)}>
      {refs.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select>}
    {missing && <small className="muted">{t('Add one in Operations or Finance first.')}</small>}
    <button disabled={!!busy || missing}>{busy === 'generate' ? t('Creating PDF...') : t('Print PDF')}</button>
  </form>
}

export default function DocumentsTab({d, busy, uploadDoc, download, edit, remove, generate}: Job360Ctx) {
  const canEdit = useCan()('document.edit')
  return <section>
    <div className="sectionHead">
      <div><h3>{t('Documents')}</h3><p>{t('Booking, B/L, invoices and other files of this Job. PDF, image, Excel, Word or TXT, up to {mb} MB.', {mb: MAX_UPLOAD_MB})}</p></div>
    </div>
    {canEdit && <>
      <h4>{t('Print from the Job data')}</h4>
      <p className="hint">{t('Bilingual PDF with the company logo and details from Settings. Each print is kept below as a new file.')}</p>
      <PrintForm d={d} busy={busy} generate={generate}/>
      <h4>{t('Upload a file')}</h4>
    </>}
    {canEdit && <form className="inlineForm" onSubmit={e => void uploadDoc(e)}>
      <select name="document_type" aria-label={t('Document type')}>{DOCUMENT_TYPES.map(x => <option key={x}>{x}</option>)}</select>
      <input name="notes" placeholder={t('Notes')} aria-label={t('Notes')}/>
      <input name="file" type="file" aria-label={t('File')} accept={ACCEPT_ATTRIBUTE} required title={t('PDF, image, Excel, Word or TXT, up to {mb} MB', {mb: MAX_UPLOAD_MB})}/>
      <button disabled={!!busy}>{busy === 'document' ? t('Uploading...') : t('Upload document')}</button>
    </form>}
    <div className="recordList">
      {d.documents.length === 0 && <p className="muted">{t('No documents yet.')}</p>}
      {d.documents.map(x => <div className="record" key={x.id}>
        <div><b>{x.document_type} · {x.file_name}</b><small>{Math.ceil(Number(x.file_size || 0) / 1024)} KB · {status(x.status)} · {dateTime(x.created_at)}{x.notes ? ` · ${x.notes}` : ''}</small></div>
        <div className="rowActions">
          <button className="secondary" onClick={() => void download(x.id)}>{t('Download')}</button>
          {canEdit && <button className="secondary" onClick={() => void edit('documents', x, t('Edit document {name}', {name: x.file_name}), [
            {name: 'document_type', label: t('Document type'), type: 'select', options: DOCUMENT_TYPES, value: x.document_type},
            {name: 'status', label: t('Status'), type: 'select', options: DOCUMENT_STATUSES, statusOptions: true, value: x.status},
            {name: 'notes', label: t('Notes'), type: 'textarea', value: x.notes},
          ])}>{t('Edit')}</button>}
          {canEdit && <button className="danger" onClick={() => void remove('documents', x, t('document'))}>{t('Delete')}</button>}
        </div>
      </div>)}
    </div>
  </section>
}
