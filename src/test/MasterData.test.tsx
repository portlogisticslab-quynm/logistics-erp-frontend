import {cleanup, render, screen, waitFor, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import App from '../App'
import {refreshMasterData} from '../masterData'
import {admin, jsonResponse, masterItems, ops, page} from './fixtures'

const settings = {
  company: {id: 1, code: 'OSE', name: 'Công ty OSE Việt Nam'}, branch_code: null,
  numbering: {job: '{BRANCH}-{MODE}-{DIR}-{YYYY}-{SEQ6}', quotation: 'Q-{YYYY}-{SEQ5}', invoice: 'INV-{YYYY}-{SEQ6}', debit_note: 'DN-{YYYY}-{SEQ6}', credit_note: 'CN-{YYYY}-{SEQ6}'},
  preview: {job: 'OSE-SEA-EXP-2026-000001', quotation: 'Q-2026-00001', invoice: 'INV-2026-000001', debit_note: 'DN-2026-000001', credit_note: 'CN-2026-000001'},
}

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App/></MemoryRouter>)
const body = (init?: RequestInit) => JSON.parse(String(init?.body))

describe('master data, numbering and forms', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let me = admin

  beforeEach(() => {
    refreshMasterData()
    localStorage.setItem('token', 't0k3n')
    fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/me')) return jsonResponse(me)
      if (url.includes('/master-data') && init?.method === 'POST') return jsonResponse({...body(init), id: 99, is_active: true}, 201)
      if (url.includes('/master-data/') && init?.method === 'PATCH') return jsonResponse({})
      if (url.includes('/master-data?')) {
        const kind = new URL(url).searchParams.get('kind')
        return jsonResponse(masterItems.filter(x => x.kind === kind))
      }
      if (url.endsWith('/master-data')) return jsonResponse(masterItems)
      if (url.endsWith('/settings') && init?.method === 'PUT') return jsonResponse({...settings, branch_code: 'HAN', preview: {...settings.preview, job: 'HAN-SEA-EXP-2026-000001'}})
      if (url.endsWith('/settings')) return jsonResponse(settings)
      if (url.includes('/customers?')) return jsonResponse(page([{id: 1, code: 'C1', name: 'Customer 1'}]))
      if (url.endsWith('/quotations') && init?.method === 'POST') return jsonResponse({id: 5, quote_number: 'Q-2026-00001'}, 201)
      if (url.endsWith('/convert-to-job')) return jsonResponse({id: 42, job_number: 'OSE-SEA-EXP-2026-000001'}, 201)
      if (url.includes('/quotations?')) return jsonResponse(page([{id: 5, quote_number: 'Q-2026-00001', customer_id: 1, origin: 'VNHPH', destination: 'SGSIN', mode: 'SEA', incoterms: null, currency: 'USD', expected_revenue: '0', expected_cost: '0', status: 'APPROVED', valid_until: null, created_at: ''}]))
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

  it('shows master data and settings menus to admins only', async () => {
    me = ops
    renderAt('/settings')
    await screen.findByText('ops user · ops')
    expect(screen.getByRole('link', {name: 'Master data'})).toBeTruthy()
    expect(screen.queryByRole('link', {name: 'Settings'})).toBeNull()
    expect(screen.queryByRole('heading', {name: 'Settings'})).toBeNull()
  })

  it('lets read-only roles browse the lists without edit controls', async () => {
    me = ops
    renderAt('/master-data')
    expect(await screen.findByText('VNHPH')).toBeTruthy()
    expect(screen.queryByRole('button', {name: 'Add'})).toBeNull()
    expect(screen.queryByRole('button', {name: 'Deactivate'})).toBeNull()
  })

  it('adds, renames and deactivates items', async () => {
    const user = userEvent.setup()
    renderAt('/master-data')
    await screen.findByText('VNHPH')
    await user.click(screen.getByRole('button', {name: 'Suppliers'}))
    await screen.findByText('TCS')
    await user.type(screen.getByLabelText('Code'), 'gmd')
    await user.type(screen.getByLabelText('Name'), 'Gemadept')
    await user.click(screen.getByRole('button', {name: 'Add'}))
    await screen.findByText('GMD added.')
    const post = fetchMock.mock.calls.find(([u, i]) => String(u).endsWith('/master-data') && i?.method === 'POST')!
    expect(body(post[1])).toEqual({kind: 'supplier', code: 'gmd', name: 'Gemadept', category: null, country: null})

    const name = screen.getByLabelText('Name of TCS')
    await user.clear(name)
    await user.type(name, 'Tan Cang Logistics')
    await user.click(screen.getByRole('button', {name: 'Save'}))
    await user.click(screen.getByRole('button', {name: 'Deactivate'}))
    const patches = fetchMock.mock.calls.filter(([, i]) => i?.method === 'PATCH').map(([u, i]) => [String(u), body(i)])
    expect(patches).toEqual([
      [expect.stringMatching(/\/master-data\/10$/), {name: 'Tan Cang Logistics'}],
      [expect.stringMatching(/\/master-data\/10$/), {is_active: false}],
    ])
  })

  it('edits numbering templates and shows the next numbers', async () => {
    const user = userEvent.setup()
    renderAt('/settings')
    expect(await screen.findByText('OSE-SEA-EXP-2026-000001')).toBeTruthy()
    await user.type(screen.getByPlaceholderText('OSE'), 'han')
    await user.click(screen.getByRole('button', {name: 'Save settings'}))
    expect(await screen.findByText('HAN-SEA-EXP-2026-000001')).toBeTruthy()
    const put = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')!
    expect(body(put[1]).branch_code).toBe('han')
    expect(body(put[1]).numbering.job).toBe('{BRANCH}-{MODE}-{DIR}-{YYYY}-{SEQ6}')
  })

  it('creates a quotation with an automatic number and port suggestions', async () => {
    const user = userEvent.setup()
    const {container} = renderAt('/quotations')
    await screen.findByText('Q-2026-00001')
    await waitFor(() => expect(container.querySelectorAll('#ports option')).toHaveLength(2))
    await user.selectOptions(screen.getByLabelText('Customer'), '1')
    await user.type(screen.getByLabelText('Origin'), 'VNHPH')
    await user.type(screen.getByLabelText('Destination'), 'SGSIN')
    await user.selectOptions(screen.getByLabelText('Direction'), 'IMP')
    await user.click(screen.getByRole('button', {name: 'Create quotation'}))
    await waitFor(() => expect(fetchMock.mock.calls.some(([u, i]) => String(u).endsWith('/quotations') && i?.method === 'POST')).toBe(true))
    const post = fetchMock.mock.calls.find(([u, i]) => String(u).endsWith('/quotations') && i?.method === 'POST')!
    expect(body(post[1])).toMatchObject({quote_number: null, customer_id: 1, origin: 'VNHPH', destination: 'SGSIN', direction: 'IMP', currency: 'USD'})
  })

  it('offers only revenue charge codes on the revenue form', async () => {
    const {MasterSelect} = await import('../masterData')
    const items = masterItems.filter(x => x.kind === 'charge_code' && x.category !== 'COST')
    render(<MasterSelect name="charge_code" label="codes" items={items}/>)
    const options = within(screen.getByLabelText('codes')).getAllByRole('option').map(o => o.getAttribute('value'))
    expect(options).toEqual(['OFR', 'DOC'])
  })
})
