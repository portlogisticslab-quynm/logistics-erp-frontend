import {FormEvent, useCallback, useEffect, useState} from 'react'
import {api} from '../api'
import {useCan} from '../auth'
import {useDialog} from '../dialog'
import {day, errorMessage} from '../format'
import {refreshMasterData} from '../masterData'
import type {MasterItem, VatRate} from '../types'
import {t} from '../i18n'
import {refreshVat, vatLabel, vatOptions} from '../vat'

const EMPTY = {code: '', name: '', kind: 'RATE', rate: '', valid_from: '', valid_to: ''}

/** VAT codes with their rates by period, and the default VAT code of each charge code. */
export default function VatRates() {
  const canEdit = useCan()('vat.edit')
  const dialog = useDialog()
  const [rates, setRates] = useState<VatRate[]>([])
  const [charges, setCharges] = useState<MasterItem[]>([])
  const [f, setF] = useState(EMPTY)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    try {
      const [r, c] = await Promise.all([api<VatRate[]>('/vat-rates'), api<MasterItem[]>('/master-data?kind=charge_code')])
      setRates(r)
      setCharges(c)
    } catch (e) {
      setError(errorMessage(e, 'Unable to load VAT rates'))
    }
  }, [])
  useEffect(() => { void load() }, [load])

  async function run(fn: () => Promise<unknown>, msg: string) {
    setError('')
    setNotice('')
    try {
      await fn()
      refreshVat()
      refreshMasterData()
      await load()
      setNotice(msg)
      return true
    } catch (e) {
      setError(errorMessage(e, 'Operation failed'))
      return false
    }
  }

  function add(e: FormEvent) {
    e.preventDefault()
    const body = {...f, rate: f.kind === 'RATE' ? f.rate : '0', valid_to: f.valid_to || null}
    void run(() => api('/vat-rates', {method: 'POST', body: JSON.stringify(body)}), t('VAT rate saved. Lines using that code were recalculated.'))
      .then(ok => { if (ok) setF(EMPTY) })
  }

  async function editRate(x: VatRate) {
    const v = await dialog.form(t('Edit {code} from {date}', {code: x.code, date: day(x.valid_from)}), [
      {name: 'name', label: t('Name'), value: x.name, required: true},
      ...(x.kind === 'RATE' ? [{name: 'rate', label: t('Rate (%)'), type: 'number' as const, step: '0.01', min: 0, value: x.rate, required: true}] : []),
      {name: 'valid_to', label: t('Valid to (empty: no end)'), type: 'date', value: x.valid_to},
    ])
    if (!v) return
    const body: Record<string, unknown> = {name: v.name, valid_to: v.valid_to || null}
    if (x.kind === 'RATE') body.rate = v.rate
    await run(() => api(`/vat-rates/${x.id}`, {method: 'PATCH', body: JSON.stringify(body)}), t('VAT rate saved. Lines using that code were recalculated.'))
  }

  async function setChargeVat(x: MasterItem) {
    const v = await dialog.form(t('VAT of charge code {code}', {code: x.code}), [
      {name: 'vat_code', label: t('Default VAT code'), type: 'select', value: x.vat_code ?? '', options: [['', t('No VAT code')], ...vatOptions(rates)]},
      {name: 'vat_confirmed', label: t('Checked by the accountant'), type: 'select', value: 'yes', options: [['yes', t('Yes')], ['no', t('Not yet')]]},
    ])
    if (!v) return
    const body = {vat_code: v.vat_code || null, vat_confirmed: v.vat_confirmed === 'yes'}
    await run(() => api(`/master-data/${x.id}/vat`, {method: 'PATCH', body: JSON.stringify(body)}), t('{code} saved. New lines take this VAT code.', {code: x.code}))
  }

  const toConfirm = charges.filter(x => !x.vat_confirmed).length
  return <>
    <div className="pageTitle">
      <div>
        <h2>{t('VAT')}</h2>
        <p>{t('Amounts on charge lines are before VAT. A line takes the rate of its own date, so a change in the law is a new period, not an edit of the old one.')}</p>
      </div>
    </div>
    {error && <div className="error">{error}</div>}
    {notice && <div className="success" role="status">{notice}</div>}

    <section>
      <h3>{t('VAT rates')}</h3>
      {canEdit && <form className="inlineForm" onSubmit={add}>
        <input placeholder={t('Code')} aria-label={t('VAT code')} value={f.code} onChange={e => setF({...f, code: e.target.value})} required/>
        <input placeholder={t('Name')} aria-label={t('VAT name')} value={f.name} onChange={e => setF({...f, name: e.target.value})} required/>
        <select aria-label={t('Type')} value={f.kind} onChange={e => setF({...f, kind: e.target.value})}>
          <option value="RATE">{t('Rate')}</option><option value="KCT">{t('Not subject to VAT')}</option><option value="KKKNT">{t('Not declared / not paid')}</option>
        </select>
        {f.kind === 'RATE' && <input type="number" step="0.01" min="0" max="100" placeholder={t('Rate (%)')} aria-label={t('Rate (%)')} value={f.rate} onChange={e => setF({...f, rate: e.target.value})} required/>}
        <label className="dateFilter">{t('From')}<input type="date" value={f.valid_from} onChange={e => setF({...f, valid_from: e.target.value})} required/></label>
        <label className="dateFilter">{t('To')}<input type="date" value={f.valid_to} onChange={e => setF({...f, valid_to: e.target.value})}/></label>
        <button>{t('Add rate')}</button>
      </form>}
      <div className="table vatTable">
        <div className="tr th"><span>{t('Code')}</span><span>{t('Name')}</span><span>{t('Rate')}</span><span>{t('Period')}</span><span>{t('Actions')}</span></div>
        {rates.length === 0 && <div className="tr"><span>{t('No VAT rates')}</span></div>}
        {rates.map(x => <div className={`tr ${x.current ? '' : 'muted'}`} key={x.id}>
          <span><b>{x.code}</b>{x.current && <small className="fx">{t('in force today')}</small>}</span>
          <span>{t(x.name)}</span>
          <span>{vatLabel(x.kind, x.rate)}</span>
          <span>{day(x.valid_from)} → {x.valid_to ? day(x.valid_to) : t('no end')}</span>
          <span>{canEdit && <button className="secondary" onClick={() => void editRate(x)}>{t('Edit')}</button>}</span>
        </div>)}
      </div>
    </section>

    <section>
      <h3>{t('Default VAT of charge codes')}</h3>
      {toConfirm > 0 && <div className="error pageAlert" role="alert">{t('{n} charge code(s) still use a suggested VAT code that the accountant has not checked.', {n: toConfirm})}</div>}
      <div className="table chargeVatTable">
        <div className="tr th"><span>{t('Code')}</span><span>{t('Name')}</span><span>{t('VAT')}</span><span>{t('Checked')}</span><span>{t('Actions')}</span></div>
        {charges.map(x => <div className="tr" key={x.id}>
          <span><b>{x.code}</b></span>
          <span>{x.name}</span>
          <span>{x.vat_code || '—'}</span>
          <span>{x.vat_confirmed ? t('Confirmed') : <i className="status draft">{t('To be confirmed by the accountant')}</i>}</span>
          <span>{canEdit && <button className="secondary" onClick={() => void setChargeVat(x)}>{t('Set VAT')}</button>}</span>
        </div>)}
      </div>
    </section>
    {dialog.element}
  </>
}
