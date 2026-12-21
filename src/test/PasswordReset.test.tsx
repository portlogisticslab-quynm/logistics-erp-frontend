import {cleanup, render, screen} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, describe, expect, it, vi} from 'vitest'
import App from '../App'
import {jsonResponse} from './fixtures'

const renderAt = (path: string) => render(<MemoryRouter initialEntries={[path]}><App/></MemoryRouter>)

describe('forgotten password', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('links from sign-in and asks for a reset e-mail', async () => {
    const fetchMock = vi.fn(async (url: string) => url.endsWith('/auth/access-login') ? jsonResponse({detail: 'Not Found'}, 404) : jsonResponse({ok: true}, 202))
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    renderAt('/login')
    await user.click(await screen.findByRole('link', {name: 'Forgot password?'}))
    await user.type(screen.getByLabelText('Email'), 'me@ose.vn')
    await user.click(screen.getByRole('button', {name: 'Send link'}))
    expect(await screen.findByText(/a link to set a new password is on its way/)).toBeTruthy()
    expect(JSON.parse((fetchMock.mock.calls[1] as unknown as [string, RequestInit])[1].body as string)).toEqual({email: 'me@ose.vn'})
  })

  it('sets a new password from the e-mailed link without being signed in', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ok: true, email: 'me@ose.vn'}))
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    renderAt('/reset-password?token=abc123token')
    await user.type(screen.getByLabelText('New password'), 'A-new-pass-123')
    await user.type(screen.getByLabelText('Repeat new password'), 'A-new-pass-123')
    await user.click(screen.getByRole('button', {name: 'Set password'}))
    expect(await screen.findByText('Password set for me@ose.vn. You can sign in now.')).toBeTruthy()
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/\/auth\/reset-password$/)
    expect(JSON.parse(init.body as string)).toEqual({token: 'abc123token', new_password: 'A-new-pass-123'})
  })

  it('shows the error for an expired link', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({detail: 'This link is invalid or has expired'}, 400)))
    const user = userEvent.setup()
    renderAt('/reset-password?token=old')
    await user.type(screen.getByLabelText('New password'), 'A-new-pass-123')
    await user.type(screen.getByLabelText('Repeat new password'), 'A-new-pass-123')
    await user.click(screen.getByRole('button', {name: 'Set password'}))
    expect(await screen.findByText('This link is invalid or has expired')).toBeTruthy()
  })
})
