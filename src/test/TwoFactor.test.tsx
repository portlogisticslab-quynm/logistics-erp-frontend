import {cleanup, fireEvent, render, screen, waitFor, within} from '@testing-library/react'
import {MemoryRouter} from 'react-router-dom'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import App from '../App'
import {getToken, setToken, storeUser} from '../api'
import {jsonResponse, makeUser} from './fixtures'

const user = {id: 1, email: 'me@ose.vn', full_name: 'Me', role: 'admin', permissions: []}
const session = {access_token: 'tok', token_type: 'bearer', expires_in: 900, user}
const setup = {secret: 'ABCDEF', otpauth_uri: 'otpauth://totp/x', qr: 'data:image/svg+xml;base64,AA==', setup_token: 'st'}

type Handler = (url: string, init: RequestInit) => Response
function routeFetch(routes: Record<string, Handler>) {
  return vi.fn(async (url: string, init: RequestInit = {}) => {
    const path = new URL(url, 'http://localhost').pathname.replace(/^\/api\/v1/, '')
    const h = routes[path]
    return h ? h(url, init) : jsonResponse({detail: 'Not Found'}, 404)
  })
}
const body = (f: ReturnType<typeof routeFetch>, path: string) => {
  const call = f.mock.calls.find(([u]) => new URL(u as string, 'http://localhost').pathname.endsWith(path))
  return call ? JSON.parse(String((call[1] as RequestInit).body)) : undefined
}

async function signIn() {
  fireEvent.change(await screen.findByLabelText('Email'), {target: {value: 'me@ose.vn'}})
  fireEvent.change(screen.getByLabelText('Password'), {target: {value: 'secret-pass'}})
  fireEvent.click(screen.getByRole('button', {name: 'Sign in'}))
}

describe('two-factor sign-in', () => {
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

  it('asks for the code after the password and signs in with it', async () => {
    const f = routeFetch({
      '/auth/login': () => jsonResponse({mfa_required: 'code', mfa_token: 'pending'}),
      '/auth/mfa/verify': (_u, init) => JSON.parse(String(init.body)).code === '123456'
        ? jsonResponse(session) : jsonResponse({detail: 'Invalid two-factor code'}, 401),
    })
    vi.stubGlobal('fetch', f)
    render(<MemoryRouter initialEntries={['/login']}><App/></MemoryRouter>)
    await signIn()
    const code = await screen.findByLabelText('Code')
    expect(getToken()).toBeFalsy()
    fireEvent.change(code, {target: {value: '000000'}})
    fireEvent.click(screen.getByRole('button', {name: 'Sign in'}))
    expect(await screen.findByText('Invalid two-factor code')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Code'), {target: {value: '123456'}})
    fireEvent.click(screen.getByRole('button', {name: 'Sign in'}))
    await waitFor(() => expect(assigned).toBe('/'))
    expect(getToken()).toBe('tok')
    expect(body(f, '/auth/mfa/verify')).toEqual({mfa_token: 'pending', code: '000000'})
  })

  it('sets 2FA up during sign-in when the role requires it, then shows the recovery codes', async () => {
    const f = routeFetch({
      '/auth/login': () => jsonResponse({mfa_required: 'setup', mfa_token: 'pending'}),
      '/auth/mfa/setup/pending': () => jsonResponse(setup),
      '/auth/mfa/enable': () => jsonResponse({recovery_codes: ['aaaaa-bbbbb', 'ccccc-ddddd'], session}),
    })
    vi.stubGlobal('fetch', f)
    render(<MemoryRouter initialEntries={['/login']}><App/></MemoryRouter>)
    await signIn()
    expect(await screen.findByAltText('QR code for the authenticator app')).toBeTruthy()
    expect(screen.getByText('ABCDEF')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('2. Enter the 6-digit code the app shows'), {target: {value: '123 456'}})
    fireEvent.click(screen.getByRole('button', {name: 'Turn on'}))
    expect(await screen.findByText('aaaaa-bbbbb')).toBeTruthy()
    expect(body(f, '/auth/mfa/enable')).toEqual({setup_token: 'st', code: '123456'})
    expect(assigned).toBe('')
    fireEvent.click(screen.getByRole('button', {name: 'I have saved the codes'}))
    await waitFor(() => expect(assigned).toBe('/'))
    expect(getToken()).toBe('tok')
  })
})

describe('account page and user admin', () => {
  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  function signedIn(mfa: {enabled: boolean; required: boolean; recovery_left: number}, path: string, routes: Record<string, Handler> = {}) {
    const me = makeUser('admin', ['user.manage'], {mfa})
    setToken('tok')
    storeUser(me)
    const f = routeFetch({'/auth/me': () => jsonResponse(me), ...routes})
    vi.stubGlobal('fetch', f)
    render(<MemoryRouter initialEntries={[path]}><App/></MemoryRouter>)
    return f
  }

  it('cannot turn 2FA off when the role requires it', async () => {
    signedIn({enabled: true, required: true, recovery_left: 7}, '/account/two-factor')
    expect(await screen.findByText('Recovery codes left: 7')).toBeTruthy()
    expect(screen.queryByRole('button', {name: 'Turn off'})).toBeNull()
  })

  it('turns 2FA off with password and code when allowed', async () => {
    const f = signedIn({enabled: true, required: false, recovery_left: 10}, '/account/two-factor', {'/auth/mfa/disable': () => jsonResponse({ok: true})})
    fireEvent.change(await screen.findByLabelText('Password'), {target: {value: 'pw'}})
    fireEvent.change(screen.getByLabelText('Code'), {target: {value: '123456'}})
    fireEvent.click(screen.getByRole('button', {name: 'Turn off'}))
    expect(await screen.findByText('Two-factor sign-in is off.')).toBeTruthy()
    expect(body(f, '/auth/mfa/disable')).toEqual({password: 'pw', code: '123456'})
  })

  it('lets an admin reset a user\'s 2FA after confirming', async () => {
    const other = {id: 2, email: 'acc@ose.vn', full_name: 'Acc', role: 'accounting', is_active: true, must_change_password: false, created_at: '2026-12-01T00:00:00Z', totp_enabled_at: '2026-12-20T00:00:00Z'}
    const f = signedIn({enabled: true, required: true, recovery_left: 10}, '/users', {
      '/users': () => jsonResponse([other]),
      '/users/login-events': () => jsonResponse([]),
      '/users/2/reset-mfa': () => jsonResponse({ok: true}),
    })
    expect(await screen.findByText(/2FA on/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', {name: 'Reset two-factor'}))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', {name: 'Reset two-factor'}))
    expect(await screen.findByText('Two-factor sign-in reset for acc@ose.vn.')).toBeTruthy()
    expect(f.mock.calls.some(([u, i]) => String(u).endsWith('/users/2/reset-mfa') && (i as RequestInit).method === 'POST')).toBe(true)
  })
})
