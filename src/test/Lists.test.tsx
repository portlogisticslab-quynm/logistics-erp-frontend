import {cleanup, render, screen, waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import App from '../App'
import {refreshMasterData} from '../masterData'
import {admin, jsonResponse, masterItems, page} from './fixtures'

const job = (id: number) => ({
  id, job_number: `OSE-SEA-EXP-2026-${String(id).padStart(6, '0')}`, customer_id: 1, customer_name: 'Hai Phong Export',
  quotation_id: null, origin: 'VNHPH', destination: 'KRPUS', mode: 'SEA', direction: 'EXP', incoterms: null, currency: 'USD',
  expected_revenue: '1000', expected_cost: '700', operational_status: 'DRAFT', documentation_status: 'MISSING',
  financial_status: 'COSTED', closing_status: 'OPEN', created_at: '2026-12-01T00:00:00Z',
})

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App/></MemoryRouter>)
const listCalls = (fetchMock: ReturnType<typeof vi.fn>, path: string) =>
  fetchMock.mock.calls.map(([u]) => new URL(String(u))).filter(u => u.pathname.endsWith(path))

describe('searchable, paged lists', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    refreshMasterData()
    localStorage.setItem('token', 't0k3n')
    fetchMock = vi.fn(async (url: string) => {
      const u = new URL(url)
      if (u.pathname.endsWith('/auth/me')) return jsonResponse(admin)
      if (u.pathname.endsWith('/master-data')) return jsonResponse(masterItems)
      if (u.pathname.endsWith('/jobs')) {
        const p = Number(u.searchParams.get('page') || 1)
        return jsonResponse(page([job(p * 100 + 1), job(p * 100 + 2)], 60, p, 25))
      }
      if (u.pathname.endsWith('/shipments')) {
        return jsonResponse(page([{id: 1, shipment_number: 'SHP-001', job_id: 7, job_number: 'OSE-SEA-EXP-2026-000007', customer_name: 'Hai Phong Export', origin: 'VNHPH', destination: 'SGSIN', carrier: 'Maersk', etd: '2026-12-10', eta: '2026-12-15', status: 'BOOKED', created_at: ''}]))
      }
      if (u.pathname.endsWith('/containers')) {
        return jsonResponse(page([{id: 3, job_id: 7, job_number: 'OSE-SEA-EXP-2026-000007', shipment_id: 1, container_number: 'MSKU1234567', seal_number: 'S1', container_type: '40HC', status: 'ASSIGNED', created_at: ''}]))
      }
      if (u.pathname.endsWith('/bills-of-lading')) return jsonResponse(page([]))
      return jsonResponse(page([]))
    })
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('shows totals and moves between pages on the server', async () => {
    const user = userEvent.setup()
    renderAt('/jobs')
    await screen.findByText('OSE-SEA-EXP-2026-000101')
    expect(screen.getByText('1–25 of 60')).toBeTruthy()
    expect(screen.getAllByText('Hai Phong Export')).toHaveLength(2)
    expect((screen.getByLabelText('Previous page') as HTMLButtonElement).disabled).toBe(true)
    await user.click(screen.getByLabelText('Next page'))
    await screen.findByText('OSE-SEA-EXP-2026-000201')
    expect(listCalls(fetchMock, '/jobs').at(-1)!.searchParams.get('page')).toBe('2')
  })

  it('searches after typing pauses and sends filters and sort to the server', async () => {
    const user = userEvent.setup()
    renderAt('/jobs?page=2')
    await screen.findByText('OSE-SEA-EXP-2026-000201')
    await user.type(screen.getByLabelText('Search'), 'MSKU123')
    await waitFor(() => expect(listCalls(fetchMock, '/jobs').at(-1)!.searchParams.get('q')).toBe('MSKU123'))
    // One request for the whole word, not one per key press; a new search starts again at page 1.
    expect(listCalls(fetchMock, '/jobs').filter(u => u.searchParams.has('q'))).toHaveLength(1)
    expect(listCalls(fetchMock, '/jobs').at(-1)!.searchParams.get('page')).toBeNull()

    await user.selectOptions(screen.getByLabelText('Financial filter'), 'INVOICED')
    await waitFor(() => expect(listCalls(fetchMock, '/jobs').at(-1)!.searchParams.get('financial_status')).toBe('INVOICED'))
    await user.click(screen.getByRole('button', {name: 'Job'}))
    await waitFor(() => expect(listCalls(fetchMock, '/jobs').at(-1)!.searchParams.get('sort')).toBe('job_number'))
    await user.click(screen.getByRole('button', {name: /^Job/}))
    await waitFor(() => expect(listCalls(fetchMock, '/jobs').at(-1)!.searchParams.get('sort')).toBe('-job_number'))
    const last = listCalls(fetchMock, '/jobs').at(-1)!.searchParams
    expect(last.get('q')).toBe('MSKU123')
    expect(last.get('financial_status')).toBe('INVOICED')

    await user.click(screen.getByRole('button', {name: 'Clear filters'}))
    await waitFor(() => expect([...listCalls(fetchMock, '/jobs').at(-1)!.searchParams.keys()]).toEqual(['page_size']))
  })

  it('lists shipments and containers across Jobs with links to Job 360', async () => {
    const user = userEvent.setup()
    renderAt('/operations')
    await screen.findByText('SHP-001')
    const link = screen.getByRole('link', {name: 'OSE-SEA-EXP-2026-000007'})
    expect(link.getAttribute('href')).toBe('/jobs/7')
    await user.click(screen.getByRole('tab', {name: 'Containers'}))
    await screen.findByText('MSKU1234567')
    await user.click(screen.getByRole('tab', {name: 'Bills of lading'}))
    await screen.findByText('No bills of lading match')
    expect(screen.getByText('No results')).toBeTruthy()
  })
})
