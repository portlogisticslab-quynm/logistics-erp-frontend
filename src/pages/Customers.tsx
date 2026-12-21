import {FormEvent, useState} from 'react'
import {api} from '../api'
import {useCan} from '../auth'
import {errorMessage} from '../format'
import {ListToolbar, Pager, SearchBox, SortHeader, TableStatus, usePagedList} from '../list'
import type {Customer} from '../types'

export default function Customers() {
  const list = usePagedList<Customer>('/customers')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const canEdit = useCan()('customer.edit')

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await api('/customers', {method: 'POST', body: JSON.stringify({code, name, email: email || null})})
      setCode('')
      setName('')
      setEmail('')
      setError('')
      await list.reload()
    } catch (err) {
      setError(errorMessage(err, 'Unable to create customer'))
    }
  }

  return <>
    <div className="pageTitle">
      <div>
        <h2>Customers</h2>
        <p>Single Source of Truth for customer master data.</p>
      </div>
    </div>

    {(error || list.error) && <div className="error">{error || list.error}</div>}

    {canEdit && <form className="inlineForm" onSubmit={submit}>
      <input placeholder="Code" value={code} onChange={e => setCode(e.target.value)} required/>
      <input placeholder="Customer name" value={name} onChange={e => setName(e.target.value)} required/>
      <input placeholder="Email" value={email} onChange={e => setEmail(e.target.value)}/>
      <button>Add customer</button>
    </form>}

    <ListToolbar list={list}>
      <SearchBox list={list} placeholder="Search code, name, tax code, email, phone"/>
    </ListToolbar>
    <div className="table custtable">
      <div className="tr th">
        <SortHeader list={list} field="code">Code</SortHeader>
        <SortHeader list={list} field="name">Name</SortHeader>
        <span>Email</span><span>Tax code</span>
      </div>
      <TableStatus loading={list.loading} count={list.rows.length} columns={4} empty="No customers"/>
      {list.rows.map(r => <div className="tr" key={r.id}>
        <span>{r.code}</span><span>{r.name}</span><span>{r.email || '—'}</span><span>{r.tax_code || '—'}</span>
      </div>)}
    </div>
    <Pager list={list} data={list.data}/>
  </>
}
