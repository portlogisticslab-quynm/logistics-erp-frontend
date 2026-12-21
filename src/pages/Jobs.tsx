import {Link} from 'react-router-dom'
import {money} from '../format'
import {DateFilter, FilterSelect, ListToolbar, Pager, SearchBox, SortHeader, TableStatus, usePagedList} from '../list'
import type {JobRow} from '../types'

export const MODES = ['SEA', 'AIR', 'ROAD', 'RAIL', 'MULTIMODAL'] as const
export const DIRECTIONS = [['EXP', 'Export'], ['IMP', 'Import'], ['DOM', 'Domestic']] as const
// Financial status is set by charges, invoices and payments (backend app/routers/jobs).
const FINANCIAL = ['NOT_COSTED', 'COSTED', 'INVOICED', 'PARTIALLY_PAID', 'PAID']

export default function Jobs() {
  const list = usePagedList<JobRow>('/jobs')

  return <>
    <div className="pageTitle">
      <div>
        <h2>Jobs</h2>
        <p>Central business object of the ERP.</p>
      </div>
    </div>
    {list.error && <div className="error">{list.error}</div>}
    <ListToolbar list={list}>
      <SearchBox list={list} placeholder="Search Job, customer, port, container or B/L number"/>
      <FilterSelect list={list} name="financial_status" label="Financial" options={FINANCIAL}/>
      <FilterSelect list={list} name="mode" label="Mode" options={MODES}/>
      <FilterSelect list={list} name="direction" label="Direction" options={DIRECTIONS}/>
      <DateFilter list={list} name="date_from" label="Created from"/>
      <DateFilter list={list} name="date_to" label="to"/>
    </ListToolbar>
    <div className="table jobtable">
      <div className="tr th">
        <SortHeader list={list} field="job_number">Job</SortHeader>
        <SortHeader list={list} field="customer">Customer</SortHeader>
        <span>Route</span><span>Mode</span><span>Expected GP</span>
        <span>Financial</span>
        <span></span>
      </div>
      <TableStatus loading={list.loading} count={list.rows.length} columns={7} empty="No Jobs match"/>
      {list.rows.map(r => <div className="tr" key={r.id}>
        <span><b>{r.job_number}</b></span>
        <span>{r.customer_name || '—'}</span>
        <span>{r.origin} → {r.destination}</span>
        <span>{r.mode}{r.direction ? ` · ${r.direction}` : ''}</span>
        <span>{money(Number(r.expected_revenue) - Number(r.expected_cost))} {r.currency}</span>
        <span><i className="status">{r.financial_status}</i></span>
        <span><Link className="buttonLink" to={`/jobs/${r.id}`}>Job 360</Link></span>
      </div>)}
    </div>
    <Pager list={list} data={list.data}/>
  </>
}
