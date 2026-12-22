import {cleanup, render, screen, waitFor, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import App from '../App'
import {refreshMasterData} from '../masterData'
import {refreshVat} from '../vat'
import {admin, job360, jsonResponse, makeUser, masterItems, viewer} from './fixtures'

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App/></MemoryRouter>)
const body = (init?: RequestInit) => JSON.parse(String(init?.body))

const rates = [
  {id: 1, code: 'STD', name: 'General rate (8% reduction until 31/12/2026, then 10%)', kind: 'RATE', rate: '8.00', valid_from: '2000-01-01', valid_to: '2026-12-31', current: true},
  {id: 2, code: 'STD', name: 'General rate (8% reduction until 31/12/2026, then 10%)', kind: 'RATE', rate: '10.00', valid_from: '2027-01-01', valid_to: null, current: false},
  {id: 3, code: 'VAT0', name: '0% (international transport, exported services)', kind: 'RATE', rate: '0.00', valid_from: '2000-01-01', valid_to: null, current: true},
  {id: 4, code: 'KCT', name: 'Not subject to VAT', kind: 'KCT', rate: '0.00', valid_from: '2000-01-01', valid_to: null, current: true},
]
const charges = [
  {id: 11, kind: 'charge_code', code: 'OFR', name: 'Ocean freight', category: 'BOTH', country: null, is_active: true, vat_code: 'VAT0', vat_confirmed: false},
  {id: 12, kind: 'charge_code', code: 'THC', name: 'Terminal handling charge', category: 'BOTH', country: null, is_active: true, vat_code: 'STD', vat_confirmed: true},
]
const withVat = {
  ...job360,
  revenue_items: [
    {...job360.revenue_items[0], vat_code: 'VAT0', vat_rate: '0.00', vat_amount: '0.00', vat_amount_vnd: '0'},
    {...job360.revenue_items[1]},
    {id: 3, charge_code: 'THC', description: null, amount: '2000000', currency: 'VND', status: 'ACTIVE', fx_date: '2026-12-01', fx_rate: '1', amount_vnd: '2000000', fx_locked: false, vat_code: 'STD', vat_rate: '8.00', vat_amount: '160000.00', vat_amount_vnd: '160000'},
  ],
  financials: {...job360.financials, actual_revenue: '127000000', revenue_vat: '160000', revenue_total: '127160000', cost_vat: '0', cost_total: '100000000', no_vat_code: 1},
}

describe('VAT', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let me = admin

  beforeEach(() => {
    refreshMasterData()
    refreshVat()
    localStorage.setItem('token', 't0k3n')
    fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/me')) return jsonResponse(me)
      if (url.endsWith('/vat-rates') && init?.method === 'POST') return jsonResponse({...body(init), id: 9, current: false, lines_updated: 0}, 201)
      if (url.includes('/vat-rates/')) return jsonResponse({...rates[0], ...body(init), lines_updated: 2})
      if (url.endsWith('/vat-rates')) return jsonResponse(rates)
      if (url.endsWith('/vat')) return jsonResponse({...charges[0], ...body(init)})
      if (url.includes('/master-data?kind=charge_code')) return jsonResponse(charges)
      if (url.endsWith('/master-data')) return jsonResponse(masterItems)
      if (url.endsWith('/jobs/1/360')) return jsonResponse(withVat)
      if (init?.method === 'POST' || init?.method === 'PATCH') return jsonResponse({ok: true}, init.method === 'POST' ? 201 : 200)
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

  it('splits Job totals and lines into before VAT, VAT and total', async () => {
    const user = userEvent.setup()
    renderAt('/jobs/1')
    expect(await screen.findByText('Incl. VAT 127,160,000 VND')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toBe('1 line(s) have no VAT code. Choose one when editing the line.')
    await user.click(screen.getByRole('button', {name: 'Finance'}))
    expect(screen.getByText('127,000,000 VND + VAT 160,000 VND = 127,160,000 VND', {exact: false})).toBeTruthy()
    expect(screen.getByText('VAT STD 8%: 160,000 VND')).toBeTruthy()
    expect(screen.getByText('VAT VAT0 0%: 0 VND')).toBeTruthy()
    expect(screen.getAllByText('No VAT code').length).toBeGreaterThan(0)
  })

  it('sends the chosen VAT code, or none to use the charge code default', async () => {
    const user = userEvent.setup()
    renderAt('/jobs/1')
    await screen.findByText('Job information')
    await user.click(screen.getByRole('button', {name: 'Finance'}))
    const [amount] = screen.getAllByPlaceholderText('Amount')
    await user.type(amount, '100')
    const vatSelect = await screen.findByRole('combobox', {name: 'Revenue VAT'})
    await waitFor(() => expect(within(vatSelect).getAllByRole('option').length).toBe(4))  // default + 3 codes
    expect(within(vatSelect).getByRole('option', {name: /^STD · 8% · General rate/})).toBeTruthy()
    await user.selectOptions(vatSelect, 'KCT')
    await user.click(screen.getByRole('button', {name: 'Add revenue'}))
    await waitFor(() => expect(fetchMock.mock.calls.some(([u, i]) => String(u).endsWith('/revenue-items') && i?.method === 'POST')).toBe(true))
    const post = fetchMock.mock.calls.find(([u, i]) => String(u).endsWith('/revenue-items') && i?.method === 'POST')!
    expect(body(post[1])).toMatchObject({vat_code: 'KCT', amount: 100})
  })

  it('changes the VAT code of a line from the edit form', async () => {
    const user = userEvent.setup()
    renderAt('/jobs/1')
    await screen.findByText('Job information')
    await user.click(screen.getByRole('button', {name: 'Finance'}))
    await user.click(screen.getAllByRole('button', {name: 'Edit'})[0])
    const dialog = await screen.findByRole('dialog', {name: 'Edit revenue OFR'})
    const vat = within(dialog).getByRole('combobox', {name: 'VAT'}) as HTMLSelectElement
    expect(vat.value).toBe('VAT0')
    await user.selectOptions(vat, 'STD')
    await user.click(within(dialog).getByRole('button', {name: 'Save'}))
    await waitFor(() => expect(fetchMock.mock.calls.some(([, i]) => i?.method === 'PATCH')).toBe(true))
    const patch = fetchMock.mock.calls.find(([, i]) => i?.method === 'PATCH')!
    expect(patch[0]).toMatch(/\/revenue-items\/1$/)
    expect(body(patch[1])).toEqual({vat_code: 'STD'})
  })

  it('lets the accountant confirm charge code VAT and add a new period', async () => {
    me = makeUser('accounting', ['job.view', 'masterdata.view', 'finance.edit', 'vat.edit'])
    const user = userEvent.setup()
    renderAt('/vat')
    expect(await screen.findByText('To be confirmed by the accountant')).toBeTruthy()
    expect(screen.getAllByText('General rate (8% reduction until 31/12/2026, then 10%)')).toHaveLength(2)
    expect(screen.getByRole('alert').textContent).toMatch(/^1 charge code\(s\) still use a suggested VAT code/)
    expect(screen.getByText('2000-01-01 → 2026-12-31')).toBeTruthy()
    expect(screen.getAllByText('in force today')).toHaveLength(3)

    await user.click(screen.getAllByRole('button', {name: 'Set VAT'})[0])
    const dialog = await screen.findByRole('dialog', {name: 'VAT of charge code OFR'})
    await user.click(within(dialog).getByRole('button', {name: 'Save'}))
    await screen.findByText('OFR saved. New lines take this VAT code.')
    const put = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/master-data/11/vat'))!
    expect(body(put[1])).toEqual({vat_code: 'VAT0', vat_confirmed: true})

    await user.type(screen.getByLabelText('VAT code'), 'STD')
    await user.type(screen.getByLabelText('VAT name'), 'General')
    await user.type(screen.getByLabelText('Rate (%)'), '9')
    await user.type(screen.getByLabelText('From'), '2027-06-01')
    await user.click(screen.getByRole('button', {name: 'Add rate'}))
    await screen.findByText('VAT rate saved. Lines using that code were recalculated.')
    const post = fetchMock.mock.calls.find(([u, i]) => String(u).endsWith('/vat-rates') && i?.method === 'POST')!
    expect(body(post[1])).toEqual({code: 'STD', name: 'General', kind: 'RATE', rate: '9', valid_from: '2027-06-01', valid_to: null})
  })

  it('shows VAT read-only to other roles', async () => {
    me = viewer
    renderAt('/vat')
    expect(await screen.findByText('To be confirmed by the accountant')).toBeTruthy()
    expect(screen.queryByRole('button', {name: 'Set VAT'})).toBeNull()
    expect(screen.queryByRole('button', {name: 'Add rate'})).toBeNull()
  })
})
