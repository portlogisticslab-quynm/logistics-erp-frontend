import {getLang, locale, t} from './i18n'
import type {Money} from './types'

/** 1.234.567,5 in Vietnamese, 1,234,567.5 in English. */
export const money = (v: Money | null | undefined) => Number(v || 0).toLocaleString(locale(), {maximumFractionDigits: 2})
/** An amount in the base currency (whole đồng). */
export const vnd = (v: Money | null | undefined) => `${Number(v || 0).toLocaleString(locale(), {maximumFractionDigits: 0})} VND`
/** Totals per original currency, e.g. "100 USD · 2.600.000 VND". */
export const byCurrency = (m: Record<string, Money> | undefined) =>
  Object.entries(m || {}).map(([cur, v]) => `${money(v)} ${cur}`).join(' · ')

const pad = (n: number) => String(n).padStart(2, '0')

/** A timestamp in the browser's time zone: 21/12/2026 15:40 (vi) or the English locale format. */
export function dateTime(v: string | null | undefined) {
  if (!v) return '—'
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return v
  if (getLang() === 'vi') return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
  return d.toLocaleString(locale())
}

/** A calendar date from the API (YYYY-MM-DD): 21/12/2026 in Vietnamese, unchanged in English. */
export function day(v: string | null | undefined) {
  if (!v) return '—'
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(v)
  if (!m) return v
  return getLang() === 'vi' ? `${m[3]}/${m[2]}/${m[1]}` : `${m[1]}-${m[2]}-${m[3]}`
}

export const isActive = (x: {status: string}) => x.status !== 'VOID'
export const errorMessage = (e: unknown, fallback: string) => (e instanceof Error && e.message) || t(fallback)

/** 20,00% (vi) or 20.00% (en). */
export const percent = (v: Money | null | undefined) =>
  `${Number(v || 0).toLocaleString(locale(), {minimumFractionDigits: 2, maximumFractionDigits: 2})}%`
