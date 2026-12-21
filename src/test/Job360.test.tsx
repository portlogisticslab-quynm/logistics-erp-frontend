import {cleanup, render, screen, waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter, Route, Routes} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import Job360 from '../pages/job360/Job360'
import {SessionContext} from '../auth'
import type {User} from '../types'
import {refreshMasterData} from '../masterData'
import {admin, job360, jsonResponse, masterItems, ops, viewer} from './fixtures'

function renderJob(user: User = admin) {
  return render(
    <SessionContext.Provider value={{user, setUser: () => {}}}>
      <MemoryRouter initialEntries={['/jobs/1']}>
        <Routes><Route path="/jobs/:id" element={<Job360/>}/></Routes>
      </MemoryRouter>
    </SessionContext.Provider>,
  )
}

describe('Job 360', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    refreshMasterData()
    localStorage.setItem('token', 't0k3n')
    fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/jobs/1/360')) return jsonResponse(job360)
      if (url.endsWith('/master-data')) return jsonResponse(masterItems)
      if (init?.method === 'POST') return jsonResponse({item_id: 3}, 201)
      return jsonResponse({ok: true})
    })
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('shows the job header and KPIs with the auth token', async () => {
    renderJob()
    expect(await screen.findByText('HAN-SEA-EXP-2026-000001')).toBeTruthy()
    expect(screen.getByText('C001 · OSE Demo Logistics · Hai Phong → Singapore')).toBeTruthy()
    expect(screen.getByText('20.00%')).toBeTruthy()
    const [, init] = fetchMock.mock.calls[0]
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer t0k3n')
  })

  it('renders every tab', async () => {
    const user = userEvent.setup()
    renderJob()
    await screen.findByText('Job information')
    expect(screen.getByText('Q-2026-0001')).toBeTruthy()

    await user.click(screen.getByRole('button', {name: 'Operations'}))
    expect(screen.getByText('SHP-001')).toBeTruthy()
    expect(screen.getByText('MSKU1234567')).toBeTruthy()
    expect(screen.getByText('HBL · HB-1')).toBeTruthy()

    await user.click(screen.getByRole('button', {name: 'Documents'}))
    expect(screen.getByText('BOOKING · booking.pdf')).toBeTruthy()

    await user.click(screen.getByRole('button', {name: 'Finance'}))
    expect(screen.getByText('OFR: 5,000 USD')).toBeTruthy()
    expect(screen.getByText('INV-001')).toBeTruthy()
    expect(screen.getByRole('button', {name: 'Record payment'})).toBeTruthy()

    await user.click(screen.getByRole('button', {name: 'Timeline'}))
    expect(screen.getByText('CREATE_FROM_QUOTATION · Job')).toBeTruthy()
  })

  it('posts a new revenue line and reloads the job', async () => {
    const user = userEvent.setup()
    renderJob()
    await screen.findByText('Job information')
    await user.click(screen.getByRole('button', {name: 'Finance'}))

    await user.selectOptions(await screen.findByRole('combobox', {name: 'Revenue charge code'}), 'DOC')
    const [amount] = screen.getAllByPlaceholderText('Amount')
    await user.type(amount, '35')
    await user.click(screen.getByRole('button', {name: 'Add revenue'}))

    await waitFor(() => expect(screen.getByText('Revenue saved successfully.')).toBeTruthy())
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
    expect(post[0]).toMatch(/\/jobs\/1\/revenue-items$/)
    expect(JSON.parse(post[1].body as string)).toEqual({charge_code: 'DOC', description: null, amount: 35, currency: 'USD'})
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/360'))).toHaveLength(2)
  })

  it('shows the API error message', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({detail: 'Job not found'}, 404))
    renderJob()
    expect(await screen.findByText('Job not found')).toBeTruthy()
  })

  it('hides every change for a read-only user', async () => {
    const user = userEvent.setup()
    renderJob(viewer)
    await screen.findByText('Job information')
    for (const tab of ['Operations', 'Documents', 'Finance']) {
      await user.click(screen.getByRole('button', {name: tab}))
      expect(screen.queryByRole('button', {name: /^(Add|Edit|Delete|Void|Upload|Issue|Record)/})).toBeNull()
    }
    expect(screen.queryByRole('button', {name: 'Clean exact duplicates'})).toBeNull()
  })

  it('lets ops operate but not touch finance', async () => {
    const user = userEvent.setup()
    renderJob(ops)
    await screen.findByText('Job information')
    await user.click(screen.getByRole('button', {name: 'Operations'}))
    expect(screen.getByRole('button', {name: 'Add shipment'})).toBeTruthy()
    await user.click(screen.getByRole('button', {name: 'Finance'}))
    expect(screen.queryByRole('button', {name: 'Add revenue'})).toBeNull()
    expect(screen.queryByRole('button', {name: 'Record payment'})).toBeNull()
  })

  it('never offers to delete financial records', async () => {
    const user = userEvent.setup()
    renderJob(admin)
    await screen.findByText('Job information')
    await user.click(screen.getByRole('button', {name: 'Finance'}))
    expect(screen.queryByRole('button', {name: 'Delete'})).toBeNull()
    expect(screen.getAllByRole('button', {name: 'Void'}).length).toBeGreaterThan(0)
  })
})
