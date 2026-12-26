/** Accounts Management API shapes. Mirrors backend/app/modules/accounts. */

export type NegativeBalanceAction = 'ALLOW' | 'WARN' | 'BLOCK'
export type DuplicateReferenceBehavior = 'OFF' | 'WARN' | 'BLOCK'
export type MandatoryFieldRule = 'OFF' | 'ALL' | 'NON_CASH'

export interface PaymentModeDef {
  value: string
  label: string
  enabled: boolean
}

export interface VoucherEntryRules {
  voucher_number_mode: 'AUTO' | 'MANUAL'
  allow_manual_override: boolean
  allow_future_dates: boolean
  allow_past_dates: boolean
  past_date_limit_days: number
  period_lock_date: string | null
  payment_modes: PaymentModeDef[]
  default_cash_account_id: string | null
  default_bank_account_id: string | null
  approval_threshold: number
  print_voucher_after_save: boolean
  restrict_heads_to_admins: boolean
  negative_balance_action: NegativeBalanceAction
  duplicate_reference_behavior: DuplicateReferenceBehavior
  require_reference_no: MandatoryFieldRule
  require_narration: MandatoryFieldRule
  require_attachment: MandatoryFieldRule
  voucher_prefixes: Record<string, string>
  voucher_sequence_start: number
}

export interface AccountsSettings {
  institution_id: string
  financial_year_start_month: number
  base_currency: string
  dual_approval_ceiling: number
  default_cash_account_id: string | null
  default_bank_account_id: string | null
  voucher_number_format: string
  voucher_number_mode?: 'AUTO' | 'MANUAL'
  payment_modes: string[]
  payment_mode_defs?: PaymentModeDef[]
  payment_parties?: string[]
  allow_past_dates: boolean
  past_date_limit_days: number
  voucher_prefixes?: Record<string, string>
  voucher_sequence_start?: number
  allow_manual_override?: boolean
  allow_future_dates?: boolean
  period_lock_date?: string | null
  negative_balance_action?: NegativeBalanceAction
  duplicate_reference_behavior?: DuplicateReferenceBehavior
  require_reference_no?: MandatoryFieldRule
  require_narration?: MandatoryFieldRule
  require_attachment?: MandatoryFieldRule
  print_voucher_after_save?: boolean
  restrict_heads_to_admins?: boolean
}

export interface AccountHead {
  id: string
  code: string
  name: string
  category: 'ASSET' | 'LIABILITY' | 'INCOME' | 'EXPENSE' | 'CAPITAL'
  parent_id: string | null
  nature: 'DEBIT' | 'CREDIT'
  is_active: boolean
}

export type AccountType = 'CASH' | 'BANK' | 'RECEIVABLE' | 'PAYABLE' | 'GENERAL'

export interface Account {
  id: string
  code: string
  name: string
  head_id: string
  head_name: string
  account_type: AccountType
  bank_name: string | null
  bank_account_number?: string | null
  branch?: string | null
  ifsc?: string | null
  opening_balance: number
  opening_nature: 'DEBIT' | 'CREDIT'
  balance: number
  is_active: boolean
}

export type VoucherType = 'PAYMENT' | 'RECEIPT' | 'CONTRA' | 'JOURNAL' | 'DEBIT_NOTE' | 'CREDIT_NOTE'
export type VoucherStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'POSTED' | 'CANCELLED'

export interface VoucherLine {
  id: string
  account_id: string
  account_name: string
  account_code?: string
  account_type?: string
  head_id: string
  head_name?: string
  head_code?: string
  debit: number
  credit: number
  narration: string | null
}

export interface Voucher {
  id: string
  voucher_no: string
  voucher_date: string
  voucher_type: VoucherType
  source_domain: string
  total_debit: number
  total_credit: number
  status: VoucherStatus
  payment_mode: string
  party_name?: string | null
  payee_type_id?: string | null
  payee_type_name?: string | null
  payee_type_code?: string | null
  reference_no?: string | null
  description?: string | null
  head_id?: string | null
  head_name?: string | null
  account_id?: string | null
  account_name?: string | null
  account_code?: string | null
  created_by?: string | null
  created_by_name?: string | null
  created_at?: string | null
  attachment_count?: number
  debit_account_name?: string | null
  credit_account_name?: string | null
  bank_account_name?: string | null
  bank_name?: string | null
  cheque_no?: string | null
  cheque_date?: string | null
  remarks?: string | null
  vehicle_id?: string | null
  vehicle_number?: string | null
  vehicle_name?: string | null
  vehicle_type?: string | null
  expense_category?: string | null
  driver_name?: string | null
  vehicle_expense_id?: string | null
  fuel_entry_id?: string | null
  fuel_type?: string | null
  fuel_quantity?: number | null
  fuel_reading?: number | null
  fuel_rate?: number | null
  fuel_status?: string | null
  fuel?: LinkedFuelEntry | null
}

export interface VoucherAttachment {
  id: string
  file_name: string
  mime: string
  size_bytes: number
  security_status: string
  created_at: string | null
}

export interface VoucherDetail extends Voucher {
  warnings?: string[]
  campus_id: string | null
  reference_no: string | null
  description: string | null
  remarks: string | null
  created_by: string | null
  created_by_name: string | null
  updated_by: string | null
  approved_by: string | null
  posted_by: string | null
  cancelled_by: string | null
  created_at: string | null
  updated_at: string | null
  approved_at: string | null
  posted_at: string | null
  cancelled_at: string | null
  cancellation_reason: string | null
  idempotency_key: string | null
  duplicate: boolean
  debit_account_name: string | null
  credit_account_name: string | null
  bank_account_name: string | null
  bank_name: string | null
  cheque_no: string | null
  cheque_date: string | null
  head_name: string | null
  attachments: VoucherAttachment[]
  lines: VoucherLine[]
  vehicle: LinkedVehicleExpense | null
  fuel: LinkedFuelEntry | null
}

export interface LinkedFuelEntry {
  entry_id: string
  vehicle_id: string
  vehicle_number: string
  vehicle_name: string
  vehicle_type: string | null
  fuel_type: string | null
  fuel_station: string | null
  driver_name: string | null
  quantity_litres: number
  rate_per_litre: number
  previous_reading: number
  current_reading: number
  consumption_per_litre: number | null
  entry_status: string
}

export interface LinkedVehicleExpense {
  expense_id: string
  vehicle_id: string
  vehicle_number: string
  vehicle_name: string
  vehicle_type: string | null
  driver_name: string | null
  category: string
  category_label: string
  expense_status: string
}

export interface VoucherPage {
  items: Voucher[]
  total: number
  page: number
  page_size: number
  pages: number
}

export interface VoucherEntryPayload {
  voucher_no?: string
  voucher_type: VoucherType
  voucher_date: string
  party_name: string
  payee_type_id?: string | null
  head_id: string
  account_id: string
  cash_account_id: string
  payment_mode: string
  amount: number | string
  narration: string
  reference_no?: string
  cheque_no?: string
  cheque_date?: string
  bank_name?: string
  save_as_draft?: boolean
  idempotency_key?: string
  attachment_ids?: string[]
  vehicle_expense?: {
    vehicle_id: string
    category: string
    driver_name?: string | null
  }
}

export interface PartySuggestion {
  name: string
  last_used: string | null
}

export interface PayeeType {
  id: string
  name: string
  code: string
  description: string | null
  is_active: boolean
  is_default: boolean
  display_order: number
  usage_count?: number | null
}

export interface PayeeTypePayload {
  name: string
  code?: string
  description?: string | null
  is_active?: boolean
  is_default?: boolean
  display_order?: number
}

export interface NextVoucherNumber {
  voucher_no: string
  voucher_number_format: string
  financial_year: string | null
  preview: boolean
}

export interface VoucherConfigOption {
  value: string
  label: string
}

export interface VoucherConfig {
  voucher_types: VoucherConfigOption[]
  statuses: VoucherConfigOption[]
  payment_modes: string[]
  voucher_number_mode?: 'AUTO' | 'MANUAL'
  entry_rules?: VoucherEntryRules
  groupable_columns: string[]
}

export interface DraftVoucherLine {
  account_id: string
  head_id?: string
  debit: number | string
  credit: number | string
  narration?: string
}

export interface DraftVoucher {
  voucher_date: string
  voucher_type: VoucherType
  payment_mode: string
  campus_id?: string
  reference_no?: string
  description?: string
  remarks?: string
  lines: DraftVoucherLine[]
}

export interface DashboardSnapshot {
  filters: Record<string, unknown>
  total_income: number
  total_expenses: number
  cash_balance: number
  bank_balance: number
  receivables: number
  payables: number
  today_collections: number
  today_expenses: number
  pending_payments: number
  pending_cheques: number
  total_payments: number
  total_receipts: number
  total_vouchers: number
  pending_approvals: number
  today_transactions: number
  monthly_transactions: number
  recent_vouchers: Array<{ id: string; voucher_no: string; status: VoucherStatus; voucher_type: VoucherType; date: string; amount: number }>
  alerts: Array<{ id: string; type: string; message: string }>
  analytics: Analytics
  vehicle_expenses: VehicleExpenseDashboard
}

export interface VehicleExpenseTotals {
  total: number
  count: number
  current_month: number
  current_month_count: number
  current_fy: number
  current_fy_count: number
  cash_total: number
  bank_total: number
  financial_year_start: string
  financial_year_end: string
  by_vehicle: Array<{
    vehicle_id: string
    vehicle_number: string
    vehicle_name: string
    vehicle_type: string | null
    count: number
    total: number
  }>
}

export type VehicleExpenseDashboard = VehicleExpenseTotals

export interface VehicleExpenseConfig {
  vehicles: Array<
    Vehicle & {
      totals: {
        total: number
        month_total: number
        year_total: number
        last_expense_date: string | null
        voucher_count: number
      }
    }
  >
  categories: Array<{
    value: string
    label: string
    head_id: string | null
    head_code: string
    account_id: string | null
    account_code: string
  }>
  expense_accounts: Array<{
    id: string
    name: string
    code: string
    head_id: string
    head_name: string
    head_code: string
  }>
  payment_modes: string[]
  default_cash_account_id: string | null
  default_bank_account_id: string | null
  allow_past_dates: boolean
  past_date_limit_days: number
  financial_year_start: string
}

export interface VehicleExpenseReport {
  filters: Record<string, string | null>
  summary: {
    total: number
    count: number
    cash_total: number
    bank_total: number
    current_month: number
    current_month_count: number
    current_fy: number
    current_fy_count: number
    financial_year_start: string
    financial_year_end: string
  }
  by_vehicle: Array<{
    vehicle_id: string
    vehicle_number: string
    vehicle_name: string
    vehicle_type: string | null
    count: number
    total: number
  }>
  by_category: Array<{ category: string; label: string; count: number; total: number }>
  by_payment_mode: Array<{ payment_mode: string; count: number; total: number }>
  monthly: Array<{ period: string; total: number }>
  yearly: Array<{ period: string; total: number }>
  recent: Array<{
    id: string
    voucher_id: string
    date: string
    vehicle_id: string
    vehicle_number: string
    vehicle_name: string
    category: string
    amount: number
    payment_mode: string
    status: string
  }>
}

export interface VehicleExpenseEntryPayload {
  voucher_no?: string
  voucher_date: string
  party_name: string
  head_id: string
  account_id: string
  cash_account_id: string
  payment_mode: string
  amount: number | string
  narration: string
  reference_no?: string
  save_as_draft?: boolean
  idempotency_key?: string
  vehicle_expense: {
    vehicle_id: string
    category: string
    driver_name?: string | null
  }
}

export interface Analytics {
  monthly: Array<{ period: string; income: number; expense: number }>
  yearly: Array<{ period: string; income: number; expense: number }>
  category: Array<{ name: string; value: number }>
  payment_mode: Array<{ name: string; value: number }>
  cash_flow: Array<{ period: string; value: number }>
}

export interface Vehicle {
  id: string
  vehicle_number: string
  vehicle_name: string
  vehicle_type: string | null
  fuel_type: string | null
  driver_name: string | null
  is_active: boolean
}

export interface VehicleExpense {
  id: string
  vehicle_number: string
  date: string
  category: string
  amount: number
  status: string
}

export interface FuelEntry {
  id: string
  entry_no: string
  date: string
  vehicle_number: string
  fuel_type: string
  quantity_litres: number
  rate_per_litre: number
  total_amount: number
  status: string
}

export interface Cheque {
  id: string
  cheque_no: string
  bank_name: string
  account_name: string | null
  date: string
  amount: number
  party_name: string | null
  status: ChequeStatus
  deposit_date: string | null
  clearance_date: string | null
}

export type ChequeStatus =
  | 'RECEIVED'
  | 'PENDING_CLEARANCE'
  | 'TO_BE_CLEARED'
  | 'SENT_FOR_CLEARANCE'
  | 'CLEARED'
  | 'BOUNCED'
  | 'CANCELLED'
  | 'ON_HOLD'

export interface PendingCheque {
  id: string
  admission_no: string | null
  student_id: string | null
  student_name: string | null
  ack_no: string | null
  ack_date: string | null
  cheque_no: string
  cheque_date: string
  clearance_date: string | null
  bank_name: string
  amount: number
  narration: string | null
  firm_id: string | null
  firm: string | null
  status: ChequeStatus
  sent_for_clearance_date: string | null
  expected_clearance_date: string | null
  deposit_date: string | null
  returned_date: string | null
  return_reason: string | null
  return_remarks: string | null
  cheque_voucher_id: string | null
  fee_receipt_id: string | null
  created_at: string | null
  updated_at: string | null
}

export interface SentCheque extends PendingCheque {
  receipt_no: string | null
  cheque_reason: string | null
}

export interface SentChequeSummary {
  awaiting_count: number
  awaiting_amount: number
  cleared_count: number
  cleared_amount: number
  bounced_count: number
  bounced_amount: number
  on_hold_count: number
  by_status: Record<string, { count: number; amount: number }>
}

export interface SentChequeList {
  items: SentCheque[]
  total: number
  total_amount: number
  page: number
  page_size: number
  as_on: string
  firm_id: string | null
  summary: SentChequeSummary
  bank_wise: Array<ChequeGroupRow & { bank: string }>
}

export interface ChequeReceipt {
  id: string
  number: string
  receipt_date: string
  student_id: string
  student_name: string | null
  admission_no: string | null
  head: string | null
  firm: string | null
  amount: number
  mode: string
  status: string
  cancelled_at: string | null
  cheque_no: string | null
  bank_name: string | null
  cheque_date: string | null
  acknowledgement_number: string | null
  clearance_date: string | null
}

export interface ClearanceResult {
  updated: number
  total_amount: number
  cleared_on: string
  receipts: Array<{
    id: string
    number: string
    amount: number
    cheque_id: string
    cheque_no: string
  }>
}

export interface ReturnResult {
  updated: number
  total_amount: number
  returned_on: string
  return_reason: string
}

export interface ChequeSentFilters extends ChequeFilters {
  bank_name?: string
}

export interface PendingChequeSummary {
  pending_count: number
  pending_amount: number
  submitted_count: number
  submitted_amount: number
  cleared_count: number
  cleared_amount: number
  bounced_count: number
  bounced_amount: number
  on_hold_count: number
  by_status: Record<string, { count: number; amount: number }>
}

export interface ChequeGroupRow {
  count: number
  amount: number
}

export interface PendingChequeList {
  items: PendingCheque[]
  total: number
  total_amount: number
  page: number
  page_size: number
  as_on: string
  firm_id: string | null
  summary: PendingChequeSummary
  firm_wise: Array<ChequeGroupRow & { firm: string }>
  bank_wise: Array<ChequeGroupRow & { bank: string }>
  date_wise: Array<ChequeGroupRow & { date: string }>
}

export interface ChequeHistoryItem {
  id: string
  cheque_id: string
  cheque_no: string
  bank_name: string
  amount: number
  cheque_date: string
  firm: string | null
  student_name: string | null
  from_status: string | null
  to_status: string
  submission_date: string | null
  reason: string | null
  actor_id: string | null
  occurred_at: string
}

export interface ChequeHistoryPage {
  items: ChequeHistoryItem[]
  total: number
  page: number
  page_size: number
}

export interface ChequeDetail extends PendingCheque {
  history: Array<{
    id: string
    from_status: string | null
    to_status: string
    submission_date: string | null
    return_reason: string | null
    receipt_id: string | null
    reason: string | null
    actor_id: string | null
    occurred_at: string
  }>
}

export interface ChequeFilters {
  as_on: string
  firm_id: string
  search?: string
  sort_by?: string
  sort_dir?: 'asc' | 'desc'
  page?: number
  page_size?: number
}

export interface ReportRow {
  id: string
  date: string
  voucher: string
  account: string
  head: string
  account_type: string
  debit: number
  credit: number
  balance: number
}

export interface LedgerReportFilters {
  branch: string
  head_id: string
  account_id: string
  date_from: string
  date_to: string
  search?: string
  sort_by?: string
  sort_dir?: 'asc' | 'desc'
  page?: number
  page_size?: number
}

export interface LedgerReportRow {
  id: string
  date: string
  voucher_id: string
  voucher_no: string
  transaction_type: string
  voucher_status: string
  reference_no: string | null
  particulars: string
  narration: string | null
  party_name: string | null
  branch: string | null
  account_id: string
  account: string
  account_code: string
  head: string
  category: string
  nature: 'DEBIT' | 'CREDIT'
  debit: number
  credit: number
  running_signed: number
  running_natural: number
  source_domain: string
  reversal_of: string | null
  posted_at: string | null
}

export interface LedgerReport {
  meta: {
    institution_name: string
    branch: string
    head: string
    account: string
    account_code: string | null
    nature: 'DEBIT' | 'CREDIT' | null
    date_from: string | null
    date_to: string | null
    generated_at: string
    generated_by: string
  }
  filters: Record<string, string | number | null>
  items: LedgerReportRow[]
  total: number
  page: number
  page_size: number
  opening_balance: number
  total_debit: number
  total_credit: number
  net_movement: number
  closing_balance: number
}

export interface LedgerTransactionTrace {
  entry: {
    id: string
    date: string
    account: string
    head: string
    debit: number
    credit: number
    narration: string | null
    source_domain: string
    reference_no: string | null
    reversal_of: string | null
  }
  voucher: {
    id: string
    voucher_no: string
    voucher_date: string
    voucher_type: string
    status: string
    reference_no: string | null
    party_name: string | null
    payee_type_name?: string | null
    description: string | null
    branch: string | null
    created_by: string | null
    posted_at: string | null
  }
  lines: Array<{
    id: string
    account_id: string
    account: string
    head_id: string
    debit: number
    credit: number
    narration: string | null
  }>
}

export interface ReportResult {
  report: string
  rows: ReportRow[]
  summary: { total_debit: number; total_credit: number; count: number }
}

export interface NotificationSetting {
  id: string
  event_key: string
  is_enabled: boolean
  recipients: string[]
  template: string | null
}

export interface NotificationHistory {
  id: string
  event_key: string
  recipient: string
  status: string
  sent_at: string | null
}

export interface AuditEvent {
  id: string
  entity_type: string
  entity_id: string
  action: string
  actor_id: string | null
  before: string | null
  after: string | null
  reason: string | null
  created_at: string
}

export const VOUCHER_TYPES: VoucherType[] = ['PAYMENT', 'RECEIPT', 'CONTRA', 'JOURNAL', 'DEBIT_NOTE', 'CREDIT_NOTE']
export const HEAD_CATEGORIES = ['ASSET', 'LIABILITY', 'INCOME', 'EXPENSE', 'CAPITAL'] as const
export const ACCOUNT_TYPES: AccountType[] = ['CASH', 'BANK', 'RECEIVABLE', 'PAYABLE', 'GENERAL']
export const CHEQUE_STATES = [
  'RECEIVED',
  'PENDING_CLEARANCE',
  'TO_BE_CLEARED',
  'SENT_FOR_CLEARANCE',
  'CLEARED',
  'BOUNCED',
  'CANCELLED',
  'ON_HOLD',
] as const
export const REPORT_TYPES = ['ledger', 'cash_incomes', 'bank_expenses', 'receipts_payments', 'fuel'] as const

export interface FuelEntryConfig {
  vehicles: Array<
    Vehicle & {
      fuel_type: string | null
      totals: {
        total: number
        quantity: number
        month_total: number
        year_total: number
        last_reading: number
        last_fuel_date: string | null
        voucher_count: number
      }
    }
  >
  heads: Array<{ id: string; name: string; code: string; category: string }>
  accounts: Array<{
    id: string
    name: string
    code: string
    head_id: string
    head_name: string
    head_code: string
    account_type: AccountType
    bank_name: string | null
    category: string
  }>
  payment_modes: string[]
  fuel_types: string[]
  fuel_stations?: string[]
  fuel_categories?: string[]
  default_cash_account_id: string | null
  default_bank_account_id: string | null
  allow_past_dates: boolean
  past_date_limit_days: number
  financial_year_start: string
  next_voucher_number: string
}

export interface FuelMasterRow {
  id: string
  value: string
  is_active: boolean
  sort_order: number
}

export interface FuelMastersConfig {
  types: FuelMasterRow[]
  stations: FuelMasterRow[]
  categories: FuelMasterRow[]
  payment_modes: string[]
  rates: Array<{ fuel_type: string; last_date: string | null; entries: number; avg_rate: number }>
  vehicle_fuel_types: string[]
}

export interface FuelEntryReport {
  filters: Record<string, string | null>
  summary: {
    total: number
    total_quantity: number
    count: number
    avg_cost_per_litre: number
    financial_year_start: string
    financial_year_end: string
  }
  daily: Array<{ date: string; quantity: number; total: number; count: number }>
  monthly: Array<{ period: string; quantity: number; total: number; count: number }>
  by_vehicle: Array<{
    vehicle_id: string
    vehicle_number: string
    vehicle_name: string
    vehicle_type: string | null
    quantity: number
    total: number
    count: number
    avg_cost_per_litre: number
  }>
  by_payment_mode: Array<{ payment_mode: string; count: number; total: number }>
  ledger: Array<{
    id: string
    date: string
    voucher_no: string
    account: string
    head: string
    debit: number
    credit: number
    narration: string | null
  }>
  recent: Array<{
    id: string
    voucher_id: string
    date: string
    vehicle_id: string
    vehicle_number: string
    vehicle_name: string
    fuel_type: string | null
    quantity: number
    amount: number
    reading: number
    payment_mode: string
    status: string
  }>
}

export interface FuelReportFilters {
  branch: string
  head_id: string
  account_id: string
  date_from: string
  date_to: string
  vehicle_id?: string
  fuel_type?: string
  fuel_station?: string
  driver?: string
  limit?: number
}

export interface FuelReportRow {
  id: string
  voucher_no: string
  date: string
  branch: string
  vehicle_no: string | null
  vehicle_name: string | null
  vehicle_type: string | null
  fuel_type: string | null
  quantity: number
  previous_reading: number
  reading: number
  distance: number
  consumption: number | null
  cost: number
  debit_account: string | null
  debit_head: string | null
  credit_account: string | null
  payment_mode: string
  remarks: string | null
  status: string
}

export interface FuelReportGroup {
  key: string
  label: string
  count: number
  quantity: number
  total: number
  avg_cost_per_litre: number
  cash_total: number
  bank_total: number
}

export interface FuelReport {
  filters: Record<string, string | number | null | undefined>
  meta: {
    institution_name: string
    branch: string
    head: string
    account: string
    account_head: string | null
    vehicle?: string
    fuel_type?: string
    fuel_station?: string
    driver?: string
    date_from: string | null
    date_to: string | null
    generated_at: string
    generated_by: string
  }
  summary: {
    count: number
    total_quantity: number
    total_amount: number
    avg_cost_per_litre: number
    total_distance?: number
    average_mileage?: number
    cash_total: number
    bank_total: number
  }
  rows: FuelReportRow[]
  truncated: boolean
  branch_wise: FuelReportGroup[]
  account_wise: FuelReportGroup[]
  date_wise: FuelReportGroup[]
  monthly: FuelReportGroup[]
  vehicle_wise: FuelReportGroup[]
  station_wise?: FuelReportGroup[]
  driver_wise?: FuelReportGroup[]
  payment_mode_wise: FuelReportGroup[]
  consumption: Array<{
    vehicle_no: string
    quantity: number
    previous_reading: number
    reading: number
    distance: number
    consumption: number | null
    cost: number
  }>
}

export interface FuelReportBranches {
  branches: Array<{ value: string; label: string }>
  default_branch: string
}

export interface FuelEntryPayload {
  voucher_no?: string
  voucher_date: string
  party_name: string
  head_id: string
  account_id: string
  cash_account_id: string
  payment_mode: string
  amount: number | string
  narration: string
  reference_no?: string
  idempotency_key?: string
  save_as_draft?: boolean
  fuel_entry: {
    vehicle_id: string
    fuel_type: string
    quantity_litres: number | string
    reading: number | string
    previous_reading?: number | string
    fuel_station?: string
    driver_name?: string | null
  }
}
