/** React Query hooks and capability helpers for the Accounts module. */
import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query'
import { useAuthStore } from '@store/authStore'
import { accountsApi } from '../api'
import type { FuelEntryPayload, VehicleExpenseEntryPayload, VoucherEntryPayload } from '../types'

export const ACCOUNTS_KEY = ['accounts'] as const

/** Master data must refresh on tab switches — the app-level client keeps it stale for 5 minutes. */
const FRESH = { staleTime: 0, refetchOnMount: 'always' as const }

export const ACCOUNTS_CAPABILITIES = {
  view: 'accounts.view',
  dashboardView: 'accounts.dashboard.view',
  voucherCreate: 'accounts.voucher.create',
  voucherEdit: 'accounts.voucher.edit',
  voucherApprove: 'accounts.voucher.approve',
  voucherCancel: 'accounts.voucher.cancel',
  ledgerManage: 'accounts.ledger.manage',
  vehicleExpenseManage: 'accounts.vehicle-expense.manage',
  vehicleExpenseApprove: 'accounts.vehicle-expense.approve',
  vehicleExpenseView: 'accounts.vehicle-expense.view',
  vehicleExpenseCreate: 'accounts.vehicle-expense.create',
  vehicleExpenseEdit: 'accounts.vehicle-expense.edit',
  vehicleExpenseCancel: 'accounts.vehicle-expense.cancel',
  vehicleExpensePrint: 'accounts.vehicle-expense.print',
  vehicleExpenseExport: 'accounts.vehicle-expense.export',
  fuelManage: 'accounts.fuel.manage',
  fuelApprove: 'accounts.fuel.approve',
  fuelView: 'accounts.fuel.view',
  fuelCreate: 'accounts.fuel.create',
  fuelEdit: 'accounts.fuel.edit',
  fuelCancel: 'accounts.fuel.cancel',
  fuelPrint: 'accounts.fuel.print',
  fuelExport: 'accounts.fuel.export',
  chequeReconcile: 'accounts.cheque.reconcile',
  reportView: 'accounts.report.view',
  reportExport: 'accounts.report.export',
  settingsManage: 'accounts.settings.manage',
  auditView: 'accounts.audit.view',
} as const

export function useAccountsCapabilities() {
  const capabilities = useAuthStore((state) => state.capabilities)
  const has = (code: string) => capabilities.includes(code)
  return {
    capabilities,
    has,
    canView: has(ACCOUNTS_CAPABILITIES.view),
    canDashboard: has(ACCOUNTS_CAPABILITIES.dashboardView),
    canCreateVoucher: has(ACCOUNTS_CAPABILITIES.voucherCreate),
    canEditVoucher: has(ACCOUNTS_CAPABILITIES.voucherEdit),
    canApproveVoucher: has(ACCOUNTS_CAPABILITIES.voucherApprove),
    canCancelVoucher: has(ACCOUNTS_CAPABILITIES.voucherCancel),
    canManageLedger: has(ACCOUNTS_CAPABILITIES.ledgerManage),
    canManageVehicleExpense: has(ACCOUNTS_CAPABILITIES.vehicleExpenseManage),
    canApproveVehicleExpense: has(ACCOUNTS_CAPABILITIES.vehicleExpenseApprove),
    canViewVehicleExpense: has(ACCOUNTS_CAPABILITIES.vehicleExpenseView),
    canCreateVehicleExpense: has(ACCOUNTS_CAPABILITIES.vehicleExpenseCreate),
    canEditVehicleExpense: has(ACCOUNTS_CAPABILITIES.vehicleExpenseEdit),
    canCancelVehicleExpense: has(ACCOUNTS_CAPABILITIES.vehicleExpenseCancel),
    canPrintVehicleExpense: has(ACCOUNTS_CAPABILITIES.vehicleExpensePrint),
    canExportVehicleExpense: has(ACCOUNTS_CAPABILITIES.vehicleExpenseExport),
    canManageFuel: has(ACCOUNTS_CAPABILITIES.fuelManage),
    canApproveFuel: has(ACCOUNTS_CAPABILITIES.fuelApprove),
    canViewFuel: has(ACCOUNTS_CAPABILITIES.fuelView),
    canCreateFuel: has(ACCOUNTS_CAPABILITIES.fuelCreate),
    canEditFuel: has(ACCOUNTS_CAPABILITIES.fuelEdit),
    canCancelFuel: has(ACCOUNTS_CAPABILITIES.fuelCancel),
    canPrintFuel: has(ACCOUNTS_CAPABILITIES.fuelPrint),
    canExportFuel: has(ACCOUNTS_CAPABILITIES.fuelExport),
    canReconcileCheque: has(ACCOUNTS_CAPABILITIES.chequeReconcile),
    canViewReport: has(ACCOUNTS_CAPABILITIES.reportView),
    canExportReport: has(ACCOUNTS_CAPABILITIES.reportExport),
    canManageSettings: has(ACCOUNTS_CAPABILITIES.settingsManage),
    canViewAudit: has(ACCOUNTS_CAPABILITIES.auditView),
  }
}

function useAccountsQuery<T>(
  name: string,
  queryFn: () => Promise<T>,
  options: Partial<UseQueryOptions<T>> = {},
) {
  return useQuery<T>({ ...FRESH, queryKey: [...ACCOUNTS_KEY, name], queryFn, ...options })
}

export const useAccountsSettings = () =>
  useAccountsQuery('settings', accountsApi.settings)

export const useAccountHeads = () =>
  useAccountsQuery('heads', accountsApi.heads)

export const useAccountsList = () =>
  useAccountsQuery('accounts', accountsApi.accounts)

export const useAccountsDashboard = (
  filters: Record<string, string | undefined> = {},
) =>
  useAccountsQuery('dashboard', () => accountsApi.dashboard(filters), {
    queryKey: [...ACCOUNTS_KEY, 'dashboard', filters],
  })

export const useVouchers = (filters: Record<string, string | number | undefined>) =>
  useAccountsQuery('vouchers', () => accountsApi.vouchers(filters), {
    queryKey: [...ACCOUNTS_KEY, 'vouchers', filters],
  })

export const useVoucher = (id: string | undefined) =>
  useAccountsQuery('voucher', () => accountsApi.voucher(id ?? ''), {
    queryKey: [...ACCOUNTS_KEY, 'voucher', id],
    enabled: Boolean(id),
  })

export const useNextVoucherNumber = (voucherType: string, voucherDate?: string) =>
  useAccountsQuery(
    'next-voucher-number',
    () => accountsApi.nextVoucherNumber(voucherType, voucherDate),
    {
      queryKey: [...ACCOUNTS_KEY, 'next-voucher-number', voucherType, voucherDate],
      enabled: Boolean(voucherType),
    },
  )

export const useVoucherParties = (search: string) =>
  useAccountsQuery('voucher-parties', () => accountsApi.parties(search), {
    queryKey: [...ACCOUNTS_KEY, 'voucher-parties', search],
  })

export const useVoucherConfig = () =>
  useAccountsQuery('voucher-config', accountsApi.voucherConfig)

export const useVehicles = () =>
  useAccountsQuery('vehicles', accountsApi.vehicles)

export const useVehicleExpenses = () =>
  useAccountsQuery('vehicle-expenses', accountsApi.vehicleExpenses)

export const useVehicleExpenseConfig = () =>
  useAccountsQuery('vehicle-expense-config', accountsApi.vehicleExpenseConfig)

export const useVehicleExpenseReport = (
  filters: Record<string, string | undefined>,
) =>
  useAccountsQuery('vehicle-expense-report', () => accountsApi.vehicleExpenseReport(filters), {
    queryKey: [...ACCOUNTS_KEY, 'vehicle-expense-report', filters],
  })

export const useFuelEntries = (vehicleNumber?: string) =>
  useAccountsQuery('fuel', () => accountsApi.fuelEntries(vehicleNumber), {
    queryKey: [...ACCOUNTS_KEY, 'fuel', vehicleNumber ?? 'all'],
  })

export const useFuelEntryConfig = () =>
  useAccountsQuery('fuel-entry-config', accountsApi.fuelEntryConfig)

export const useFuelEntryList = (filters: Record<string, string | number | undefined>) =>
  useAccountsQuery('fuel-entry-list', () => accountsApi.fuelEntryList(filters), {
    queryKey: [...ACCOUNTS_KEY, 'fuel-entry-list', filters],
  })

export const useFuelEntrySummary = (filters: Record<string, string | number | undefined>) =>
  useAccountsQuery('fuel-entry-summary', () => accountsApi.fuelEntrySummary(filters), {
    queryKey: [...ACCOUNTS_KEY, 'fuel-entry-summary', filters],
  })

export const useFuelEntryReport = (filters: Record<string, string | undefined>) =>
  useAccountsQuery('fuel-entry-report', () => accountsApi.fuelEntryReport(filters), {
    queryKey: [...ACCOUNTS_KEY, 'fuel-entry-report', filters],
  })

export const useCheques = (status?: string) =>
  useAccountsQuery('cheques', () => accountsApi.cheques(status), {
    queryKey: [...ACCOUNTS_KEY, 'cheques', status ?? 'all'],
  })

export const useAccountsReport = (type: string, filters: Record<string, string | undefined>) =>
  useAccountsQuery('report', () => accountsApi.report(type, filters), {
    queryKey: [...ACCOUNTS_KEY, 'report', type, filters],
    enabled: Boolean(type),
  })

export const useNotificationSettings = () =>
  useAccountsQuery('notification-settings', accountsApi.notificationSettings)

export const useNotificationHistory = () =>
  useAccountsQuery('notification-history', accountsApi.notificationHistory)

export const useAccountsAudit = (limit?: number) =>
  useAccountsQuery('audit', () => accountsApi.audit(limit), {
    queryKey: [...ACCOUNTS_KEY, 'audit', limit],
  })

/** Every Accounts mutation invalidates the whole module — ledgers are derived. */
export function useAccountsMutation<TBody = Record<string, unknown>, TResult = unknown>(
  action: (body: TBody) => Promise<TResult>,
  message: string,
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: action,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ACCOUNTS_KEY })
      void qc.invalidateQueries({ queryKey: ['me', 'context'] })
    },
    onError: (error: unknown) => {
      if (import.meta.env.DEV) console.warn(`[accounts] ${message} failed`, error)
    },
  })
}

export const useCreateHead = () => useAccountsMutation(accountsApi.createHead, 'create head')
export const useCreateAccount = () => useAccountsMutation(accountsApi.createAccount, 'create account')
export const useUpdateSettings = () => useAccountsMutation(accountsApi.updateSettings, 'update settings')
export const useCreateVoucher = () => useAccountsMutation(accountsApi.createVoucher, 'create voucher')
export const useCreateVoucherEntry = () =>
  useAccountsMutation(accountsApi.createVoucherEntry, 'create voucher entry')
export const useUpdateVoucher = () =>
  useAccountsMutation(
    (input: { id: string; body: VoucherEntryPayload }) =>
      accountsApi.updateVoucher(input.id, input.body),
    'update voucher',
  )
export const useApproveVoucher = () => useAccountsMutation(accountsApi.approveVoucher, 'approve voucher')
export const usePostVoucher = () => useAccountsMutation(accountsApi.postVoucher, 'post voucher')
export const useCancelVoucher = () =>
  useAccountsMutation(
    (input: { id: string; reason: string }) => accountsApi.cancelVoucher(input.id, input.reason),
    'cancel voucher',
  )
export const useCreateVehicle = () => useAccountsMutation(accountsApi.createVehicle, 'create vehicle')
export const useCreateVehicleExpense = () => useAccountsMutation(accountsApi.createVehicleExpense, 'create expense')
export const useApproveVehicleExpense = () => useAccountsMutation(accountsApi.approveVehicleExpense, 'approve expense')
export const useCreateVehicleExpenseVoucher = () =>
  useAccountsMutation(accountsApi.createVehicleExpenseVoucher, 'create vehicle expense voucher')
export const useUpdateVehicleExpenseVoucher = () =>
  useAccountsMutation(
    (input: { id: string; body: VehicleExpenseEntryPayload }) =>
      accountsApi.updateVehicleExpenseVoucher(input.id, input.body),
    'update vehicle expense voucher',
  )
export const useCancelVehicleExpenseVoucher = () =>
  useAccountsMutation(
    (input: { id: string; reason: string }) =>
      accountsApi.cancelVehicleExpenseVoucher(input.id, input.reason),
    'cancel vehicle expense voucher',
  )
export const useCreateFuelEntry = () => useAccountsMutation(accountsApi.createFuelEntry, 'create fuel entry')
export const useApproveFuelEntry = () => useAccountsMutation(accountsApi.approveFuelEntry, 'approve fuel entry')
export const useCreateFuelEntryVoucher = () =>
  useAccountsMutation(accountsApi.createFuelEntryVoucher, 'create fuel entry voucher')
export const useUpdateFuelEntryVoucher = () =>
  useAccountsMutation(
    (input: { id: string; body: FuelEntryPayload }) =>
      accountsApi.updateFuelEntryVoucher(input.id, input.body),
    'update fuel entry voucher',
  )
export const useCancelFuelEntryVoucher = () =>
  useAccountsMutation(
    (input: { id: string; reason: string }) =>
      accountsApi.cancelFuelEntryVoucher(input.id, input.reason),
    'cancel fuel entry voucher',
  )
export const useCreateCheque = () => useAccountsMutation(accountsApi.createCheque, 'create cheque')
export const useTransitionCheque = () =>
  useAccountsMutation(
    (input: { id: string; body: Record<string, unknown> }) =>
      accountsApi.transitionCheque(input.id, input.body),
    'transition cheque',
  )
export const useSaveNotificationSetting = () => useAccountsMutation(accountsApi.saveNotificationSetting, 'save notification')
