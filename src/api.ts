import type {User} from './types'

export const BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1'

export function getToken() { return localStorage.getItem('token') || '' }
export function setToken(t: string) { localStorage.setItem('token', t) }
export function logout() { localStorage.removeItem('token'); localStorage.removeItem('user') }

export function getStoredUser(): User | null {
  try {
    const u = JSON.parse(localStorage.getItem('user') || 'null')
    return u && typeof u === 'object' && typeof u.email === 'string' ? u as User : null
  } catch {
    return null
  }
}
export function storeUser(u: User) { localStorage.setItem('user', JSON.stringify(u)) }

async function fail(r: Response): Promise<never> {
  let msg = 'Request failed'
  try {
    const j = await r.json()
    msg = typeof j.detail === 'string' ? j.detail : JSON.stringify(j.detail ?? j)
  } catch { /* keep default message */ }
  throw new Error(msg)
}

function authHeaders(extra: Record<string, string> = {}) {
  const headers: Record<string, string> = {...extra}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

function handleUnauthorized(r: Response) {
  if (r.status === 401) {
    logout()
    if (location.pathname !== '/login') location.href = '/login'
  }
}

export async function api<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = authHeaders({'Content-Type': 'application/json', ...(options.headers as Record<string, string> || {})})
  const r = await fetch(`${BASE}${path}`, {...options, headers})
  handleUnauthorized(r)
  if (!r.ok) await fail(r)
  return (r.status === 204 ? null : await r.json()) as T
}

export async function uploadApi<T = unknown>(path: string, formData: FormData): Promise<T> {
  const r = await fetch(`${BASE}${path}`, {method: 'POST', headers: authHeaders(), body: formData})
  handleUnauthorized(r)
  if (!r.ok) await fail(r)
  return r.json() as Promise<T>
}

export async function downloadApi(path: string, filename: string) {
  const r = await fetch(`${BASE}${path}`, {headers: authHeaders()})
  if (!r.ok) await fail(r)
  const url = URL.createObjectURL(await r.blob())
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
