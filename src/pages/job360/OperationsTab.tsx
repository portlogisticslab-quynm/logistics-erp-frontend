import {useCan} from '../../auth'
import {dateTime} from '../../format'
import {MasterDatalist, MasterSelect, useMasterData} from '../../masterData'
import type {Job360Ctx} from './useJob360'

const CONTAINER_TYPES = ['20GP', '40GP', '40HC', '20RF', '40RF', 'OT', 'FR', 'Tank']
const BL_TYPES = ['HBL', 'MBL', 'HAWB', 'MAWB']
const MILESTONE_EVENTS = ['BOOKING_CONFIRMED', 'PICKUP', 'GATE_IN', 'LOADED', 'DEPARTURE', 'TRANSSHIPMENT', 'ARRIVAL', 'CUSTOMS_CLEARANCE', 'DELIVERED', 'POD_RECEIVED']
const MILESTONE_STATUSES = ['PLANNED', 'COMPLETED', 'DELAYED']

export default function OperationsTab(ctx: Job360Ctx) {
  const {d, busy, add, editShipment, editSimple, remove, voidItem} = ctx
  const edit = useCan()('operations.edit')
  const list = useMasterData()
  return <>
    <section>
      <h3>Shipments</h3>
      {edit && <form className="inlineForm" onSubmit={e => void add('shipment', e)}>
        <input name="shipment_number" placeholder="Shipment no." required/>
        <input name="carrier" placeholder="Carrier" list="carriers"/>
        <MasterDatalist id="carriers" items={list('carrier')}/>
        <input name="etd" type="date"/>
        <input name="eta" type="date"/>
        <button disabled={!!busy}>{busy === 'shipment' ? 'Saving...' : 'Add shipment'}</button>
      </form>}
      <div className="recordList">
        {d.shipments.map(s => <div className={`record ${s.status === 'VOID' ? 'voided' : ''}`} key={s.id}>
          <div><b>{s.shipment_number}</b><small>{s.carrier || 'No carrier'} · ETD {s.etd || '—'} · ETA {s.eta || '—'} · {s.status}</small></div>
          {edit && <div className="rowActions">
            <button className="secondary" onClick={() => void editShipment(s)}>Edit</button>
            {s.status !== 'VOID' && <button className="warn" onClick={() => void voidItem('shipments', s, 'shipment')}>Void</button>}
            <button className="danger" onClick={() => void remove('shipments', s, 'shipment')}>Delete</button>
          </div>}
        </div>)}
      </div>
    </section>

    <div className="two">
      <section>
        <h3>Booking</h3>
        {edit && <form className="stack" onSubmit={e => void add('booking', e)}>
          <input name="booking_number" placeholder="Booking no." required/>
          <input name="carrier" placeholder="Carrier" list="carriers"/>
          <label>Cut-off<input name="cutoff_date" type="date"/></label>
          <button disabled={!!busy}>Add booking</button>
        </form>}
        {d.bookings.map(x => <div className="compactRow" key={x.id}>
          <span><b>{x.booking_number}</b><small>{x.carrier || '—'} · Cut-off {x.cutoff_date || '—'} · {x.status}</small></span>
          {edit && <span className="rowActions">
            <button className="secondary" onClick={() => void editSimple('bookings', x, {carrier: 'Carrier', status: 'Status'})}>Edit</button>
            <button className="danger" onClick={() => void remove('bookings', x, 'booking')}>Delete</button>
          </span>}
        </div>)}
      </section>
      <section>
        <h3>HBL / MBL</h3>
        {edit && <form className="stack" onSubmit={e => void add('bill', e)}>
          <select name="bl_type">{BL_TYPES.map(t => <option key={t}>{t}</option>)}</select>
          <input name="bl_number" placeholder="B/L number" required/>
          <input name="shipper" placeholder="Shipper"/>
          <input name="consignee" placeholder="Consignee"/>
          <button disabled={!!busy}>Add B/L</button>
        </form>}
        {d.bills.map(x => <div className="compactRow" key={x.id}>
          <span><b>{x.bl_type} · {x.bl_number}</b><small>{x.shipper || '—'} → {x.consignee || '—'} · {x.status}</small></span>
          {edit && <span className="rowActions">
            <button className="secondary" onClick={() => void editSimple('bills', x, {shipper: 'Shipper', consignee: 'Consignee', status: 'Status'})}>Edit</button>
            <button className="danger" onClick={() => void remove('bills', x, 'B/L')}>Delete</button>
          </span>}
        </div>)}
      </section>
    </div>

    <div className="two">
      <section>
        <h3>Cargo</h3>
        {edit && <form className="stack" onSubmit={e => void add('cargo', e)}>
          <input name="commodity" placeholder="Commodity" required/>
          <input name="description" placeholder="Description"/>
          <div className="formRow">
            <input name="packages" type="number" step="0.01" placeholder="Packages"/>
            <input name="package_type" placeholder="Package type"/>
          </div>
          <div className="formRow">
            <input name="gross_weight" type="number" step="0.001" placeholder="Gross weight kg"/>
            <input name="volume" type="number" step="0.001" placeholder="Volume m³"/>
          </div>
          <label className="check"><input name="dangerous_goods" type="checkbox"/> Dangerous goods</label>
          <button disabled={!!busy}>Add cargo</button>
        </form>}
        {d.cargos.map(x => <div className={`compactRow ${x.status === 'VOID' ? 'voided' : ''}`} key={x.id}>
          <span><b>{x.commodity}</b><small>{x.packages} {x.package_type || 'pkg'} · {x.gross_weight} kg · {x.volume} m³{x.dangerous_goods ? ' · DG' : ''}</small></span>
          {edit && <span className="rowActions">
            <button className="secondary" onClick={() => void editSimple('cargos', x, {commodity: 'Commodity', gross_weight: 'Gross weight', volume: 'Volume'})}>Edit</button>
            <button className="danger" onClick={() => void remove('cargos', x, 'cargo')}>Delete</button>
          </span>}
        </div>)}
      </section>
      <section>
        <h3>Containers</h3>
        {edit && <form className="stack" onSubmit={e => void add('container', e)}>
          <input name="container_number" placeholder="Container no." required/>
          <input name="seal_number" placeholder="Seal no."/>
          <MasterSelect name="container_type" label="Container type" items={list('container_type')} fallback={CONTAINER_TYPES} defaultValue="40HC"/>
          <button disabled={!!busy}>Add container</button>
        </form>}
        {d.containers.map(x => <div className="compactRow" key={x.id}>
          <span><b>{x.container_number}</b><small>{x.container_type} · Seal {x.seal_number || '—'} · {x.status}</small></span>
          {edit && <span className="rowActions">
            <button className="secondary" onClick={() => void editSimple('containers', x, {seal_number: 'Seal number', container_type: 'Container type', status: 'Status'})}>Edit</button>
            <button className="danger" onClick={() => void remove('containers', x, 'container')}>Delete</button>
          </span>}
        </div>)}
      </section>
    </div>

    <section>
      <h3>Milestones</h3>
      {edit && <form className="gridForm milestoneForm" onSubmit={e => void add('milestone', e)}>
        <select name="event_code">{MILESTONE_EVENTS.map(t => <option key={t}>{t}</option>)}</select>
        <input name="location" placeholder="Location"/>
        <input name="planned_at" type="datetime-local"/>
        <input name="actual_at" type="datetime-local"/>
        <select name="status">{MILESTONE_STATUSES.map(t => <option key={t}>{t}</option>)}</select>
        <input name="notes" placeholder="Notes"/>
        <button disabled={!!busy}>Add milestone</button>
      </form>}
      <div className="recordList">
        {d.milestones.map(x => <div className="record" key={x.id}>
          <div><b>{x.event_code}</b><small>{x.location || '—'} · Planned {dateTime(x.planned_at)} · Actual {dateTime(x.actual_at)} · {x.status}</small></div>
          {edit && <div className="rowActions">
            <button className="secondary" onClick={() => void editSimple('milestones', x, {location: 'Location', status: 'Status', notes: 'Notes'})}>Edit</button>
            <button className="danger" onClick={() => void remove('milestones', x, 'milestone')}>Delete</button>
          </div>}
        </div>)}
      </div>
    </section>
  </>
}
