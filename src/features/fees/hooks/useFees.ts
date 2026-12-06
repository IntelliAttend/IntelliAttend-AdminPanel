/**
 * Fees data hooks.
 *
 * The fees API is centred on the ledger: what was agreed, what was paid,
 * what is still owed. Dues are never a stored number - the backend
 * recomputes them - so the UI always asks the server.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
  total: number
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
  head_id: string | null
  period_label: string | null
  received_at: string | null
}

export interface FeeLedgerLine {
  head_id: string
  head_code: string | null
  head_name: string | null
  agreed: number
  paid: number
  adjusted: number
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
    due: number
    unallocated_paid: number
    unallocated_credit: number
  }
  receipts: FeeReceipt[]
}

export interface DueStudent {
  student_id: string
  academic_year: string | null
  agreed: number
  paid: number
  due: number
}

const FEES = '/api/v1/fees'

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

export const useDues = (limit = 200) =>
  useQuery<DueStudent[]>({
    queryKey: ['admin', 'fees', 'dues', limit],
    queryFn: async () => {
      const { data } = await apiClient.get(`${FEES}/dues`, { params: { limit } })
      const students = (data as { students?: DueStudent[] })?.students
      return assertArray<DueStudent>(students, `${FEES}/dues`)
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
          academic_year: academicYear ?? null,
          campus_id: campusId ?? null,
        },
        { headers: { 'Idempotency-Key': idempotencyKey } },
      )
      return data as FeeReceipt
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['admin', 'fees'] })
      qc.invalidateQueries({ queryKey: ['admin', 'fees', 'ledger', variables.studentId] })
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
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'fees'] }),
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
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'fees'] }),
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
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'fees'] }),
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
    }: {
      studentId: string
      amount: number
      reason?: string
      receiptId?: string
      headId?: string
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
        },
        { headers: { 'Idempotency-Key': idempotencyKey } },
      )
      return data as { id: string; status: string }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'fees'] }),
  })
}
