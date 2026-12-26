/** Types for the Stores module - mirrors app/modules/stores responses. */

export interface StoreCategory {
  id: string
  code: string
  name: string
  description?: string | null
  is_active?: boolean
  item_count?: number
}

export interface StoreItem {
  id: string
  code: string
  name: string
  barcode?: string | null
  subcategory?: string | null
  description?: string | null
  category_id?: string | null
  unit_id?: string | null
  purchase_price?: number
  selling_price?: number
  gst_rate?: number
  reorder_level?: number
  min_stock_level?: number
  max_stock_level?: number
  opening_stock?: number
  image_url?: string | null
  stock_quantity?: number
  is_active?: boolean
}

export interface StoreLocation {
  id: string
  code: string
  name: string
  location_type: string
  is_active?: boolean
}

export interface StoreSupplier {
  id: string
  code: string
  name: string
  phone?: string | null
  contact_person?: string | null
  email?: string | null
  address?: string | null
}

export interface StoreUnit {
  id: string
  code: string
  name: string
  is_active?: boolean
}

export interface StoreCustomer {
  id: string
  name: string
  kind: string
  admission_no?: string | null
  student_id?: string | null
  phone?: string | null
}

export interface StoreStudentOption {
  student_id: string
  admission_no: string
  name: string
}

export interface StoreConfig {
  categories: StoreCategory[]
  items: StoreItem[]
  locations: StoreLocation[]
  suppliers: StoreSupplier[]
  units: StoreUnit[]
  customers: StoreCustomer[]
  tax_rates: Array<{ id: string; name: string; rate: number; is_active?: boolean }>
  students: StoreStudentOption[]
  payment_modes: string[]
  document_types: Array<{ value: string; label: string }>
  branches: Array<{ value: string; label: string }>
}

export interface StoreDocumentItem {
  id: string
  item_id: string
  item_name: string
  item_code: string
  batch_no: string
  expiry_date?: string | null
  quantity: number
  accepted_qty: number
  rejected_qty: number
  damaged_qty: number
  rate: number
  discount: number
  tax: number
  amount: number
  remarks: string | null
}

export interface StoreDocument {
  id: string
  document_type: string
  document_label: string
  document_no: string
  document_date: string
  status: 'DRAFT' | 'PENDING' | 'POSTED' | 'CANCELLED'
  campus_id: string | null
  party_type: string | null
  party_id: string | null
  party_name: string | null
  admission_no: string | null
  location_id: string | null
  location_name: string | null
  to_location_id: string | null
  source_document_id: string | null
  reference_no: string | null
  invoice_no: string | null
  invoice_date: string | null
  department: string | null
  authorized_by: string | null
  payment_mode: string
  payment_status: string
  bank_account_id: string | null
  adjustment_type: string | null
  return_reason: string | null
  refund_mode: string | null
  total_quantity: number
  total_amount: number
  narration: string | null
  voucher_id: string | null
  fee_receipt_id: string | null
  created_by: string | null
  cancelled_at: string | null
  cancellation_reason: string | null
  created_at: string | null
  items: StoreDocumentItem[]
  duplicate?: boolean
}

export interface StoreDocumentPage {
  items: StoreDocument[]
  total: number
  total_amount: number
  page: number
  page_size: number
  filters: Record<string, unknown>
}

export interface StoreStockRow {
  item_id: string
  code: string
  name: string
  location: string
  quantity: number
  value: number
  reorder_level: number
  status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'
}

export interface StoreStockPage {
  items: StoreStockRow[]
  total: number
  total_quantity: number
  total_value: number
  page: number
  page_size: number
}

export interface StoreStockMovement {
  id: string
  item: string
  code: string
  movement_type: string
  quantity: number
  unit_cost: number
  balance_after: number
  reference_id: string
  occurred_at: string
  actor_id: string | null
  remarks: string | null
}

export interface StoreDashboardCard {
  count: number
  amount: number
  quantity: number
  previous_amount: number
  change_percent: number | null
}

export interface StoreDashboard {
  range: { date_from: string; date_to: string }
  cards: {
    total_items: number
    total_stock_quantity: number
    total_stock_value: number
    total_purchases: StoreDashboardCard
    total_sales: StoreDashboardCard
    total_outward_items: StoreDashboardCard
    low_stock_items: number
    out_of_stock_items: number
    total_suppliers: number
    pending_inwards: number
    pending_purchase_returns: number
    pending_sale_returns: number
  }
  charts: {
    monthly_purchase_sales: Array<{ month: string; purchase: number; sale: number }>
    stock_availability: Array<{ name: string; value: number }>
    category_stock: Array<{ name: string; value: number }>
    daily_collection: Array<{ date: string; amount: number }>
    purchase_vs_sale: Array<{ month: string; purchase: number; sale: number }>
    stock_value: Array<{ month: string; value: number }>
    low_stock_analysis: Array<{ name: string; quantity: number; reorder_level: number; shortfall: number }>
    top_selling_items: Array<{ name: string; quantity: number; amount: number }>
    branch_stock_summary: Array<{ branch: string; quantity: number; value: number }>
  }
  recent_transactions: StoreDocument[]
}

export interface StoreReport {
  report: string
  title: string
  institution_name: string
  filters: {
    date_from: string
    date_to: string
    branch: string
    item_id?: string | null
    search?: string | null
  }
  columns: string[]
  rows: Array<Record<string, unknown>>
  summary: Record<string, number | string>
  generated_at: string
}

export interface StoreDocumentFilters {
  document_type?: string
  status_filter?: string
  date_from?: string
  date_to?: string
  branch?: string
  item_id?: string
  search?: string
  sort_by?: string
  sort_dir?: 'asc' | 'desc'
  page?: number
  page_size?: number
}
