/** Types for the Student Expenses module - mirrors app/modules/student_expenses responses. */

export interface ExpenseCategory {
  id: string
  kind: string
  code: string
  name: string
  is_refundable?: boolean
  is_active?: boolean
}

export interface StudentOption {
  student_id: string
  admission_no: string | null
  name: string
}

export interface HostelOption { id: string; name: string; code?: string | null; hostel_type?: string | null }

export interface MealSessionOption { code: string; label: string; is_snack?: boolean }

export interface CafeteriaItemOption {
  id: string
  code?: string | null
  name: string
  barcode?: string | null
  selling_price?: number
  purchase_price?: number
  gst_rate?: number
}

export interface StudentExpensesConfig {
  categories: ExpenseCategory[]
  students: StudentOption[]
  hostels: HostelOption[]
  meal_sessions: MealSessionOption[]
  cafeteria_items: CafeteriaItemOption[]
  payment_modes: string[]
}

export interface StudentListRow {
  student_id: string | null
  admission_no: string | null
  name: string
  course_class?: string | null
  department?: string | null
  section?: string | null
  parent_name?: string | null
  contact_number?: string | null
  hostel_status: string
  cafeteria_status: string
  mess_status: string
  total_deposits: number
  total_expenses: number
  total_paybacks: number
  balance: number
  outstanding_balance: number
}

export interface StudentDeposit {
  id: string
  student_id: string
  admission_no?: string | null
  student_name: string
  department?: string | null
  course_class?: string | null
  category_id?: string | null
  category_code: string
  category_name: string
  deposit_type: string
  amount: number
  payment_date: string
  payment_mode: string
  transaction_reference?: string | null
  receipt_number: string
  remarks?: string | null
  attachment_url?: string | null
  status: string
  voucher_id?: string | null
  created_by?: string | null
  created_at?: string | null
  duplicate?: boolean
}

export interface ExpenseItemLine {
  id?: string
  item_id?: string | null
  item_name: string
  item_code?: string | null
  barcode?: string | null
  quantity: number
  rate: number
  unit_price?: number
  discount?: number
  tax?: number
  amount: number
}

export interface StudentExpenseTransaction {
  id: string
  student_id: string
  admission_no?: string | null
  student_name: string
  transaction_type: string
  transaction_no: string
  category_code: string
  category_name: string
  txn_date: string
  amount: number
  payment_mode: string
  payment_status: string
  reference_no?: string | null
  hostel_id?: string | null
  hostel_name?: string | null
  block_name?: string | null
  room_number?: string | null
  bed_number?: string | null
  department?: string | null
  narration?: string | null
  status: string
  voucher_id?: string | null
  created_by?: string | null
  created_at?: string | null
  items: ExpenseItemLine[]
  duplicate?: boolean
}

export interface StudentPayback {
  id: string
  student_id: string
  admission_no?: string | null
  student_name: string
  refund_no: string
  refund_category: string
  original_deposit_id?: string | null
  original_reference?: string | null
  amount: number
  refund_date: string
  payment_mode: string
  bank_reference?: string | null
  reason: string
  remarks?: string | null
  approval_status: string
  refund_status: string
  approved_by?: string | null
  voucher_id?: string | null
  created_by?: string | null
  created_at?: string | null
}

export interface PageResult<T> {
  items: T[]
  total: number
  total_amount?: number
  page: number
  page_size: number
}

export interface StudentProfile {
  student: StudentListRow & { mess_present_count?: number }
  deposits: StudentDeposit[]
  transactions: StudentExpenseTransaction[]
  cafeteria: StudentExpenseTransaction[]
  hostel: StudentExpenseTransaction[]
  mess: StudentExpenseTransaction[]
  paybacks: StudentPayback[]
}

export interface SeDashboard {
  date_from: string
  date_to: string
  cards: {
    total_deposits: number
    total_expenses: number
    total_paybacks_paid: number
    pending_paybacks_count: number
    pending_paybacks_amount: number
    wallet_balance: number
    students_with_balance: number
    students_owing: number
    net_position: number
    mess_present_today: number
    mess_absent_today: number
    total_students?: number
    cafeteria_expenses?: number
    hostel_expenses?: number
    mess_expenses?: number
    other_expenses?: number
    total_paybacks?: number
    pending_payments_count?: number
    pending_payments_amount?: number
    pending_payments?: number
    monthly_expenses?: number
    monthly_deposits?: number
  }
  expenses_by_type: Array<{ type: string; amount: number }>
  daily_series: Array<{ date: string; expenses: number; deposits: number }>
  recent_transactions: StudentExpenseTransaction[]
  recent_deposits: StudentDeposit[]
  recent_paybacks: StudentPayback[]
  pending_transactions?: StudentExpenseTransaction[]
}

export interface AttendanceRow {
  student_id: string
  admission_no?: string | null
  name: string
  hostel_id?: string | null
  meal_enabled: boolean
  status?: string | null
  source?: string | null
  attendance_id?: string | null
  marked_by?: string | null
}

export interface AttendanceRoster {
  date: string
  meal_session: string
  meal_label: string
  items: AttendanceRow[]
  summary: { registered: number; present: number; absent: number; unmarked: number; percentage: number }
}

export interface SeReport {
  report_type: string
  date_from: string
  date_to: string
  columns: Array<{ key: string; label: string }>
  rows: Array<Record<string, string | number | null>>
  total_rows: number
  totals: Record<string, number>
}

export interface SeFilters {
  date_from?: string
  date_to?: string
  student_id?: string
  search?: string
  status_filter?: string
  payment_mode?: string
  document_type?: string
  page?: number
  page_size?: number
}
