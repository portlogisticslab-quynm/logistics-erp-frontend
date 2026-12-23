import {FormEvent, useState} from 'react'
import {api} from '../api'
import {useCan} from '../auth'
import {useDialog} from '../dialog'
import {errorMessage, vnd} from '../format'
import {ListToolbar, Pager, SearchBox, SortHeader, TableStatus, usePagedList} from '../list'
import type {Customer} from '../types'
import {t} from '../i18n'

export default function Customers() {
  const list = usePagedList<Customer>('/customers')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const can = useCan()
  const canEdit = can('customer.edit')
  const canLimit = can('ledger.view')
  const dialog = useDialog()

  async function save(fn: () => Promise<unknown>) {
    try {
      await fn()
      setError('')
      await list.reload()
    } catch (err) {
      setError(errorMessage(err, 'Unable to save the customer'))
    }
  }

  async function edit(c: Customer) {
    const fields = [
      {name: 'name', label: t('Customer name'), value: c.name, required: true},
      {name: 'email', label: t('Email'), value: c.email},
      {name: 'phone', label: t('Phone'), value: c.phone},
      {name: 'tax_code', label: t('Tax code'), value: c.tax_code},
      {name: 'legal_name', label: t('Legal name (on e-invoices)'), value: c.legal_name ?? null},
      {name: 'address', label: t('Address'), value: c.address ?? null},
      {name: 'payment_terms', label: t('Payment terms'), value: c.payment_terms},
    ]
    const values = await dialog.form(t('Edit customer {code}', {code: c.code}), fields)
    if (!values) return
    const body: Record<string, string> = {}
    for (const f of fields) if (values[f.name].trim() !== (f.value ?? '')) body[f.name] = values[f.name].trim()
    if (Object.keys(body).length) await save(() => api(`/customers/${c.id}`, {method: 'PATCH', body: JSON.stringify(body)}))
  }

  async function limit(c: Customer) {
    const values = await dialog.form(t('Credit limit of {name}', {name: c.name}), [
      {name: 'credit_limit', label: t('Credit limit in VND (0 = no limit)'), type: 'number', step: '1', min: 0, value: c.credit_limit, required: true},
    ])
    if (values) await save(() => api(`/customers/${c.id}/credit-limit`, {method: 'PUT', body: JSON.stringify({credit_limit: Number(values.credit_limit)})}))
  }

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
        <h2>{t('Customers')}</h2>
        <p>{t('Single Source of Truth for customer master data.')}</p>
      </div>
    </div>

    {(error || list.error) && <div className="error">{error || list.error}</div>}

    {canEdit && <form className="inlineForm" onSubmit={submit}>
      <input placeholder={t('Code')} value={code} onChange={e => setCode(e.target.value)} required/>
      <input placeholder={t('Customer name')} value={name} onChange={e => setName(e.target.value)} required/>
      <input placeholder={t('Email')} value={email} onChange={e => setEmail(e.target.value)}/>
      <button>{t('Add customer')}</button>
    </form>}

    <ListToolbar list={list}>
      <SearchBox list={list} placeholder={t('Search code, name, tax code, email, phone')}/>
    </ListToolbar>
    <div className="table custtable">
      <div className="tr th">
        <SortHeader list={list} field="code">{t('Code')}</SortHeader>
        <SortHeader list={list} field="name">{t('Name')}</SortHeader>
        <span>{t('Email')}</span><span>{t('Tax code')}</span><span>{t('Credit limit')}</span><span>{t('Actions')}</span>
      </div>
      <TableStatus loading={list.loading} count={list.rows.length} columns={6} empty={t('No customers')}/>
      {list.rows.map(r => <div className="tr" key={r.id}>
        <span>{r.code}</span><span>{r.name}</span><span>{r.email || '—'}</span><span>{r.tax_code || '—'}</span>
        <span>{Number(r.credit_limit) > 0 ? vnd(r.credit_limit) : '—'}</span>
        <span className="rowActions">
          {canEdit && <button className="secondary" onClick={() => void edit(r)}>{t('Edit')}</button>}
          {canLimit && <button className="secondary" onClick={() => void limit(r)}>{t('Credit limit')}</button>}
        </span>
      </div>)}
    </div>
    <Pager list={list} data={list.data}/>
    {dialog.element}
  </>
}
