import {afterEach, describe, expect, it, vi} from 'vitest'
import {api, refreshSession, signOut} from '../api'
import {jsonResponse} from './fixtures'

describe('api()', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('clears the session on 401', async () => {
    localStorage.setItem('token', 'expired')
    localStorage.setItem('user', '{}')
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({detail: 'Invalid token'}, 401)))
    await expect(api('/customers')).rejects.toThrow('Invalid token')
    expect(localStorage.getItem('token')).toBeNull()
    expect(localStorage.getItem('user')).toBeNull()
  })

  it('returns null for 204 responses', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(null, {status: 204})))
    await expect(api('/jobs/1/cargos/1', {method: 'DELETE'})).resolves.toBeNull()
  })

  it('formats validation errors', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({detail: [{msg: 'Field required'}]}, 422)))
    await expect(api('/customers', {method: 'POST'})).rejects.toThrow('Field required')
  })

  it('refreshes an expired access token once and retries', async () => {
    localStorage.setItem('token', 'old')
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/auth/refresh')) return jsonResponse({access_token: 'new', token_type: 'bearer', expires_in: 900, user: {id: 1, email: 'a@b.vn', full_name: 'A', role: 'admin'}})
      const auth = (init?.headers as Record<string, string>).Authorization
      return auth === 'Bearer new' ? jsonResponse([{id: 1}]) : jsonResponse({detail: 'Invalid token'}, 401)
    })
    vi.stubGlobal('fetch', fetchMock)
    await expect(api('/customers')).resolves.toEqual([{id: 1}])
    expect(localStorage.getItem('token')).toBe('new')
    const refreshCall = fetchMock.mock.calls.find(([url]) => url.endsWith('/auth/refresh'))!
    expect(refreshCall[1]?.credentials).toBe('include')
  })

  it('shares one refresh between concurrent requests', async () => {
    let refreshes = 0
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.endsWith('/auth/refresh')) { refreshes++; return jsonResponse({access_token: 'n', token_type: 'bearer', expires_in: 900, user: {id: 1, email: 'a@b.vn', full_name: 'A', role: 'admin'}}) }
      return jsonResponse({})
    }))
    await Promise.all([refreshSession(), refreshSession(), refreshSession()])
    expect(refreshes).toBe(1)
  })

  it('does not try to refresh after a wrong password', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({detail: 'Invalid email or password'}, 401))
    vi.stubGlobal('fetch', fetchMock)
    await expect(api('/auth/login', {method: 'POST'})).rejects.toThrow('Invalid email or password')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('signs out on the server and locally', async () => {
    localStorage.setItem('token', 't')
    const fetchMock = vi.fn(async () => new Response(null, {status: 204}))
    vi.stubGlobal('fetch', fetchMock)
    await signOut()
    expect((fetchMock.mock.calls[0] as unknown[])[0]).toMatch(/\/auth\/logout$/)
    expect(localStorage.getItem('token')).toBeNull()
  })
})
