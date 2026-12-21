// Shapes returned by the backend API (see logistics-erp-backend). Decimal values arrive as strings.
export type Money = string | number

export interface Company {id: number; code: string; name: string}
export type Permission =
  | 'dashboard.view' | 'customer.view' | 'customer.edit' | 'quotation.view' | 'quotation.edit' | 'quotation.approve'
  | 'quotation.convert' | 'job.view' | 'job.view_all' | 'operations.edit' | 'document.edit' | 'finance.edit'
  | 'finance.void' | 'invoice.void' | 'user.manage' | 'masterdata.view' | 'masterdata.edit' | 'settings.edit'
export const ROLES = ['admin', 'manager', 'sales', 'ops', 'accounting', 'viewer'] as const
export type Role = typeof ROLES[number]
export interface User {
  id: number; email: string; full_name: string; role: string; company?: Company
  permissions?: Permission[]; must_change_password?: boolean
}
export interface ManagedUser {
  id: number; email: string; full_name: string; role: string; is_active: boolean; must_change_password: boolean; created_at: string
}
export interface LoginResponse {access_token: string; token_type: string; expires_in: number; user: User}
export interface LoginEvent {id: number; email: string; ip: string | null; success: boolean; reason: string; created_at: string}

export interface Customer {
  id: number; code: string; name: string; email: string | null; phone: string | null
  tax_code: string | null; payment_terms: string | null; credit_limit: Money; created_at: string
}

export type MasterKind = 'port' | 'carrier' | 'supplier' | 'charge_code' | 'container_type' | 'currency'
export interface MasterItem {id: number; kind: MasterKind; code: string; name: string; category: string | null; country: string | null; is_active: boolean}
export interface CompanySettings {
  company: Company; branch_code: string | null; numbering: Record<string, string>; preview: Record<string, string>
}

export interface Quotation {
  id: number; quote_number: string; customer_id: number; origin: string; destination: string; mode: string
  incoterms: string | null; currency: string; expected_revenue: Money; expected_cost: Money; status: string
  valid_until: string | null; direction?: string | null; created_at: string
}

export interface Job {
  id: number; job_number: string; customer_id: number; quotation_id: number | null; origin: string; destination: string
  mode: string; incoterms: string | null; currency: string; expected_revenue: Money; expected_cost: Money
  operational_status: string; documentation_status: string; financial_status: string; closing_status: string
  direction?: string | null; created_at: string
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
}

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
export interface RevenueItem {id: number; charge_code: string; description: string | null; amount: Money; currency: string; status: string}
export interface CostItem extends RevenueItem {supplier: string | null}
export interface Invoice {id: number; invoice_number: string; amount: Money; currency: string; status: string; due_date: string | null; paid: Money}
export interface AuditEntry {id: number; type: string; entity_type: string; entity_id: string; action: string; created_at: string}

export interface Job360Financials {
  actual_revenue: Money; actual_cost: Money; gross_profit: Money; profit_margin_pct: Money
  expected_revenue: Money; expected_cost: Money; expected_profit: Money
  invoiced: Money; payments_received: Money; outstanding_ar: Money
}

export interface Job360Data {
  job: Job
  customer: {id: number; code: string; name: string}
  quotation: {id: number; quote_number: string; status: string} | null
  shipments: Shipment[]; cargos: Cargo[]; containers: Container[]; bookings: Booking[]; bills: BillOfLading[]
  milestones: Milestone[]; documents: JobDocument[]; revenue_items: RevenueItem[]; cost_items: CostItem[]
  invoices: Invoice[]; financials: Job360Financials; timeline: AuditEntry[]
}
