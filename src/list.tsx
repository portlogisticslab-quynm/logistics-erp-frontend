import {ReactNode, useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {useSearchParams} from 'react-router-dom'
import {ChevronLeft, ChevronRight, Search} from 'lucide-react'
import {api, downloadFile} from './api'
import {errorMessage} from './format'
import {status, t} from './i18n'

/** One page of a server-side list (see the backend's app/pagination.py). */
export interface Page<T> {items: T[]; total: number; page: number; page_size: number}

export const PAGE_SIZE = 25

/**
 * Load a paged list. Search text, filters, sort and page live in the address bar, so a filtered list can be
 * bookmarked or shared and the Back button returns to it. Changing anything but the page goes back to page 1.
 */
export function usePagedList<T>(path: string, defaults: Record<string, string> = {}) {
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState<Page<T>>({items: [], total: 0, page: 1, page_size: PAGE_SIZE})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const query = params.toString()
  const defaultsKey = JSON.stringify(defaults)

  const load = useCallback(async () => {
    const q = new URLSearchParams({...JSON.parse(defaultsKey) as Record<string, string>, ...Object.fromEntries(new URLSearchParams(query))})
    if (!q.has('page_size')) q.set('page_size', String(PAGE_SIZE))
    try {
      setLoading(true)
      const page = await api<Page<T>>(`${path}?${q}`)
      setData(page && Array.isArray(page.items) ? page : {items: [], total: 0, page: 1, page_size: PAGE_SIZE})
      setError('')
    } catch (e) {
      setError(errorMessage(e, 'Unable to load the list'))
    } finally {
      setLoading(false)
    }
  }, [path, query, defaultsKey])
  useEffect(() => { void load() }, [load])

  const get = useCallback((key: string) => params.get(key) ?? '', [params])
  const set = useCallback((key: string, value: string) => {
    setParams(prev => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      if (key !== 'page') next.delete('page')
      return next
    }, {replace: key === 'q'})
  }, [setParams])
  const clear = useCallback(() => setParams(new URLSearchParams(), {replace: true}), [setParams])
  const filtered = useMemo(() => [...params.keys()].some(k => k !== 'page' && k !== 'tab'), [params])

  /** The whole list as an Excel file: same search, filters and sort, every page. */
  const exportXlsx = useCallback(async () => {
    const q = new URLSearchParams({...JSON.parse(defaultsKey) as Record<string, string>, ...Object.fromEntries(new URLSearchParams(query))})
    for (const key of ['page', 'page_size', 'tab']) q.delete(key)
    q.set('format', 'xlsx')
    try {
      setError('')
      await downloadFile(`${path}?${q}`, 'list.xlsx')
    } catch (e) {
      setError(errorMessage(e, 'Unable to export the list'))
    }
  }, [path, query, defaultsKey])

  return {data, rows: data.items, loading, error, reload: load, get, set, clear, filtered, exportXlsx}
}

type ListState = Pick<ReturnType<typeof usePagedList>, 'get' | 'set' | 'clear' | 'filtered'> & {exportXlsx?: () => Promise<void>}

/** Search box that waits until typing pauses before asking the server. */
export function SearchBox({list, placeholder}: {list: ListState; placeholder: string}) {
  const current = list.get('q')
  const [text, setText] = useState(current)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => { setText(current) }, [current])
  useEffect(() => () => clearTimeout(timer.current), [])
  return <label className="searchBox">
    <Search size={16} aria-hidden/>
    <input
      type="search" aria-label={t('Search')} placeholder={placeholder} value={text} maxLength={100}
      onChange={e => {
        const value = e.target.value
        setText(value)
        clearTimeout(timer.current)
        timer.current = setTimeout(() => list.set('q', value.trim()), 300)
      }}
    />
  </label>
}

/** A filter dropdown bound to one query parameter. */
export function FilterSelect({list, name, label, options, statuses = false}: {list: ListState; name: string; label: string; options: readonly (string | readonly [string, string])[]; statuses?: boolean}) {
  return <select aria-label={t('{label} filter', {label})} value={list.get(name)} onChange={e => list.set(name, e.target.value)}>
    <option value="">{t('{label}: all', {label})}</option>
    {options.map(o => {
      const [value, text] = typeof o === 'string' ? [o, statuses ? status(o) : o] : o
      return <option key={value} value={value}>{text}</option>
    })}
  </select>
}

export function DateFilter({list, name, label}: {list: ListState; name: string; label: string}) {
  return <label className="dateFilter">{label}<input type="date" aria-label={label} value={list.get(name)} onChange={e => list.set(name, e.target.value)}/></label>
}

export function ListToolbar({list, children}: {list: ListState; children?: ReactNode}) {
  return <div className="listToolbar">
    {children}
    {list.filtered && <button type="button" className="secondary" onClick={list.clear}>{t('Clear filters')}</button>}
    {list.exportXlsx && <button type="button" className="secondary exportButton" onClick={() => void list.exportXlsx?.()}>{t('Export Excel')}</button>}
  </div>
}

/** Column header that sorts by `field`; clicking again flips the direction. */
export function SortHeader({list, field, children}: {list: ListState; field: string; children: ReactNode}) {
  const sort = list.get('sort')
  const active = sort === field ? 'asc' : sort === `-${field}` ? 'desc' : ''
  return <span>
    <button
      type="button" className="sortHeader" aria-sort={active === 'asc' ? 'ascending' : active === 'desc' ? 'descending' : 'none'}
      onClick={() => list.set('sort', active === 'asc' ? `-${field}` : field)}
    >{children}{active === 'asc' ? ' ▲' : active === 'desc' ? ' ▼' : ''}</button>
  </span>
}

export function Pager({list, data}: {list: ListState; data: Page<unknown>}) {
  const pages = Math.max(1, Math.ceil(data.total / data.page_size))
  const first = data.total === 0 ? 0 : (data.page - 1) * data.page_size + 1
  const last = Math.min(data.total, data.page * data.page_size)
  return <div className="pager">
    <span>{data.total === 0 ? t('No results') : t('{first}–{last} of {total}', {first, last, total: data.total})}</span>
    <button type="button" className="secondary" aria-label={t('Previous page')} disabled={data.page <= 1} onClick={() => list.set('page', String(data.page - 1))}><ChevronLeft size={16}/></button>
    <span>{t('Page {page} / {pages}', {page: data.page, pages})}</span>
    <button type="button" className="secondary" aria-label={t('Next page')} disabled={data.page >= pages} onClick={() => list.set('page', String(data.page + 1))}><ChevronRight size={16}/></button>
  </div>
}

/** Empty / loading row for a table with `columns` cells. */
export function TableStatus({loading, count, columns, empty}: {loading: boolean; count: number; columns: number; empty: string}) {
  if (!loading && count > 0) return null
  return <div className="tr"><span className="muted">{loading ? t('Loading...') : empty}</span>{Array.from({length: columns - 1}, (_, i) => <span key={i}/>)}</div>
}
