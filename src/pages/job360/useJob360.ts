import {FormEvent, useCallback, useEffect, useState} from 'react'
import {api, downloadViaLink, uploadApi} from '../../api'
import {checkUpload} from '../../uploads'
import {errorMessage, money} from '../../format'
import {type Field, useDialog} from '../../dialog'
import {t} from '../../i18n'
import {SHIPMENT_STATUSES} from '../../statuses'
import type {CostItem, GeneratedDocument, Invoice, Job360Data, Payment, PrintTemplate, PurchaseInvoice, RevenueItem, Shipment} from '../../types'
import {useVatRates, vatOptions} from '../../vat'

export type AddKind = 'shipment' | 'booking' | 'cargo' | 'container' | 'bill' | 'milestone' | 'revenue' | 'cost'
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
    // vat_code left out = the charge code's default VAT code
    case 'revenue': return {path: 'revenue-items', body: {charge_code: x.charge_code, description: optional(x.description), amount: Number(x.amount), currency: x.currency, vat_code: x.vat_code || undefined}}
    case 'cost': return {path: 'cost-items', body: {charge_code: x.charge_code, supplier: optional(x.supplier), description: optional(x.description), amount: Number(x.amount), currency: x.currency, vat_code: x.vat_code || undefined}}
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
  const dialog = useDialog()
  const vatRates = useVatRates()
  const vatField = (x: RevenueItem): Field => ({
    name: 'vat_code', label: t('VAT'), type: 'select', value: x.vat_code ?? '',
    options: [['', t('No VAT code')], ...vatOptions(vatRates)],
  })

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

  const ADDED: Record<AddKind, string> = {
    shipment: t('Shipment saved.'), booking: t('Booking saved.'), cargo: t('Cargo saved.'),
    container: t('Container saved.'), bill: t('B/L saved.'), milestone: t('Milestone saved.'),
    revenue: t('Revenue saved successfully.'), cost: t('Cost saved.'),
  }

  async function add(kind: AddKind, e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const {path, body} = requestFor(kind, Object.fromEntries(new FormData(form).entries()))
    const ok = await run(kind, () => send(path, 'POST', body), ADDED[kind])
    if (ok) form.reset()
  }

  /** Edit a record in one dialog; only changed fields are sent. Numbers are sent as numbers, empty text as null. */
  async function edit<T extends {id: number}>(kind: string, x: T, title: string, fields: Field[]) {
    const values = await dialog.form(title, fields)
    if (!values) return
    const body: Record<string, unknown> = {}
    for (const f of fields) {
      const raw = values[f.name] ?? ''
      const before = (x as Record<string, unknown>)[f.name]
      const text = raw.trim()
      if (f.type === 'number') {
        const value = text === '' ? null : Number(text)
        const old = before === null || before === undefined || before === '' ? null : Number(before)
        if (value !== old) body[f.name] = value
        continue
      }
      const value = text === '' ? null : text
      if ((value ?? '') !== String(before ?? '')) body[f.name] = value
    }
    if (Object.keys(body).length === 0) return
    await run(`edit-${kind}-${x.id}`, () => send(`${kind}/${x.id}`, 'PATCH', body), t('Changes saved.'))
  }

  const editShipment = (s: Shipment) => edit('shipments', s, t('Edit shipment {no}', {no: s.shipment_number}), [
    {name: 'carrier', label: t('Carrier'), value: s.carrier, list: 'carriers'},
    {name: 'etd', label: t('ETD'), type: 'date', value: s.etd},
    {name: 'eta', label: t('ETA'), type: 'date', value: s.eta},
    {name: 'status', label: t('Status'), type: 'select', options: SHIPMENT_STATUSES, statusOptions: true, value: s.status},
  ])

  const editRevenue = (x: RevenueItem) => edit('revenue-items', x, t('Edit revenue {code}', {code: x.charge_code}), [
    {name: 'description', label: t('Description'), value: x.description},
    {name: 'amount', label: t('Amount'), type: 'number', step: '0.01', min: 0, value: x.amount, required: true},
    vatField(x),
  ])

  const editCost = (x: CostItem) => edit('cost-items', x, t('Edit cost {code}', {code: x.charge_code}), [
    {name: 'supplier', label: t('Supplier'), value: x.supplier, list: 'suppliers'},
    {name: 'description', label: t('Description'), value: x.description},
    {name: 'amount', label: t('Amount'), type: 'number', step: '0.01', min: 0, value: x.amount, required: true},
    vatField(x),
  ])

  async function remove(kind: string, x: {id: number}, label: string) {
    const ok = await dialog.confirm(t('Delete {item}?', {item: label}), t('This is intended for incorrect or test data. The deletion is recorded in the Job history.'), {submit: t('Delete'), danger: true})
    if (!ok) return
    await run(`delete-${kind}-${x.id}`, () => send(`${kind}/${x.id}`, 'DELETE'), t('{item} deleted.', {item: label}))
  }

  async function voidItem(kind: string, x: {id: number}, label: string) {
    const ok = await dialog.confirm(t('Void {item}?', {item: label}), t('The record stays in the audit trail but is excluded from totals.'), {submit: t('Void'), danger: true})
    if (!ok) return
    await run(`void-${kind}-${x.id}`, () => send(`${kind}/${x.id}/void`, 'POST'), t('{item} voided.', {item: label}))
  }

  /** Reverse a payment typed by mistake (customer or supplier). It stays listed, struck through. */
  async function reversePayment(inv: {id: number; invoice_number: string}, p: Payment, supplier = false) {
    const values = await dialog.form(t('Reverse payment of {amount} on {no}', {amount: money(p.amount), no: inv.invoice_number}), [
      {name: 'reason', label: t('Reason (at least 3 characters)'), required: true},
    ], t('Reverse payment'))
    if (!values) return
    if (values.reason.trim().length < 3) { setError(t('Enter a reason of at least 3 characters.')); return }
    const path = `${supplier ? 'purchase-invoices' : 'invoices'}/${inv.id}/payments/${p.id}/void`
    await run(`reverse-${p.id}`, () => send(path, 'POST', {reason: values.reason.trim()}), t('Payment reversed.'))
  }

  async function cleanup() {
    const ok = await dialog.confirm(t('Clean exact duplicates'), t('Find exact duplicate revenue and cost rows and void all copies except the first?'), {submit: t('Clean up')})
    if (!ok) return
    try {
      setBusy('cleanup')
      const r = await send('cleanup-duplicates', 'POST') as {revenue_voided: number; cost_voided: number}
      await load()
      notice(t('Cleanup complete: {revenue} duplicate revenue and {cost} duplicate cost rows voided.', {revenue: r.revenue_voided, cost: r.cost_voided}))
    } catch (e) {
      setError(errorMessage(e, 'Cleanup failed'))
    } finally {
      setBusy('')
    }
  }

  /** Invoice or debit note from the revenue lines ticked in the form (name="line"). */
  async function issueInvoice(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    const ids = fd.getAll('line').map(Number)
    if (ids.length === 0) { setError(t('Tick the revenue lines to invoice.')); return }
    const kind = String(fd.get('kind') || 'INVOICE')
    const body = {
      kind, revenue_item_ids: ids, invoice_number: optional(fd.get('invoice_number') ?? ''),
      issue_date: optional(fd.get('issue_date') ?? ''), due_date: optional(fd.get('due_date') ?? ''),
    }
    const ok = await run('invoice', () => send('invoices', 'POST', body), kind === 'DEBIT_NOTE' ? t('Debit note issued.') : t('Invoice issued.'))
    if (ok) form.reset()
  }

  async function creditNote(inv: Invoice) {
    const values = await dialog.form(t('Credit note for {no}', {no: inv.invoice_number}), [
      {name: 'amount', label: t('Amount before VAT ({currency})', {currency: inv.currency}), type: 'number', step: '0.01', min: 0.01, value: '', required: true},
      {name: 'reason', label: t('Reason'), value: '', required: true},
      {name: 'vat_code', label: t('VAT'), type: 'select', value: '', options: [['', t('Same VAT as the invoice')], ...vatOptions(vatRates)]},
      {name: 'issue_date', label: t('Issue date'), type: 'date', value: ''},
      {name: 'credit_note_number', label: t('Credit note no. (empty: automatic)'), value: ''},
    ], t('Issue credit note'))
    if (!values) return
    const amount = Number(values.amount)
    if (!(amount > 0)) { setError(t('Enter an amount greater than 0.')); return }
    const body = {
      amount, reason: values.reason.trim(), vat_code: values.vat_code || undefined,
      issue_date: values.issue_date || undefined, credit_note_number: values.credit_note_number.trim() || undefined,
    }
    await run(`credit-${inv.id}`, () => send(`invoices/${inv.id}/credit-notes`, 'POST', body), t('Credit note issued.'))
  }

  /** Payment: what came into the bank, in any currency. The settled amount is worked out by the API unless typed. */
  async function pay(inv: Invoice | PurchaseInvoice, currencies: string[], supplier = false) {
    const due = Number(inv.outstanding ?? Number(inv.amount) - Number(inv.paid))
    const title = supplier ? t('Pay {supplier} invoice {no}', {supplier: (inv as PurchaseInvoice).supplier_name, no: inv.invoice_number}) : t('Record payment for {no}', {no: inv.invoice_number})
    const values = await dialog.form(title, [
      {name: 'paid_amount', label: supplier ? t('Amount paid, owed {due} {currency}', {due: money(due), currency: inv.currency}) : t('Amount received, outstanding {due} {currency}', {due: money(due), currency: inv.currency}), type: 'number', step: '0.01', min: 0.01, value: due, required: true},
      {name: 'paid_currency', label: supplier ? t('Currency paid') : t('Currency received'), type: 'select', value: inv.currency, options: currencies.includes(inv.currency) ? currencies : [inv.currency, ...currencies]},
      {name: 'paid_rate', label: inv.currency === 'VND'
        ? t('Bank rate: VND per 1 unit of the currency received (empty: rate of the day)')
        : t('Bank rate: VND per 1 {currency} (empty: rate of the day)', {currency: inv.currency}), type: 'number', step: '0.000001', min: 0, value: ''},
      {name: 'amount', label: t('Amount settled in {currency} (empty: converted)', {currency: inv.currency}), type: 'number', step: '0.01', min: 0, value: ''},
      {name: 'paid_on', label: t('Payment date'), type: 'date', value: ''},
      {name: 'reference', label: t('Reference (bank transfer no., receipt...)'), value: ''},
    ], supplier ? t('Record supplier payment') : t('Record payment'))
    if (!values) return
    const paid = Number(values.paid_amount)
    if (!(paid > 0)) { setError(t('Enter an amount greater than 0.')); return }
    const num = (v: string) => (v.trim() === '' ? undefined : Number(v))
    const body = {
      paid_amount: paid, paid_currency: values.paid_currency, paid_rate: num(values.paid_rate), amount: num(values.amount),
      paid_on: values.paid_on || undefined, reference: values.reference.trim() || null,
    }
    const path = supplier ? `purchase-invoices/${inv.id}/payments` : `invoices/${inv.id}/payments`
    await run(`payment-${supplier ? 'p' : ''}${inv.id}`, () => send(path, 'POST', body), t('Payment recorded.'))
  }

  /** A supplier's invoice from the cost lines ticked in the form (name="cost"). */
  async function recordPurchase(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    const ids = fd.getAll('cost').map(Number)
    if (ids.length === 0) { setError(t('Tick the cost lines on this supplier invoice.')); return }
    const supplierId = Number(fd.get('supplier_id') || 0)
    if (!supplierId) { setError(t('Choose the supplier.')); return }
    const body = {
      supplier_id: supplierId, invoice_number: String(fd.get('invoice_number') || '').trim(), cost_item_ids: ids,
      issue_date: optional(fd.get('issue_date') ?? '') ?? undefined, due_date: optional(fd.get('due_date') ?? ''),
    }
    const ok = await run('purchase', () => send('purchase-invoices', 'POST', body), t('Supplier invoice recorded.'))
    if (ok) form.reset()
  }

  async function uploadDoc(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const fd = new FormData(form)
    const file = (form.elements.namedItem('file') as HTMLInputElement | null)?.files?.[0]
    if (!file?.name) { setError(t('Select a file first.')); return }
    fd.set('file', file)
    const problem = checkUpload(file)
    if (problem) { setError(problem); return }
    const ok = await run('document', () => uploadApi(`${base}/documents/upload`, fd), t('Document uploaded successfully.'))
    if (ok) form.reset()
  }

  /** Print a document from the Job's data: the PDF is kept in Documents and downloaded right away. */
  async function generate(template: PrintTemplate, refId?: number | null) {
    let made: GeneratedDocument | null = null
    const ok = await run('generate', async () => {
      made = await api<GeneratedDocument>(`${base}/documents/generate`, {method: 'POST', body: JSON.stringify({template, ref_id: refId ?? null})})
    }, t('PDF created and saved in Documents.'))
    if (ok && made) await download((made as GeneratedDocument).id)
  }

  /** Close the Job (its checklist must pass) or reopen it with a reason. Returns true when it worked. */
  async function closeJob() {
    const ok = await dialog.confirm(t('Close this Job?'), t('Charges, invoices and operations can no longer be changed. Payments and documents can still be added. A manager can reopen it.'), {submit: t('Close Job')})
    return ok ? run('closing', () => send('close', 'POST'), t('Job closed.')) : false
  }

  async function reopenJob() {
    const values = await dialog.form(t('Reopen this Job?'), [
      {name: 'reason', label: t('Reason (kept in the Job history)'), type: 'textarea', required: true},
    ], t('Reopen Job'))
    const reason = values?.reason.trim() ?? ''
    if (values && reason.length < 3) { setError(t('Write the reason (at least 3 characters).')); return false }
    return values ? run('closing', () => send('reopen', 'POST', {reason}), t('Job reopened.')) : false
  }

  async function download(docId: number) {
    try {
      setError('')
      await downloadViaLink(`${base}/documents/${docId}/download-link`)
    } catch (e) {
      setError(errorMessage(e, 'Unable to download the file'))
    }
  }

  return {d, vatRates, busy, loading, message, error, add, edit, editShipment, editRevenue, editCost, remove, voidItem, cleanup, pay, reversePayment, issueInvoice, creditNote, recordPurchase, uploadDoc, download, generate, closeJob, reopenJob, reload: load, dialog: dialog.element}
}

export type Job360Ctx = ReturnType<typeof useJob360> & {d: Job360Data}
