export const BASE = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1'
export function getToken(){ return localStorage.getItem('token') || '' }
export function setToken(t:string){ localStorage.setItem('token', t) }
export function logout(){ localStorage.removeItem('token'); localStorage.removeItem('user') }

async function fail(r:Response){
  let msg='Request failed'
  try{ const j=await r.json(); msg=j.detail||msg }catch{}
  throw new Error(msg)
}

export async function api(path:string, options:RequestInit={}){
  const headers: Record<string,string> = {'Content-Type':'application/json', ...(options.headers as Record<string,string> || {})}
  const token = getToken(); if(token) headers.Authorization = `Bearer ${token}`
  const r = await fetch(`${BASE}${path}`, {...options, headers})
  if(r.status===401){ logout(); if(location.pathname!='/login') location.href='/login' }
  if(!r.ok) await fail(r)
  return r.status===204?null:r.json()
}

export async function uploadApi(path:string, formData:FormData){
  const headers: Record<string,string> = {}
  const token = getToken(); if(token) headers.Authorization = `Bearer ${token}`
  const r = await fetch(`${BASE}${path}`, {method:'POST', headers, body:formData})
  if(r.status===401){ logout(); if(location.pathname!='/login') location.href='/login' }
  if(!r.ok) await fail(r)
  return r.json()
}

export async function downloadApi(path:string, filename:string){
  const headers: Record<string,string> = {}
  const token = getToken(); if(token) headers.Authorization = `Bearer ${token}`
  const r = await fetch(`${BASE}${path}`, {headers})
  if(!r.ok) await fail(r)
  const blob=await r.blob()
  const url=URL.createObjectURL(blob)
  const a=document.createElement('a'); a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove()
  URL.revokeObjectURL(url)
}
