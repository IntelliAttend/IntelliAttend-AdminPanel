export type MasterKind =
  | 'categories'
  | 'subcategories'
  | 'units'
  | 'conversions'
  | 'suppliers'
  | 'items'

export interface LocationOption {
  id: string
  name: string
  code: string
}

export interface MasterRecord {
  id: string
  name?: string | null
  code?: string | null
  description?: string | null
  is_active?: boolean
  category_id?: string | null
  subcategory_id?: string | null
  unit_id?: string | null
  from_unit_id?: string | null
  to_unit_id?: string | null
  factor?: number | null
  barcode?: string | null
  image_url?: string | null
  contact_person?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  purchase_price?: number
  sale_price?: number
  gst_pct?: number
  minimum_qty?: number
  maximum_qty?: number
  reorder_level?: number
}

export interface UnitConversionResult {
  from_unit_id: string
  to_unit_id: string
  quantity: number
  factor: number
  converted_quantity: number
}

export interface BatchRecord {
  id: string
  item_id: string
  batch_number: string
  manufacturing_date: string | null
  expiry_date: string | null
  is_active: boolean
}

export interface PurchaseItemRecord {
  id: string
  item_id: string
  batch_id: string
  quantity: number
  unit_cost: number
  gst_pct: number
  line_total: number
}

export interface PurchaseRecord {
  id: string
  stock_location_id: string
  supplier_id: string
  purchase_number: string
  purchase_date: string
  total_amount: number
  status: string
  remarks: string | null
  items?: PurchaseItemRecord[]
}

export interface PurchaseReturnRecord {
  id: string
  purchase_id: string
  return_number: string
  return_date: string
  total_amount: number
  stock_location_id?: string
}

export interface SaleItemRecord {
  id: string
  item_id: string
  batch_id: string
  quantity: number
  unit_price: number
  gst_pct: number
  line_total: number
}

export interface SaleRecord {
  id: string
  stock_location_id: string
  sale_number: string
  sale_date: string
  department: string | null
  total_amount: number
  status: string
  remarks: string | null
  items?: SaleItemRecord[]
}

export interface SaleReturnRecord {
  id: string
  sale_id: string
  return_number: string
  return_date: string
  total_amount: number
  stock_location_id?: string
}

export interface AdjustmentRecord {
  id: string
  stock_location_id: string
  adjustment_number: string
  adjustment_date: string
  adjustment_type: string
  reason: string | null
}

export interface IndentItemRecord {
  id: string
  item_id: string
  requested_qty: number
  available_qty: number
  approved_qty: number
  issued_qty: number
  remarks: string | null
}

export interface IndentRecord {
  id: string
  stock_location_id: string
  indent_number: string
  department: string
  requested_by: string | null
  required_date: string | null
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'ISSUED'
  approved_by: string | null
  approved_at: string | null
  remarks: string | null
  items?: IndentItemRecord[]
}

export interface CurrentStockItem {
  balance_id: string
  stock_location_id: string
  location_name: string
  item_id: string
  item_name: string
  item_code: string
  category_id: string | null
  category_name: string | null
  batch_id: string
  batch_number: string
  opening_qty: number
  purchased_qty: number
  sold_qty: number
  indent_issued_qty: number
  adjustment_qty: number
  available_qty: number
  minimum_qty: number
  reorder_level: number
  maximum_qty: number
  average_cost: number
  stock_value: number
  status: 'OK' | 'LOW' | 'OUT' | 'OVER'
}

export interface StockLedgerItem {
  id: string
  stock_location_id: string
  location_name: string
  item_id: string
  item_name: string
  batch_id: string
  batch_number: string
  transaction_type: string
  reference_type: string
  reference_id: string
  quantity: number
  unit_cost: number
  balance_after: number
  transaction_date: string
  actor_id: string | null
  remarks: string | null
}

export interface StoreDashboardStats {
  total_items: number
  total_locations: number
  stock_value: number
  low_stock_items: number
  out_of_stock_items: number
  today_purchase: number
  today_sale: number
  pending_indents: number
}

export interface ReorderPlanItem {
  stock_location_id: string
  location_name: string
  item_id: string
  item_name: string
  item_code: string
  batch_id: string
  current_qty: number
  minimum_qty: number
  reorder_level: number
  maximum_qty: number
  suggested_qty: number
  average_cost: number
  estimated_cost: number
  supplier_id: string | null
  supplier_name: string | null
}

export interface StockSummaryItem {
  category_id: string | null
  category_name: string
  items: number
  quantity: number
  value: number
}

export interface MovementReportItem {
  date: string
  transaction_type: string
  lines: number
  quantity: number
  value: number
}

export interface CurrentStockFilters {
  categoryId?: string
  itemId?: string
  batchId?: string
  lowStockOnly?: boolean
}

export interface LedgerFilters {
  itemId?: string
  batchId?: string
  transactionType?: string
  dateFrom?: string
  dateTo?: string
}
