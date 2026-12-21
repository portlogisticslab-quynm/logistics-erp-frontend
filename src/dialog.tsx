import {FormEvent, ReactElement, useEffect, useRef, useState} from 'react'
import {status as statusLabel, t} from './i18n'

export interface Field {
  name: string
  label: string
  type?: 'text' | 'number' | 'date' | 'datetime-local' | 'select' | 'textarea'
  value?: string | number | null
  options?: (string | [string, string])[]
  /** Show select options through the status translation. */
  statusOptions?: boolean
  required?: boolean
  step?: string
  min?: number
  list?: string
}

type Request =
  | {kind: 'form'; title: string; fields: Field[]; submit: string; resolve: (v: Record<string, string> | null) => void}
  | {kind: 'confirm'; title: string; message: string; submit: string; danger: boolean; resolve: (v: boolean) => void}

/**
 * In-page dialogs that replace the browser's prompt()/confirm(): one form with all fields, keyboard friendly
 * (Esc cancels, Enter saves), validated before it closes. Render `element` once in the page.
 */
export function useDialog() {
  const [req, setReq] = useState<Request | null>(null)

  const form = (title: string, fields: Field[], submit = t('Save')) =>
    new Promise<Record<string, string> | null>(resolve => setReq({kind: 'form', title, fields, submit, resolve}))

  const confirm = (title: string, message: string, opts: {submit?: string; danger?: boolean} = {}) =>
    new Promise<boolean>(resolve => setReq({kind: 'confirm', title, message, submit: opts.submit || t('Confirm'), danger: !!opts.danger, resolve}))

  const close = () => {
    if (req?.kind === 'form') req.resolve(null)
    if (req?.kind === 'confirm') req.resolve(false)
    setReq(null)
  }

  const element: ReactElement | null = req ? <DialogView req={req} onCancel={close} onDone={() => setReq(null)}/> : null
  return {form, confirm, element}
}

function DialogView({req, onCancel, onDone}: {req: Request; onCancel: () => void; onDone: () => void}) {
  const ref = useRef<HTMLFormElement>(null)
  useEffect(() => {
    const first = ref.current?.querySelector<HTMLElement>('input, select, textarea, button')
    first?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (req.kind === 'confirm') { req.resolve(true); onDone(); return }
    const data = Object.fromEntries([...new FormData(e.currentTarget).entries()].map(([k, v]) => [k, String(v)]))
    req.resolve(data)
    onDone()
  }

  return <div className="modalBackdrop" onMouseDown={e => { if (e.target === e.currentTarget) onCancel() }}>
    <form ref={ref} className="modal" role="dialog" aria-modal="true" aria-label={req.title} onSubmit={submit}>
      <h3>{req.title}</h3>
      {req.kind === 'confirm'
        ? <p>{req.message}</p>
        : req.fields.map(f => <label key={f.name}>{f.label}{renderField(f)}</label>)}
      <div className="modalActions">
        <button type="button" className="secondary" onClick={onCancel}>{t('Cancel')}</button>
        <button className={req.kind === 'confirm' && req.danger ? 'danger' : ''}>{req.submit}</button>
      </div>
    </form>
  </div>
}

function renderField(f: Field) {
  const value = f.value === null || f.value === undefined ? '' : String(f.value)
  const common = {name: f.name, 'aria-label': f.label, required: f.required, defaultValue: value}
  if (f.type === 'select') {
    const options = (f.options || []).map(o => (typeof o === 'string' ? [o, f.statusOptions ? statusLabel(o) : o] : o))
    if (value && !options.some(([v]) => v === value)) options.unshift([value, f.statusOptions ? statusLabel(value) : value])
    return <select {...common}>{options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>
  }
  if (f.type === 'textarea') return <textarea {...common} rows={3}/>
  return <input {...common} type={f.type || 'text'} step={f.step} min={f.min} list={f.list}/>
}
