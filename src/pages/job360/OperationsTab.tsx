import {useCan} from '../../auth'
import {dateTime, day} from '../../format'
import {status, t} from '../../i18n'
import {MasterDatalist, MasterSelect, useMasterData} from '../../masterData'
import {BL_STATUSES, BOOKING_STATUSES, CONTAINER_STATUSES, MILESTONE_STATUSES} from '../../statuses'
import type {Job360Ctx} from './useJob360'

const CONTAINER_TYPES = ['20GP', '40GP', '40HC', '20RF', '40RF', 'OT', 'FR', 'Tank']
const BL_TYPES = ['HBL', 'MBL', 'HAWB', 'MAWB']
const MILESTONE_EVENTS = ['BOOKING_CONFIRMED', 'PICKUP', 'GATE_IN', 'LOADED', 'DEPARTURE', 'TRANSSHIPMENT', 'ARRIVAL', 'CUSTOMS_CLEARANCE', 'DELIVERED', 'POD_RECEIVED']

/** datetime-local value (YYYY-MM-DDTHH:mm, local time) for an API timestamp. */
function localInput(v: string | null) {
  if (!v) return ''
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function OperationsTab(ctx: Job360Ctx) {
  const {d, busy, add, edit, editShipment, remove, voidItem} = ctx
  const canEdit = useCan()('operations.edit')
  const list = useMasterData()
  const containerTypes = list('container_type').map(x => x.code)
  return <>
    <MasterDatalist id="carriers" items={list('carrier')}/>
    <section>
      <h3>{t('Shipments')}</h3>
      {canEdit && <form className="inlineForm" onSubmit={e => void add('shipment', e)}>
        <input name="shipment_number" placeholder={t('Shipment no.')} aria-label={t('Shipment no.')} required/>
        <input name="carrier" placeholder={t('Carrier')} aria-label={t('Carrier')} list="carriers"/>
        <input name="etd" type="date" aria-label={t('ETD')} title={t('ETD')}/>
        <input name="eta" type="date" aria-label={t('ETA')} title={t('ETA')}/>
        <button disabled={!!busy}>{busy === 'shipment' ? t('Saving...') : t('Add shipment')}</button>
      </form>}
      <div className="recordList">
        {d.shipments.map(s => <div className={`record ${s.status === 'VOID' ? 'voided' : ''}`} key={s.id}>
          <div><b>{s.shipment_number}</b><small>{s.carrier || t('No carrier')} · {t('ETD')} {day(s.etd)} · {t('ETA')} {day(s.eta)} · {status(s.status)}</small></div>
          {canEdit && <div className="rowActions">
            <button className="secondary" onClick={() => void editShipment(s)}>{t('Edit')}</button>
            {s.status !== 'VOID' && <button className="warn" onClick={() => void voidItem('shipments', s, t('shipment'))}>{t('Void')}</button>}
            <button className="danger" onClick={() => void remove('shipments', s, t('shipment'))}>{t('Delete')}</button>
          </div>}
        </div>)}
      </div>
    </section>

    <div className="two">
      <section>
        <h3>{t('Booking')}</h3>
        {canEdit && <form className="stack" onSubmit={e => void add('booking', e)}>
          <input name="booking_number" placeholder={t('Booking no.')} aria-label={t('Booking no.')} required/>
          <input name="carrier" placeholder={t('Carrier')} aria-label={t('Booking carrier')} list="carriers"/>
          <label>{t('Cut-off')}<input name="cutoff_date" type="date"/></label>
          <button disabled={!!busy}>{t('Add booking')}</button>
        </form>}
        {d.bookings.map(x => <div className="compactRow" key={x.id}>
          <span><b>{x.booking_number}</b><small>{x.carrier || '—'} · {t('Cut-off')} {day(x.cutoff_date)} · {status(x.status)}</small></span>
          {canEdit && <span className="rowActions">
            <button className="secondary" onClick={() => void edit('bookings', x, t('Edit booking {no}', {no: x.booking_number}), [
              {name: 'carrier', label: t('Carrier'), value: x.carrier, list: 'carriers'},
              {name: 'cutoff_date', label: t('Cut-off'), type: 'date', value: x.cutoff_date},
              {name: 'status', label: t('Status'), type: 'select', options: BOOKING_STATUSES, statusOptions: true, value: x.status},
            ])}>{t('Edit')}</button>
            <button className="danger" onClick={() => void remove('bookings', x, t('booking'))}>{t('Delete')}</button>
          </span>}
        </div>)}
      </section>
      <section>
        <h3>HBL / MBL</h3>
        {canEdit && <form className="stack" onSubmit={e => void add('bill', e)}>
          <select name="bl_type" aria-label={t('B/L type')}>{BL_TYPES.map(x => <option key={x}>{x}</option>)}</select>
          <input name="bl_number" placeholder={t('B/L number')} aria-label={t('B/L number')} required/>
          <input name="shipper" placeholder={t('Shipper')} aria-label={t('Shipper')}/>
          <input name="consignee" placeholder={t('Consignee')} aria-label={t('Consignee')}/>
          <button disabled={!!busy}>{t('Add B/L')}</button>
        </form>}
        {d.bills.map(x => <div className="compactRow" key={x.id}>
          <span><b>{x.bl_type} · {x.bl_number}</b><small>{x.shipper || '—'} → {x.consignee || '—'} · {status(x.status)}</small></span>
          {canEdit && <span className="rowActions">
            <button className="secondary" onClick={() => void edit('bills', x, t('Edit B/L {no}', {no: x.bl_number}), [
              {name: 'shipper', label: t('Shipper'), value: x.shipper},
              {name: 'consignee', label: t('Consignee'), value: x.consignee},
              {name: 'notify_party', label: t('Notify party'), value: x.notify_party},
              {name: 'status', label: t('Status'), type: 'select', options: BL_STATUSES, statusOptions: true, value: x.status},
            ])}>{t('Edit')}</button>
            <button className="danger" onClick={() => void remove('bills', x, 'B/L')}>{t('Delete')}</button>
          </span>}
        </div>)}
      </section>
    </div>

    <div className="two">
      <section>
        <h3>{t('Cargo')}</h3>
        {canEdit && <form className="stack" onSubmit={e => void add('cargo', e)}>
          <input name="commodity" placeholder={t('Commodity')} aria-label={t('Commodity')} required/>
          <input name="description" placeholder={t('Description')} aria-label={t('Cargo description')}/>
          <div className="formRow">
            <input name="packages" type="number" step="0.01" placeholder={t('Packages')} aria-label={t('Packages')}/>
            <input name="package_type" placeholder={t('Package type')} aria-label={t('Package type')}/>
          </div>
          <div className="formRow">
            <input name="gross_weight" type="number" step="0.001" placeholder={t('Gross weight kg')} aria-label={t('Gross weight kg')}/>
            <input name="volume" type="number" step="0.001" placeholder={t('Volume m³')} aria-label={t('Volume m³')}/>
          </div>
          <label className="check"><input name="dangerous_goods" type="checkbox"/> {t('Dangerous goods')}</label>
          <button disabled={!!busy}>{t('Add cargo')}</button>
        </form>}
        {d.cargos.map(x => <div className={`compactRow ${x.status === 'VOID' ? 'voided' : ''}`} key={x.id}>
          <span><b>{x.commodity}</b><small>{x.packages} {x.package_type || t('pkg')} · {x.gross_weight} kg · {x.volume} m³{x.dangerous_goods ? ` · ${t('DG')}` : ''}</small></span>
          {canEdit && <span className="rowActions">
            <button className="secondary" onClick={() => void edit('cargos', x, t('Edit cargo {name}', {name: x.commodity}), [
              {name: 'commodity', label: t('Commodity'), value: x.commodity, required: true},
              {name: 'description', label: t('Description'), value: x.description},
              {name: 'packages', label: t('Packages'), type: 'number', step: '0.01', min: 0, value: x.packages},
              {name: 'package_type', label: t('Package type'), value: x.package_type},
              {name: 'gross_weight', label: t('Gross weight kg'), type: 'number', step: '0.001', min: 0, value: x.gross_weight},
              {name: 'volume', label: t('Volume m³'), type: 'number', step: '0.001', min: 0, value: x.volume},
            ])}>{t('Edit')}</button>
            <button className="danger" onClick={() => void remove('cargos', x, t('cargo'))}>{t('Delete')}</button>
          </span>}
        </div>)}
      </section>
      <section>
        <h3>{t('Containers')}</h3>
        {canEdit && <form className="stack" onSubmit={e => void add('container', e)}>
          <input name="container_number" placeholder={t('Container no.')} aria-label={t('Container no.')} required/>
          <input name="seal_number" placeholder={t('Seal no.')} aria-label={t('Seal no.')}/>
          <MasterSelect name="container_type" label={t('Container type')} items={list('container_type')} fallback={CONTAINER_TYPES} defaultValue="40HC"/>
          <button disabled={!!busy}>{t('Add container')}</button>
        </form>}
        {d.containers.map(x => <div className="compactRow" key={x.id}>
          <span><b>{x.container_number}</b><small>{x.container_type} · {t('Seal')} {x.seal_number || '—'} · {status(x.status)}</small></span>
          {canEdit && <span className="rowActions">
            <button className="secondary" onClick={() => void edit('containers', x, t('Edit container {no}', {no: x.container_number}), [
              {name: 'seal_number', label: t('Seal no.'), value: x.seal_number},
              {name: 'container_type', label: t('Container type'), type: 'select', options: containerTypes.length ? containerTypes : CONTAINER_TYPES, value: x.container_type},
              {name: 'status', label: t('Status'), type: 'select', options: CONTAINER_STATUSES, statusOptions: true, value: x.status},
            ])}>{t('Edit')}</button>
            <button className="danger" onClick={() => void remove('containers', x, t('container'))}>{t('Delete')}</button>
          </span>}
        </div>)}
      </section>
    </div>

    <section>
      <h3>{t('Milestones')}</h3>
      {canEdit && <form className="gridForm milestoneForm" onSubmit={e => void add('milestone', e)}>
        <select name="event_code" aria-label={t('Event')}>{MILESTONE_EVENTS.map(x => <option key={x}>{x}</option>)}</select>
        <input name="location" placeholder={t('Location')} aria-label={t('Location')}/>
        <label>{t('Planned')}<input name="planned_at" type="datetime-local"/></label>
        <label>{t('Actual')}<input name="actual_at" type="datetime-local"/></label>
        <select name="status" aria-label={t('Status')}>{MILESTONE_STATUSES.map(x => <option key={x} value={x}>{status(x)}</option>)}</select>
        <input name="notes" placeholder={t('Notes')} aria-label={t('Notes')}/>
        <button disabled={!!busy}>{t('Add milestone')}</button>
      </form>}
      <div className="recordList">
        {d.milestones.map(x => <div className="record" key={x.id}>
          <div><b>{x.event_code}</b><small>{x.location || '—'} · {t('Planned')} {dateTime(x.planned_at)} · {t('Actual')} {dateTime(x.actual_at)} · {status(x.status)}</small></div>
          {canEdit && <div className="rowActions">
            <button className="secondary" onClick={() => void edit('milestones', {...x, actual_at: localInput(x.actual_at)}, t('Edit milestone {code}', {code: x.event_code}), [
              {name: 'location', label: t('Location'), value: x.location},
              {name: 'actual_at', label: t('Actual'), type: 'datetime-local', value: localInput(x.actual_at)},
              {name: 'status', label: t('Status'), type: 'select', options: MILESTONE_STATUSES, statusOptions: true, value: x.status},
              {name: 'notes', label: t('Notes'), type: 'textarea', value: x.notes},
            ])}>{t('Edit')}</button>
            <button className="danger" onClick={() => void remove('milestones', x, t('milestone'))}>{t('Delete')}</button>
          </div>}
        </div>)}
      </div>
    </section>
  </>
}
