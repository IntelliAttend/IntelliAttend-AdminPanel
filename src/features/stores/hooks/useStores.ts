import { useMutation, useQuery, useQueryClient, type QueryClient, type UseQueryOptions } from '@tanstack/react-query'
import { useAuthStore } from '@features/auth/store/authStore'
import { storesApi } from '../api'
import type { StoreDocumentFilters } from '../types'

const STORES_KEY = ['stores'] as const
const FRESH = { staleTime: 30_000, refetchOnWindowFocus: false } as const

function useStoresQuery<T>(
  name: string,
  queryFn: () => Promise<T>,
  options: Partial<UseQueryOptions<T>> = {},
) {
  return useQuery<T>({ ...FRESH, queryKey: [...STORES_KEY, name], queryFn, ...options })
}

export function storeStockQueryOptions(filters: Record<string, string | number | boolean | undefined>) {
  return {
    queryKey: [...STORES_KEY, 'stock', filters],
    staleTime: 0,
    refetchOnMount: 'always' as const,
  }
}

export async function invalidateStoresQueries(qc: QueryClient) {
  await qc.invalidateQueries({ queryKey: STORES_KEY })
}

export function useStoresMutation<TBody = Record<string, unknown>, TResult = unknown>(
  action: (body: TBody) => Promise<TResult>,
  message: string,
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: action,
    onSuccess: async () => {
      await invalidateStoresQueries(qc)
    },
    onError: (error: unknown) => {
      if (import.meta.env.DEV) console.warn(`[stores] ${message} failed`, error)
    },
  })
}

export const STORES_CAPABILITIES = {
  view: 'stores.view',
  itemManage: 'stores.item.manage',
  purchaseManage: 'stores.purchase.manage',
  purchaseApprove: 'stores.purchase.approve',
  saleManage: 'stores.sale.manage',
  outwardManage: 'stores.outward.manage',
  inwardManage: 'stores.inward.manage',
  stockManage: 'stores.stock.manage',
  reportView: 'stores.report.view',
  reportExport: 'stores.report.export',
} as const

export function useStoresCapabilities() {
  const capabilities = useAuthStore((state) => state.capabilities)
  const permissions = useAuthStore((state) => state.permissions)
  const has = (code: string) => capabilities.includes(code) || permissions.includes(code.replace(/\./g, ':'))
  return {
    capabilities,
    permissions,
    has,
    canView: has(STORES_CAPABILITIES.view),
    canManageItems: has(STORES_CAPABILITIES.itemManage),
    canManagePurchase: has(STORES_CAPABILITIES.purchaseManage),
    canApprovePurchase: has(STORES_CAPABILITIES.purchaseApprove),
    canManageSale: has(STORES_CAPABILITIES.saleManage),
    canManageOutward: has(STORES_CAPABILITIES.outwardManage),
    canManageInward: has(STORES_CAPABILITIES.inwardManage),
    canManageStock: has(STORES_CAPABILITIES.stockManage),
    canViewReports: has(STORES_CAPABILITIES.reportView),
    canExportReports: has(STORES_CAPABILITIES.reportExport),
  }
}

export const useStoreConfig = () => useStoresQuery('config', storesApi.config)

export const useStoreDocuments = (filters: StoreDocumentFilters) =>
  useStoresQuery('documents', () => storesApi.documents(filters), {
    queryKey: [...STORES_KEY, 'documents', filters],
  })

export const useStoreDocument = (id: string | null) =>
  useStoresQuery('document', () => storesApi.document(id ?? ''), {
    queryKey: [...STORES_KEY, 'document', id],
    enabled: Boolean(id),
  })

export const useStoreStock = (filters: Record<string, string | number | boolean | undefined>) =>
  useStoresQuery('stock', () => storesApi.stock(filters), storeStockQueryOptions(filters))

export const useStoreDashboard = (filters: Record<string, string | undefined> = {}) =>
  useStoresQuery('dashboard', () => storesApi.dashboard(filters), {
    queryKey: [...STORES_KEY, 'dashboard', filters],
  })

export const useStoreReport = (
  name: string | null,
  filters: Record<string, string | undefined>,
) =>
  useStoresQuery('report', () => storesApi.report(name ?? '', filters), {
    queryKey: [...STORES_KEY, 'report', name, filters],
    enabled: Boolean(name),
    retry: false,
  })

const byId = (fn: (id: string, body: Record<string, unknown>) => Promise<{ id: string }>) =>
  (input: { id: string; body: Record<string, unknown> }) => fn(input.id, input.body)

export const useCreateCategory = () => useStoresMutation(storesApi.createCategory, 'create category')
export const useUpdateCategory = () => useStoresMutation(byId(storesApi.updateCategory), 'update category')
export const useDeleteCategory = () => useStoresMutation(storesApi.deleteCategory, 'delete category')
export const useCreateItem = () => useStoresMutation(storesApi.createItem, 'create item')
export const useUpdateItem = () => useStoresMutation(byId(storesApi.updateItem), 'update item')
export const useCreateSupplier = () => useStoresMutation(storesApi.createSupplier, 'create supplier')
export const useUpdateSupplier = () => useStoresMutation(byId(storesApi.updateSupplier), 'update supplier')
export const useCreateLocation = () => useStoresMutation(storesApi.createLocation, 'create location')
export const useUpdateLocation = () => useStoresMutation(byId(storesApi.updateLocation), 'update location')
export const useCreateUnit = () => useStoresMutation(storesApi.createUnit, 'create unit')
export const useUpdateUnit = () => useStoresMutation(byId(storesApi.updateUnit), 'update unit')
export const useCreateCustomer = () => useStoresMutation(storesApi.createCustomer, 'create customer')
export const useUpdateCustomer = () => useStoresMutation(byId(storesApi.updateCustomer), 'update customer')
export const useCreateTaxRate = () => useStoresMutation(storesApi.createTaxRate, 'create tax rate')
export const useUpdateTaxRate = () => useStoresMutation(byId(storesApi.updateTaxRate), 'update tax rate')

export const useCreateDocument = () => useStoresMutation(storesApi.createDocument, 'create document')
export const useSubmitDocument = () => useStoresMutation(storesApi.submitDocument, 'submit document')
export const useApproveDocument = () => useStoresMutation(storesApi.approveDocument, 'approve document')
export const useConfirmInward = () =>
  useStoresMutation(
    (input: { id: string; body: Record<string, unknown> }) => storesApi.confirmInward(input.id, input.body),
    'confirm inward',
  )
export const useCancelDocument = () =>
  useStoresMutation(
    (input: { id: string; reason?: string }) => storesApi.cancelDocument(input.id, input.reason),
    'cancel document',
  )
