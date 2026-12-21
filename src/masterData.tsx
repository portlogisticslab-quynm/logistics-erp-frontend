import {useEffect, useState} from 'react'
import {api} from './api'
import type {MasterItem, MasterKind} from './types'

// Loaded once per page load and shared by every form; `refreshMasterData()` after the lists change.
let cache: Promise<MasterItem[]> | null = null

export function refreshMasterData() { cache = null }

export function useMasterData() {
  const [items, setItems] = useState<MasterItem[]>([])
  useEffect(() => {
    let alive = true
    cache ??= api<MasterItem[]>('/master-data')
      .then(list => (Array.isArray(list) ? list : []))
      .catch(() => { cache = null; return [] })
    void cache.then(list => { if (alive) setItems(list) })
    return () => { alive = false }
  }, [])
  return (kind: MasterKind, category?: string) =>
    items.filter(x => x.kind === kind && (!category || !x.category || x.category === category || x.category === 'BOTH'))
}

type ListProps = {id: string; items: MasterItem[]}

/** Suggestions for a text box (ports, carriers, suppliers): users pick from the list but may still type. */
export function MasterDatalist({id, items}: ListProps) {
  return <datalist id={id}>{items.map(x => <option key={x.id} value={x.code}>{x.name}</option>)}</datalist>
}

type SelectProps = {
  name: string; items: MasterItem[]; defaultValue?: string; fallback?: string[]; label?: string
  value?: string; onChange?: (v: string) => void
}

/** A select for strict lists (charge codes, currencies, container types). Falls back to a fixed list while the
 * master data is empty, and always offers the current value so old records stay editable. */
export function MasterSelect({name, items, defaultValue, fallback = [], label, value, onChange}: SelectProps) {
  const codes = items.length ? items.map(x => [x.code, `${x.code} - ${x.name}`]) : fallback.map(c => [c, c])
  const current = value ?? defaultValue
  if (current && !codes.some(([c]) => c === current)) codes.unshift([current, current])
  const controlled = value !== undefined
  return <select
    name={name}
    aria-label={label || name}
    {...(controlled ? {value, onChange: e => onChange?.(e.target.value)} : {defaultValue})}
  >
    {codes.map(([c, text]) => <option key={c} value={c}>{text}</option>)}
  </select>
}
