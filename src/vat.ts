import {useEffect, useState} from 'react'
import {api} from './api'
import {money} from './format'
import {t} from './i18n'
import type {VatRate} from './types'

// Loaded once per page load; `refreshVat()` after the rates change.
let cache: Promise<VatRate[]> | null = null

export function refreshVat() { cache = null }

export function useVatRates() {
  const [rows, setRows] = useState<VatRate[]>([])
  useEffect(() => {
    let alive = true
    cache ??= api<VatRate[]>('/vat-rates')
      .then(list => (Array.isArray(list) ? list : []))
      .catch(() => { cache = null; return [] })
    void cache.then(list => { if (alive) setRows(list) })
    return () => { alive = false }
  }, [])
  return rows
}

/** "8%", "KCT" (not subject) or "KKKNT" (not declared). */
export function vatLabel(kind: string, rate: string | number | null | undefined) {
  if (kind === 'KCT' || kind === 'KKKNT') return kind
  return `${money(rate ?? 0)}%`
}

/** One option per VAT code, labelled with today's rate: [code, "STD · 8% · General rate ..."]. */
export function vatOptions(rows: VatRate[]): [string, string][] {
  const codes = [...new Set(rows.map(r => r.code))]
  return codes.map(code => {
    const r = rows.find(x => x.code === code && x.current) ?? rows.filter(x => x.code === code).at(-1)!
    return [code, `${code} · ${vatLabel(r.kind, r.rate)} · ${t(r.name)}`]
  })
}
