import {FormEvent, useEffect, useState} from 'react'
import {api} from '../api'
import {errorMessage} from '../format'
import type {CompanySettings} from '../types'
import {t, tk} from '../i18n'

const DOCS: [string, string][] = [['job', tk('Job')], ['quotation', tk('Quotation')], ['invoice', tk('Invoice')], ['debit_note', tk('Debit note')], ['credit_note', tk('Credit note')]]

export default function Settings() {
  const [s, setS] = useState<CompanySettings | null>(null)
  const [branch, setBranch] = useState('')
  const [templates, setTemplates] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function show(data: CompanySettings) {
    setS(data)
    setBranch(data.branch_code || '')
    setTemplates(data.numbering)
  }

  useEffect(() => {
    api<CompanySettings>('/settings').then(show).catch(e => setError(errorMessage(e, 'Unable to load settings')))
  }, [])

  async function save(e: FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')
    try {
      show(await api<CompanySettings>('/settings', {method: 'PUT', body: JSON.stringify({branch_code: branch, numbering: templates})}))
      setNotice(t('Settings saved.'))
    } catch (err) {
      setError(errorMessage(err, 'Unable to save settings'))
    }
  }

  if (!s) return error ? <div className="error">{error}</div> : <p>{t('Loading...')}</p>
  return <>
    <div className="pageTitle">
      <div>
        <h2>{t('Settings')}</h2>
        <p>{s.company.name} ({s.company.code})</p>
      </div>
    </div>
    {error && <div className="error">{error}</div>}
    {notice && <div className="success" role="status">{notice}</div>}
    <form className="stack settingsForm" onSubmit={save}>
      <h3>{t('Document numbers')}</h3>
      <label>{t('Branch code')} <small>{t('used as {BRANCH}; empty = company code {code}', {code: s.company.code})}</small>
        <input value={branch} onChange={e => setBranch(e.target.value)} maxLength={20} placeholder={s.company.code}/>
      </label>
      {DOCS.filter(([key]) => key in s.numbering).map(([key, label]) => <label key={key}>{t('{doc} template', {doc: t(label)})} <small>{t('next:')} <b>{s.preview[key]}</b></small>
        <input aria-label={t('{doc} template', {doc: t(label)})} value={templates[key] || ''} onChange={e => setTemplates({...templates, [key]: e.target.value})} required/>
      </label>)}
      <p className="hint">{t('Tokens: {BRANCH} {MODE} {DIR} {YYYY} {YY} {MM} and one {SEQn} (n = 3 to 9 digits). Each prefix counts on its own, so a template with {YYYY} starts again at 1 every year.')}</p>
      <button>{t('Save settings')}</button>
    </form>
  </>
}
