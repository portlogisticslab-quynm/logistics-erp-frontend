import {cleanup, render, screen, waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import App from '../App'
import {refreshMasterData} from '../masterData'
import {admin, job360, jsonResponse, masterItems, page} from './fixtures'

const settings = {
  company: {id: 1, code: 'OSE', name: 'OSE'},
  profile: {legal_name: 'OSE Viet Nam', address: null, tax_code: null, phone: null, email: null, website: null, bank_details: null, has_logo: false},
  branch_code: null,
  numbering: {job: '{BRANCH}-{SEQ6}'},
  preview: {job: 'OSE-000001'},
  reminders: {enabled: true, cutoff_days: 2, due_days: 3},
}
const quotation = {
  id: 7, quote_number: 'Q-2026-00007', customer_id: 1, customer_name: 'Hai Phong Export', origin: 'VNHPH', destination: 'KRPUS',
  mode: 'SEA', incoterms: null, currency: 'USD', expected_revenue: '1000', expected_cost: '700', status: 'DRAFT', valid_until: null, created_at: '',
}

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App/></MemoryRouter>)
const calls = (fetchMock: ReturnType<typeof vi.fn>, path: string, method = 'GET') =>
  fetchMock.mock.calls.filter(([u, init]) => new URL(String(u)).pathname.endsWith(path) && ((init as RequestInit | undefined)?.method || 'GET') === method)

describe('printed documents (PDF)', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let downloads: {href: string; download: string}[]

  beforeEach(() => {
    refreshMasterData()
    downloads = []
    localStorage.setItem('token', 't0k3n')
    URL.createObjectURL = vi.fn(() => 'blob:pdf')
    URL.revokeObjectURL = vi.fn()
    fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const u = new URL(url)
      const method = init?.method || 'GET'
      if (u.pathname.endsWith('/auth/me')) return jsonResponse(admin)
      if (u.pathname.endsWith('/master-data')) return jsonResponse(masterItems)
      if (u.pathname.endsWith('/jobs/1/360')) return jsonResponse(job360)
      if (u.pathname.endsWith('/documents/generate')) return jsonResponse({id: 9, file_name: 'BC_BK-1.pdf', document_type: 'BOOKING_CONFIRMATION', status: 'GENERATED'}, 201)
      if (u.pathname.endsWith('/documents/9/download-link')) return jsonResponse({url: 'https://r2.example/BC_BK-1.pdf', expires_in: 300, file_name: 'BC_BK-1.pdf'})
      if (u.pathname.endsWith('/quotations/7/pdf')) {
        return new Response('%PDF-1.4', {status: 200, headers: {'Content-Type': 'application/pdf', 'Content-Disposition': "attachment; filename=\"Quotation_Q-2026-00007.pdf\"; filename*=UTF-8''Quotation_Q-2026-00007.pdf"}})
      }
      if (u.pathname.endsWith('/quotations')) return jsonResponse(page([quotation]))
      if (u.pathname.endsWith('/settings/logo') && method === 'PUT') return jsonResponse({...settings.profile, has_logo: true})
      if (u.pathname.endsWith('/settings/logo')) return new Response(null, {status: 404})
      if (u.pathname.endsWith('/settings') && method === 'PUT') return jsonResponse({...settings, profile: {...settings.profile, ...JSON.parse(String(init?.body)).profile}})
      if (u.pathname.endsWith('/settings')) return jsonResponse(settings)
      return jsonResponse(page([]))
    })
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { downloads.push({href: this.href, download: this.download}) })
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('prints a booking confirmation from the Job, keeps it and downloads it', async () => {
    const user = userEvent.setup()
    renderAt('/jobs/1')
    await screen.findByText('HAN-SEA-EXP-2026-000001')
    await user.click(screen.getByRole('button', {name: 'Documents'}))
    expect((screen.getByLabelText('Print for') as HTMLSelectElement).value).toBe('1')  // the Job's booking BK-1
    await user.click(screen.getByRole('button', {name: 'Print PDF'}))
    await waitFor(() => expect(downloads.map(d => d.href)).toEqual(['https://r2.example/BC_BK-1.pdf']))
    const [, init] = calls(fetchMock, '/documents/generate', 'POST')[0]
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({template: 'booking_confirmation', ref_id: 1})
    await screen.findByText('PDF created and saved in Documents.')

    await user.selectOptions(screen.getByLabelText('Document to print'), 'hbl')
    expect(screen.getByLabelText('Print for').textContent).toContain('HB-1')
  })

  it('prints the debit note of an invoice from the Finance tab', async () => {
    const user = userEvent.setup()
    renderAt('/jobs/1')
    await screen.findByText('HAN-SEA-EXP-2026-000001')
    await user.click(screen.getByRole('button', {name: 'Finance'}))
    await user.click(screen.getByRole('button', {name: 'Print debit note'}))
    await waitFor(() => expect(calls(fetchMock, '/documents/generate', 'POST')).toHaveLength(1))
    const [, init] = calls(fetchMock, '/documents/generate', 'POST')[0]
    expect(JSON.parse(String((init as RequestInit).body))).toEqual({template: 'debit_note', ref_id: 1})
  })

  it('downloads a quotation as PDF under its own name', async () => {
    const user = userEvent.setup()
    renderAt('/quotations')
    await screen.findByText('Q-2026-00007')
    await user.click(screen.getByRole('button', {name: 'PDF'}))
    await waitFor(() => expect(downloads).toEqual([{href: 'blob:pdf', download: 'Quotation_Q-2026-00007.pdf'}]))
    expect(document.querySelector('.error')?.textContent ?? '').toBe('')
  })

  it('saves the company details and uploads a logo', async () => {
    const user = userEvent.setup()
    renderAt('/settings')
    const name = await screen.findByLabelText('Legal name') as HTMLInputElement
    expect(name.value).toBe('OSE Viet Nam')
    await user.type(screen.getByLabelText('Bank details'), 'Vietcombank 0011')
    const cutoff = screen.getByLabelText('Days before the cut-off')
    await user.clear(cutoff)
    await user.type(cutoff, '4')
    await user.click(screen.getByLabelText('Send e-mail reminders'))
    await user.click(screen.getByRole('button', {name: 'Save settings'}))
    await screen.findByText('Settings saved.')
    const [, init] = calls(fetchMock, '/settings', 'PUT')[0]
    expect(JSON.parse(String((init as RequestInit).body)).profile).toMatchObject({legal_name: 'OSE Viet Nam', bank_details: 'Vietcombank 0011'})
    expect(JSON.parse(String((init as RequestInit).body)).reminders).toEqual({enabled: false, cutoff_days: 4, due_days: 3})

    await user.upload(screen.getByLabelText('Logo file'), new File(['png'], 'logo.png', {type: 'image/png'}))
    await user.click(screen.getByRole('button', {name: 'Upload logo'}))
    await screen.findByText('Logo saved.')
    const [, put] = calls(fetchMock, '/settings/logo', 'PUT')[0]
    expect(((put as RequestInit).body as FormData).get('file')).toHaveProperty('name', 'logo.png')
  })
})
