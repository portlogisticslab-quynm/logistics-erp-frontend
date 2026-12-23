import {FormEvent, useCallback, useEffect, useState} from 'react'
import {api, fetchBlob, uploadApi} from '../api'
import {errorMessage} from '../format'
import type {CompanyProfile, CompanySettings, EInvoiceSettings, ReminderSettings} from '../types'
import {t, tk} from '../i18n'

type ProfileField = Exclude<keyof CompanyProfile, 'has_logo'>
const PROFILE: [ProfileField, string, number][] = [
  ['legal_name', tk('Legal name'), 255], ['address', tk('Address'), 500], ['tax_code', tk('Tax code'), 40],
  ['phone', tk('Phone'), 80], ['email', tk('Email'), 255], ['website', tk('Website'), 255],
]

const DOCS: [string, string][] = [['job', tk('Job')], ['quotation', tk('Quotation')], ['invoice', tk('Invoice')], ['debit_note', tk('Debit note')], ['credit_note', tk('Credit note')]]

export default function Settings() {
  const [s, setS] = useState<CompanySettings | null>(null)
  const [branch, setBranch] = useState('')
  const [templates, setTemplates] = useState<Record<string, string>>({})
  const [profile, setProfile] = useState<Record<ProfileField, string>>({} as Record<ProfileField, string>)
  const [reminders, setReminders] = useState<ReminderSettings>({enabled: true, cutoff_days: 2, due_days: 3})
  const [einv, setEinv] = useState<EInvoiceSettings | null>(null)
  const [einvPassword, setEinvPassword] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function show(data: CompanySettings) {
    setS(data)
    setBranch(data.branch_code || '')
    setTemplates(data.numbering)
    if (data.reminders) setReminders(data.reminders)
    setEinv(data.einvoice ?? null)
    setEinvPassword('')
    const p = data.profile
    setProfile({legal_name: p?.legal_name || '', address: p?.address || '', tax_code: p?.tax_code || '', phone: p?.phone || '',
      email: p?.email || '', website: p?.website || '', bank_details: p?.bank_details || ''})
  }

  const loadLogo = useCallback(async () => {
    // The logo is served to signed-in users only, so it is fetched with the token and shown from a blob.
    let url = ''
    try {
      const blob = await fetchBlob('/settings/logo')
      if (blob) url = URL.createObjectURL(blob)
    } catch { /* no preview; the page still works */ }
    setLogoUrl(old => { if (old) URL.revokeObjectURL(old); return url })
  }, [])

  useEffect(() => {
    api<CompanySettings>('/settings').then(show).catch(e => setError(errorMessage(e, 'Unable to load settings')))
    void loadLogo()
  }, [loadLogo])

  /** The password goes only when typed (empty field = keep the saved one); it is never shown again. */
  function einvoiceBody() {
    if (!einv) return undefined
    return {series: einv.series ?? '', username: einv.username ?? '', send_email: einv.send_email, ...(einvPassword ? {password: einvPassword} : {})}
  }

  async function testEInvoice() {
    setError('')
    setNotice('')
    try {
      const r = await api<{message: string}>('/settings/einvoice/test', {method: 'POST'})
      setNotice(t(r.message))
    } catch (err) {
      setError(errorMessage(err, 'Unable to connect to meInvoice'))
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')
    try {
      show(await api<CompanySettings>('/settings', {method: 'PUT', body: JSON.stringify({branch_code: branch, numbering: templates, profile, reminders, einvoice: einvoiceBody()})}))
      setNotice(t('Settings saved.'))
    } catch (err) {
      setError(errorMessage(err, 'Unable to save settings'))
    }
  }

  async function uploadLogo(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const file = (form.elements.namedItem('logo') as HTMLInputElement | null)?.files?.[0]
    if (!file) { setError(t('Select a file first.')); return }
    setError('')
    setNotice('')
    try {
      const fd = new FormData()
      fd.set('file', file)
      await uploadApi('/settings/logo', fd, 'PUT')
      form.reset()
      await loadLogo()
      setNotice(t('Logo saved.'))
    } catch (err) {
      setError(errorMessage(err, 'Unable to save the logo'))
    }
  }

  async function removeLogo() {
    setError('')
    try {
      await api('/settings/logo', {method: 'DELETE'})
      setLogoUrl('')
      setNotice(t('Logo removed.'))
    } catch (err) {
      setError(errorMessage(err, 'Unable to remove the logo'))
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
      <h3>{t('Company details on documents')}</h3>
      <p className="hint">{t('Printed in the header of quotations, booking confirmations, arrival notices, house B/L and debit notes.')}</p>
      {PROFILE.map(([key, label, max]) => <label key={key}>{t(label)}
        <input aria-label={t(label)} value={profile[key] || ''} maxLength={max} onChange={e => setProfile({...profile, [key]: e.target.value})}/>
      </label>)}
      <label>{t('Bank details')} <small>{t('printed on arrival notices and debit notes')}</small>
        <textarea aria-label={t('Bank details')} rows={4} maxLength={2000} value={profile.bank_details || ''} onChange={e => setProfile({...profile, bank_details: e.target.value})}/>
      </label>
      <h3>{t('Document numbers')}</h3>
      <label>{t('Branch code')} <small>{t('used as {BRANCH}; empty = company code {code}', {code: s.company.code})}</small>
        <input value={branch} onChange={e => setBranch(e.target.value)} maxLength={20} placeholder={s.company.code}/>
      </label>
      {DOCS.filter(([key]) => key in s.numbering).map(([key, label]) => <label key={key}>{t('{doc} template', {doc: t(label)})} <small>{t('next:')} <b>{s.preview[key]}</b></small>
        <input aria-label={t('{doc} template', {doc: t(label)})} value={templates[key] || ''} onChange={e => setTemplates({...templates, [key]: e.target.value})} required/>
      </label>)}
      <p className="hint">{t('Tokens: {BRANCH} {MODE} {DIR} {YYYY} {YY} {MM} and one {SEQn} (n = 3 to 9 digits). Each prefix counts on its own, so a template with {YYYY} starts again at 1 every year.')}</p>
      <h3>{t('E-mail reminders')}</h3>
      <p className="hint">{t('Every morning each person gets one e-mail: bookings close to their cut-off (operations and the Job\'s salesperson), invoices due soon or overdue (accounting and the Job\'s salesperson). Each reminder is sent once.')}</p>
      <label className="check checkRow"><input type="checkbox" checked={reminders.enabled} onChange={e => setReminders({...reminders, enabled: e.target.checked})}/> {t('Send e-mail reminders')}</label>
      <label>{t('Days before the cut-off')}
        <input type="number" aria-label={t('Days before the cut-off')} min={0} max={14} value={reminders.cutoff_days} onChange={e => setReminders({...reminders, cutoff_days: Number(e.target.value)})}/>
      </label>
      <label>{t('Days before an invoice is due')}
        <input type="number" aria-label={t('Days before an invoice is due')} min={0} max={30} value={reminders.due_days} onChange={e => setReminders({...reminders, due_days: Number(e.target.value)})}/>
      </label>
      {einv && <>
        <h3>{t('E-invoices (MISA meInvoice)')}</h3>
        {einv.mode === 'off' && <p className="hint">{t('E-invoices are not turned on on this server (EINVOICE_BACKEND).')}</p>}
        {einv.mode === 'simulated' && <p className="simBanner">{t('SIMULATED mode: nothing is sent to MISA meInvoice and invoices have no legal value.')}</p>}
        <label>{t('Invoice series')} <small>{t('registered with the tax office, e.g. 1C26TYY')}</small>
          <input aria-label={t('Invoice series')} value={einv.series ?? ''} maxLength={20} placeholder="1C26TYY" onChange={e => setEinv({...einv, series: e.target.value.toUpperCase()})}/>
        </label>
        <label>{t('meInvoice user')}
          <input aria-label={t('meInvoice user')} value={einv.username ?? ''} maxLength={120} autoComplete="off" onChange={e => setEinv({...einv, username: e.target.value})}/>
        </label>
        <label>{t('meInvoice password')} <small>{einv.has_password ? t('saved; leave empty to keep it') : t('not saved yet')}</small>
          <input aria-label={t('meInvoice password')} type="password" value={einvPassword} maxLength={200} autoComplete="new-password" onChange={e => setEinvPassword(e.target.value)}/>
        </label>
        <label className="check checkRow"><input type="checkbox" checked={einv.send_email} onChange={e => setEinv({...einv, send_email: e.target.checked})}/> {t('meInvoice e-mails the invoice to the customer')}</label>
        {einv.mode !== 'off' && <button type="button" className="secondary" onClick={() => void testEInvoice()}>{t('Test the connection')}</button>}
      </>}
      <button>{t('Save settings')}</button>
    </form>
    <form className="stack settingsForm" onSubmit={e => void uploadLogo(e)}>
      <h3>{t('Logo')}</h3>
      {logoUrl ? <img className="logoPreview" src={logoUrl} alt={t('Company logo')}/> : <p className="muted">{t('No logo yet.')}</p>}
      <label>{t('PNG or JPEG, up to 2 MB')}
        <input name="logo" type="file" accept=".png,.jpg,.jpeg,image/png,image/jpeg" aria-label={t('Logo file')}/>
      </label>
      <div className="rowActions">
        <button>{t('Upload logo')}</button>
        {logoUrl && <button type="button" className="danger" onClick={() => void removeLogo()}>{t('Remove logo')}</button>}
      </div>
    </form>
  </>
}
