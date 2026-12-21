import {useCan} from '../../auth'
import {dateTime} from '../../format'
import {status, t} from '../../i18n'
import {DOCUMENT_STATUSES} from '../../statuses'
import {ACCEPT_ATTRIBUTE, MAX_UPLOAD_MB} from '../../uploads'
import type {Job360Ctx} from './useJob360'

const DOCUMENT_TYPES = ['BOOKING', 'HBL', 'MBL', 'INVOICE', 'PACKING_LIST', 'CUSTOMS', 'POD', 'OTHER']

export default function DocumentsTab({d, busy, uploadDoc, download, edit, remove}: Job360Ctx) {
  const canEdit = useCan()('document.edit')
  return <section>
    <div className="sectionHead">
      <div><h3>{t('Documents')}</h3><p>{t('Booking, B/L, invoices and other files of this Job. PDF, image, Excel, Word or TXT, up to {mb} MB.', {mb: MAX_UPLOAD_MB})}</p></div>
    </div>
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
