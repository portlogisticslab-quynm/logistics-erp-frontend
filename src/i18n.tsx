import {createContext, Fragment, ReactNode, useContext, useState} from 'react'
import {VI} from './i18n.vi'

/**
 * Two languages: Vietnamese (default) and English. Texts are written in English in the code and looked up in the
 * Vietnamese dictionary (src/i18n.vi.ts); a missing entry falls back to English (a test lists missing entries).
 * Switching language remounts the app, so every `t()` call is evaluated again.
 */
export type Lang = 'vi' | 'en'
export const LANGS: [Lang, string][] = [['vi', 'VI'], ['en', 'EN']]
const KEY = 'lang'

function initial(): Lang {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'vi'
  } catch {
    return 'vi'
  }
}

let current: Lang = initial()

export const getLang = () => current
export const locale = () => (current === 'vi' ? 'vi-VN' : 'en-US')

/** Translate `text`; `{name}` placeholders are filled from `vars`. */
export function t(text: string, vars?: Record<string, string | number>): string {
  let out = current === 'vi' ? VI[text] ?? text : text
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v))
  return out
}

/** Marks a text for translation where it is defined (module constants); translate it with `t()` when rendering. */
export const tk = (text: string) => text

/** Business status codes (DRAFT, IN_TRANSIT...) shown in the user's language; unknown codes as they are. */
export function status(code: string | null | undefined): string {
  if (!code) return '—'
  return current === 'vi' ? VI_STATUS[code] ?? code.replaceAll('_', ' ') : code
}

const VI_STATUS: Record<string, string> = {
  DRAFT: 'Nháp', APPROVED: 'Đã duyệt', WON: 'Đã chốt', LOST: 'Không chốt', CANCELLED: 'Đã hủy',
  OPEN: 'Đang mở', CLOSED: 'Đã đóng', ACTIVE: 'Hiệu lực', VOID: 'Đã hủy bỏ', DELETED: 'Đã xóa',
  MISSING: 'Thiếu chứng từ', COMPLETE: 'Đủ chứng từ', TO_CHECK: 'Chứng từ cần kiểm tra', NOT_COSTED: 'Chưa có chi phí', COSTED: 'Đã có chi phí',
  INVOICED: 'Đã xuất hóa đơn', PARTIALLY_PAID: 'Thu một phần', PAID: 'Đã thu đủ', ISSUED: 'Đã phát hành', CREDITED: 'Đã giảm trừ hết',
  INVOICE: 'Hóa đơn', DEBIT_NOTE: 'Debit note', CREDIT_NOTE: 'Credit note',
  BOOKED: 'Đã đặt chỗ', DEPARTED: 'Đã khởi hành', IN_TRANSIT: 'Đang vận chuyển', ARRIVED: 'Đã đến',
  DELIVERED: 'Đã giao', CONFIRMED: 'Đã xác nhận', ASSIGNED: 'Đã cấp', GATE_IN: 'Đã hạ bãi', LOADED: 'Đã xếp lên tàu',
  DISCHARGED: 'Đã dỡ', RETURNED: 'Đã trả vỏ', SURRENDERED: 'Đã surrender', RELEASED: 'Đã phát hành B/L',
  PLANNED: 'Kế hoạch', COMPLETED: 'Hoàn thành', DELAYED: 'Trễ', UPLOADED: 'Đã tải lên', GENERATED: 'Tạo từ dữ liệu Job', VERIFIED: 'Đã kiểm tra',
  REJECTED: 'Bị từ chối',
  SEA: 'Đường biển', AIR: 'Hàng không', ROAD: 'Đường bộ', RAIL: 'Đường sắt', MULTIMODAL: 'Đa phương thức',
  EXP: 'Xuất', IMP: 'Nhập', DOM: 'Nội địa',
}

const LangContext = createContext<{lang: Lang; setLang: (l: Lang) => void}>({lang: current, setLang: () => {}})
export const useLang = () => useContext(LangContext)

export function setLanguage(l: Lang) {
  current = l
  try { localStorage.setItem(KEY, l) } catch { /* private mode */ }
  if (typeof document !== 'undefined') document.documentElement.lang = l
}

export function LangProvider({children}: {children: ReactNode}) {
  const [lang, setState] = useState<Lang>(current)
  const setLang = (l: Lang) => { setLanguage(l); setState(l) }
  return <LangContext.Provider value={{lang, setLang}}><Fragment key={lang}>{children}</Fragment></LangContext.Provider>
}

export function LangSwitch() {
  const {lang, setLang} = useLang()
  return <span className="langSwitch" role="group" aria-label={t('Language')}>
    {LANGS.map(([l, label]) => <button key={l} type="button" className={l === lang ? 'active' : ''} aria-pressed={l === lang} onClick={() => setLang(l)}>{label}</button>)}
  </span>
}
