import type {Money} from './types'

export const money = (v: Money | null | undefined) => Number(v || 0).toLocaleString(undefined, {maximumFractionDigits: 2})
export const dateTime = (v: string | null | undefined) => (v ? new Date(v).toLocaleString() : '—')
export const isActive = (x: {status: string}) => x.status !== 'VOID'
export const errorMessage = (e: unknown, fallback: string) => (e instanceof Error && e.message) || fallback
