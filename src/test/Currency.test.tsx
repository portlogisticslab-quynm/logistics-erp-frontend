import {cleanup, render, screen, waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import App from '../App'
import {refreshMasterData} from '../masterData'
import {admin, job360, jsonResponse, masterItems, page, viewer} from './fixtures'

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App/></MemoryRouter>)
const rates = [
  {id: 2, rate_date: '2026-12-22', currency: 'USD', rate: '25480.000000', source: 'VCB', updated_at: '2026-12-22T01:45:00Z'},
  {id: 1, rate_date: '2026-12-19', currency: 'USD', rate: '25400.000000', source: 'MANUAL', updated_at: '2026-12-19T03:00:00Z'},
]
const summary = {
  customers: 2, jobs: 1, shipments: 1, invoices: 1, actual_revenue: '127500000', actual_cost: '100000000',
  gross_profit: '27500000', invoiced: '125000000', payments_received: '50000000', outstanding_receivables: '75000000',
  base_currency: 'VND', missing_rates: 0,
}

describe('multi-currency', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let me = admin
  let dash = summary
  let job = job360

  beforeEach(() => {
    refreshMasterData()
    localStorage.setItem('token', 't0k3n')
    fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/me')) return jsonResponse(me)
      if (url.endsWith('/master-data')) return jsonResponse(masterItems)
      if (url.endsWith('/dashboard/summary')) return jsonResponse(dash)
      if (url.endsWith('/jobs/1/360')) return jsonResponse(job)
      if (url.endsWith('/exchange-rates') && init?.method === 'PUT') return jsonResponse({...JSON.parse(String(init.body)), id: 3, source: 'MANUAL', updated_at: ''})
      if (url.endsWith('/exchange-rates/fetch')) return jsonResponse({rate_date: '2026-12-22', currencies: 20, saved: 19})
      if (url.includes('/exchange-rates?')) return jsonResponse(page(rates))
      return jsonResponse([])
    })
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
    me = admin
    dash = summary
    job = job360
  })

  it('shows the Dashboard in VND', async () => {
    renderAt('/')
    expect(await screen.findByText('27,500,000 VND')).toBeTruthy()
    expect(screen.queryByText(/\$/)).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('warns when lines have no exchange rate', async () => {
    dash = {...summary, missing_rates: 3}
    renderAt('/')
    expect((await screen.findByRole('alert')).textContent).toMatch(/^3 line\(s\) have no exchange rate/)
  })

  it('shows Job totals in VND with the original currencies and each conversion', async () => {
    job = {...job360, revenue_items: [...job360.revenue_items, {id: 3, charge_code: 'DOC', description: null, amount: '50.00', currency: 'USD', status: 'ACTIVE', fx_date: '2026-12-20', fx_rate: null, amount_vnd: null, fx_locked: false}], financials: {...job360.financials, missing_rates: 1}}
    const user = userEvent.setup()
    renderAt('/jobs/1')
    expect(await screen.findByText('125,000,000 VND')).toBeTruthy()
    expect(screen.getAllByText('5,000 USD').length).toBeGreaterThan(0)
    expect(screen.getByText(/Expected 5,200 USD ≈ 130,000,000 VND/)).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toMatch(/^1 line\(s\) have no exchange rate/)
    await user.click(screen.getByRole('button', {name: 'Finance'}))
    expect(screen.getAllByText('× 25,000 = 125,000,000 VND').length).toBe(2)  // revenue line and invoice
    expect(screen.getByText('No exchange rate for 2026-12-20')).toBeTruthy()
  })

  it('lists rates and lets accounting type one or fetch Vietcombank', async () => {
    const user = userEvent.setup()
    renderAt('/exchange-rates')
    expect(await screen.findByText('25,480')).toBeTruthy()
    expect(screen.getByText('Vietcombank')).toBeTruthy()
    expect(screen.getByText('Typed by hand')).toBeTruthy()

    await user.type(screen.getByLabelText('Rate (VND)'), '25500')
    await user.click(screen.getByRole('button', {name: 'Save rate'}))
    await screen.findByText('Rate saved. Lines of that day were converted again.')
    const put = fetchMock.mock.calls.find(([, init]) => (init as RequestInit | undefined)?.method === 'PUT') as [string, RequestInit]
    expect(JSON.parse(String(put[1].body))).toMatchObject({currency: 'USD', rate: '25500'})

    await user.click(screen.getByRole('button', {name: 'Fetch Vietcombank rates'}))
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/20 currencies, 19 saved/))
  })

  it('shows rates read-only to other roles', async () => {
    me = viewer
    renderAt('/exchange-rates')
    expect(await screen.findByText('25,480')).toBeTruthy()
    expect(screen.queryByRole('button', {name: 'Save rate'})).toBeNull()
    expect(screen.queryByRole('button', {name: 'Fetch Vietcombank rates'})).toBeNull()
  })
})
