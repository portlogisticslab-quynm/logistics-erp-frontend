import {afterEach, describe, expect, it} from 'vitest'
import {setLanguage, status, t} from '../i18n'
import {VI} from '../i18n.vi'
import {dateTime, day, money, percent} from '../format'

/** Every text the code passes to t(), tk() or errorMessage(_, '...'). */
function textsInCode(): string[] {
  const sources = import.meta.glob(['../**/*.{ts,tsx}', '!../test/**', '!../i18n*'], {query: '?raw', import: 'default', eager: true}) as Record<string, string>
  const re = /\b(?:t|tk)\(\s*'((?:[^'\\]|\\.)*)'|errorMessage\([^,]+,\s*'((?:[^'\\]|\\.)*)'/g
  const keys = new Set<string>()
  for (const code of Object.values(sources)) for (const m of code.matchAll(re)) keys.add((m[1] ?? m[2]).replace(/\\'/g, "'"))
  return [...keys]
}

describe('Vietnamese interface', () => {
  afterEach(() => setLanguage('en'))

  it('has a Vietnamese text for every text in the code', () => {
    const texts = textsInCode()
    expect(texts.length).toBeGreaterThan(300)
    expect(texts.filter(k => !(k in VI))).toEqual([])
  })

  it('keeps every {placeholder} in the translations', () => {
    const broken = Object.entries(VI).filter(([en, vi]) => {
      const names = (s: string) => (s.match(/\{[A-Za-z]+\}/g) ?? []).sort().join()
      return names(en) !== names(vi)
    })
    expect(broken).toEqual([])
  })

  it('translates texts, statuses and fills placeholders', () => {
    setLanguage('vi')
    expect(t('Customers')).toBe('Khách hàng')
    expect(t('Edit shipment {no}', {no: 'SHP-1'})).toBe('Sửa lô hàng SHP-1')
    expect(status('IN_TRANSIT')).toBe('Đang vận chuyển')
    expect(status('SOME_NEW_CODE')).toBe('SOME NEW CODE')
    expect(t('A text without translation')).toBe('A text without translation')
    setLanguage('en')
    expect(t('Customers')).toBe('Customers')
    expect(status('IN_TRANSIT')).toBe('IN_TRANSIT')
  })

  it('formats numbers and dates the Vietnamese way', () => {
    setLanguage('vi')
    expect(money('1234567.5')).toBe('1.234.567,5')
    expect(percent('20')).toBe('20,00%')
    expect(day('2026-12-05')).toBe('05/12/2026')
    expect(dateTime('2026-12-05T01:30:00Z')).toMatch(/^05\/12\/2026 \d\d:30$/)
    setLanguage('en')
    expect(money('1234567.5')).toBe('1,234,567.5')
    expect(percent('20')).toBe('20.00%')
  })

  it('remembers the chosen language', () => {
    setLanguage('vi')
    expect(localStorage.getItem('lang')).toBe('vi')
    expect(document.documentElement.lang).toBe('vi')
  })
})
