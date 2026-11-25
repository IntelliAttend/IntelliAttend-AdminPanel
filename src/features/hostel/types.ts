export interface HostelOption {
  id: string
  name: string
  code: string
}

export interface StudentOption {
  id: string
  name: string
  email: string
}

export interface Block {
  id: string
  hostel_id: string
  name: string
  code: string
  number_of_floors: number | null
  is_active: boolean
}

export interface Floor {
  id: string
  hostel_id: string
  block_id: string
  floor_number: number
  label: string | null
  is_active: boolean
}

export interface Category {
  id: string
  hostel_id: string
  name: string
  code: string
  capacity_per_room: number | null
  description: string | null
  is_active: boolean
}

export interface Room {
  id: string
  hostel_id: string
  block_id: string
  floor_id: string
  category_id: string
  room_number: string
  capacity: number
  is_active: boolean
}

export interface Seat {
  id: string
  hostel_id: string
  room_id: string
  seat_code: string
  seat_number: number
  status: 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'BLOCKED'
  is_active: boolean
}

export interface AvailabilityItem {
  seat_id: string
  seat_code: string
  seat_number: number
  status: Seat['status']
  hostel_id: string
  hostel_name: string
  room_id: string
  room_number: string
  category_id: string
  category_name: string
  floor_id: string
  floor_number: number
}

export interface DashboardStats {
  blocks: number
  rooms: number
  total: number
  available: number
  occupied: number
  reserved: number
  blocked: number
  occupancy_pct: number
}

export interface Allocation {
  id: string
  hostel_id: string
  seat_id: string
  student_id: string
  allocated_from: string
  allocated_to: string | null
  status: 'ACTIVE' | 'RELEASED'
  remarks: string | null
}

export interface AllocationHistory {
  id: string
  hostel_id: string
  seat_id: string
  student_id: string
  action: string
  from_status: string | null
  to_status: string | null
  from_seat_id: string | null
  to_seat_id: string | null
  effective_at: string
  actor_id: string | null
  remarks: string | null
}

export interface AvailabilityFilters {
  categoryId?: string
  floorId?: string
  status?: string
}

export interface DashboardFilters {
  categoryId?: string
  floorId?: string
}

// ── Hostel joining plans ────────────────────────────────────────────────────

export interface HostelItem {
  id: string
  hostel_id: string
  name: string
  code: string
  category: string
  description: string | null
  unit: string
  is_active: boolean
}

export interface HostelInventoryRow {
  item_id: string
  item_name: string
  item_code: string
  category: string
  unit: string
  quantity_on_hand: number
  reorder_level: number
}

export interface HostelPlanItem {
  id: string
  item_id: string
  item_name: string
  item_code: string
  unit: string
  quantity: number
}

export interface HostelPlan {
  id: string
  hostel_id: string
  name: string
  code: string
  description: string | null
  image_url: string | null
  price: number
  sort_order: number
  is_active: boolean
  items: HostelPlanItem[]
  purchase_count: number
}

export interface HostelPlanPurchaseItem {
  item_name: string
  item_code: string
  unit: string
  quantity: number
}

export interface HostelPlanPurchase {
  id: string
  hostel_id: string
  plan_id: string
  plan_name: string
  plan_code: string
  plan_price: number
  student_id: string
  student_name: string | null
  allocation_id: string
  status: string
  purchased_at: string
  items: HostelPlanPurchaseItem[]
}

export interface HostelPlanReport {
  plans: Array<{
    plan_id: string
    plan_name: string
    plan_code: string
    students: number
    sales: number
    revenue: number
  }>
  total_students: number
  total_sales: number
  total_revenue: number
}

export interface HostelPlanInventoryReport {
  items: Array<HostelInventoryRow & { consumed: number }>
}

// ── Daily attendance & guest beds ──────────────────────────────────────────

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'ON_LEAVE' | 'OUTSIDE_HOSTEL' | 'NOT_MARKED'

export interface AttendanceRecord {
  id: string
  hostel_id: string
  student_id: string
  student_name: string | null
  hostel_name: string | null
  room_number: string | null
  seat_code: string | null
  attendance_date: string
  status: AttendanceStatus
  check_in_at: string | null
  check_out_at: string | null
  expected_return_at: string | null
  remarks: string | null
}

export interface AttendanceDashboard {
  attendance_date: string
  total_students: number
  present: number
  absent: number
  on_leave: number
  outside_hostel: number
  expected_to_return: number
  not_marked: number
}

export interface LeaveRecord {
  id: string
  hostel_id: string
  student_id: string
  student_name: string | null
  leave_type: string
  reason: string | null
  valid_from: string
  valid_until: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
  approved_by: string | null
  approved_at: string | null
}

export interface TemporaryBed {
  id: string
  hostel_id: string
  seat_id: string
  seat_code: string | null
  room_number: string | null
  student_id: string | null
  leave_record_id: string | null
  source: 'VACANT' | 'APPROVED_LEAVE'
  valid_from: string
  valid_until: string
  reason: string | null
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'RELEASED' | 'EXPIRED'
  approved_by: string | null
  approved_at: string | null
}

export interface GuestRecord {
  id: string
  hostel_id: string
  full_name: string
  contact_number: string
  id_reference: string | null
  purpose: string
  person_visited: string | null
  arrival_at: string
  expected_departure_at: string
  status: string
  approved_by: string | null
  remarks: string | null
}

export interface GuestAllocation {
  id: string
  hostel_id: string
  guest_id: string
  guest_name: string | null
  seat_id: string
  seat_code: string | null
  room_number: string | null
  availability_id: string | null
  valid_from: string
  valid_until: string
  status: 'PENDING' | 'APPROVED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'EXPIRED' | 'CANCELLED'
  approved_by: string | null
  checked_in_at: string | null
  checked_out_at: string | null
  remarks: string | null
}

export interface HostelOperationsDashboard {
  total_students: number
  present: number
  absent: number
  on_leave: number
  available_beds: number
  temporary_beds: number
  current_guests: number
  expected_checkouts: number
  overdue_checkouts: number
  room_occupancy: Array<{
    room: string
    total: number
    permanent: number
    temporary: number
    available: number
    unavailable: number
  }>
}

export interface HostelOperationsReport {
  rows: Array<Record<string, unknown>>
  summary: Record<string, number>
}
