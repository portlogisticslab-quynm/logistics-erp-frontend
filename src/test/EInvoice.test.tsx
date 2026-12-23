import {cleanup, render, screen, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter, Route, Routes} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import Job360 from '../pages/job360/Job360'
import {SessionContext} from '../auth'
import {refreshMasterData} from '../masterData'
import type {EInvoice, EInvoicePreview, Job360Data, User} from '../types'
import {ALL_PERMISSIONS, job360, jsonResponse, makeUser, masterItems} from './fixtures'

function renderJob(user: User) {
  return render(
    <SessionContext.Provider value={{user, setUser: () => {}}}>
      <MemoryRouter initialEntries={['/jobs/1']}>
        <Routes><Route path="/jobs/:id" element={<Job360/>}/></Routes>
      </MemoryRouter>
    </SessionContext.Provider>,
  )
}

const preview = (einvoice: EInvoice | null, problems: string[] = []): EInvoicePreview => ({
  mode: 'simulated', problems, warnings: ['The customer has no tax code: the e-invoice is issued to an individual buyer'],
  can_issue: !problems.length && !einvoice, einvoice,
  invoice: {
    series: '1C26TYY', date: '2026-12-01T00:00:00+07:00', currency: 'USD', exchange_rate: 25000,
    buyer: {name: 'OSE Demo Logistics', tax_code: '', address: 'Hà Nội', email: null},
    lines: [{name: 'Ocean freight', amount: 5000, vat_rate: '0%', vat_amount: 0}],
    total_before_vat: 5000, total_vat: 0, total: 5000, total_in_words: 'Năm nghìn đô la Mỹ chẵn.', send_email: false,
  },
})

describe('e-invoices in Job 360', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let job: Job360Data
  let current: EInvoice | null
  const posts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST').map(([u]) => String(u))

  beforeEach(() => {
    refreshMasterData()
    localStorage.setItem('token', 't0k3n')
    job = job360
    current = null
    fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/jobs/1/360')) return jsonResponse({...job, invoices: job.invoices.map(i => ({...i, kind: 'INVOICE', einvoice: current}))})
      if (url.endsWith('/master-data')) return jsonResponse(masterItems)
      if (url.endsWith('/invoices/1/einvoice') && init?.method === 'POST') {
        current = {status: 'WAITING_CODE', simulated: true, series: '1C26TYY', number: 'SIM00001', code: null, lookup_code: 'SIMAB12CD34', date: '2026-12-01', error: null, issued_at: null}
        return jsonResponse({})
      }
      if (url.endsWith('/invoices/1/einvoice/refresh')) {
        current = {...current!, status: 'ISSUED', code: 'SIM-0011223344556677'}
        return jsonResponse({})
      }
      if (url.endsWith('/invoices/1/einvoice')) return jsonResponse(preview(current))
      return jsonResponse({ok: true})
    })
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('previews, issues a simulated e-invoice after confirming and checks its tax office code', async () => {
    const user = userEvent.setup()
    renderJob(makeUser('admin', ALL_PERMISSIONS, {einvoice_mode: 'simulated'}))
    await user.click(await screen.findByRole('button', {name: 'Finance'}))
    await user.click(await screen.findByRole('button', {name: 'E-invoice'}))
    const dialog = await screen.findByRole('dialog', {name: 'E-invoice of INV-001'})
    expect(within(dialog).getByText(/SIMULATED: nothing is sent to MISA meInvoice/)).toBeTruthy()
    expect(await within(dialog).findByText('Năm nghìn đô la Mỹ chẵn.')).toBeTruthy()
    expect(within(dialog).getByText(/issued to an individual buyer/)).toBeTruthy()

    await user.click(within(dialog).getByRole('button', {name: 'Issue (simulated)'}))
    expect(posts()).toEqual([])  // asks first
    await user.click(within(dialog).getByRole('button', {name: 'Yes, issue'}))
    expect(await within(dialog).findByText('Waiting for the tax office code')).toBeTruthy()
    expect(within(dialog).getByText('SIMAB12CD34')).toBeTruthy()
    expect(posts()).toEqual([expect.stringContaining('/jobs/1/invoices/1/einvoice')])

    await user.click(within(dialog).getByRole('button', {name: 'Check status'}))
    expect(await within(dialog).findByText(/SIM-0011223344556677/)).toBeTruthy()
    await user.click(within(dialog).getByRole('button', {name: 'Close'}))
    expect(await screen.findByText(/E-invoice 1C26TYY-SIM00001/)).toBeTruthy()
    expect(screen.getAllByText('SIMULATED').length).toBeGreaterThan(0)
  })

  it('shows what blocks issuing and hides the button when e-invoices are off or not allowed', async () => {
    const user = userEvent.setup()
    fetchMock.mockImplementation(async (url: string) => {
      if (url.endsWith('/jobs/1/360')) return jsonResponse({...job, invoices: job.invoices.map(i => ({...i, kind: 'INVOICE'}))})
      if (url.endsWith('/master-data')) return jsonResponse(masterItems)
      if (url.endsWith('/invoices/1/einvoice')) return jsonResponse(preview(null, ["Add the customer's address (Customers page)", 'Line OFR has no VAT rate']))
      return jsonResponse({ok: true})
    })
    renderJob(makeUser('admin', ALL_PERMISSIONS, {einvoice_mode: 'simulated'}))
    await user.click(await screen.findByRole('button', {name: 'Finance'}))
    await user.click(await screen.findByRole('button', {name: 'E-invoice'}))
    const dialog = await screen.findByRole('dialog', {name: 'E-invoice of INV-001'})
    expect(await within(dialog).findByText('Line OFR has no VAT rate')).toBeTruthy()
    expect(within(dialog).queryByRole('button', {name: 'Issue (simulated)'})).toBeNull()
    cleanup()

    renderJob(makeUser('admin', ALL_PERMISSIONS, {einvoice_mode: 'off'}))
    await user.click(await screen.findByRole('button', {name: 'Finance'}))
    expect(await screen.findByText('INV-001')).toBeTruthy()
    expect(screen.queryByRole('button', {name: 'E-invoice'})).toBeNull()
  })

  it('does not offer Void while a real e-invoice is in force', async () => {
    const user = userEvent.setup()
    current = {status: 'ISSUED', simulated: false, series: '1C26TYY', number: '42', code: 'M1-26-X', lookup_code: 'L4C', date: '2026-12-01', error: null, issued_at: null}
    job = {...job360, invoices: [{...job360.invoices[0], paid: '0'}]}
    renderJob(makeUser('admin', ALL_PERMISSIONS, {einvoice_mode: 'meinvoice'}))
    await user.click(await screen.findByRole('button', {name: 'Finance'}))
    const badge = await screen.findByText(/E-invoice 1C26TYY-42 · Issued · Tax office code M1-26-X/)
    const row = badge.closest('.tr') as HTMLElement
    expect(within(row).getByRole('button', {name: 'E-invoice'})).toBeTruthy()
    expect(within(row).queryByRole('button', {name: 'Void'})).toBeNull()
  })
})
