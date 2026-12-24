/** React Query hooks and capability helpers for the Accounts module. */
import { useMutation, useQuery, useQueryClient, type UseQueryOptions } from '@tanstack/react-query'
import { useAuthStore } from '@store/authStore'
import { accountsApi } from '../api'
import type {
  ChequeSentFilters,
  FuelEntryPayload,
  VehicleExpenseEntryPayload,
  VoucherEntryPayload,
} from '../types'

export const ACCOUNTS_KEY = ['accounts'] as const

/** Cache like the other modules (30s); mutations invalidate the accounts key,
 * so edits still refresh immediately without a reload-style refetch on navigation. */
const FRESH = { staleTime: 30_000, refetchOnMount: 'always' as const }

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
  chequeView: 'accounts.cheque.view',
  chequeSubmit: 'accounts.cheque.submit',
  chequeExport: 'accounts.cheque.export',
  chequeClear: 'accounts.cheque.clear',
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
    canViewCheque: has(ACCOUNTS_CAPABILITIES.chequeView),
    canSubmitCheque: has(ACCOUNTS_CAPABILITIES.chequeSubmit),
    canExportCheque: has(ACCOUNTS_CAPABILITIES.chequeExport),
    canClearCheque: has(ACCOUNTS_CAPABILITIES.chequeClear),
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

export const useAccountsList = (headId?: string) =>
  useAccountsQuery('accounts', () => accountsApi.accounts(headId), {
    queryKey: [...ACCOUNTS_KEY, 'accounts', headId ?? 'all'],
  })

export const useLedgerBranches = () =>
  useAccountsQuery('ledger-branches', accountsApi.ledgerBranches)

export const useLedgerReport = (filters: import('../types').LedgerReportFilters | null) =>
  useAccountsQuery('ledger-report', () => accountsApi.ledgerReport(filters!), {
    queryKey: [...ACCOUNTS_KEY, 'ledger-report', filters],
    enabled: Boolean(filters),
    retry: false,
  })

export const useLedgerTransaction = (id: string | null) =>
  useAccountsQuery('ledger-transaction', () => accountsApi.ledgerTransaction(id ?? ''), {
    queryKey: [...ACCOUNTS_KEY, 'ledger-transaction', id],
    enabled: Boolean(id),
  })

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

export const usePayeeTypes = (includeInactive = false) =>
  useAccountsQuery('payee-types', () => accountsApi.payeeTypes({ include_inactive: includeInactive }), {
    queryKey: [...ACCOUNTS_KEY, 'payee-types', includeInactive],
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

export const useFuelMasters = () =>
  useAccountsQuery('fuel-masters', accountsApi.fuelMasters)

export const useFuelEntryList = (filters: Record<string, string | number | undefined>) =>
  useAccountsQuery('fuel-entry-list', () => accountsApi.fuelEntryList(filters), {
    queryKey: [...ACCOUNTS_KEY, 'fuel-entry-list', filters],
  })

export const useFuelEntrySummary = (filters: Record<string, string | number | undefined>) =>
  useAccountsQuery('fuel-entry-summary', () => accountsApi.fuelEntrySummary(filters), {
    queryKey: [...ACCOUNTS_KEY, 'fuel-entry-summary', filters],
  })

export const useFuelReportBranches = () =>
  useAccountsQuery('fuel-report-branches', accountsApi.fuelReportBranches)

export const useFuelReport = (
  filters: import('../types').FuelReportFilters | null,
) =>
  useAccountsQuery(
    'fuel-report',
    () => accountsApi.fuelReportGenerate(filters as import('../types').FuelReportFilters),
    {
      queryKey: [...ACCOUNTS_KEY, 'fuel-report', filters],
      enabled: Boolean(filters),
      retry: false,
    },
  )

export const useFuelEntryReport = (filters: Record<string, string | undefined>) =>
  useAccountsQuery('fuel-entry-report', () => accountsApi.fuelEntryReport(filters), {
    queryKey: [...ACCOUNTS_KEY, 'fuel-entry-report', filters],
  })

export const useCheques = (status?: string) =>
  useAccountsQuery('cheques', () => accountsApi.cheques(status), {
    queryKey: [...ACCOUNTS_KEY, 'cheques', status ?? 'all'],
  })

export const useChequeFirms = () =>
  useAccountsQuery('cheque-firms', accountsApi.chequeFirms)

export const useChequeStudents = (search: string) =>
  useAccountsQuery('cheque-students', () => accountsApi.chequeStudents(search), {
    queryKey: [...ACCOUNTS_KEY, 'cheque-students', search],
  })

export const useToBeClearedCheques = (filters: import('../types').ChequeFilters) =>
  useAccountsQuery('to-be-cleared-cheques', () => accountsApi.toBeClearedCheques(filters), {
    queryKey: [...ACCOUNTS_KEY, 'to-be-cleared-cheques', filters],
  })

export const useChequeDetail = (id: string | null) =>
  useAccountsQuery('cheque-detail', () => accountsApi.chequeDetail(id ?? ''), {
    queryKey: [...ACCOUNTS_KEY, 'cheque-detail', id],
    enabled: Boolean(id),
  })

export const useClearanceHistory = (
  filters: Record<string, string | number | undefined>,
  enabled = true,
) =>
  useAccountsQuery('clearance-history', () => accountsApi.clearanceHistory(filters), {
    queryKey: [...ACCOUNTS_KEY, 'clearance-history', filters],
    enabled,
  })

export const useSentForClearanceCheques = (filters: ChequeSentFilters) =>
  useAccountsQuery('sent-for-clearance-cheques', () => accountsApi.sentForClearanceCheques(filters), {
    queryKey: [...ACCOUNTS_KEY, 'sent-for-clearance-cheques', filters],
  })

export const useChequeReturnReasons = () =>
  useAccountsQuery('cheque-return-reasons', accountsApi.chequeReturnReasons)

export const useChequeReceipt = (id: string | null) =>
  useAccountsQuery('cheque-receipt', () => accountsApi.chequeReceipt(id ?? ''), {
    queryKey: [...ACCOUNTS_KEY, 'cheque-receipt', id],
    enabled: Boolean(id),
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
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ACCOUNTS_KEY })
      await qc.invalidateQueries({ queryKey: ['me', 'context'] })
      await qc.invalidateQueries({ queryKey: ['admin', 'fees', 'cashbox-summary'] })
    },
    onError: (error: unknown) => {
      if (import.meta.env.DEV) console.warn(`[accounts] ${message} failed`, error)
    },
  })
}

export const useCreateHead = () => useAccountsMutation(accountsApi.createHead, 'create head')
export const useCreateAccount = () => useAccountsMutation(accountsApi.createAccount, 'create account')
export const useDeleteAccount = () => useAccountsMutation(accountsApi.deleteAccount, 'delete account')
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
export const useReceiveCheque = () => useAccountsMutation(accountsApi.receiveCheque, 'receive cheque')
export const useSendChequesForClearance = () =>
  useAccountsMutation(accountsApi.sendChequesForClearance, 'send cheques for clearance')
export const useUpdateChequeStatus = () =>
  useAccountsMutation(
    (input: { id: string; body: Record<string, unknown> }) =>
      accountsApi.updateChequeStatus(input.id, input.body),
    'update cheque status',
  )
export const useCreateFuelMaster = () =>
  useAccountsMutation(accountsApi.createFuelMaster, 'create fuel master')
export const useUpdateFuelMaster = () =>
  useAccountsMutation(
    (input: { id: string; body: { value?: string; is_active?: boolean; sort_order?: number } }) =>
      accountsApi.updateFuelMaster(input.id, input.body),
    'update fuel master',
  )
export const useToggleFuelMaster = () =>
  useAccountsMutation(accountsApi.toggleFuelMaster, 'toggle fuel master')
export const useDeleteFuelMaster = () =>
  useAccountsMutation(accountsApi.deleteFuelMaster, 'delete fuel master')
export const useGenerateChequeReceipts = () =>
  useAccountsMutation(accountsApi.generateChequeReceipts, 'generate cheque receipt')
export const useReturnCheques = () =>
  useAccountsMutation(accountsApi.returnCheques, 'return cheque')
export const useSaveNotificationSetting = () => useAccountsMutation(accountsApi.saveNotificationSetting, 'save notification')
