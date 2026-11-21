import { useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type {
  AdjustmentRecord,
  BatchRecord,
  CurrentStockFilters,
  CurrentStockItem,
  IndentRecord,
  LedgerFilters,
  LocationOption,
  MasterKind,
  MasterRecord,
  MovementReportItem,
  PurchaseRecord,
  PurchaseReturnRecord,
  ReorderPlanItem,
  SaleRecord,
  SaleReturnRecord,
  StockLedgerItem,
  StockSummaryItem,
  StoreDashboardStats,
} from '../types'

const STORE_KEY = ['store'] as const

const list = <T>(path: string) => async () => {
  const { data } = await apiClient.get<T>(`/api/v1/store${path}`)
  return data
}

const withParams = (filters: Record<string, string | number | boolean | undefined>) => {
  const search = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value))
  })
  const query = search.toString()
  return query ? `?${query}` : ''
}

export const useLocations = () =>
  useQuery<LocationOption[]>({
    queryKey: [...STORE_KEY, 'locations'],
    queryFn: list<LocationOption[]>('/locations'),
  })

export const useMasters = (kind: MasterKind) =>
  useQuery<MasterRecord[]>({
    queryKey: [...STORE_KEY, 'masters', kind],
    queryFn: list<MasterRecord[]>(`/masters/${kind}`),
  })

export const useBatches = (itemId?: string) =>
  useQuery<BatchRecord[]>({
    queryKey: [...STORE_KEY, 'batches', itemId],
    queryFn: list<BatchRecord[]>(`/batches${withParams({ item_id: itemId })}`),
  })

export const useCurrentStock = (filters: CurrentStockFilters = {}) =>
  useQuery<CurrentStockItem[]>({
    queryKey: [...STORE_KEY, 'current-stock', filters],
    queryFn: list<CurrentStockItem[]>(
      `/current-stock${withParams({
        category_id: filters.categoryId,
        item_id: filters.itemId,
        batch_id: filters.batchId,
        low_stock_only: filters.lowStockOnly,
      })}`
    ),
  })

export const useLedger = (filters: LedgerFilters = {}) =>
  useQuery<StockLedgerItem[]>({
    queryKey: [...STORE_KEY, 'ledger', filters],
    queryFn: list<StockLedgerItem[]>(
      `/transactions${withParams({
        item_id: filters.itemId,
        batch_id: filters.batchId,
        transaction_type: filters.transactionType,
        date_from: filters.dateFrom,
        date_to: filters.dateTo,
      })}`
    ),
  })

export const usePurchases = () =>
  useQuery<PurchaseRecord[]>({
    queryKey: [...STORE_KEY, 'purchases'],
    queryFn: list<PurchaseRecord[]>('/purchases'),
  })

export const usePurchase = (purchaseId: string | null) =>
  useQuery<PurchaseRecord>({
    queryKey: [...STORE_KEY, 'purchases', purchaseId],
    queryFn: list<PurchaseRecord>(`/purchases/${purchaseId}`),
    enabled: Boolean(purchaseId),
  })

export const usePurchaseReturns = () =>
  useQuery<PurchaseReturnRecord[]>({
    queryKey: [...STORE_KEY, 'purchase-returns'],
    queryFn: list<PurchaseReturnRecord[]>('/purchase-returns'),
  })

export const useSales = () =>
  useQuery<SaleRecord[]>({
    queryKey: [...STORE_KEY, 'sales'],
    queryFn: list<SaleRecord[]>('/sales'),
  })

export const useSale = (saleId: string | null) =>
  useQuery<SaleRecord>({
    queryKey: [...STORE_KEY, 'sales', saleId],
    queryFn: list<SaleRecord>(`/sales/${saleId}`),
    enabled: Boolean(saleId),
  })

export const useSalesReturns = () =>
  useQuery<SaleReturnRecord[]>({
    queryKey: [...STORE_KEY, 'sales-returns'],
    queryFn: list<SaleReturnRecord[]>('/sales-returns'),
  })

export const useAdjustments = () =>
  useQuery<AdjustmentRecord[]>({
    queryKey: [...STORE_KEY, 'adjustments'],
    queryFn: list<AdjustmentRecord[]>('/adjustments'),
  })

export const useIndents = (status?: string) =>
  useQuery<IndentRecord[]>({
    queryKey: [...STORE_KEY, 'indents', status],
    queryFn: list<IndentRecord[]>(`/indents${withParams({ status })}`),
  })

export const useIndent = (indentId: string | null) =>
  useQuery<IndentRecord>({
    queryKey: [...STORE_KEY, 'indents', indentId],
    queryFn: list<IndentRecord>(`/indents/${indentId}`),
    enabled: Boolean(indentId),
  })

export const useReorderPlan = () =>
  useQuery<ReorderPlanItem[]>({
    queryKey: [...STORE_KEY, 'reorder-plan'],
    queryFn: list<ReorderPlanItem[]>('/reorder-plan'),
  })

export const usePurchasePlan = () =>
  useQuery<ReorderPlanItem[]>({
    queryKey: [...STORE_KEY, 'purchase-plan'],
    queryFn: list<ReorderPlanItem[]>('/purchase-plan'),
  })

export const useDashboard = () =>
  useQuery<StoreDashboardStats>({
    queryKey: [...STORE_KEY, 'dashboard'],
    queryFn: list<StoreDashboardStats>('/dashboard'),
  })

export const useStockSummary = () =>
  useQuery<StockSummaryItem[]>({
    queryKey: [...STORE_KEY, 'reports', 'stock-summary'],
    queryFn: list<StockSummaryItem[]>('/reports/stock-summary'),
  })

export const useMovementReport = (dateFrom?: string, dateTo?: string) =>
  useQuery<MovementReportItem[]>({
    queryKey: [...STORE_KEY, 'reports', 'movement', dateFrom, dateTo],
    queryFn: list<MovementReportItem[]>(
      `/reports/movement${withParams({ date_from: dateFrom, date_to: dateTo })}`
    ),
  })

export type StoreWriteMethod = 'post' | 'put' | 'delete'

/** Single write helper: every mutation invalidates Store queries so dashboards,
 * stock tables, planning and reports stay consistent. */
export const useStoreWrite = () => {
  const queryClient = useQueryClient()
  return async (method: StoreWriteMethod, path: string, body?: unknown) => {
    const { data } = await apiClient.request({
      method,
      url: `/api/v1/store${path}`,
      data: body,
    })
    await queryClient.invalidateQueries({ queryKey: STORE_KEY })
    return data
  }
}
