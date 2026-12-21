import {afterEach, describe, expect, it, vi} from 'vitest'
import {api} from '../api'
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
})
