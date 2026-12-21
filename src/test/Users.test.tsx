import {cleanup, render, screen, waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import App from '../App'
import {admin, jsonResponse, ops} from './fixtures'

const people = [
  {id: 1, email: 'admin@ose.vn', full_name: 'Admin', role: 'admin', is_active: true, must_change_password: false, created_at: '2026-12-01T00:00:00Z'},
  {id: 2, email: 'ops@ose.vn', full_name: 'Ops', role: 'ops', is_active: true, must_change_password: false, created_at: '2026-12-01T00:00:00Z'},
]

function renderAt(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><App/></MemoryRouter>)
}

describe('users and passwords', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  let me = admin

  beforeEach(() => {
    localStorage.setItem('token', 't0k3n')
    fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/me')) return jsonResponse(me)
      if (url.endsWith('/auth/change-password')) return jsonResponse({...me, must_change_password: false})
      if (url.endsWith('/users') && init?.method === 'POST') return jsonResponse({...people[1], id: 3, email: 'new@ose.vn', temporary_password: 'Temp-Pass-123'}, 201)
      if (url.endsWith('/users')) return jsonResponse(people)
      if (url.includes('/users/') && init?.method === 'PATCH') return jsonResponse(people[1])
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

  it('shows the Users menu to admins only', async () => {
    me = ops
    renderAt('/users')
    await screen.findByText('ops user · ops')
    expect(screen.queryByRole('link', {name: 'Users'})).toBeNull()
    expect(screen.queryByRole('heading', {name: 'Users'})).toBeNull()
  })

  it('creates a user and shows the temporary password once', async () => {
    const user = userEvent.setup()
    renderAt('/users')
    expect(await screen.findByText('ops@ose.vn')).toBeTruthy()
    expect(screen.getByText('Admin (you)')).toBeTruthy()
    await user.type(screen.getByPlaceholderText('Email'), 'new@ose.vn')
    await user.type(screen.getByPlaceholderText('Full name'), 'New')
    await user.click(screen.getByLabelText('Send invitation e-mail'))  // off: admin hands over a password
    await user.click(screen.getByRole('button', {name: 'Add user'}))
    expect(await screen.findByText(/Temporary password: Temp-Pass-123/)).toBeTruthy()
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/users') && init?.method === 'POST')!
    expect(JSON.parse(post[1].body as string)).toEqual({email: 'new@ose.vn', full_name: 'New', role: 'ops', password: null, send_invite: false})
  })

  it('invites by e-mail by default and shows the sign-in log', async () => {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/me')) return jsonResponse(me)
      if (url.endsWith('/login-events')) return jsonResponse([{id: 1, email: 'ops@ose.vn', ip: '1.2.3.4', success: false, reason: 'bad_password', created_at: '2026-12-21T01:00:00Z'}])
      if (url.endsWith('/users') && init?.method === 'POST') return jsonResponse({...people[1], id: 3, email: 'new@ose.vn', invitation_sent: true}, 201)
      if (url.endsWith('/users')) return jsonResponse(people)
      return jsonResponse([])
    })
    const user = userEvent.setup()
    renderAt('/users')
    expect(await screen.findByText('Wrong password')).toBeTruthy()
    expect(screen.getByText('1.2.3.4')).toBeTruthy()
    expect(screen.queryByPlaceholderText('Password (empty: generate)')).toBeNull()
    await user.type(screen.getByPlaceholderText('Email'), 'new@ose.vn')
    await user.type(screen.getByPlaceholderText('Full name'), 'New')
    await user.click(screen.getByRole('button', {name: 'Add user'}))
    expect(await screen.findByText(/invitation e-mail .* was sent/)).toBeTruthy()
    const post = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/users') && init?.method === 'POST')!
    expect(JSON.parse(post[1].body as string).send_invite).toBe(true)
  })

  it('locks another user but never yourself', async () => {
    const user = userEvent.setup()
    renderAt('/users')
    await screen.findByText('ops@ose.vn')
    expect(screen.getAllByRole('button', {name: 'Lock'})).toHaveLength(1)
    await user.click(screen.getByRole('button', {name: 'Lock'}))
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH')!
    expect(patch[0]).toMatch(/\/users\/2$/)
    expect(JSON.parse(patch[1].body as string)).toEqual({is_active: false})
  })

  it('forces a password change before anything else', async () => {
    me = {...ops, must_change_password: true}
    localStorage.setItem('user', JSON.stringify(me))
    const user = userEvent.setup()
    renderAt('/jobs')
    expect(screen.getByText(/temporary password/)).toBeTruthy()
    expect(screen.queryByRole('link', {name: 'Jobs'})).toBeNull()
    await user.type(screen.getByLabelText('Current password'), 'Temp-Pass-123')
    await user.type(screen.getByLabelText('New password'), 'short')
    await user.type(screen.getByLabelText('Repeat new password'), 'short')
    await user.click(screen.getByRole('button', {name: 'Change password'}))
    expect(screen.getByText(/at least 10 characters/)).toBeTruthy()

    await user.clear(screen.getByLabelText('New password'))
    await user.clear(screen.getByLabelText('Repeat new password'))
    await user.type(screen.getByLabelText('New password'), 'A-new-pass-123')
    await user.type(screen.getByLabelText('Repeat new password'), 'A-new-pass-123')
    await user.click(screen.getByRole('button', {name: 'Change password'}))
    await waitFor(() => expect(screen.getByRole('link', {name: 'Jobs'})).toBeTruthy())
    expect(JSON.parse(localStorage.getItem('user') || '{}').must_change_password).toBe(false)
  })
})
