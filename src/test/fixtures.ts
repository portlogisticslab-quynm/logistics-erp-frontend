import type {Job360Data, MasterItem, Permission, User} from '../types'

export const job360: Job360Data = {
  job: {
    id: 1, job_number: 'HAN-SEA-EXP-2026-000001', customer_id: 1, quotation_id: 1, origin: 'Hai Phong', destination: 'Singapore',
    mode: 'SEA', incoterms: 'FOB', currency: 'USD', expected_revenue: '5200.00', expected_cost: '4100.00',
    operational_status: 'DRAFT', documentation_status: 'MISSING', financial_status: 'PARTIALLY_PAID', closing_status: 'OPEN',
    created_at: '2026-12-01T00:00:00Z',
  },
  customer: {id: 1, code: 'C001', name: 'OSE Demo Logistics'},
  quotation: {id: 1, quote_number: 'Q-2026-0001', status: 'WON'},
  shipments: [{id: 1, shipment_number: 'SHP-001', carrier: 'Maersk', etd: '2026-12-10', eta: '2026-12-15', status: 'BOOKED'}],
  cargos: [{id: 1, shipment_id: null, commodity: 'Coffee', description: null, hs_code: null, packages: '10', package_type: 'BAG', gross_weight: '1000', volume: '20', dangerous_goods: false, status: 'ACTIVE'}],
  containers: [{id: 1, shipment_id: 1, container_number: 'MSKU1234567', seal_number: 'S1', container_type: '40HC', status: 'ASSIGNED'}],
  bookings: [{id: 1, shipment_id: 1, booking_number: 'BK-1', carrier: 'Maersk', cutoff_date: '2026-12-08', status: 'CONFIRMED'}],
  bills: [{id: 1, shipment_id: 1, bl_type: 'HBL', bl_number: 'HB-1', shipper: 'A', consignee: 'B', notify_party: null, status: 'DRAFT'}],
  milestones: [{id: 1, shipment_id: 1, event_code: 'DEPARTURE', location: 'Hai Phong', planned_at: '2026-12-10T08:00:00Z', actual_at: null, status: 'PLANNED', notes: null}],
  documents: [{id: 1, shipment_id: null, document_type: 'BOOKING', file_name: 'booking.pdf', mime_type: 'application/pdf', file_size: 2048, status: 'UPLOADED', notes: null, created_at: '2026-12-01T00:00:00Z'}],
  revenue_items: [
    {id: 1, charge_code: 'OFR', description: 'Ocean freight', amount: '5000.00', currency: 'USD', status: 'ACTIVE', fx_date: '2026-12-01', fx_rate: '25000.000000', amount_vnd: '125000000', fx_locked: false},
    {id: 2, charge_code: 'THC', description: null, amount: '200.00', currency: 'USD', status: 'VOID', fx_date: '2026-12-01', fx_rate: null, amount_vnd: null, fx_locked: false},
  ],
  cost_items: [{id: 1, charge_code: 'OFR', supplier: 'Maersk', description: null, amount: '4000.00', currency: 'USD', status: 'ACTIVE', fx_date: '2026-12-01', fx_rate: '25000.000000', amount_vnd: '100000000', fx_locked: false}],
  invoices: [{id: 1, invoice_number: 'INV-001', amount: '5000.00', currency: 'USD', status: 'PARTIALLY_PAID', due_date: null, paid: '2000.00', fx_date: '2026-12-01', fx_rate: '25000.000000', amount_vnd: '125000000'}],
  financials: {
    actual_revenue: '125000000', actual_cost: '100000000', gross_profit: '25000000', profit_margin_pct: '20.00',
    expected_revenue: '5200.00', expected_cost: '4100.00', expected_profit: '1100.00',
    invoiced: '125000000', payments_received: '50000000', outstanding_ar: '75000000',
    base_currency: 'VND', revenue_by_currency: {USD: '5000.00'}, cost_by_currency: {USD: '4000.00'},
    missing_rates: 0, invoices_missing_rates: 0, expected_currency: 'USD', expected_rate: '25000.000000',
    expected_revenue_vnd: '130000000', expected_cost_vnd: '102500000', expected_profit_vnd: '27500000',
  },
  timeline: [{id: 9, type: 'AUDIT', entity_type: 'Job', entity_id: '1', action: 'CREATE_FROM_QUOTATION', created_at: '2026-12-01T00:00:00Z'}],
}

export function jsonResponse(body: unknown, status = 200) {
  return new Response(status === 204 ? null : JSON.stringify(body), {status, headers: {'Content-Type': 'application/json'}})
}

/** A one-page list answer, as the backend's paginated endpoints return it. */
export function page<T>(items: T[], total = items.length, pageNo = 1, pageSize = 25) {
  return {items, total, page: pageNo, page_size: pageSize}
}

export const ALL_PERMISSIONS: Permission[] = [
  'dashboard.view', 'customer.view', 'customer.edit', 'quotation.view', 'quotation.edit', 'quotation.approve',
  'quotation.convert', 'job.view', 'job.view_all', 'operations.edit', 'document.edit', 'finance.edit', 'finance.void',
  'invoice.void', 'user.manage', 'masterdata.view', 'masterdata.edit', 'settings.edit', 'fx.edit', 'ledger.view', 'report.view', 'job.close', 'job.reopen', 'einvoice.issue',
]
const READ: Permission[] = ['dashboard.view', 'customer.view', 'quotation.view', 'job.view', 'job.view_all', 'masterdata.view']

export function makeUser(role: string, permissions: Permission[], extra: Partial<User> = {}): User {
  return {id: 1, email: `${role}@ose.vn`, full_name: `${role} user`, role, permissions, company: {id: 1, code: 'OSE', name: 'Công ty OSE Việt Nam'}, ...extra}
}
export const admin = makeUser('admin', ALL_PERMISSIONS)
export const viewer = makeUser('viewer', READ)
export const ops = makeUser('ops', [...READ, 'operations.edit', 'document.edit'])

const item = (id: number, kind: MasterItem['kind'], code: string, name: string, category: string | null = null): MasterItem =>
  ({id, kind, code, name, category, country: null, is_active: true})
export const masterItems: MasterItem[] = [
  item(1, 'port', 'VNHPH', 'Hai Phong', 'SEA'), item(2, 'port', 'SGSIN', 'Singapore', 'SEA'),
  item(3, 'charge_code', 'OFR', 'Ocean freight', 'BOTH'), item(4, 'charge_code', 'DOC', 'Documentation fee', 'BOTH'),
  item(5, 'charge_code', 'COM', 'Commission', 'COST'),
  item(6, 'currency', 'USD', 'US dollar'), item(7, 'currency', 'VND', 'Vietnamese dong'),
  item(8, 'container_type', '40HC', "40' high cube"), item(9, 'carrier', 'MAEU', 'Maersk', 'SEA'),
  item(10, 'supplier', 'TCS', 'Tan Cang'),
]
