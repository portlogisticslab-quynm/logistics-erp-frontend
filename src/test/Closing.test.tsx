import {cleanup, render, screen, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter, Route, Routes} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import Job360 from '../pages/job360/Job360'
import {SessionContext} from '../auth'
import {refreshMasterData} from '../masterData'
import type {ClosingState, Job360Data, User} from '../types'
import {admin, job360, jsonResponse, makeUser, masterItems} from './fixtures'

const items = (invoiced: boolean): ClosingState['items'] => [
  {key: 'revenue', label: 'Revenue lines entered', blocking: true, ok: true, count: 2},
  {key: 'cost', label: 'Cost lines entered', blocking: true, ok: true, count: 1},
  {key: 'invoiced', label: 'Every revenue line is invoiced', blocking: true, ok: invoiced, count: invoiced ? 0 : 1},
  {key: 'rates', label: 'Every line has an exchange rate', blocking: true, ok: true, count: 0},
  {key: 'paid', label: 'Customer invoices paid', blocking: false, ok: false, count: 1},
]

function renderJob(user: User) {
  return render(
    <SessionContext.Provider value={{user, setUser: () => {}}}>
      <MemoryRouter initialEntries={['/jobs/1']}>
        <Routes><Route path="/jobs/:id" element={<Job360/>}/></Routes>
      </MemoryRouter>
    </SessionContext.Provider>,
  )
}

describe('closing a Job', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let closing: ClosingState
  let job: Job360Data
  const posts = () => fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')

  beforeEach(() => {
    refreshMasterData()
    localStorage.setItem('token', 't0k3n')
    job = job360
    closing = {closing_status: 'OPEN', closed_at: null, closed_by: null, can_close: true, items: items(true)}
    fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/jobs/1/360')) return jsonResponse(job)
      if (url.endsWith('/master-data')) return jsonResponse(masterItems)
      if (url.endsWith('/jobs/1/closing')) return jsonResponse(closing)
      if (url.endsWith('/jobs/1/close') && init?.method === 'POST') {
        closing = {...closing, closing_status: 'CLOSED', closed_at: '2026-12-22T07:00:00Z', closed_by: 'Chị Dương'}
        job = {...job, job: {...job.job, closing_status: 'CLOSED', closed_at: '2026-12-22T07:00:00Z'}}
        return jsonResponse(closing)
      }
      if (url.endsWith('/jobs/1/reopen') && init?.method === 'POST') {
        closing = {...closing, closing_status: 'OPEN', closed_at: null, closed_by: null}
        job = {...job, job: {...job.job, closing_status: 'OPEN', closed_at: null}}
        return jsonResponse(closing)
      }
      return jsonResponse({ok: true})
    })
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('shows the checklist, closes the Job after confirming and reopens it with a reason', async () => {
    const user = userEvent.setup()
    renderJob(admin)
    await user.click(await screen.findByRole('button', {name: 'Job closing'}))
    expect(await screen.findByText('Every revenue line is invoiced')).toBeTruthy()
    expect(screen.getByText('Customer invoices paid').closest('li')?.className).toBe('warn')

    await user.click(screen.getByRole('button', {name: 'Close Job'}))
    const confirm = screen.getByRole('dialog', {name: 'Close this Job?'})
    await user.click(within(confirm).getByRole('button', {name: 'Close Job'}))
    expect(await screen.findByText(/This Job was closed on/)).toBeTruthy()
    expect(await screen.findByText(/Closed on .* by Chị Dương/)).toBeTruthy()
    expect(posts().map(([u]) => String(u))).toEqual([expect.stringContaining('/jobs/1/close')])

    await user.click(screen.getByRole('button', {name: 'Reopen Job'}))
    const form = screen.getByRole('dialog', {name: 'Reopen this Job?'})
    await user.type(within(form).getByRole('textbox'), 'Thiếu phí nâng hạ')
    await user.click(within(form).getByRole('button', {name: 'Reopen Job'}))
    expect(await screen.findByRole('button', {name: 'Close Job'})).toBeTruthy()
    const reopen = posts().find(([u]) => String(u).endsWith('/reopen'))
    expect(JSON.parse(reopen?.[1]?.body as string)).toEqual({reason: 'Thiếu phí nâng hạ'})
  })

  it('cannot close while a point is missing; accounting cannot reopen', async () => {
    const user = userEvent.setup()
    closing = {...closing, can_close: false, items: items(false)}
    renderJob(makeUser('accounting', ['job.view', 'job.close']))
    await user.click(await screen.findByRole('button', {name: 'Job closing'}))
    expect((await screen.findByText('Every revenue line is invoiced')).closest('li')?.className).toBe('bad')
    expect(screen.getAllByText('(1 left)')).toHaveLength(2)  // the missing invoice and the unpaid one
    expect((screen.getByRole('button', {name: 'Close Job'}) as HTMLButtonElement).disabled).toBe(true)

    cleanup()
    closing = {...closing, closing_status: 'CLOSED', closed_at: '2026-12-22T07:00:00Z', closed_by: 'Admin'}
    renderJob(makeUser('accounting', ['job.view', 'job.close']))
    await user.click(await screen.findByRole('button', {name: 'Job closing'}))
    expect(await screen.findByText('Only a manager can reopen a closed Job.')).toBeTruthy()
    expect(screen.queryByRole('button', {name: 'Reopen Job'})).toBeNull()
  })
})
