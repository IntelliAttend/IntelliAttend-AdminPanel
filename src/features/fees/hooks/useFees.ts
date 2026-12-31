/**
 * Fees data hooks.
 *
 * The fees API is centred on the ledger: what was agreed, what was paid,
 * what is still owed. Dues are never a stored number - the backend
 * recomputes them - so the UI always asks the server.
 */

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray, assertShape } from '@shared/lib/responseGuards'
import { newIdempotencyKey } from '@shared/lib/idempotency'

export interface FeeFirm {
  id: string
  code: string
  name: string
  description?: string | null
  heads: FeeHead[]
}

export interface FeeHead {
  id: string
  code: string
  name: string
  recurrence: string
  is_mandatory: boolean
}

export interface FeeStructure {
  id: string
  code: string
  name: string
  programme_id?: string | null
  campus_id?: string | null
  service?: string | null
  academic_year?: string | null
  version?: number | null
  effective_from?: string | null
  effective_to?: string | null
  superseded_by_id?: string | null
  currency_code?: string | null
  total: number
  subtotal?: number | null
  discount_total?: number | null
  line_count?: number
  lines?: { head_id: string; head_name?: string | null; amount: number }[] | null
}

export interface FeeAgreement {
  id: string
  student_id: string
  structure_id: string | null
  academic_year: string | null
  agreed_total: number
  status: string
  agreed_at: string | null
}

export interface FeeReceipt {
  id: string
  number: string
  student_id: string
  amount: number
  mode: string
  head_id?: string | null
  period_label: string | null
  academic_year?: string | null
  reference?: string | null
  remarks?: string | null
  received_at: string | null
}

export interface FeeLedgerLine {
  head_id: string
  head_code: string | null
  head_name: string | null
  agreed: number
  paid: number
  adjusted: number
  refunded?: number
  due: number
}

export interface FeeLedger {
  student_id: string
  agreements: FeeAgreement[]
  lines: FeeLedgerLine[]
  totals: {
    agreed: number
    paid: number
    adjusted: number
    refunded?: number
    due: number
    unallocated_paid: number
    unallocated_credit: number
    unallocated_debit?: number
    unallocated_refunded?: number
  }
  receipts: FeeReceipt[]
}

export interface FeeInstalment {
  id: string
  agreement_id: string
  head_id: string | null
  head_code: string | null
  head_name: string | null
  sequence: number
  due_date: string | null
  amount: number
  currency_code?: string | null
}

export interface DueStudent {
  student_id: string
  academic_year: string | null
  agreed: number
  paid: number
  due: number
}

const FEES = '/api/v1/fees'

const FINANCIAL_FEE_KEYS = ['dues','ledger','instalments','receipts','refunds','adjustments','collection-summary','collection-rows','debt-analysis','dues-projection','branch-collection','student-structure-report','student-transactions-report','fee-changes','concessions','advances','dues-summary'] as const
const invalidateFinancialFees = (qc: QueryClient) => {
  for (const k of FINANCIAL_FEE_KEYS) void qc.invalidateQueries({ queryKey: ['admin', 'fees', k] })
}
const invalidateCatalogueFees = (qc: QueryClient) => { void qc.invalidateQueries({ queryKey: ['admin', 'fees', 'catalogue'] }) }
const invalidateStructureFees = (qc: QueryClient) => {
  void qc.invalidateQueries({ queryKey: ['admin', 'fees', 'structures'] })
  void qc.invalidateQueries({ queryKey: ['admin', 'fees', 'catalogue'] })
  invalidateFinancialFees(qc)
}

export const useFeeCatalogue = () =>
  useQuery<FeeFirm[]>({
    queryKey: ['admin', 'fees', 'catalogue'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${FEES}/catalogue`)
      // The catalogue endpoint returns { firms: [...] }.
      const firms = (data as { firms?: FeeFirm[] })?.firms
      return assertArray<FeeFirm>(firms, `${FEES}/catalogue`)
    },
  })

export const useFeeStructures = () =>
  useQuery<FeeStructure[]>({
    queryKey: ['admin', 'fees', 'structures'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${FEES}/structures`)
      const items = (data as { items?: FeeStructure[] })?.items
      return assertArray<FeeStructure>(items, `${FEES}/structures`)
    },
  })

export const useFeeLedger = (studentId: string | undefined, academicYear?: string) =>
  useQuery<FeeLedger>({
    queryKey: ['admin', 'fees', 'ledger', studentId, academicYear ?? 'current'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${FEES}/ledger/${studentId}`, {
        params: academicYear ? { academic_year: academicYear } : undefined,
      })
      return assertShape<FeeLedger>(data, ['student_id', 'totals', 'lines'], `${FEES}/ledger/${studentId}`)
    },
    enabled: Boolean(studentId),
  })

export const useDues = (limit = 200, academicYear?: string, offset = 0) =>
  useQuery<{
    students: DueStudent[]
    total: number
    totals: { agreed: number; paid: number; due: number }
    limit: number
    offset: number
  }>({
    queryKey: ['admin', 'fees', 'dues', limit, academicYear ?? 'current', offset],
    queryFn: async () => {
      const { data } = await apiClient.get(`${FEES}/dues`, {
        params: { limit, offset, include_clear: true, ...(academicYear ? { academic_year: academicYear } : {}) },
      })
      const students = assertArray<DueStudent>((data as any)?.students, `${FEES}/dues`)
      return {
        students,
        total: Number((data as any)?.total ?? students.length),
        totals: (data as any)?.totals ?? { agreed: 0, paid: 0, due: 0 },
        limit: Number((data as any)?.limit ?? limit),
        offset: Number((data as any)?.offset ?? offset),
      }
    },
  })

export const useFeeCollectionBoard = (academicYear?: string, limit = 200, offset = 0, enabled = true) =>
  useQuery<{
    students: DueStudent[]
    total: number
    totals: { agreed: number; paid: number; due: number }
    limit: number
    offset: number
    receipts: any[]
    student_context: Record<string, FeeStudentInfo>
    year_options: string[]
  }>({
    enabled,
    queryKey: ['admin', 'fees', 'collection-board', academicYear ?? 'current', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get(`${FEES}/collection-board`, {
        params: { limit, offset, ...(academicYear ? { academic_year: academicYear } : {}) },
      })
      return data
    },
  })

export const useCollectFee = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      studentId,
      amount,
      mode,
      headId,
      agreementId,
      periodLabel,
      receivedFrom,
      reference,
      remarks,
      academicYear,
      campusId,
    }: {
      studentId: string
      amount: number
      mode?: string
      headId?: string
      agreementId?: string
      periodLabel?: string
      receivedFrom?: string
      reference?: string
      remarks?: string
      academicYear?: string
      campusId?: string
    }) => {
      const idempotencyKey = newIdempotencyKey()
      const { data } = await apiClient.post(
        `${FEES}/receipts`,
        {
          student_id: studentId,
          amount,
          mode: mode ?? 'cash',
          head_id: headId ?? null,
          agreement_id: agreementId ?? null,
          period_label: periodLabel ?? null,
          received_from: receivedFrom ?? null,
          reference: reference ?? null,
          remarks: remarks ?? null,
          academic_year: academicYear ?? null,
          campus_id: campusId ?? null,
        },
        { headers: { 'Idempotency-Key': idempotencyKey } },
      )
      return data as FeeReceipt
    },
    onSuccess: (_data, variables) => {
      invalidateFinancialFees(qc)
      // Be explicit about the receipts list: its key carries search params,
      // so a prefix invalidate is the only way to refresh every variant.
      void qc.invalidateQueries({ queryKey: ['admin', 'fees', 'receipts'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'fees', 'ledger', variables.studentId] })
    },
  })
}

export const useApplyFeeStructure = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      studentId,
      structureCode,
      academicYear,
      admissionId,
    }: {
      studentId: string
      structureCode: string
      academicYear?: string
      admissionId?: string
    }) => {
      const { data } = await apiClient.post(`${FEES}/agreements`, {
        student_id: studentId,
        structure_code: structureCode,
        academic_year: academicYear ?? null,
        admission_id: admissionId ?? null,
      })
      return data as FeeAgreement
    },
    onSuccess: () => invalidateStructureFees(qc),
  })
}

export const useReviseFeeStructure = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ structureId, lines, name }: {
      structureId: string
      lines: Array<{ head_code: string; amount: number }>
      name?: string
    }) => {
      const { data } = await apiClient.post(`${FEES}/structures/${structureId}/revise`, {
        lines, name: name ?? null,
      })
      return data as { id: string; version: number }
    },
    onSuccess: () => invalidateStructureFees(qc),
  })
}

export const useRolloverFees = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      from_year: string
      to_year: string
      structure_code: string
      student_ids?: string[] | null
    }) => {
      const { data } = await apiClient.post(`${FEES}/rollover`, body)
      return data as {
        from_year: string
        to_year: string
        scanned: number
        applied: number
        skipped: number
        failed: Array<{ student_id: string; error: string }>
      }
    },
    onSuccess: () => invalidateStructureFees(qc),
  })
}

export const useRequestFeeRefund = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      studentId,
      amount,
      reason,
      receiptId,
      headId,
      agreementId,
    }: {
      studentId: string
      amount: number
      reason?: string
      receiptId?: string
      headId?: string
      agreementId?: string
    }) => {
      const idempotencyKey = newIdempotencyKey()
      const { data } = await apiClient.post(
        `${FEES}/refunds`,
        {
          student_id: studentId,
          amount,
          reason: reason ?? null,
          receipt_id: receiptId ?? null,
          head_id: headId ?? null,
          agreement_id: agreementId ?? null,
        },
        { headers: { 'Idempotency-Key': idempotencyKey } },
      )
      return data as { id: string; status: string }
    },
    onSuccess: () => invalidateFinancialFees(qc),
  })
}

export const useCancelReceipt = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ receiptId, reason }: { receiptId: string; reason?: string }) => {
      const { data } = await apiClient.post(`${FEES}/receipts/${receiptId}/cancel`, { reason: reason ?? null })
      return data as { id: string; status: string }
    },
    onSuccess: () => invalidateFinancialFees(qc),
  })
}

export const useReactivateReceipt = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ receiptId }: { receiptId: string }) => {
      const { data } = await apiClient.post(`${FEES}/receipts/${receiptId}/reactivate`, {})
      return data as { id: string; status: string }
    },
    onSuccess: () => invalidateFinancialFees(qc),
  })
}

export const useApproveRefund = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ refundId }: { refundId: string }) => {
      const { data } = await apiClient.post(`${FEES}/refunds/${refundId}/approve`, {})
      return data as { id: string; status: string }
    },
    onSuccess: () => invalidateFinancialFees(qc),
  })
}

export const usePayRefund = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ refundId, note }: { refundId: string; note?: string }) => {
      const { data } = await apiClient.post(`${FEES}/refunds/${refundId}/pay`, { note: note ?? null })
      return data as { id: string; status: string }
    },
    onSuccess: () => invalidateFinancialFees(qc),
  })
}

export const useApproveAdjustment = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ adjustmentId }: { adjustmentId: string }) => {
      const { data } = await apiClient.post(`${FEES}/adjustments/${adjustmentId}/approve`, {})
      return data as { id: string }
    },
    onSuccess: () => invalidateFinancialFees(qc),
  })
}

export const useFeeInstalments = (studentId: string | undefined, academicYear?: string) =>
  useQuery<FeeInstalment[]>({
    queryKey: ['admin', 'fees', 'instalments', studentId, academicYear ?? 'current'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${FEES}/instalments/${studentId}`, {
        params: academicYear ? { academic_year: academicYear } : undefined,
      })
      return assertArray<FeeInstalment>((data as any)?.items, `${FEES}/instalments/${studentId}`)
    },
    enabled: Boolean(studentId),
  })

export const useCreateFeeFirm = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { code: string; name: string; description?: string | null }) => {
      const { data } = await apiClient.post(`${FEES}/firms`, body)
      return data
    },
    onSuccess: () => invalidateCatalogueFees(qc),
  })
}

export const useCreateFeeHead = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { firm_code: string; code: string; name: string; recurrence?: string; is_mandatory?: boolean }) => {
      const { data } = await apiClient.post(`${FEES}/heads`, body)
      return data
    },
    onSuccess: () => invalidateCatalogueFees(qc),
  })
}

export const useUpdateFeeFirm = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ code, name, description }: { code: string; name?: string; description?: string }) => {
      const { data } = await apiClient.put(`${FEES}/firms/${code}`, { name, description })
      return data
    },
    onSuccess: () => invalidateCatalogueFees(qc),
  })
}

export const useDeactivateFeeFirm = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (code: string) => {
      const { data } = await apiClient.post(`${FEES}/firms/${code}/deactivate`, {})
      return data
    },
    onSuccess: () => invalidateCatalogueFees(qc),
  })
}

export const useDeactivateFeeHead = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (code: string) => {
      const { data } = await apiClient.post(`${FEES}/heads/${code}/deactivate`, {})
      return data
    },
    onSuccess: () => invalidateCatalogueFees(qc),
  })
}

export const useCreateFeeStructure = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      code: string; name: string; lines: Array<{ head_code: string; amount: number }>;
      programme_id?: string | null; campus_id?: string | null; service?: string | null; academic_year?: string | null;
    }) => {
      const { data } = await apiClient.post(`${FEES}/structures`, body)
      return data
    },
    onSuccess: async () => {
      invalidateStructureFees(qc)
      await qc.invalidateQueries({ queryKey: ['admin', 'fees', 'structures'] })
      await qc.refetchQueries({ queryKey: ['admin', 'fees', 'structures'] })
    },
  })
}

export const useFeeReceipts = (params?: { studentId?: string; number?: string; includeCancelled?: boolean }) =>
  useQuery({
    queryKey: ['admin','fees','receipts',params?.studentId ?? '',params?.number ?? '', params?.includeCancelled ? '1':'0'],
    // Fresh on mount: global refetchOnMount:false otherwise serves the
    // pre-collection cache when landing here after issuing a receipt.
    refetchOnMount: 'always',
    queryFn: async () => {
      const { data } = await apiClient.get(`${FEES}/receipts`, { params: { student_id: params?.studentId || undefined, number: params?.number || undefined, include_cancelled: params?.includeCancelled || undefined } })
      return assertArray<any>((data as any)?.items, `${FEES}/receipts`)
    },
  })

export const useFeeRefunds = (studentId?: string) =>
  useQuery({
    queryKey: ['admin','fees','refunds',studentId ?? ''],
    queryFn: async () => {
      const { data } = await apiClient.get(`${FEES}/refunds`, { params: { student_id: studentId || undefined } })
      return assertArray<any>((data as any)?.items, `${FEES}/refunds`)
    },
  })

export const useCollectionSummary = (dateFrom?: string, dateTo?: string, groupBy?: string) =>
  useQuery({
    queryKey: ['admin','fees','collection-summary',dateFrom ?? '',dateTo ?? '', groupBy ?? 'day'],
    refetchOnMount: 'always',
    queryFn: async () => { const { data } = await apiClient.get(`${FEES}/reports/collection-summary`, { params: { date_from: dateFrom || undefined, date_to: dateTo || undefined, group_by: groupBy || undefined } }); return data as any },
  })

export const useFeeChanges = (status?: string) =>
  useQuery({
    queryKey: ['admin','fees','fee-changes',status ?? ''],
    queryFn: async () => { const { data } = await apiClient.get(`${FEES}/fee-changes`, { params: { status: status || undefined } }); return assertArray<any>((data as any)?.items, `${FEES}/fee-changes`) },
  })

export const useFeeConcessions = () =>
  useQuery({
    queryKey: ['admin','fees','concessions'],
    queryFn: async () => { const { data } = await apiClient.get(`${FEES}/concessions`); return assertArray<any>((data as any)?.items, `${FEES}/concessions`) },
  })

export const useFeeAdvances = () =>
  useQuery({
    queryKey: ['admin','fees','advances'],
    queryFn: async () => { const { data } = await apiClient.get(`${FEES}/advances`); return assertArray<any>((data as any)?.items, `${FEES}/advances`) },
  })

export const useRejectAdjustment = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ adjustmentId, reason }: { adjustmentId: string; reason?: string }) => {
      const { data } = await apiClient.post(`${FEES}/adjustments/${adjustmentId}/reject`, { reason: reason ?? null })
      return data
    },
    onSuccess: () => invalidateFinancialFees(qc),
  })
}

export const useCollectionRows = (dateFrom?: string, dateTo?: string) =>
  useQuery({
    queryKey: ['admin','fees','collection-rows',dateFrom ?? '',dateTo ?? ''],
    refetchOnMount: 'always',
    queryFn: async () => { const { data } = await apiClient.get(`${FEES}/reports/collection-rows`, { params: { date_from: dateFrom || undefined, date_to: dateTo || undefined } }); return assertArray<any>((data as any)?.items, `${FEES}/reports/collection-rows`) },
  })

export const useDebtAnalysis = () =>
  useQuery({
    queryKey: ['admin','fees','debt-analysis'],
    refetchOnMount: 'always',
    queryFn: async () => { const { data } = await apiClient.get(`${FEES}/reports/debt-analysis`); return data as any },
  })

export const useApplyStructureGroup = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { structure_code: string; academic_year?: string; program_id?: string; section_id?: string; year?: number; limit?: number }) => {
      const { data } = await apiClient.post(`${FEES}/structures/apply-group`, body)
      return data
    },
    onSuccess: () => invalidateStructureFees(qc),
  })
}

export const useDuesProjection = () => useQuery({ queryKey: ['admin','fees','dues-projection'], refetchOnMount: 'always', queryFn: async () => { const { data } = await apiClient.get(`${FEES}/reports/dues-projection`); return data as any } })
export const useBranchCollection = () => useQuery({ queryKey: ['admin','fees','branch-collection'], refetchOnMount: 'always', queryFn: async () => { const { data } = await apiClient.get(`${FEES}/reports/branch-collection`); return data as any } })
export const useStudentFeeStructureReport = (studentId: string) => useQuery({ queryKey: ['admin','fees','student-structure-report',studentId], queryFn: async () => { const { data } = await apiClient.get(`${FEES}/reports/student-fee-structure/${studentId}`); return data as any }, enabled: !!studentId })
export const useStudentTransactionsReport = (studentId: string) => useQuery({ queryKey: ['admin','fees','student-transactions-report',studentId], queryFn: async () => { const { data } = await apiClient.get(`${FEES}/reports/student-transactions/${studentId}`); return data as any }, enabled: !!studentId })

export const useDuesSummary = () =>
  useQuery({
    queryKey: ['admin','fees','dues-summary'],
    refetchOnMount: 'always',
    queryFn: async () => { const { data } = await apiClient.get(`${FEES}/reports/dues-summary`); return data as any },
  })

export const useFeeAdjustments = (studentId?: string) =>
  useQuery({
    queryKey: ['admin','fees','adjustments',studentId ?? ''],
    queryFn: async () => {
      const { data } = await apiClient.get(`${FEES}/adjustments`, { params: { student_id: studentId || undefined } })
      return assertArray<any>((data as any)?.items, `${FEES}/adjustments`)
    },
  })

export const useAdjustFee = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      student_id: string; amount: number; kind?: 'credit' | 'debit' | 'waiver' | 'concession' | 'advance'; head_id?: string | null;
      agreement_id?: string | null; academic_year?: string | null; reason?: string | null;
    }) => {
      const { data } = await apiClient.post(`${FEES}/adjustments`, body)
      return data
    },
    onSuccess: () => invalidateFinancialFees(qc),
  })
}

/** Student directory enriched for fee collection (name, class, section, guardian). */
export interface FeeStudentInfo {
  student_id: string
  name?: string
  class_level?: string | null
  section?: string | null
  village?: string | null
  father_name?: string | null
  guardian_name?: string | null
  guardian_phone?: string | null
  phone?: string | null
  email?: string
  roll_number?: string | null
  admission_no?: string | null
}

export const useFeeStudentDirectory = () =>
  useQuery<Record<string, FeeStudentInfo>>({
    queryKey: ['admin', 'fees', 'student-directory'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/students', { params: { limit: 5000 } })
      const rows = assertArray<FeeStudentInfo>(data, '/api/v2/admin/students')
      return Object.fromEntries(rows.map((r) => [r.student_id, r]))
    },
    staleTime: 60_000,
  })

export const useAdmissionBatches = () =>
  useQuery<Array<{ id: number; code: string; name: string; admission_year: number; is_active: boolean }>>({
    queryKey: ['admin', 'fees', 'admission-batches'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/academics/batches')
      return assertArray<any>((data as any)?.items ?? data, '/api/v1/academics/batches')
    },
    staleTime: 60_000,
  })

export const useFeeStudentTransactions = (studentId: string | undefined) =>
  useQuery<any>({
    queryKey: ['admin', 'fees', 'student-transactions', studentId ?? ''],
    queryFn: async () => {
      const { data } = await apiClient.get(`${FEES}/reports/student-transactions/${studentId}`)
      return data
    },
    enabled: Boolean(studentId),
  })
