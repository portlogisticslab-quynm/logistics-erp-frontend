import {t} from './i18n'
import type {LoginResponse, User} from './types'

export const BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1'

// The short-lived access token (15 min) is kept here; the long-lived refresh token is an HttpOnly cookie the
// browser sends only to /auth on the API, so page scripts can never read it.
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
  let msg = t('Request failed')
  try {
    const j = await r.json()
    // Known API messages are shown in the user's language (src/i18n.vi.ts); others as the API wrote them.
    msg = typeof j.detail === 'string' ? t(j.detail) : JSON.stringify(j.detail ?? j)
  } catch { /* keep default message */ }
  throw new Error(msg)
}

function authHeaders(extra: Record<string, string> = {}) {
  const headers: Record<string, string> = {...extra}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

// Public auth endpoints: a 401 there is an answer (e.g. wrong password), not an expired session.
const NO_REFRESH = ['/auth/login', '/auth/mfa/verify', '/auth/mfa/setup/pending', '/auth/mfa/enable', '/auth/access-login', '/auth/refresh', '/auth/logout', '/auth/forgot-password', '/auth/reset-password']

let refreshing: Promise<boolean> | null = null

/** Get a new access token from the refresh cookie. Concurrent callers share one request. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const r = await fetch(`${BASE}/auth/refresh`, {method: 'POST', credentials: 'include'})
      if (!r.ok) return false
      const data = await r.json() as LoginResponse
      setToken(data.access_token)
      storeUser(data.user)
      return true
    } catch {
      return false
    } finally {
      refreshing = null
    }
  })()
  return refreshing
}

function endSession() {
  logout()
  if (location.pathname !== '/login') location.href = '/login'
}

/** fetch with the access token; on 401 refresh the session once and retry. */
async function send(path: string, init: RequestInit, extraHeaders: Record<string, string> = {}): Promise<Response> {
  const go = () => fetch(`${BASE}${path}`, {...init, credentials: 'include', headers: authHeaders({...extraHeaders, ...(init.headers as Record<string, string> || {})})})
  let r = await go()
  if (r.status === 401 && !NO_REFRESH.includes(path)) {
    if (await refreshSession()) r = await go()
    if (r.status === 401) endSession()
  }
  return r
}

export async function api<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const r = await send(path, options, {'Content-Type': 'application/json'})
  if (!r.ok) await fail(r)
  return (r.status === 204 ? null : await r.json()) as T
}

export async function uploadApi<T = unknown>(path: string, formData: FormData, method: 'POST' | 'PUT' = 'POST'): Promise<T> {
  const r = await send(path, {method, body: formData})
  if (!r.ok) await fail(r)
  return r.json() as Promise<T>
}

/**
 * Download a file through a short-lived link from the API (`.../download-link`). With R2 the link goes straight to
 * the bucket; with local storage it is a signed `/api/v1/files/...` address on the API. Either way the browser
 * downloads it directly, so large files are not held in page memory.
 */
export async function downloadViaLink(linkPath: string) {
  const {url} = await api<{url: string; expires_in: number; file_name: string}>(linkPath)
  const a = document.createElement('a')
  a.href = url.startsWith('/') ? new URL(BASE, location.origin).origin + url : url
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/** A file the API serves to signed-in users (e.g. the company logo), or null when it answers 404. */
export async function fetchBlob(path: string): Promise<Blob | null> {
  const r = await send(path, {method: 'GET'})
  if (r.status === 404) return null
  if (!r.ok) await fail(r)
  return r.blob()
}

/**
 * Download a file the API returns directly (e.g. a quotation PDF): fetched with the access token, then saved under
 * the name from Content-Disposition (or `fallbackName`). Returns the response headers (e.g. export counts).
 */
export async function downloadFile(path: string, fallbackName: string): Promise<Headers> {
  const r = await send(path, {method: 'GET'})
  if (!r.ok) await fail(r)
  const blob = await r.blob()
  const header = r.headers.get('Content-Disposition') || ''
  const match = /filename\*=UTF-8''([^;]+)/i.exec(header) || /filename="([^"]+)"/i.exec(header)
  const name = match ? decodeURIComponent(match[1]) : fallbackName
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  return r.headers
}

/** Sign out: revoke the refresh cookie on the server, then forget the local session. */
export async function signOut() {
  try {
    await fetch(`${BASE}/auth/logout`, {method: 'POST', credentials: 'include'})
  } catch { /* offline: the local session is cleared anyway */ }
  logout()
  // Behind Cloudflare Access the login page would sign straight back in; remember that the user chose to leave.
  try { sessionStorage.setItem(SIGNED_OUT, '1') } catch { /* storage disabled */ }
  location.href = '/login'
}

const SIGNED_OUT = 'signed_out'

/**
 * Sign in with the Cloudflare Access identity, when the site sits behind Access (staging). Returns false when the
 * API has Access sign-in turned off (404) or the user just signed out; throws with the API's message otherwise.
 */
export async function accessLogin(): Promise<boolean> {
  try { if (sessionStorage.getItem(SIGNED_OUT)) return false } catch { /* storage disabled */ }
  let r: Response
  try {
    r = await fetch(`${BASE}/auth/access-login`, {method: 'POST', credentials: 'include'})
  } catch {
    return false
  }
  if (r.status === 404 || r.status === 405) return false
  if (!r.ok) await fail(r)
  const data = await r.json() as LoginResponse
  setToken(data.access_token)
  storeUser(data.user)
  return true
}

/** Forget the "signed out" mark, so the next visit may sign in through Cloudflare Access again. */
export function clearSignedOut() { try { sessionStorage.removeItem(SIGNED_OUT) } catch { /* storage disabled */ } }
