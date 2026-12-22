import {cleanup, render, screen, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter, Route, Routes} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import Job360 from '../pages/job360/Job360'
import {SessionContext} from '../auth'
import {refreshMasterData} from '../masterData'
import {admin, job360, jsonResponse, masterItems} from './fixtures'

function renderJob() {
  return render(
    <SessionContext.Provider value={{user: admin, setUser: () => {}}}>
      <MemoryRouter initialEntries={['/jobs/1']}>
        <Routes><Route path="/jobs/:id" element={<Job360/>}/></Routes>
      </MemoryRouter>
    </SessionContext.Provider>,
  )
}

describe('Job 360 dialogs (no browser prompt/confirm)', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  const calls = (method: string) => fetchMock.mock.calls.filter(([, init]) => init?.method === method)

  beforeEach(() => {
    refreshMasterData()
    localStorage.setItem('token', 't0k3n')
    fetchMock = vi.fn(async (url: string) => {
      if (url.endsWith('/jobs/1/360')) return jsonResponse(job360)
      if (url.endsWith('/master-data')) return jsonResponse(masterItems)
      return jsonResponse({ok: true})
    })
    vi.stubGlobal('fetch', fetchMock)
    vi.stubGlobal('prompt', vi.fn())
    vi.stubGlobal('confirm', vi.fn())
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('edits a shipment in one form and sends only the changed fields', async () => {
    const user = userEvent.setup()
    renderJob()
    await screen.findByText('Job information')
    await user.click(screen.getByRole('button', {name: 'Operations'}))
    await user.click(screen.getAllByRole('button', {name: 'Edit'})[0])

    const dialog = screen.getByRole('dialog', {name: 'Edit shipment SHP-001'})
    const carrier = within(dialog).getByLabelText('Carrier')
    expect((carrier as HTMLInputElement).value).toBe('Maersk')
    await user.clear(carrier)
    await user.type(carrier, 'ONE')
    await user.selectOptions(within(dialog).getByLabelText('Status'), 'DEPARTED')
    await user.click(within(dialog).getByRole('button', {name: 'Save'}))

    const [[url, init]] = calls('PATCH')
    expect(url).toMatch(/\/jobs\/1\/shipments\/1$/)
    expect(JSON.parse(init.body as string)).toEqual({carrier: 'ONE', status: 'DEPARTED'})
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(globalThis.prompt).not.toHaveBeenCalled()
  })

  it('does not send anything when an edit changes nothing or is cancelled', async () => {
    const user = userEvent.setup()
    renderJob()
    await screen.findByText('Job information')
    await user.click(screen.getByRole('button', {name: 'Finance'}))
    await user.click(screen.getAllByRole('button', {name: 'Edit'})[0])
    await user.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Save'}))
    await user.click(screen.getAllByRole('button', {name: 'Edit'})[0])
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(calls('PATCH')).toHaveLength(0)
  })

  it('asks before voiding and voids only after confirmation', async () => {
    const user = userEvent.setup()
    renderJob()
    await screen.findByText('Job information')
    await user.click(screen.getByRole('button', {name: 'Finance'}))

    await user.click(screen.getAllByRole('button', {name: 'Void'})[0])
    await user.click(within(screen.getByRole('dialog', {name: 'Void revenue item?'})).getByRole('button', {name: 'Cancel'}))
    expect(calls('POST')).toHaveLength(0)

    await user.click(screen.getAllByRole('button', {name: 'Void'})[0])
    await user.click(within(screen.getByRole('dialog', {name: 'Void revenue item?'})).getByRole('button', {name: 'Void'}))
    expect(calls('POST')[0][0]).toMatch(/\/jobs\/1\/revenue-items\/1\/void$/)
    expect(globalThis.confirm).not.toHaveBeenCalled()
  })

  it('records a payment with amount and reference in one dialog', async () => {
    const user = userEvent.setup()
    renderJob()
    await screen.findByText('Job information')
    await user.click(screen.getByRole('button', {name: 'Finance'}))
    await user.click(screen.getByRole('button', {name: 'Record payment'}))

    const dialog = screen.getByRole('dialog', {name: 'Record payment for INV-001'})
    const amount = within(dialog).getByLabelText(/Amount received/) as HTMLInputElement
    expect(amount.value).toBe('3000')
    await user.clear(amount)
    await user.type(amount, '1500')
    await user.type(within(dialog).getByLabelText(/Reference/), 'UNC-77')
    await user.click(within(dialog).getByRole('button', {name: 'Record payment'}))

    const [[url, init]] = calls('POST')
    expect(url).toMatch(/\/invoices\/1\/payments$/)
    expect(JSON.parse(init.body as string)).toEqual({paid_amount: 1500, paid_currency: 'USD', reference: 'UNC-77'})
  })
})
