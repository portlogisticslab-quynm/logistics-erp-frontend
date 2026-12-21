import {useCan} from '../../auth'
import {ACCEPT_ATTRIBUTE, MAX_UPLOAD_MB} from '../../uploads'
import type {Job360Ctx} from './useJob360'

const DOCUMENT_TYPES = ['BOOKING', 'HBL', 'MBL', 'INVOICE', 'PACKING_LIST', 'CUSTOMS', 'POD', 'OTHER']

export default function DocumentsTab({d, busy, uploadDoc, download, editSimple, remove}: Job360Ctx) {
  const edit = useCan()('document.edit')
  return <section>
    <div className="sectionHead">
      <div><h3>Documents</h3><p>Booking, B/L, invoices and other files of this Job. PDF, image, Excel, Word or TXT, up to {MAX_UPLOAD_MB} MB.</p></div>
    </div>
    {edit && <form className="inlineForm" onSubmit={e => void uploadDoc(e)}>
      <select name="document_type">{DOCUMENT_TYPES.map(t => <option key={t}>{t}</option>)}</select>
      <input name="notes" placeholder="Notes"/>
      <input name="file" type="file" aria-label="File" accept={ACCEPT_ATTRIBUTE} required title={`PDF, image, Excel, Word or TXT, up to ${MAX_UPLOAD_MB} MB`}/>
      <button disabled={!!busy}>{busy === 'document' ? 'Uploading...' : 'Upload document'}</button>
    </form>}
    <div className="recordList">
      {d.documents.map(x => <div className="record" key={x.id}>
        <div><b>{x.document_type} · {x.file_name}</b><small>{Math.ceil(Number(x.file_size || 0) / 1024)} KB · {x.status} · {x.notes || ''}</small></div>
        <div className="rowActions">
          <button className="secondary" onClick={() => void download(x.id)}>Download</button>
          {edit && <button className="secondary" onClick={() => void editSimple('documents', x, {document_type: 'Document type', status: 'Status', notes: 'Notes'})}>Edit</button>}
          {edit && <button className="danger" onClick={() => void remove('documents', x, 'document')}>Delete</button>}
        </div>
      </div>)}
    </div>
  </section>
}
