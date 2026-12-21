import {Link, useSearchParams} from 'react-router-dom'
import {DateFilter, FilterSelect, ListToolbar, Pager, SearchBox, SortHeader, TableStatus, usePagedList} from '../list'
import {useMasterData} from '../masterData'
import {day} from '../format'
import {status, t, tk} from '../i18n'
import {BL_STATUSES, CONTAINER_STATUSES, SHIPMENT_STATUSES} from '../statuses'
import type {BillRow, ContainerRow, ShipmentRow} from '../types'

const TABS = [['shipments', tk('Shipments')], ['containers', tk('Containers')], ['bills', tk('Bills of lading')]] as const
type Tab = typeof TABS[number][0]

const jobLink = (r: {job_id: number; job_number: string}) => <Link to={`/jobs/${r.job_id}`}>{r.job_number}</Link>

function Shipments() {
  const list = usePagedList<ShipmentRow>('/shipments')
  return <>
    {list.error && <div className="error">{list.error}</div>}
    <ListToolbar list={list}>
      <SearchBox list={list} placeholder={t('Search shipment, Job, carrier, customer, port')}/>
      <FilterSelect list={list} name="status" label={t('Status')} options={SHIPMENT_STATUSES} statuses/>
      <DateFilter list={list} name="etd_from" label={t('ETD from')}/>
      <DateFilter list={list} name="etd_to" label={t('to')}/>
    </ListToolbar>
    <div className="table shiptable">
      <div className="tr th">
        <SortHeader list={list} field="shipment_number">{t('Shipment')}</SortHeader>
        <SortHeader list={list} field="job_number">{t('Job')}</SortHeader>
        <span>{t('Route')}</span>
        <SortHeader list={list} field="carrier">{t('Carrier')}</SortHeader>
        <SortHeader list={list} field="etd">{t('ETD')}</SortHeader>
        <SortHeader list={list} field="eta">{t('ETA')}</SortHeader>
        <SortHeader list={list} field="status">{t('Status')}</SortHeader>
      </div>
      <TableStatus loading={list.loading} count={list.rows.length} columns={7} empty={t('No shipments match')}/>
      {list.rows.map(r => <div className="tr" key={r.id}>
        <span><b>{r.shipment_number}</b></span>
        <span>{jobLink(r)}<small className="muted">{r.customer_name}</small></span>
        <span>{r.origin} → {r.destination}</span>
        <span>{r.carrier || '—'}</span>
        <span>{day(r.etd)}</span>
        <span>{day(r.eta)}</span>
        <span><i className="status">{status(r.status)}</i></span>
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
      <SearchBox list={list} placeholder={t('Search container, seal or Job number')}/>
      <FilterSelect list={list} name="status" label={t('Status')} options={CONTAINER_STATUSES} statuses/>
      <FilterSelect list={list} name="container_type" label={t('Type')} options={types.length ? types : ['20GP', '40GP', '40HC']}/>
    </ListToolbar>
    <div className="table conttable">
      <div className="tr th">
        <SortHeader list={list} field="container_number">{t('Container')}</SortHeader>
        <SortHeader list={list} field="job_number">{t('Job')}</SortHeader>
        <span>{t('Seal')}</span>
        <SortHeader list={list} field="container_type">{t('Type')}</SortHeader>
        <SortHeader list={list} field="status">{t('Status')}</SortHeader>
      </div>
      <TableStatus loading={list.loading} count={list.rows.length} columns={5} empty={t('No containers match')}/>
      {list.rows.map(r => <div className="tr" key={r.id}>
        <span><b>{r.container_number}</b></span>
        <span>{jobLink(r)}</span>
        <span>{r.seal_number || '—'}</span>
        <span>{r.container_type}</span>
        <span><i className="status">{status(r.status)}</i></span>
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
      <SearchBox list={list} placeholder={t('Search B/L number, shipper, consignee, notify, Job')}/>
      <FilterSelect list={list} name="bl_type" label={t('Type')} options={['MBL', 'HBL', 'MAWB', 'HAWB']}/>
      <FilterSelect list={list} name="status" label={t('Status')} options={BL_STATUSES} statuses/>
    </ListToolbar>
    <div className="table bltable">
      <div className="tr th">
        <SortHeader list={list} field="bl_number">{t('B/L')}</SortHeader>
        <SortHeader list={list} field="bl_type">{t('Type')}</SortHeader>
        <SortHeader list={list} field="job_number">{t('Job')}</SortHeader>
        <span>{t('Shipper')}</span><span>{t('Consignee')}</span>
        <SortHeader list={list} field="status">{t('Status')}</SortHeader>
      </div>
      <TableStatus loading={list.loading} count={list.rows.length} columns={6} empty={t('No bills of lading match')}/>
      {list.rows.map(r => <div className="tr" key={r.id}>
        <span><b>{r.bl_number}</b></span>
        <span>{r.bl_type}</span>
        <span>{jobLink(r)}</span>
        <span>{r.shipper || '—'}</span>
        <span>{r.consignee || '—'}</span>
        <span><i className="status">{status(r.status)}</i></span>
      </div>)}
    </div>
    <Pager list={list} data={list.data}/>
  </>
}

/** Company-wide operational lists across all Jobs the user may see. */
export default function Operations() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = TABS.some(([key]) => key === params.get('tab')) ? params.get('tab') as Tab : 'shipments'
  return <>
    <div className="pageTitle">
      <div>
        <h2>{t('Operations')}</h2>
        <p>{t('Every shipment, container and bill of lading across your Jobs.')}</p>
      </div>
    </div>
    <div className="jobTabs opTabs" role="tablist">
      {TABS.map(([key, label]) => <button
        key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'active' : ''}
        onClick={() => setParams({tab: key})}
      >{t(label)}</button>)}
    </div>
    {tab === 'shipments' && <Shipments/>}
    {tab === 'containers' && <Containers/>}
    {tab === 'bills' && <Bills/>}
  </>
}
