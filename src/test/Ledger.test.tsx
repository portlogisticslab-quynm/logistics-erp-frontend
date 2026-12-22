import {cleanup, render, screen, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter, Route, Routes} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import App from '../App'
import Job360 from '../pages/job360/Job360'
import {SessionContext} from '../auth'
import {refreshMasterData} from '../masterData'
import type {Ageing, Job360Data} from '../types'
import {admin, job360, jsonResponse, makeUser, masterItems, page} from './fixtures'

const ageing: Ageing = {
  as_of: '2026-12-22', base_currency: 'VND', missing_rates: 0,
  totals: {not_due: '0', d0_30: '1500000', d31_60: '0', d61_90: '0', over_90: '3000000', total: '4500000'},
  rows: [{
    id: 1, code: 'C001', name: 'OSE Demo Logistics', credit_limit: '5000000',
    not_due: '0', d0_30: '1500000', d31_60: '0', d61_90: '0', over_90: '3000000', total: '4500000',
    invoices: [
      {id: 7, job_id: 1, job_number: 'JOB-1', invoice_number: 'INV-7', kind: 'INVOICE', issue_date: '2026-08-01', due_date: '2026-08-31', currency: 'VND', outstanding: '3000000', days_overdue: 113, bucket: 'over_90', outstanding_vnd: '3000000'},
    ],
  }],
}

describe('receivables and payables page', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let me = admin
  const calls = (method: string) => fetchMock.mock.calls.filter(([, init]) => init?.method === method)

  beforeEach(() => {
    localStorage.setItem('token', 't0k3n')
    fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/auth/me')) return jsonResponse(me)
      if (url.includes('/ledger/receivables')) return jsonResponse(ageing)
      if (url.includes('/ledger/payables')) return jsonResponse({...ageing, rows: [], totals: {...ageing.totals, total: '0'}})
      if (url.includes('/credit-limit')) return jsonResponse({})
      if (url.includes('/customers')) return jsonResponse(page([{id: 1, code: 'C001', name: 'OSE Demo Logistics', email: null, phone: null, tax_code: null, payment_terms: null, credit_limit: '0', created_at: ''}]))
      return jsonResponse([])
    })
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
    me = admin
  })

  it('shows ageing per customer, the open invoices and changes the credit limit', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter initialEntries={['/ledger']}><App/></MemoryRouter>)
    const row = (await screen.findByText(/C001 · OSE Demo Logistics/)).closest('.tr') as HTMLElement
    expect(within(row).getByText('3,000,000 VND')).toBeTruthy()
    expect(within(row).getByText('limit 5,000,000 VND')).toBeTruthy()
    await user.click(row)
    expect(screen.getByText('JOB-1').getAttribute('href')).toBe('/jobs/1')
    expect(screen.getByText(/113 days overdue/)).toBeTruthy()

    await user.click(within(row).getByRole('button', {name: 'Change'}))
    const dialog = screen.getByRole('dialog', {name: 'Credit limit of OSE Demo Logistics'})
    const input = within(dialog).getByRole('spinbutton')
    await user.clear(input)
    await user.type(input, '8000000')
    await user.click(within(dialog).getByRole('button', {name: 'Save'}))
    const [[url, init]] = calls('PUT')
    expect(url).toMatch(/\/customers\/1\/credit-limit$/)
    expect(JSON.parse(init.body as string)).toEqual({credit_limit: 8000000})

    await user.click(screen.getByRole('button', {name: 'Payables'}))
    expect(await screen.findByText('Nothing is owed to suppliers.')).toBeTruthy()
  })

  it('is hidden from users without the ledger permission', async () => {
    me = makeUser('sales', ['dashboard.view', 'customer.view', 'customer.edit', 'job.view'])
    render(<MemoryRouter initialEntries={['/customers']}><App/></MemoryRouter>)
    await screen.findByText('OSE Demo Logistics')
    expect(screen.queryByRole('link', {name: /Receivables & payables/})).toBeNull()
    expect(screen.getByRole('button', {name: 'Edit'})).toBeTruthy()
    expect(screen.queryByRole('button', {name: 'Credit limit'})).toBeNull()
  })
})

const withSuppliers = [...masterItems, {id: 11, kind: 'supplier' as const, code: 'MSK', name: 'Maersk Line', category: null, country: null, is_active: true}]
const data: Job360Data = {
  ...job360,
  cost_items: [
    {...job360.cost_items[0], supplier_id: 10, purchase_invoice_id: 4, fx_locked: true},
    {id: 2, charge_code: 'THC', supplier: 'Someone typed', supplier_id: null, description: null, amount: '300000', currency: 'VND', status: 'ACTIVE', fx_date: '2026-12-01', fx_rate: '1', amount_vnd: '300000', fx_locked: false, purchase_invoice_id: null},
  ],
  purchase_invoices: [{
    id: 4, job_id: 1, supplier_id: 10, supplier_name: 'Tan Cang', invoice_number: 'TC-9', issue_date: '2026-12-02', due_date: null,
    amount: '4000.00', vat_amount: '0', total: '4000.00', currency: 'USD', fx_date: '2026-12-02', fx_rate: '25000', amount_vnd: '100000000',
    vat_amount_vnd: '0', total_vnd: '100000000', status: 'PARTIALLY_PAID', line_ids: [1], paid: '1000.00', outstanding: '3000.00', payments: [],
  }],
  credit: {customer_id: 1, credit_limit: '50000000', outstanding_ar: '75000000', uninvoiced: '0', new_job: '0', exposure: '75000000', available: '-25000000', over_limit: true},
  financials: {...job360.financials, supplier_invoiced: '100000000', outstanding_ap: '75000000', cost_lines_without_invoice: 1},
}

describe('supplier invoices in Job 360', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  const posts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')

  beforeEach(() => {
    refreshMasterData()
    localStorage.setItem('token', 't0k3n')
    fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/jobs/1/360')) return jsonResponse(data)
      if (url.endsWith('/master-data')) return jsonResponse(withSuppliers)
      if (url.endsWith('/vat-rates')) return jsonResponse([])
      return jsonResponse({ok: true})
    })
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  async function openFinance() {
    const user = userEvent.setup()
    render(
      <SessionContext.Provider value={{user: admin, setUser: () => {}}}>
        <MemoryRouter initialEntries={['/jobs/1']}><Routes><Route path="/jobs/:id" element={<Job360/>}/></Routes></MemoryRouter>
      </SessionContext.Provider>,
    )
    await screen.findByText('Job information')
    expect(screen.getByText(/OSE Demo Logistics is over its credit limit/)).toBeTruthy()
    await user.click(screen.getByRole('button', {name: 'Finance'}))
    return user
  }

  it('records a supplier invoice from the ticked cost lines', async () => {
    const user = await openFinance()
    expect(screen.getByText(/on Tan Cang TC-9/)).toBeTruthy()
    expect(screen.getByText(/not in the supplier list/)).toBeTruthy()
    const choice = screen.getByRole('group', {name: 'Cost lines without a supplier invoice'})
    expect(within(choice).getAllByRole('checkbox')).toHaveLength(1)
    await user.click(within(choice).getByRole('checkbox'))
    await user.selectOptions(screen.getByRole('combobox', {name: 'Supplier of the invoice'}), '11')
    await user.type(screen.getByRole('textbox', {name: 'Supplier invoice no.'}), 'M-77')
    await user.click(screen.getByRole('button', {name: 'Record'}))
    const [[url, init]] = posts()
    expect(url).toMatch(/\/jobs\/1\/purchase-invoices$/)
    expect(JSON.parse(init.body as string)).toEqual({supplier_id: 11, invoice_number: 'M-77', cost_item_ids: [2], due_date: null})
  })

  it('pays a supplier invoice', async () => {
    const user = await openFinance()
    expect(screen.getByText('owed 3,000')).toBeTruthy()
    await user.click(screen.getByRole('button', {name: 'Pay'}))
    const dialog = screen.getByRole('dialog', {name: 'Pay Tan Cang invoice TC-9'})
    expect((within(dialog).getByLabelText(/Amount paid/) as HTMLInputElement).value).toBe('3000')
    await user.click(within(dialog).getByRole('button', {name: 'Record supplier payment'}))
    const [[url, init]] = posts()
    expect(url).toMatch(/\/purchase-invoices\/4\/payments$/)
    expect(JSON.parse(init.body as string)).toEqual({paid_amount: 3000, paid_currency: 'USD', reference: null})
  })
})
