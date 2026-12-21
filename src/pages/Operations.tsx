import {Link, useSearchParams} from 'react-router-dom'
import {DateFilter, FilterSelect, ListToolbar, Pager, SearchBox, SortHeader, TableStatus, usePagedList} from '../list'
import {useMasterData} from '../masterData'
import type {BillRow, ContainerRow, ShipmentRow} from '../types'

const TABS = [['shipments', 'Shipments'], ['containers', 'Containers'], ['bills', 'Bills of lading']] as const
type Tab = typeof TABS[number][0]

const jobLink = (r: {job_id: number; job_number: string}) => <Link to={`/jobs/${r.job_id}`}>{r.job_number}</Link>

function Shipments() {
  const list = usePagedList<ShipmentRow>('/shipments')
  return <>
    {list.error && <div className="error">{list.error}</div>}
    <ListToolbar list={list}>
      <SearchBox list={list} placeholder="Search shipment, Job, carrier, customer, port"/>
      <DateFilter list={list} name="etd_from" label="ETD from"/>
      <DateFilter list={list} name="etd_to" label="to"/>
    </ListToolbar>
    <div className="table shiptable">
      <div className="tr th">
        <SortHeader list={list} field="shipment_number">Shipment</SortHeader>
        <SortHeader list={list} field="job_number">Job</SortHeader>
        <span>Route</span>
        <SortHeader list={list} field="carrier">Carrier</SortHeader>
        <SortHeader list={list} field="etd">ETD</SortHeader>
        <SortHeader list={list} field="eta">ETA</SortHeader>
        <SortHeader list={list} field="status">Status</SortHeader>
      </div>
      <TableStatus loading={list.loading} count={list.rows.length} columns={7} empty="No shipments match"/>
      {list.rows.map(r => <div className="tr" key={r.id}>
        <span><b>{r.shipment_number}</b></span>
        <span>{jobLink(r)}<small className="muted"> {r.customer_name}</small></span>
        <span>{r.origin} → {r.destination}</span>
        <span>{r.carrier || '—'}</span>
        <span>{r.etd || '—'}</span>
        <span>{r.eta || '—'}</span>
        <span><i className="status">{r.status}</i></span>
      </div>)}
    </div>
    <Pager list={list} data={list.data}/>
  </>
}

function Containers() {
  const list = usePagedList<ContainerRow>('/containers')
  const types = useMasterData()('container_type').map(t => t.code)
  return <>
    {list.error && <div className="error">{list.error}</div>}
    <ListToolbar list={list}>
      <SearchBox list={list} placeholder="Search container, seal or Job number"/>
      <FilterSelect list={list} name="container_type" label="Type" options={types.length ? types : ['20GP', '40GP', '40HC']}/>
    </ListToolbar>
    <div className="table conttable">
      <div className="tr th">
        <SortHeader list={list} field="container_number">Container</SortHeader>
        <SortHeader list={list} field="job_number">Job</SortHeader>
        <span>Seal</span>
        <SortHeader list={list} field="container_type">Type</SortHeader>
        <SortHeader list={list} field="status">Status</SortHeader>
      </div>
      <TableStatus loading={list.loading} count={list.rows.length} columns={5} empty="No containers match"/>
      {list.rows.map(r => <div className="tr" key={r.id}>
        <span><b>{r.container_number}</b></span>
        <span>{jobLink(r)}</span>
        <span>{r.seal_number || '—'}</span>
        <span>{r.container_type}</span>
        <span><i className="status">{r.status}</i></span>
      </div>)}
    </div>
    <Pager list={list} data={list.data}/>
  </>
}

function Bills() {
  const list = usePagedList<BillRow>('/bills-of-lading')
  return <>
    {list.error && <div className="error">{list.error}</div>}
    <ListToolbar list={list}>
      <SearchBox list={list} placeholder="Search B/L number, shipper, consignee, notify, Job"/>
      <FilterSelect list={list} name="bl_type" label="Type" options={['MBL', 'HBL']}/>
    </ListToolbar>
    <div className="table bltable">
      <div className="tr th">
        <SortHeader list={list} field="bl_number">B/L</SortHeader>
        <SortHeader list={list} field="bl_type">Type</SortHeader>
        <SortHeader list={list} field="job_number">Job</SortHeader>
        <span>Shipper</span><span>Consignee</span>
        <SortHeader list={list} field="status">Status</SortHeader>
      </div>
      <TableStatus loading={list.loading} count={list.rows.length} columns={6} empty="No bills of lading match"/>
      {list.rows.map(r => <div className="tr" key={r.id}>
        <span><b>{r.bl_number}</b></span>
        <span>{r.bl_type}</span>
        <span>{jobLink(r)}</span>
        <span>{r.shipper || '—'}</span>
        <span>{r.consignee || '—'}</span>
        <span><i className="status">{r.status}</i></span>
      </div>)}
    </div>
    <Pager list={list} data={list.data}/>
  </>
}

/** Company-wide operational lists across all Jobs the user may see. */
export default function Operations() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = TABS.some(([t]) => t === params.get('tab')) ? params.get('tab') as Tab : 'shipments'
  return <>
    <div className="pageTitle">
      <div>
        <h2>Operations</h2>
        <p>Every shipment, container and bill of lading across your Jobs.</p>
      </div>
    </div>
    <div className="jobTabs opTabs" role="tablist">
      {TABS.map(([t, label]) => <button
        key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''}
        onClick={() => setParams({tab: t})}
      >{label}</button>)}
    </div>
    {tab === 'shipments' && <Shipments/>}
    {tab === 'containers' && <Containers/>}
    {tab === 'bills' && <Bills/>}
  </>
}
