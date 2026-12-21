import {useEffect, useState} from 'react'
import {Link} from 'react-router-dom'
import {api} from '../api'
import {errorMessage} from '../format'
import type {Job} from '../types'

export default function Jobs() {
  const [rows, setRows] = useState<Job[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    api<Job[]>('/jobs').then(setRows).catch(e => setError(errorMessage(e, 'Unable to load jobs')))
  }, [])

  return <>
    <div className="pageTitle">
      <div>
        <h2>Jobs</h2>
        <p>Central business object of the ERP.</p>
      </div>
    </div>
    {error && <div className="error">{error}</div>}
    <div className="table jobtable">
      <div className="tr th"><span>Job</span><span>Route</span><span>Mode</span><span>Expected GP</span><span>Operational</span><span></span></div>
      {rows.map(r => <div className="tr" key={r.id}>
        <span><b>{r.job_number}</b></span>
        <span>{r.origin} → {r.destination}</span>
        <span>{r.mode}</span>
        <span>${(Number(r.expected_revenue) - Number(r.expected_cost)).toLocaleString()}</span>
        <span><i className="status">{r.operational_status}</i></span>
        <span><Link className="buttonLink" to={`/jobs/${r.id}`}>Job 360</Link></span>
      </div>)}
    </div>
  </>
}
