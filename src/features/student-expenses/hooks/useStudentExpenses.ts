import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useAuthStore } from '@features/auth/store/authStore'
import { todayIso } from '../utils/format'
import { studentExpensesApi } from '../api'
import type { SeFilters } from '../types'

const SE_KEY = ['student-expenses'] as const
const FRESH = { staleTime: 30_000, refetchOnWindowFocus: false } as const

export const SE_CAPABILITIES = {
  view: 'student-expenses.view',
  manage: 'student-expenses.manage',
  deposit: 'student-expenses.deposit',
  paybackApprove: 'student-expenses.payback.approve',
  attendance: 'student-expenses.attendance',
  reportView: 'student-expenses.report.view',
  reportExport: 'student-expenses.report.export',
} as const

export function useSeCapabilities() {
  const capabilities = useAuthStore((state) => state.capabilities) as string[]
  const has = (code: string) => capabilities.includes(code)
  return {
    capabilities,
    has,
    canView: has(SE_CAPABILITIES.view),
    canManage: has(SE_CAPABILITIES.manage),
    canDeposit: has(SE_CAPABILITIES.deposit),
    canApprovePayback: has(SE_CAPABILITIES.paybackApprove),
    canAttendance: has(SE_CAPABILITIES.attendance),
    canViewReports: has(SE_CAPABILITIES.reportView),
    canExportReports: has(SE_CAPABILITIES.reportExport),
  }
}

export function useSeConfig() {
  return useQuery({ ...FRESH, queryKey: [...SE_KEY, 'config'], queryFn: () => studentExpensesApi.config() })
}

export function useSeDashboard(filters: Record<string, string | undefined>) {
  return useQuery({
    ...FRESH,
    queryKey: [...SE_KEY, 'dashboard', filters],
    queryFn: () => studentExpensesApi.dashboard(filters),
  })
}

export function useSeStudents(filters: Record<string, string | number | undefined>) {
  return useQuery({
    ...FRESH,
    queryKey: [...SE_KEY, 'students', filters],
    queryFn: () => studentExpensesApi.students(filters),
  })
}

export function useSeStudentProfile(id: string | null) {
  return useQuery({
    ...FRESH,
    queryKey: [...SE_KEY, 'student', id],
    queryFn: () => studentExpensesApi.studentProfile(id as string),
    enabled: Boolean(id),
  })
}

export function useSeDeposits(filters: SeFilters) {
  return useQuery({ ...FRESH, queryKey: [...SE_KEY, 'deposits', filters], queryFn: () => studentExpensesApi.deposits(filters) })
}

export function useSeTransactions(filters: SeFilters) {
  return useQuery({ ...FRESH, queryKey: [...SE_KEY, 'transactions', filters], queryFn: () => studentExpensesApi.transactions(filters) })
}

export function useSePaybacks(filters: SeFilters) {
  return useQuery({ ...FRESH, queryKey: [...SE_KEY, 'paybacks', filters], queryFn: () => studentExpensesApi.paybacks(filters) })
}

export function useSeAttendance(filters: Record<string, string | undefined>) {
  return useQuery({
    ...FRESH,
    queryKey: [...SE_KEY, 'mess-attendance', filters],
    queryFn: () => studentExpensesApi.attendanceRoster(filters),
  })
}

export function useSeReport(name: string, filters: Record<string, string | undefined>, enabled = true) {
  return useQuery({
    ...FRESH,
    queryKey: [...SE_KEY, 'report', name, filters],
    queryFn: () => studentExpensesApi.report(name, filters),
    enabled,
  })
}

export function useSeMutation<TBody = Record<string, unknown>, TResult = unknown>(
  action: (body: TBody) => Promise<TResult>,
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: action,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: SE_KEY })
    },
  })
}

export function useDefaultDates() {
  const [from, setFrom] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 29)
    return d.toISOString().slice(0, 10)
  })
  const [to, setTo] = useState(todayIso())
  return { from, to, setFrom, setTo }
}
