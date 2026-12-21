import {cleanup, render, screen} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import App from '../App'
import {jsonResponse} from './fixtures'

const me = {id: 1, email: 'admin@ose.vn', full_name: 'OSE Admin', role: 'admin', company: {id: 1, code: 'OSE', name: 'Công ty OSE Việt Nam'}}

describe('App shell', () => {
  beforeEach(() => {
    localStorage.setItem('token', 't0k3n')
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/auth/me')) return jsonResponse(me)
      return jsonResponse({customers: 0, quotations: 0, jobs: 0, revenue: '0', cost: '0', profit: '0'})
    }))
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('shows the signed-in company from /auth/me and caches it', async () => {
    render(<MemoryRouter initialEntries={['/customers']}><App/></MemoryRouter>)
    expect(await screen.findByRole('heading', {level: 1, name: 'Công ty OSE Việt Nam'})).toBeTruthy()
    expect(screen.getByText('OSE Admin · admin')).toBeTruthy()
    expect(JSON.parse(localStorage.getItem('user') || '{}').company.code).toBe('OSE')
  })

  it('shows the cached company before /auth/me answers', () => {
    localStorage.setItem('user', JSON.stringify(me))
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    render(<MemoryRouter initialEntries={['/customers']}><App/></MemoryRouter>)
    expect(screen.getByRole('heading', {level: 1, name: 'Công ty OSE Việt Nam'})).toBeTruthy()
  })

  it('ignores a malformed cached user', () => {
    localStorage.setItem('user', '{}')
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    render(<MemoryRouter initialEntries={['/customers']}><App/></MemoryRouter>)
    expect(screen.getByRole('heading', {level: 1, name: 'Logistics ERP'})).toBeTruthy()
  })
})
