import { useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { useAuthStore } from '@store/authStore'
import type {
  AuditEventRecord,
  CategoryRecord,
  ConsumptionRecord,
  ConsumptionReportRecord,
  HostelOption,
  IngredientConversionRecord,
  IngredientRecord,
  IssueRecord,
  KitchenDashboard,
  LedgerRecord,
  LocationRecord,
  MealCountRecord,
  MealPlanRecord,
  MealSessionRecord,
  MemberRecord,
  MenuRecord,
  PurchasePlanRecord,
  ReceiptRecord,
  RecipeRecord,
  RoomOption,
  ShortageRecord,
  SnackReportRecord,
  StockRecord,
  StockSummaryRecord,
  SupplierRecord,
  UnitConversionRecord,
  UnitRecord,
  WastageRecord,
  WastageReportRecord,
} from '../types'

export const KITCHEN_KEY = ['kitchen'] as const

export const KITCHEN_CAPABILITIES = {
  view: 'kitchen.view',
  memberManage: 'kitchen.member.manage',
  menuManage: 'kitchen.menu.manage',
  recipeManage: 'kitchen.recipe.manage',
  ingredientManage: 'kitchen.ingredient.manage',
  stockView: 'kitchen.stock.view',
  planManage: 'kitchen.plan.manage',
  planApprove: 'kitchen.plan.approve',
  purchaseManage: 'kitchen.purchase.manage',
  purchaseApprove: 'kitchen.purchase.approve',
  issuePost: 'kitchen.issue.post',
  consumptionPost: 'kitchen.consumption.post',
  wastagePost: 'kitchen.wastage.post',
  reportView: 'kitchen.report.view',
  reportExport: 'kitchen.report.export',
  auditView: 'kitchen.audit.view',
} as const

const list = <T>(path: string) => async () => {
  const { data } = await apiClient.get<T>(`/api/v1/kitchen${path}`)
  return data
}

type FilterValue = string | number | boolean | undefined | null

export const withParams = (filters: Record<string, FilterValue>) => {
  const search = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  })
  const query = search.toString()
  return query ? `?${query}` : ''
}

export const useKitchenCapabilities = () => {
  const capabilities = useAuthStore((state) => state.capabilities)
  return {
    capabilities,
    canView: capabilities.includes(KITCHEN_CAPABILITIES.view),
    canManageMembers: capabilities.includes(KITCHEN_CAPABILITIES.memberManage),
    canManageMenus: capabilities.includes(KITCHEN_CAPABILITIES.menuManage),
    canManageRecipes: capabilities.includes(KITCHEN_CAPABILITIES.recipeManage),
    canManageIngredients: capabilities.includes(KITCHEN_CAPABILITIES.ingredientManage),
    canViewStock: capabilities.includes(KITCHEN_CAPABILITIES.stockView),
    canManagePlans: capabilities.includes(KITCHEN_CAPABILITIES.planManage),
    canApprovePlans: capabilities.includes(KITCHEN_CAPABILITIES.planApprove),
    canManagePurchases: capabilities.includes(KITCHEN_CAPABILITIES.purchaseManage),
    canApprovePurchases: capabilities.includes(KITCHEN_CAPABILITIES.purchaseApprove),
    canPostIssues: capabilities.includes(KITCHEN_CAPABILITIES.issuePost),
    canPostConsumption: capabilities.includes(KITCHEN_CAPABILITIES.consumptionPost),
    canPostWastage: capabilities.includes(KITCHEN_CAPABILITIES.wastagePost),
    canViewReports: capabilities.includes(KITCHEN_CAPABILITIES.reportView),
    canExportReports: capabilities.includes(KITCHEN_CAPABILITIES.reportExport),
    canViewAudit: capabilities.includes(KITCHEN_CAPABILITIES.auditView),
  }
}

// ─── Lookups and masters ──────────────────────────────────────────────────────

export const useMealSessions = () =>
  useQuery<MealSessionRecord[]>({
    queryKey: [...KITCHEN_KEY, 'masters', 'meal-sessions'],
    queryFn: list<MealSessionRecord[]>('/meal-sessions'),
  })

export const useHostelOptions = () =>
  useQuery<HostelOption[]>({
    queryKey: [...KITCHEN_KEY, 'lookups', 'hostels'],
    queryFn: list<HostelOption[]>('/lookups/hostels'),
  })

export const useRoomOptions = (hostelId?: string) =>
  useQuery<RoomOption[]>({
    queryKey: [...KITCHEN_KEY, 'lookups', 'rooms', hostelId],
    queryFn: list<RoomOption[]>(`/lookups/rooms${withParams({ hostel_id: hostelId })}`),
  })

export const useLocations = () =>
  useQuery<LocationRecord[]>({
    queryKey: [...KITCHEN_KEY, 'masters', 'locations'],
    queryFn: list<LocationRecord[]>('/masters/locations'),
  })

export const useUnits = () =>
  useQuery<UnitRecord[]>({
    queryKey: [...KITCHEN_KEY, 'masters', 'units'],
    queryFn: list<UnitRecord[]>('/masters/units'),
  })

export const useUnitConversions = () =>
  useQuery<UnitConversionRecord[]>({
    queryKey: [...KITCHEN_KEY, 'masters', 'conversions'],
    queryFn: list<UnitConversionRecord[]>('/masters/conversions'),
  })

export const useSuppliers = () =>
  useQuery<SupplierRecord[]>({
    queryKey: [...KITCHEN_KEY, 'masters', 'suppliers'],
    queryFn: list<SupplierRecord[]>('/masters/suppliers'),
  })

export const useIngredientCategories = () =>
  useQuery<CategoryRecord[]>({
    queryKey: [...KITCHEN_KEY, 'masters', 'ingredient-categories'],
    queryFn: list<CategoryRecord[]>('/masters/ingredient-categories'),
  })

export const useIngredients = () =>
  useQuery<IngredientRecord[]>({
    queryKey: [...KITCHEN_KEY, 'masters', 'ingredients'],
    queryFn: list<IngredientRecord[]>('/masters/ingredients'),
  })

export const useIngredientConversions = () =>
  useQuery<IngredientConversionRecord[]>({
    queryKey: [...KITCHEN_KEY, 'masters', 'ingredient-conversions'],
    queryFn: list<IngredientConversionRecord[]>('/masters/ingredient-conversions'),
  })

// ─── Members, counts, menus, recipes ─────────────────────────────────────────

export interface MemberFilters {
  hostelId?: string
  search?: string
  activeOnly?: boolean
}

export const useMembers = (filters: MemberFilters = {}) =>
  useQuery<MemberRecord[]>({
    queryKey: [...KITCHEN_KEY, 'members', filters],
    queryFn: list<MemberRecord[]>(`/members${withParams({
      hostel_id: filters.hostelId,
      search: filters.search,
      active_only: filters.activeOnly,
    })}`),
  })

export interface DateRangeFilters {
  dateFrom?: string
  dateTo?: string
  hostelId?: string
}

export const useMealCounts = (filters: DateRangeFilters = {}) =>
  useQuery<MealCountRecord[]>({
    queryKey: [...KITCHEN_KEY, 'meal-counts', filters],
    queryFn: list<MealCountRecord[]>(`/meal-counts${withParams({
      date_from: filters.dateFrom,
      date_to: filters.dateTo,
      hostel_id: filters.hostelId,
    })}`),
  })

export const useMenus = (hostelId?: string) =>
  useQuery<MenuRecord[]>({
    queryKey: [...KITCHEN_KEY, 'menus', hostelId],
    queryFn: list<MenuRecord[]>(`/menus${withParams({ hostel_id: hostelId })}`),
  })

export const useRecipes = () =>
  useQuery<RecipeRecord[]>({
    queryKey: [...KITCHEN_KEY, 'recipes'],
    queryFn: list<RecipeRecord[]>('/recipes'),
  })

export const useRecipe = (recipeId: string | null) =>
  useQuery<RecipeRecord>({
    queryKey: [...KITCHEN_KEY, 'recipes', recipeId],
    queryFn: list<RecipeRecord>(`/recipes/${recipeId}`),
    enabled: Boolean(recipeId),
  })

// ─── Planning and shortages ──────────────────────────────────────────────────

export const useMealPlans = (filters: DateRangeFilters = {}) =>
  useQuery<MealPlanRecord[]>({
    queryKey: [...KITCHEN_KEY, 'meal-plans', filters],
    queryFn: list<MealPlanRecord[]>(`/meal-plans${withParams({
      date_from: filters.dateFrom,
      date_to: filters.dateTo,
      hostel_id: filters.hostelId,
    })}`),
  })

export const useMealPlan = (planId: string | null) =>
  useQuery<MealPlanRecord>({
    queryKey: [...KITCHEN_KEY, 'meal-plans', planId],
    queryFn: list<MealPlanRecord>(`/meal-plans/${planId}`),
    enabled: Boolean(planId),
  })

export const useShortages = (dateFrom?: string, dateTo?: string) =>
  useQuery<ShortageRecord[]>({
    queryKey: [...KITCHEN_KEY, 'shortages', dateFrom, dateTo],
    queryFn: list<ShortageRecord[]>(`/shortages${withParams({ date_from: dateFrom, date_to: dateTo })}`),
  })

// ─── Stock and transactions ──────────────────────────────────────────────────

export interface StockFilters {
  locationId?: string
  ingredientId?: string
  lowStockOnly?: boolean
}

export const useStock = (filters: StockFilters = {}) =>
  useQuery<StockRecord[]>({
    queryKey: [...KITCHEN_KEY, 'stock', filters],
    queryFn: list<StockRecord[]>(`/stock${withParams({
      location_id: filters.locationId,
      ingredient_id: filters.ingredientId,
      low_stock_only: filters.lowStockOnly,
    })}`),
  })

export interface LedgerFilters {
  locationId?: string
  ingredientId?: string
  dateFrom?: string
  dateTo?: string
}

export const useStockLedger = (filters: LedgerFilters = {}) =>
  useQuery<LedgerRecord[]>({
    queryKey: [...KITCHEN_KEY, 'stock', 'ledger', filters],
    queryFn: list<LedgerRecord[]>(`/stock/ledger${withParams({
      location_id: filters.locationId,
      ingredient_id: filters.ingredientId,
      date_from: filters.dateFrom,
      date_to: filters.dateTo,
    })}`),
  })

// ─── Purchase, issue, consumption and wastage ────────────────────────────────

export const usePurchasePlans = () =>
  useQuery<PurchasePlanRecord[]>({
    queryKey: [...KITCHEN_KEY, 'purchase-plans'],
    queryFn: list<PurchasePlanRecord[]>('/purchase-plans'),
  })

export const useReceipts = () =>
  useQuery<ReceiptRecord[]>({
    queryKey: [...KITCHEN_KEY, 'receipts'],
    queryFn: list<ReceiptRecord[]>('/receipts'),
  })

export const useIssues = () =>
  useQuery<IssueRecord[]>({
    queryKey: [...KITCHEN_KEY, 'issues'],
    queryFn: list<IssueRecord[]>('/issues'),
  })

export const useConsumption = () =>
  useQuery<ConsumptionRecord[]>({
    queryKey: [...KITCHEN_KEY, 'consumption'],
    queryFn: list<ConsumptionRecord[]>('/consumption'),
  })

export const useWastage = () =>
  useQuery<WastageRecord[]>({
    queryKey: [...KITCHEN_KEY, 'wastage'],
    queryFn: list<WastageRecord[]>('/wastage'),
  })

// ─── Dashboard, reports, audit ───────────────────────────────────────────────

export const useDashboard = () =>
  useQuery<KitchenDashboard>({
    queryKey: [...KITCHEN_KEY, 'dashboard'],
    queryFn: list<KitchenDashboard>('/dashboard'),
  })

export const useConsumptionReport = (dateFrom: string, dateTo: string, enabled = true) =>
  useQuery<ConsumptionReportRecord[]>({
    queryKey: [...KITCHEN_KEY, 'reports', 'consumption', dateFrom, dateTo],
    queryFn: list<ConsumptionReportRecord[]>(`/reports/consumption${withParams({ date_from: dateFrom, date_to: dateTo })}`),
    enabled,
  })

export const useWastageReport = (dateFrom: string, dateTo: string, enabled = true) =>
  useQuery<WastageReportRecord[]>({
    queryKey: [...KITCHEN_KEY, 'reports', 'wastage', dateFrom, dateTo],
    queryFn: list<WastageReportRecord[]>(`/reports/wastage${withParams({ date_from: dateFrom, date_to: dateTo })}`),
    enabled,
  })

export const useStockSummary = () =>
  useQuery<StockSummaryRecord[]>({
    queryKey: [...KITCHEN_KEY, 'reports', 'stock'],
    queryFn: list<StockSummaryRecord[]>('/reports/stock'),
  })

export const useShortageReport = (dateFrom?: string, dateTo?: string) =>
  useQuery<ShortageRecord[]>({
    queryKey: [...KITCHEN_KEY, 'reports', 'shortages', dateFrom, dateTo],
    queryFn: list<ShortageRecord[]>(`/reports/shortages${withParams({ date_from: dateFrom, date_to: dateTo })}`),
  })

export interface SnackReportFilters {
  dateFrom: string
  dateTo: string
  granularity?: 'daily' | 'weekly' | 'monthly'
  session?: string
  snackItem?: string
}

export const useSnackReport = (filters: SnackReportFilters) =>
  useQuery<SnackReportRecord[]>({
    queryKey: [...KITCHEN_KEY, 'reports', 'snacks', filters],
    queryFn: list<SnackReportRecord[]>(`/reports/snacks${withParams({
      date_from: filters.dateFrom,
      date_to: filters.dateTo,
      granularity: filters.granularity,
      session: filters.session,
      snack_item: filters.snackItem,
    })}`),
    enabled: Boolean(filters.dateFrom && filters.dateTo),
  })

export const useAuditEvents = (limit = 100) =>
  useQuery<AuditEventRecord[]>({
    queryKey: [...KITCHEN_KEY, 'audit-events', limit],
    queryFn: list<AuditEventRecord[]>(`/audit-events${withParams({ limit })}`),
  })

export type KitchenWriteMethod = 'post' | 'put' | 'delete'

/** One write helper for every kitchen mutation; invalidates the whole kitchen
 * cache so dashboards, stock, planning and reports stay consistent. */
export const useKitchenWrite = () => {
  const queryClient = useQueryClient()
  return async <T = unknown>(method: KitchenWriteMethod, path: string, body?: unknown): Promise<T> => {
    const { data } = await apiClient.request<T>({
      method,
      url: `/api/v1/kitchen${path}`,
      data: body,
    })
    await queryClient.invalidateQueries({ queryKey: KITCHEN_KEY })
    return data
  }
}
