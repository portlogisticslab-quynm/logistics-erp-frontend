// Shapes returned by the backend API (see logistics-erp-backend). Decimal values arrive as strings.
export type Money = string | number

export interface Company {id: number; code: string; name: string}
export type Permission =
  | 'dashboard.view' | 'customer.view' | 'customer.edit' | 'quotation.view' | 'quotation.edit' | 'quotation.approve'
  | 'quotation.convert' | 'job.view' | 'job.view_all' | 'operations.edit' | 'document.edit' | 'finance.edit'
  | 'finance.void' | 'invoice.void' | 'user.manage' | 'masterdata.view' | 'masterdata.edit' | 'settings.edit' | 'ledger.view' | 'report.view' | 'job.close' | 'job.reopen' | 'einvoice.issue'
  | 'fx.edit' | 'vat.edit'
export const ROLES = ['admin', 'manager', 'sales', 'ops', 'accounting', 'viewer'] as const
export type Role = typeof ROLES[number]
export interface User {
  id: number; email: string; full_name: string; role: string; company?: Company
  permissions?: Permission[]; must_change_password?: boolean
  /** off | simulated | meinvoice: whether e-invoice buttons are shown (server setting). */
  einvoice_mode?: EInvoiceMode
  /** Two-factor sign-in: on or off, whether the role must use it, recovery codes left. */
  mfa?: {enabled: boolean; required: boolean; recovery_left: number}
}
export interface ManagedUser {
  id: number; email: string; full_name: string; role: string; is_active: boolean; must_change_password: boolean; created_at: string
  totp_enabled_at?: string | null
}
export interface LoginResponse {access_token: string; token_type: string; expires_in: number; user: User}
/** Password accepted, but the sign-in continues with a two-factor code ("code") or by turning 2FA on ("setup"). */
export interface MfaChallenge {mfa_required: 'code' | 'setup'; mfa_token: string}
export interface MfaSetupAnswer {secret: string; otpauth_uri: string; qr: string; setup_token: string}
export interface MfaEnableAnswer {recovery_codes: string[]; session?: LoginResponse}
export interface LoginEvent {id: number; email: string; ip: string | null; success: boolean; reason: string; created_at: string}

export interface Customer {
  id: number; code: string; name: string; email: string | null; phone: string | null
  tax_code: string | null; payment_terms: string | null; credit_limit: Money; created_at: string
  /** Buyer on e-invoices: full registered name (empty = name) and address. */
  legal_name?: string | null; address?: string | null
}

export type MasterKind = 'port' | 'carrier' | 'supplier' | 'charge_code' | 'container_type' | 'currency'
export interface MasterItem {id: number; kind: MasterKind; code: string; name: string; category: string | null; country: string | null; is_active: boolean; vat_code?: string | null; vat_confirmed?: boolean}
export interface VatRate {id: number; code: string; name: string; kind: 'RATE' | 'KCT' | 'KKKNT'; rate: Money; valid_from: string; valid_to: string | null; current: boolean}
export interface CompanyProfile {
  legal_name: string | null; address: string | null; tax_code: string | null; phone: string | null
  email: string | null; website: string | null; bank_details: string | null; has_logo: boolean
}

export interface ReminderSettings { enabled: boolean; cutoff_days: number; due_days: number }
export type EInvoiceMode = 'off' | 'simulated' | 'meinvoice'
/** meInvoice settings of the company; the password is never sent back (has_password). */
export interface EInvoiceSettings {
  mode: EInvoiceMode; series: string | null; username: string | null; has_password: boolean; send_email: boolean
}

export interface CompanySettings {
  company: Company; profile: CompanyProfile; branch_code: string | null; numbering: Record<string, string>
  preview: Record<string, string>; reminders?: ReminderSettings; einvoice?: EInvoiceSettings
}

export interface ClosingItem { key: string; label: string; blocking: boolean; ok: boolean; count: number }
export interface ClosingState {
  closing_status: string; closed_at: string | null; closed_by: string | null; can_close: boolean; items: ClosingItem[]
}

export type PrintTemplate = 'booking_confirmation' | 'arrival_notice' | 'hbl' | 'debit_note'

export interface GeneratedDocument { id: number; file_name: string; document_type: string; status: string }

export interface Quotation {
  id: number; quote_number: string; customer_id: number; origin: string; destination: string; mode: string
  incoterms: string | null; currency: string; expected_revenue: Money; expected_cost: Money; status: string
  valid_until: string | null; direction?: string | null; created_at: string
  vat_code?: string | null; vat_rate?: Money | null; expected_vat?: Money | null
}

export interface Job {
  id: number; job_number: string; customer_id: number; quotation_id: number | null; origin: string; destination: string
  mode: string; incoterms: string | null; currency: string; expected_revenue: Money; expected_cost: Money
  operational_status: string; documentation_status: string; financial_status: string; closing_status: string; closed_at?: string | null
  direction?: string | null; created_at: string
  /** Only on the answer to converting a quotation: the customer is now over its credit limit. */
  credit_warning?: string | null
}

export interface QuotationRow extends Quotation {customer_name?: string | null}
export interface JobRow extends Job {customer_name?: string | null}
export interface ShipmentRow {
  id: number; shipment_number: string; job_id: number; job_number: string; customer_name: string | null
  origin: string; destination: string; carrier: string | null; etd: string | null; eta: string | null; status: string; created_at: string
}
export interface ContainerRow {
  id: number; job_id: number; job_number: string; shipment_id: number | null; container_number: string
  seal_number: string | null; container_type: string; status: string; created_at: string
}
export interface BillRow {
  id: number; job_id: number; job_number: string; shipment_id: number | null; bl_type: string; bl_number: string
  shipper: string | null; consignee: string | null; notify_party: string | null; status: string; created_at: string
}

export interface DashboardSummary {
  customers: number; jobs: number; shipments: number; invoices: number; actual_revenue: Money; actual_cost: Money
  gross_profit: Money; invoiced: Money; payments_received: Money; outstanding_receivables: Money
  credited?: Money; outstanding_payables?: Money; base_currency: string; missing_rates: number
}

/** Conversion to VND kept on each revenue line, cost line and invoice (null while no rate is known). */
export interface Fx {fx_date: string | null; fx_rate: Money | null; amount_vnd: Money | null; fx_locked?: boolean}
export interface ExchangeRate {id: number; rate_date: string; currency: string; rate: Money; source: 'VCB' | 'MANUAL'; updated_at: string}

export interface Shipment {id: number; shipment_number: string; carrier: string | null; etd: string | null; eta: string | null; status: string}
export interface Cargo {
  id: number; shipment_id: number | null; commodity: string; description: string | null; hs_code: string | null
  packages: Money; package_type: string | null; gross_weight: Money; volume: Money; dangerous_goods: boolean; status: string
}
export interface Container {id: number; shipment_id: number | null; container_number: string; seal_number: string | null; container_type: string; status: string}
export interface Booking {id: number; shipment_id: number | null; booking_number: string; carrier: string | null; cutoff_date: string | null; status: string}
export interface BillOfLading {
  id: number; shipment_id: number | null; bl_type: string; bl_number: string; shipper: string | null
  consignee: string | null; notify_party: string | null; status: string
}
export interface Milestone {
  id: number; shipment_id: number | null; event_code: string; location: string | null; planned_at: string | null
  actual_at: string | null; status: string; notes: string | null
}
export interface JobDocument {
  id: number; shipment_id: number | null; document_type: string; file_name: string; mime_type: string | null
  file_size: number; status: string; notes: string | null; created_at: string
}
export interface Vat {vat_code?: string | null; vat_rate?: Money | null; vat_amount?: Money | null; vat_amount_vnd?: Money | null}
export interface RevenueItem extends Fx, Vat {
  id: number; charge_code: string; description: string | null; amount: Money; currency: string; status: string
  /** Revenue lines only: the invoice or debit note the line is billed on. */
  invoice_id?: number | null
}
export interface CostItem extends RevenueItem {supplier: string | null; supplier_id?: number | null; purchase_invoice_id?: number | null}
/** A supplier's invoice for cost lines of the Job (what the company owes the supplier). */
export interface PurchaseInvoice extends Fx {
  id: number; job_id: number; supplier_id: number; supplier_name: string; invoice_number: string
  issue_date: string; due_date: string | null; amount: Money; vat_amount: Money | null; total: Money
  currency: string; vat_amount_vnd: Money | null; total_vnd: Money | null; status: string; line_ids: number[]
  paid: Money; outstanding: Money; payments: Payment[]
}
export interface CreditInfo {
  customer_id: number; credit_limit: Money; outstanding_ar: Money; uninvoiced: Money; new_job: Money
  exposure: Money; available: Money | null; over_limit: boolean
}
export type AgeBucket = 'not_due' | 'd0_30' | 'd31_60' | 'd61_90' | 'over_90'
export interface AgedInvoice {
  id: number; job_id: number; job_number: string; invoice_number: string; kind?: string; issue_date: string
  due_date: string; currency: string; outstanding: Money; days_overdue: number; bucket: AgeBucket; outstanding_vnd: Money
}
export type AgedAmounts = Record<AgeBucket | 'total', Money>
export interface AgedRow extends AgedAmounts {id: number; code?: string; name: string; credit_limit?: Money; invoices: AgedInvoice[]}
export interface Ageing {as_of: string; base_currency: string; rows: AgedRow[]; totals: AgedAmounts; missing_rates: number}
/** A payment: what came into the bank (paid_*) and what it settles on the invoice (amount, invoice currency). */
export interface Payment {
  id: number; amount: Money; paid_currency: string | null; paid_amount: Money | null; paid_rate: Money | null
  paid_vnd: Money | null; fx_diff_vnd: Money | null; reference: string | null; paid_at: string
  /** Set when the payment was reversed: it is shown struck through and no longer counts. */
  voided_at?: string | null; void_reason?: string | null
}
export type InvoiceKind = 'INVOICE' | 'DEBIT_NOTE' | 'CREDIT_NOTE'
export interface Invoice extends Fx {
  id: number; invoice_number: string; amount: Money; currency: string; status: string; due_date: string | null; paid: Money
  kind?: InvoiceKind; issue_date?: string | null; vat_amount?: Money | null; total?: Money; vat_amount_vnd?: Money | null
  total_vnd?: Money | null; credit_of_id?: number | null; reason?: string | null; line_ids?: number[]
  credited?: Money; outstanding?: Money; payments?: Payment[]; einvoice?: EInvoice | null
}
/** E-invoice of an invoice. status: PENDING | WAITING_CODE | ISSUED | FAILED | UNKNOWN | CANCELLED. */
export interface EInvoice {
  status: string; simulated: boolean; series: string | null; number: string | null; code: string | null
  lookup_code: string | null; date: string | null; error: string | null; issued_at: string | null
}
export interface EInvoicePreview {
  mode: EInvoiceMode; problems: string[]; warnings: string[]; can_issue: boolean; einvoice: EInvoice | null
  invoice: {
    series: string | null; date: string | null; currency: string | null; exchange_rate: number | null
    buyer: {name: string | null; tax_code: string | null; address: string | null; email: string | null}
    lines: {name: string; amount: number; vat_rate: string; vat_amount: number}[]
    total_before_vat: number | null; total_vat: number | null; total: number | null; total_in_words: string | null
    send_email: boolean
  }
}
export interface AuditEntry {id: number; type: string; entity_type: string; entity_id: string; action: string; created_at: string}

export interface Job360Financials {
  actual_revenue: Money; actual_cost: Money; gross_profit: Money; profit_margin_pct: Money
  expected_revenue: Money; expected_cost: Money; expected_profit: Money
  invoiced: Money; payments_received: Money; outstanding_ar: Money
  credited?: Money; fx_difference?: Money; uninvoiced_lines?: number; uninvoiced_revenue?: Money
  /** Revenue lines before credit notes, and the credit notes taken off revenue (both before VAT). */
  revenue_lines?: Money; credited_revenue?: Money
  supplier_invoiced?: Money; outstanding_ap?: Money; cost_lines_without_invoice?: number
  base_currency: string; revenue_by_currency: Record<string, Money>; cost_by_currency: Record<string, Money>
  missing_rates: number; invoices_missing_rates: number
  expected_currency: string; expected_rate: Money | null
  expected_revenue_vnd: Money | null; expected_cost_vnd: Money | null; expected_profit_vnd: Money | null
  revenue_vat?: Money; revenue_total?: Money; cost_vat?: Money; cost_total?: Money; no_vat_code?: number
}

export interface Job360Data {
  job: Job
  customer: {id: number; code: string; name: string}
  quotation: {id: number; quote_number: string; status: string} | null
  shipments: Shipment[]; cargos: Cargo[]; containers: Container[]; bookings: Booking[]; bills: BillOfLading[]
  milestones: Milestone[]; documents: JobDocument[]; revenue_items: RevenueItem[]; cost_items: CostItem[]
  invoices: Invoice[]; financials: Job360Financials; timeline: AuditEntry[]
  purchase_invoices?: PurchaseInvoice[]; credit?: CreditInfo
}

export interface ProfitRow {
  key: string; label: string; jobs: number; revenue_vnd: Money; cost_vnd: Money; gross_profit_vnd: Money
  margin_pct: Money | null; lines_without_rate: number; job_id?: number; customer_name?: string; route?: string
}
export interface ProfitReport { group_by: string; rows: ProfitRow[]; totals: ProfitRow }

export interface VolumeRow {
  key: string; label: string; jobs: number; containers: number; teu: Money; gross_weight_kg: Money; volume_cbm: Money
}
export interface VolumeReport { group_by: string; rows: VolumeRow[]; totals: VolumeRow }
