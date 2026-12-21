import {FormEvent, useCallback, useEffect, useState} from 'react'
import {api, downloadViaLink, uploadApi} from '../../api'
import {checkUpload} from '../../uploads'
import {errorMessage} from '../../format'
import type {CostItem, Invoice, Job360Data, RevenueItem, Shipment} from '../../types'

export type AddKind = 'shipment' | 'booking' | 'cargo' | 'container' | 'bill' | 'milestone' | 'revenue' | 'cost' | 'invoice'
type Fields = Record<string, FormDataEntryValue>

const optional = (v: FormDataEntryValue | undefined) => (v === '' || v === undefined ? null : v)

/** Maps a submitted form to the API path and JSON body for each kind of Job record. */
function requestFor(kind: AddKind, x: Fields): {path: string; body: Record<string, unknown>} {
  switch (kind) {
    case 'shipment': return {path: 'shipments', body: {shipment_number: x.shipment_number, carrier: optional(x.carrier), etd: optional(x.etd), eta: optional(x.eta)}}
    case 'booking': return {path: 'bookings', body: {booking_number: x.booking_number, carrier: optional(x.carrier), cutoff_date: optional(x.cutoff_date)}}
    case 'cargo': return {path: 'cargos', body: {commodity: x.commodity, description: optional(x.description), packages: Number(x.packages || 0), package_type: optional(x.package_type), gross_weight: Number(x.gross_weight || 0), volume: Number(x.volume || 0), dangerous_goods: x.dangerous_goods === 'on'}}
    case 'container': return {path: 'containers', body: {container_number: x.container_number, seal_number: optional(x.seal_number), container_type: x.container_type || '40HC'}}
    case 'bill': return {path: 'bills', body: {bl_type: x.bl_type, bl_number: x.bl_number, shipper: optional(x.shipper), consignee: optional(x.consignee)}}
    case 'milestone': return {path: 'milestones', body: {event_code: x.event_code, location: optional(x.location), planned_at: optional(x.planned_at), actual_at: optional(x.actual_at), status: x.status || 'PLANNED', notes: optional(x.notes)}}
    case 'revenue': return {path: 'revenue-items', body: {charge_code: x.charge_code, description: optional(x.description), amount: Number(x.amount), currency: x.currency}}
    case 'cost': return {path: 'cost-items', body: {charge_code: x.charge_code, supplier: optional(x.supplier), description: optional(x.description), amount: Number(x.amount), currency: x.currency}}
    case 'invoice': return {path: 'invoices', body: {invoice_number: optional(x.invoice_number), amount: Number(x.amount), currency: x.currency, due_date: optional(x.due_date)}}
  }
}

/** All state and actions of the Job 360 page. Tabs receive the returned object. */
export function useJob360(id: string | undefined) {
  const [d, setD] = useState<Job360Data | null>(null)
  const [busy, setBusy] = useState('')
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const base = `/jobs/${id}`

  const load = useCallback(async () => {
    try {
      setLoading(true)
      setError('')
      setD(await api<Job360Data>(`${base}/360`))
    } catch (e) {
      setError(errorMessage(e, 'Unable to load Job 360'))
    } finally {
      setLoading(false)
    }
  }, [base])
  useEffect(() => { void load() }, [load])

  function notice(msg: string) {
    setMessage(msg)
    setError('')
    window.setTimeout(() => setMessage(''), 3500)
  }

  async function run(key: string, fn: () => Promise<unknown>, success: string) {
    try {
      setBusy(key)
      setError('')
      setMessage('')
      await fn()
      await load()
      notice(success)
      return true
    } catch (e) {
      setError(errorMessage(e, 'Operation failed'))
      return false
    } finally {
      setBusy('')
    }
  }

  const send = (path: string, method: string, body?: unknown) =>
    api(`${base}/${path}`, {method, body: body === undefined ? undefined : JSON.stringify(body)})

  async function add(kind: AddKind, e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const {path, body} = requestFor(kind, Object.fromEntries(new FormData(form).entries()))
    const ok = await run(kind, () => send(path, 'POST', body), `${kind[0].toUpperCase() + kind.slice(1)} saved successfully.`)
    if (ok) form.reset()
  }

  async function editShipment(s: Shipment) {
    const carrier = prompt('Carrier', s.carrier || ''); if (carrier === null) return
    const status = prompt('Status', s.status || 'BOOKED'); if (status === null) return
    await run(`edit-shipment-${s.id}`, () => send(`shipments/${s.id}`, 'PATCH', {carrier, status}), 'Shipment updated.')
  }

  async function editRevenue(x: RevenueItem) {
    const description = prompt('Description', x.description || ''); if (description === null) return
    const amount = prompt('Amount', String(x.amount)); if (amount === null) return
    await run(`edit-rev-${x.id}`, () => send(`revenue-items/${x.id}`, 'PATCH', {description, amount: Number(amount)}), 'Revenue updated.')
  }

  async function editCost(x: CostItem) {
    const supplier = prompt('Supplier', x.supplier || ''); if (supplier === null) return
    const amount = prompt('Amount', String(x.amount)); if (amount === null) return
    await run(`edit-cost-${x.id}`, () => send(`cost-items/${x.id}`, 'PATCH', {supplier, amount: Number(amount)}), 'Cost updated.')
  }

  async function editSimple<T extends {id: number}>(kind: string, x: T, fields: Partial<Record<keyof T & string, string>>) {
    const body: Record<string, string> = {}
    for (const [key, label] of Object.entries(fields) as [keyof T & string, string][]) {
      const value = prompt(label, String(x[key] ?? '')); if (value === null) return
      body[key] = value
    }
    await run(`edit-${kind}-${x.id}`, () => send(`${kind}/${x.id}`, 'PATCH', body), 'Record updated.')
  }

  async function remove(kind: string, x: {id: number}, label: string) {
    if (!confirm(`Delete ${label}? This is intended for incorrect/test data.`)) return
    await run(`delete-${kind}-${x.id}`, () => send(`${kind}/${x.id}`, 'DELETE'), `${label} deleted.`)
  }

  async function voidItem(kind: string, x: {id: number}, label: string) {
    if (!confirm(`Void ${label}? The record will remain in the audit trail but be excluded from totals.`)) return
    await run(`void-${kind}-${x.id}`, () => send(`${kind}/${x.id}/void`, 'POST'), `${label} voided.`)
  }

  async function cleanup() {
    if (!confirm('Find exact duplicate Revenue/Cost rows and VOID all copies except the first?')) return
    try {
      setBusy('cleanup')
      const r = await send('cleanup-duplicates', 'POST') as {revenue_voided: number; cost_voided: number}
      await load()
      notice(`Cleanup complete: ${r.revenue_voided} duplicate revenue and ${r.cost_voided} duplicate cost rows voided.`)
    } catch (e) {
      setError(errorMessage(e, 'Cleanup failed'))
    } finally {
      setBusy('')
    }
  }

  async function pay(inv: Invoice) {
    const due = Number(inv.amount) - Number(inv.paid)
    const amount = prompt('Payment amount', String(due)); if (!amount) return
    await run(`payment-${inv.id}`, () => send(`invoices/${inv.id}/payments`, 'POST', {amount: Number(amount), reference: 'Manual receipt'}), 'Payment recorded.')
  }

  async function uploadDoc(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    const file = (form.elements.namedItem('file') as HTMLInputElement | null)?.files?.[0]
    if (!file?.name) { setError('Select a file first.'); return }
    fd.set('file', file)
    const problem = checkUpload(file)
    if (problem) { setError(problem); return }
    const ok = await run('document', () => uploadApi(`${base}/documents/upload`, fd), 'Document uploaded successfully.')
    if (ok) form.reset()
  }

  async function download(docId: number) {
    try {
      setError('')
      await downloadViaLink(`${base}/documents/${docId}/download-link`)
    } catch (e) {
      setError(errorMessage(e, 'Unable to download the file'))
    }
  }

  return {d, busy, loading, message, error, add, editShipment, editRevenue, editCost, editSimple, remove, voidItem, cleanup, pay, uploadDoc, download}
}

export type Job360Ctx = ReturnType<typeof useJob360> & {d: Job360Data}
