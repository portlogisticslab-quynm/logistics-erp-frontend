import {FormEvent, useState} from 'react'
import {api} from '../api'
import {useCan} from '../auth'
import {dateTime, day, errorMessage, money} from '../format'
import {DateFilter, FilterSelect, ListToolbar, Pager, TableStatus, usePagedList} from '../list'
import {MasterSelect, useMasterData} from '../masterData'
import type {ExchangeRate} from '../types'
import {t} from '../i18n'

/** Today in Viet Nam, as YYYY-MM-DD (the API counts days in Viet Nam too). */
const todayVN = () => new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Ho_Chi_Minh'}).format(new Date())

export default function ExchangeRates() {
  const list = usePagedList<ExchangeRate>('/exchange-rates')
  const canEdit = useCan()('fx.edit')
  const currencies = useMasterData()('currency').filter(c => c.code !== 'VND')
  const [rateDate, setRateDate] = useState(todayVN)
  const [currency, setCurrency] = useState('USD')
  const [rate, setRate] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(e: FormEvent) {
    e.preventDefault()
    setError('')
    setNotice('')
    try {
      await api('/exchange-rates', {method: 'PUT', body: JSON.stringify({rate_date: rateDate, currency, rate})})
      setRate('')
      setNotice(t('Rate saved. Lines of that day were converted again.'))
      await list.reload()
    } catch (err) {
      setError(errorMessage(err, 'Unable to save the rate'))
    }
  }

  async function fetchVcb() {
    setError('')
    setNotice('')
    setBusy(true)
    try {
      const r = await api<{rate_date: string; currencies: number; saved: number}>('/exchange-rates/fetch', {method: 'POST'})
      setNotice(t('Vietcombank rates of {date}: {n} currencies, {saved} saved (rates typed by hand are kept).', {date: day(r.rate_date), n: r.currencies, saved: r.saved}))
      await list.reload()
    } catch (err) {
      setError(errorMessage(err, 'Unable to fetch Vietcombank rates'))
    } finally {
      setBusy(false)
    }
  }

  return <>
    <div className="pageTitle">
      <div>
        <h2>{t('Exchange rates')}</h2>
        <p>{t('VND per unit. Charges are converted at the rate of their date; a day without a rate uses the latest rate up to 10 days earlier.')}</p>
      </div>
      {canEdit && <button type="button" className="secondary" disabled={busy} onClick={() => void fetchVcb()}>{busy ? t('Fetching...') : t('Fetch Vietcombank rates')}</button>}
    </div>
    {(error || list.error) && <div className="error">{error || list.error}</div>}
    {notice && <div className="success" role="status">{notice}</div>}

    {canEdit && <form className="inlineForm" onSubmit={save}>
      <label className="dateFilter">{t('Date')}<input type="date" aria-label={t('Rate date')} value={rateDate} onChange={e => setRateDate(e.target.value)} required/></label>
      <MasterSelect name="currency" label={t('Currency')} items={currencies} fallback={['USD', 'EUR']} value={currency} onChange={setCurrency}/>
      <input type="number" step="0.000001" min="0.000001" aria-label={t('Rate (VND)')} placeholder={t('Rate (VND)')} value={rate} onChange={e => setRate(e.target.value)} required/>
      <button>{t('Save rate')}</button>
    </form>}

    <ListToolbar list={list}>
      <FilterSelect list={list} name="currency" label={t('Currency')} options={currencies.length ? currencies.map(c => c.code) : ['USD', 'EUR']}/>
      <DateFilter list={list} name="date_from" label={t('From')}/>
      <DateFilter list={list} name="date_to" label={t('To')}/>
    </ListToolbar>
    <div className="table ratesTable">
      <div className="tr th"><span>{t('Date')}</span><span>{t('Currency')}</span><span>{t('Rate (VND)')}</span><span>{t('Source')}</span><span>{t('Updated')}</span></div>
      <TableStatus loading={list.loading} count={list.rows.length} columns={5} empty={t('No exchange rates')}/>
      {list.rows.map(r => <div className="tr" key={r.id}>
        <span>{day(r.rate_date)}</span><span>{r.currency}</span><span>{money(r.rate)}</span>
        <span>{r.source === 'VCB' ? 'Vietcombank' : t('Typed by hand')}</span><span>{dateTime(r.updated_at)}</span>
      </div>)}
    </div>
    <Pager list={list} data={list.data}/>
  </>
}
