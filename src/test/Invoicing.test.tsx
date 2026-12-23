import {cleanup, render, screen, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter, Route, Routes} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import Job360 from '../pages/job360/Job360'
import {SessionContext} from '../auth'
import {refreshMasterData} from '../masterData'
import type {Job360Data} from '../types'
import {admin, job360, jsonResponse, masterItems} from './fixtures'

const data: Job360Data = {
  ...job360,
  revenue_items: [
    {...job360.revenue_items[0], invoice_id: 1, fx_locked: true},
    {id: 3, charge_code: 'DOC', description: 'Docs', amount: '50.00', currency: 'USD', status: 'ACTIVE', fx_date: '2026-12-01', fx_rate: '25000.000000', amount_vnd: '1250000', fx_locked: false, invoice_id: null},
    job360.revenue_items[1],
  ],
  invoices: [
    {...job360.invoices[0], kind: 'INVOICE', issue_date: '2026-12-01', vat_amount: '0', total: '5000.00', credited: '500.00', outstanding: '2500.00', line_ids: [1],
      payments: [
        {id: 1, amount: '2000.00', paid_currency: 'VND', paid_amount: '51000000', paid_rate: '25500', paid_vnd: '51000000', fx_diff_vnd: '1000000', reference: 'VCB 9', paid_at: '2026-12-05T05:00:00Z'},
        {id: 4, amount: '300.00', paid_currency: 'USD', paid_amount: '300.00', paid_rate: null, paid_vnd: '7500000', fx_diff_vnd: '0', reference: null, paid_at: '2026-12-06T05:00:00Z', voided_at: '2026-12-07T05:00:00Z', void_reason: 'Typed twice'},
      ]},
    {id: 2, invoice_number: 'CN-2026-000001', kind: 'CREDIT_NOTE', credit_of_id: 1, reason: 'Discount', amount: '500.00', vat_amount: '0', total: '500.00', currency: 'USD', status: 'ISSUED', due_date: null, paid: '0', fx_date: '2026-12-01', fx_rate: '25000.000000', amount_vnd: '12500000', payments: []},
  ],
  financials: {...job360.financials, credited: '12500000', fx_difference: '1000000', uninvoiced_lines: 1, uninvoiced_revenue: '1250000', revenue_lines: '137500000', credited_revenue: '12500000'},
}

function renderJob() {
  return render(
    <SessionContext.Provider value={{user: admin, setUser: () => {}}}>
      <MemoryRouter initialEntries={['/jobs/1']}>
        <Routes><Route path="/jobs/:id" element={<Job360/>}/></Routes>
      </MemoryRouter>
    </SessionContext.Provider>,
  )
}

describe('invoices from revenue lines', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  const posts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')

  beforeEach(() => {
    refreshMasterData()
    localStorage.setItem('token', 't0k3n')
    fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/jobs/1/360')) return jsonResponse(data)
      if (url.endsWith('/master-data')) return jsonResponse(masterItems)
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
    renderJob()
    await screen.findByText('Job information')
    await user.click(screen.getByRole('button', {name: 'Finance'}))
    return user
  }

  it('offers only the lines not yet invoiced and sends the ticked ones', async () => {
    const user = await openFinance()
    const choice = screen.getByRole('group', {name: 'Revenue lines not yet invoiced'})
    const boxes = within(choice).getAllByRole('checkbox')
    expect(boxes).toHaveLength(1)  // OFR is billed, THC is void
    expect(within(choice).getByText(/DOC: 50 USD/)).toBeTruthy()
    expect(screen.getByText(/on INV-001/)).toBeTruthy()

    await user.click(screen.getByRole('button', {name: 'Issue'}))
    expect(posts()).toHaveLength(0)
    expect(screen.getByText('Tick the revenue lines to invoice.')).toBeTruthy()

    await user.click(boxes[0])
    await user.selectOptions(screen.getByLabelText('Document type'), 'DEBIT_NOTE')
    await user.click(screen.getByRole('button', {name: 'Issue'}))
    const [[url, init]] = posts()
    expect(url).toMatch(/\/jobs\/1\/invoices$/)
    expect(JSON.parse(init.body as string)).toEqual({kind: 'DEBIT_NOTE', revenue_item_ids: [3], invoice_number: null, issue_date: null, due_date: null})
  })

  it('shows credit notes, payments in another currency and the exchange difference', async () => {
    await openFinance()
    expect(screen.getByText(/reduces INV-001: Discount/)).toBeTruthy()
    expect(screen.getByText(/credited 500/)).toBeTruthy()
    expect(screen.getByText(/outstanding 2,500/)).toBeTruthy()
    expect(screen.getByText(/51,000,000 VND → 2,000 USD · exchange difference \+1,000,000 VND · VCB 9/)).toBeTruthy()
    expect(screen.getByText('Exchange difference')).toBeTruthy()
    expect(screen.getByText('1 line(s)')).toBeTruthy()
    // a credit note takes no payment and no credit note of its own
    expect(screen.getAllByRole('button', {name: 'Record payment'})).toHaveLength(1)
    expect(screen.getAllByRole('button', {name: 'Credit note'})).toHaveLength(1)
  })

  it('issues a credit note with amount and reason', async () => {
    const user = await openFinance()
    await user.click(screen.getByRole('button', {name: 'Credit note'}))
    const dialog = screen.getByRole('dialog', {name: 'Credit note for INV-001'})
    await user.type(within(dialog).getByLabelText(/Amount before VAT/), '100')
    await user.type(within(dialog).getByLabelText('Reason'), 'Late delivery')
    await user.click(within(dialog).getByRole('button', {name: 'Issue credit note'}))
    const [[url, init]] = posts()
    expect(url).toMatch(/\/invoices\/1\/credit-notes$/)
    expect(JSON.parse(init.body as string)).toEqual({amount: 100, reason: 'Late delivery'})
  })

  it('records a VND payment of a USD invoice at the bank rate', async () => {
    const user = await openFinance()
    await user.click(screen.getByRole('button', {name: 'Record payment'}))
    const dialog = screen.getByRole('dialog', {name: 'Record payment for INV-001'})
    const received = within(dialog).getByLabelText(/Amount received/) as HTMLInputElement
    expect(received.value).toBe('2500')
    await user.clear(received)
    await user.type(received, '64000000')
    await user.selectOptions(within(dialog).getByLabelText('Currency received'), 'VND')
    await user.type(within(dialog).getByLabelText(/Bank rate/), '25600')
    await user.click(within(dialog).getByRole('button', {name: 'Record payment'}))
    const [[, init]] = posts()
    expect(JSON.parse(init.body as string)).toEqual({paid_amount: 64000000, paid_currency: 'VND', paid_rate: 25600, reference: null})
  })

  it('reverses a payment with a reason and shows reversed payments struck through', async () => {
    const user = await openFinance()
    expect(screen.getByText(/reversed: Typed twice/)).toBeTruthy()
    expect(screen.getByText(/less credit notes 12,500,000/)).toBeTruthy()
    const reverse = screen.getAllByRole('button', {name: 'Reverse'})
    expect(reverse).toHaveLength(1) // not offered again on the reversed one
    await user.click(reverse[0])
    const dialog = screen.getByRole('dialog', {name: 'Reverse payment of 2,000 on INV-001'})
    await user.type(within(dialog).getByLabelText(/Reason/), 'Wrong invoice')
    await user.click(within(dialog).getByRole('button', {name: 'Reverse payment'}))
    const [[url, init]] = posts()
    expect(url).toMatch(/\/invoices\/1\/payments\/1\/void$/)
    expect(JSON.parse(init.body as string)).toEqual({reason: 'Wrong invoice'})
  })
})
