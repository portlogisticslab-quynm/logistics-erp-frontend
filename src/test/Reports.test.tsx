import {cleanup, render, screen, within} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import App from '../App'
import type {ProfitReport, VolumeReport} from '../types'
import {admin, jsonResponse, makeUser, page} from './fixtures'

const row = (o: Partial<ProfitReport['totals']>) => ({
  key: 'k', label: 'L', jobs: 1, revenue_vnd: '0', cost_vnd: '0', gross_profit_vnd: '0', margin_pct: null, lines_without_rate: 0, ...o,
})
const profit = (groupBy: string): ProfitReport => ({
  group_by: groupBy,
  rows: [row({key: '1', label: 'HPH-SEA-EXP-0001', job_id: 1, customer_name: 'Hai Phong Export', route: 'Hai Phong → Busan',
    revenue_vnd: '3500000', cost_vnd: '1500000', gross_profit_vnd: '2000000', margin_pct: '57.14', lines_without_rate: 1})],
  totals: row({key: 'total', label: 'Tổng cộng', revenue_vnd: '3500000', cost_vnd: '1500000', gross_profit_vnd: '2000000', margin_pct: '57.14', lines_without_rate: 1}),
})
const volume: VolumeReport = {
  group_by: 'month',
  rows: [{key: '2026-12', label: '2026-12', jobs: 2, containers: 3, teu: '5.25', gross_weight_kg: '12000', volume_cbm: '40'}],
  totals: {key: 'total', label: 'Tổng cộng', jobs: 2, containers: 3, teu: '5.25', gross_weight_kg: '12000', volume_cbm: '40'},
}

describe('reports and Excel exports', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let me = admin
  let downloads: string[]
  const urls = () => fetchMock.mock.calls.map(([u]) => String(u))

  beforeEach(() => {
    localStorage.setItem('token', 't0k3n')
    downloads = []
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { downloads.push(this.download) })
    fetchMock = vi.fn(async (url: string) => {
      const u = new URL(url)
      if (u.pathname.endsWith('/auth/me')) return jsonResponse(me)
      if (u.pathname.endsWith('/reports/misa-sales')) {
        return new Response('xlsx', {status: 200, headers: {
          'Content-Disposition': `attachment; filename="misa-ban-hang_${u.searchParams.get('date_from')?.replace(/-/g, '')}.xlsx"`,
          'X-Export-Summary': 'vouchers=3,rows=5,credit_notes=1,rows_with_notes=2',
        }})
      }
      if (u.searchParams.get('format') === 'xlsx') {
        const name = u.pathname.split('/').pop()
        return new Response('xlsx', {status: 200, headers: {'Content-Disposition': `attachment; filename="${name}_20261222-1200.xlsx"`}})
      }
      if (u.pathname.endsWith('/reports/profit')) return jsonResponse(profit(u.searchParams.get('group_by') || 'job'))
      if (u.pathname.endsWith('/reports/volume')) return jsonResponse(volume)
      if (u.pathname.endsWith('/jobs')) return jsonResponse(page([]))
      return jsonResponse([])
    })
    vi.stubGlobal('fetch', fetchMock)
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    localStorage.clear()
    me = admin
  })

  it('shows profit per Job in VND, switches grouping and volume, and exports Excel', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter initialEntries={['/reports']}><App/></MemoryRouter>)
    const link = await screen.findByText('HPH-SEA-EXP-0001')
    expect(link.getAttribute('href')).toBe('/jobs/1')
    const jobRow = link.closest('.tr') as HTMLElement
    expect(within(jobRow).getByText('2,000,000 VND')).toBeTruthy()
    expect(within(jobRow).getByText('57.14%')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('1 charge line(s) have no exchange rate yet')

    await user.selectOptions(screen.getByRole('combobox', {name: 'Group by'}), 'customer')
    await user.selectOptions(screen.getByRole('combobox', {name: 'Mode'}), 'SEA')
    await screen.findAllByText('Total')
    expect(urls().some(u => u.includes('/reports/profit?group_by=customer&mode=SEA'))).toBe(true)

    await user.click(screen.getByRole('button', {name: 'Export Excel'}))
    expect(urls().some(u => u.includes('/reports/profit?group_by=customer&format=xlsx&mode=SEA'))).toBe(true)
    expect(downloads).toEqual(['profit_20261222-1200.xlsx'])

    await user.click(screen.getByRole('button', {name: 'Volume'}))
    expect((await screen.findAllByText('5.25')).length).toBe(2)
    expect(urls().some(u => u.includes('/reports/volume?group_by=month'))).toBe(true)
  })

  it('exports a list with its current filters and hides reports without the permission', async () => {
    const user = userEvent.setup()
    me = makeUser('ops', ['job.view'])
    render(<MemoryRouter initialEntries={['/jobs?q=HPH&page=2']}><App/></MemoryRouter>)
    await user.click(await screen.findByRole('button', {name: 'Export Excel'}))
    const exported = urls().find(u => u.includes('format=xlsx')) as string
    expect(exported).toContain('/jobs?')
    expect(exported).toContain('q=HPH')
    expect(exported).not.toContain('page=')
    expect(downloads).toEqual(['jobs_20261222-1200.xlsx'])
    expect(screen.queryByRole('link', {name: 'Reports'})).toBeNull()
  })

  it('downloads the MISA file of a month for accounting roles only', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter initialEntries={['/reports']}><App/></MemoryRouter>)
    const month = await screen.findByLabelText('Month')
    await user.clear(month)
    await user.type(month, '2026-02')
    await user.click(screen.getByRole('button', {name: 'Download MISA file'}))
    expect(urls().some(u => u.includes('/reports/misa-sales?date_from=2026-02-01&date_to=2026-02-28'))).toBe(true)
    expect(downloads).toEqual(['misa-ban-hang_20260201.xlsx'])
    const status = await screen.findByRole('status')
    expect(status.textContent).toContain('3 voucher(s), 5 row(s), 1 credit note(s).')
    expect(status.textContent).toContain('2 row(s) to check')
    cleanup()

    me = makeUser('sales', ['report.view', 'job.view'])
    render(<MemoryRouter initialEntries={['/reports']}><App/></MemoryRouter>)
    await screen.findByText('HPH-SEA-EXP-0001')
    expect(screen.queryByRole('button', {name: 'Download MISA file'})).toBeNull()
  })
})
