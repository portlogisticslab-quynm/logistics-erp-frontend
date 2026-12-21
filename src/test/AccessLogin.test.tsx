import {cleanup, render, screen, waitFor} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import App from '../App'
import {getToken, signOut} from '../api'
import {jsonResponse} from './fixtures'

const renderLogin = () => render(<MemoryRouter initialEntries={['/login']}><App/></MemoryRouter>)
const user = {id: 1, email: 'me@ose.vn', full_name: 'Me', role: 'admin', permissions: []}

describe('sign-in through Cloudflare Access', () => {
  let assigned = ''
  beforeEach(() => {
    assigned = ''
    vi.stubGlobal('location', {...window.location, origin: 'http://localhost', pathname: '/login', set href(v: string) { assigned = v }, get href() { return 'http://localhost/login' }})
  })
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
    sessionStorage.clear()
  })

  it('signs in without a password when the API accepts the Access identity', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({access_token: 'tok', token_type: 'bearer', user}))
    vi.stubGlobal('fetch', fetchMock)
    renderLogin()
    await waitFor(() => expect(assigned).toBe('/'))
    expect(getToken()).toBe('tok')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/\/auth\/access-login$/)
    expect(init.credentials).toBe('include')
  })

  it('shows the password form when Access sign-in is off', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({detail: 'Not Found'}, 404)))
    renderLogin()
    expect(await screen.findByLabelText('Password')).toBeTruthy()
    expect(assigned).toBe('')
  })

  it('explains when the e-mail has no account', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({detail: 'This e-mail has no account in this app'}, 403)))
    renderLogin()
    expect(await screen.findByText('This e-mail has no account in this app')).toBeTruthy()
    expect(screen.getByLabelText('Password')).toBeTruthy()
  })

  it('does not sign straight back in after signing out', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ok: true}))
    vi.stubGlobal('fetch', fetchMock)
    await signOut()
    fetchMock.mockClear()
    renderLogin()
    expect(await screen.findByLabelText('Password')).toBeTruthy()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
