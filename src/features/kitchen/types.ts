export const MEAL_TYPES = [
  'BREAKFAST',
  'MORNING_SNACK',
  'LUNCH',
  'EVENING_SNACK',
  'DINNER',
  'SPECIAL_SNACK',
] as const
export type MealType = (typeof MEAL_TYPES)[number]

export const SNACK_SESSION_TYPES = [
  'MORNING_SNACK',
  'EVENING_SNACK',
  'SPECIAL_SNACK',
] as const
export type SnackSessionType = (typeof SNACK_SESSION_TYPES)[number]

export const MEAL_LABELS: Record<MealType, string> = {
  BREAKFAST: 'Breakfast',
  MORNING_SNACK: 'Morning Snacks',
  LUNCH: 'Lunch',
  EVENING_SNACK: 'Evening Snacks',
  DINNER: 'Dinner',
  SPECIAL_SNACK: 'Special Snacks',
}

export const mealLabel = (value: string): string =>
  MEAL_LABELS[value as MealType] ?? value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())

export interface MealSessionRecord {
  id: string
  code: MealType
  label: string
  sort_order: number
  is_snack: boolean
  allow_multiple_items: boolean
  is_active: boolean
}

export interface SnackReportRecord {
  period: string
  meal_type: SnackSessionType
  snack_item: string
  ingredient_id: string
  ingredient_name: string
  unit_code: string
  expected_count: number
  confirmed_count: number
  required_qty: number
  shortage_qty: number
  consumed_qty: number
  wastage_qty: number
  estimated_cost: number
  plan_status: string
}

export interface DayPlanResult {
  plan_date: string
  hostel_id: string
  plans: MealPlanRecord[]
}

export const MEMBER_TYPES = ['STUDENT', 'STAFF', 'GUEST'] as const
export type MemberType = (typeof MEMBER_TYPES)[number]

export const WASTAGE_REASONS = ['PREPARATION', 'SPOILAGE', 'LEFTOVER', 'DAMAGED', 'OTHER'] as const
export type WastageReason = (typeof WASTAGE_REASONS)[number]

export const DAYS_OF_WEEK = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const

export interface Option {
  id: string
  name: string
  code?: string
}

export interface HostelOption {
  id: string
  name: string
  code: string
}

export interface RoomOption {
  id: string
  hostel_id: string
  room_number: string
  capacity: number
}

export interface LocationRecord {
  id: string
  name: string
  code: string
  description?: string | null
  location_type: 'STORE' | 'KITCHEN'
  is_active: boolean
}

export interface UnitRecord {
  id: string
  name: string
  code: string
  is_active: boolean
}

export interface UnitConversionRecord {
  id: string
  from_unit_id: string
  from_unit_code?: string
  to_unit_id: string
  factor: number
}

export interface SupplierRecord {
  id: string
  name: string
  code: string
  contact_person?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  is_active: boolean
}

export interface CategoryRecord {
  id: string
  name: string
  code: string
  description?: string | null
  is_active: boolean
}

export interface IngredientRecord {
  id: string
  name: string
  code: string
  category_id?: string | null
  category_name?: string | null
  base_unit_id: string
  base_unit_code?: string
  purchase_unit_id?: string | null
  description?: string | null
  minimum_stock: number
  reorder_level: number
  maximum_stock: number
  standard_cost: number
  shelf_life_days?: number | null
  is_active: boolean
}

export interface IngredientConversionRecord {
  id: string
  ingredient_id: string
  from_unit_id: string
  to_unit_id: string
  factor: number
}

export interface MemberRecord {
  id: string
  hostel_id: string
  hostel_name?: string
  user_id?: string | null
  full_name: string
  member_code: string
  member_type: MemberType
  room_id?: string | null
  room_number?: string | null
  seat_id?: string | null
  joined_on: string
  left_on?: string | null
  breakfast_enabled: boolean
  morning_snack_enabled: boolean
  lunch_enabled: boolean
  evening_snack_enabled: boolean
  dinner_enabled: boolean
  special_snack_enabled: boolean
  is_active: boolean
  notes?: string | null
}

export interface MealCountRecord {
  id: string
  hostel_id: string
  count_date: string
  meal_type: MealType
  expected_count: number
  confirmed_count?: number | null
  status: 'DRAFT' | 'CONFIRMED'
  notes?: string | null
}

export interface MenuItemRecord {
  id: string
  menu_id: string
  recipe_id: string
  recipe_name?: string
  display_order: number
}

export interface MenuRecord {
  id: string
  hostel_id: string
  name: string
  day_of_week: number
  meal_type: MealType
  schedule_type: 'WEEKLY' | 'DATED'
  menu_date?: string | null
  notes?: string | null
  is_active: boolean
  items: MenuItemRecord[]
}

export interface RecipeIngredientRecord {
  id: string
  ingredient_id: string
  ingredient_name?: string
  unit_id: string
  unit_code?: string
  quantity: number
  preparation_notes?: string | null
}

export interface RecipeVersionRecord {
  id: string
  recipe_id: string
  version_no: number
  effective_from?: string | null
  effective_to?: string | null
  status: 'DRAFT' | 'PUBLISHED' | 'RETIRED'
  notes?: string | null
}

export interface RecipeRecord {
  id: string
  name: string
  code: string
  description?: string | null
  category?: string | null
  instructions?: string | null
  base_servings: number
  is_active: boolean
  current_version?: RecipeVersionRecord | null
  ingredients: RecipeIngredientRecord[]
  versions?: RecipeVersionRecord[]
}

export interface PlanItemRecord {
  id: string
  recipe_id: string
  recipe_name?: string
  recipe_version_id?: string | null
  version_no?: number | null
  servings_override?: number | null
  display_order: number
}

export interface RequirementRecord {
  id: string
  meal_plan_id: string
  ingredient_id: string
  ingredient_name: string
  ingredient_code?: string
  unit_id: string
  unit_code: string
  required_qty: number
  available_qty: number
  shortage_qty: number
  calculation: Record<string, unknown>
}

export interface MealPlanRecord {
  id: string
  hostel_id: string
  stock_location_id: string
  plan_date: string
  meal_type: MealType
  status: 'DRAFT' | 'APPROVED' | 'LOCKED'
  expected_count: number
  preparation_allowance_pct: number
  notes?: string | null
  approved_by?: string | null
  approved_at?: string | null
  items: PlanItemRecord[]
  requirements: RequirementRecord[]
}

export interface ShortageRecord {
  plan_id: string
  plan_date: string
  meal_type: MealType
  status: string
  ingredient_id: string
  ingredient_name: string
  unit_code: string
  required_qty: number
  available_qty: number
  shortage_qty: number
}

export interface StockRecord {
  id: string
  stock_location_id: string
  location_name?: string
  location_type?: string
  ingredient_id: string
  ingredient_name: string
  ingredient_code?: string
  batch_id: string
  batch_number?: string
  expiry_date?: string | null
  quantity: number
  average_cost: number
  stock_value: number
  minimum_stock: number
  reorder_level: number
}

export interface LedgerRecord {
  id: string
  stock_location_id: string
  location_name?: string
  ingredient_id: string
  ingredient_name: string
  unit_code: string
  batch_id: string
  movement_type: string
  reference_type?: string
  reference_id?: string | null
  quantity: number
  unit_cost: number
  balance_after: number
  occurred_at: string
  actor_id?: string | null
  remarks?: string | null
}

export interface PurchasePlanItemRecord {
  id: string
  ingredient_id: string
  ingredient_name: string
  unit_id: string
  unit_code: string
  requested_qty: number
  approved_qty?: number | null
  estimated_unit_cost: number
  supplier_id?: string | null
  notes?: string | null
}

export interface PurchasePlanRecord {
  id: string
  hostel_id: string
  plan_date: string
  status: 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'REJECTED'
  notes?: string | null
  requested_by?: string | null
  approved_by?: string | null
  approved_at?: string | null
  items: PurchasePlanItemRecord[]
}

export interface ReceiptItemRecord {
  id: string
  ingredient_id: string
  ingredient_name?: string
  unit_id: string
  unit_code?: string
  batch_number?: string
  expiry_date?: string | null
  quantity: number
  unit_cost: number
}

export interface ReceiptRecord {
  id: string
  stock_location_id: string
  supplier_id: string
  purchase_plan_id?: string | null
  receipt_number?: string | null
  receipt_date: string
  invoice_number?: string | null
  status: 'DRAFT' | 'POSTED'
  notes?: string | null
  items: ReceiptItemRecord[]
}

export interface IssueItemRecord {
  id: string
  ingredient_id: string
  ingredient_name?: string
  unit_id: string
  unit_code?: string
  batch_id?: string | null
  quantity: number
  remarks?: string | null
}

export interface IssueRecord {
  id: string
  hostel_id: string
  issue_date: string
  meal_type?: MealType | null
  from_location_id: string
  to_location_id: string
  status: 'DRAFT' | 'POSTED'
  notes?: string | null
  posted_at?: string | null
  items: IssueItemRecord[]
}

export interface ConsumptionItemRecord {
  id: string
  ingredient_id: string
  ingredient_name?: string
  unit_id: string
  unit_code?: string
  batch_id?: string | null
  quantity: number
}

export interface ConsumptionRecord {
  id: string
  hostel_id: string
  consumption_date: string
  meal_type: MealType
  stock_location_id: string
  status: 'DRAFT' | 'POSTED'
  notes?: string | null
  posted_at?: string | null
  items: ConsumptionItemRecord[]
}

export interface WastageItemRecord {
  id: string
  ingredient_id: string
  ingredient_name?: string
  unit_id: string
  unit_code?: string
  batch_id?: string | null
  quantity: number
}

export interface WastageRecord {
  id: string
  hostel_id: string
  wastage_date: string
  meal_type: MealType
  stock_location_id: string
  consumption_id?: string | null
  status: 'DRAFT' | 'POSTED'
  reason: WastageReason
  notes?: string | null
  posted_at?: string | null
  items: WastageItemRecord[]
}

export interface KitchenDashboard {
  active_members: number
  meal_counts_today: MealCountRecord[]
  plans_today: number
  pending_purchase_plans: number
  stock_value: number
  shortage_lines: number
  consumed_today_qty: number
  wasted_today_qty: number
  snack_sessions?: Array<{
    meal_type: SnackSessionType
    expected_count: number
    confirmed_count: number
    plan_status: string | null
  }>
  todays_snack_menu?: Array<{ meal_type: SnackSessionType; recipe_id: string; snack_item: string; servings_override: number | null }>
  tomorrows_snack_menu?: Array<{ meal_type: SnackSessionType; recipe_id: string; snack_item: string; servings_override: number | null }>
  snack_requirements?: Array<{
    meal_type: SnackSessionType
    ingredient_id: string
    ingredient_name: string
    unit_code: string
    required_qty: number
    available_qty: number
    shortage_qty: number
  }>
  snack_consumption_today_qty?: number
}

export interface ConsumptionReportRecord {
  date: string
  meal_type: MealType
  ingredient_id: string
  ingredient_name: string
  unit_code: string
  quantity: number
}

export interface WastageReportRecord {
  date: string
  meal_type: MealType
  reason: WastageReason
  ingredient_id: string
  ingredient_name: string
  unit_code: string
  quantity: number
}

export interface StockSummaryRecord {
  ingredient_id: string
  ingredient_name: string
  unit_code: string
  quantity: number
  value: number
  reorder_level: number
}

export interface AuditEventRecord {
  id: string
  action: string
  entity_type: string
  entity_id: string
  actor_id?: string | null
  before_data?: Record<string, unknown> | null
  after_data?: Record<string, unknown> | null
  created_at: string
}
