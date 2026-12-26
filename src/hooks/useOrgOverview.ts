import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'

export interface OrgDateRange { from_date: string; to_date: string }
export interface OrgUnitKpi {
  id: string
  name: string
  code: string | null
  slug: string
  unit_type: 'academic' | 'central'
  institution_type: string | null
  active_students: number
  active_employees: number
  active_enrollments: number
  sessions_held: number
  attendance_records_total: number
  attendance_present: number
  attendance_percent: number | null
  direct_revenue: number
  direct_expense: number
  admissions_total: number
  admissions_enrolled: number
  admissions_by_state: Record<string, number>
}
export interface OrgSummaryResponse {
  organization: { id: string; org_role: string }
  date_range: OrgDateRange
  totals: Omit<OrgUnitKpi, 'id' | 'name' | 'code' | 'slug' | 'unit_type' | 'institution_type' | 'admissions_by_state'>
  units: OrgUnitKpi[]
}
export interface OrgFinanceUnit {
  id: string
  name: string
  code: string | null
  unit_type: 'academic' | 'central'
  direct_revenue: number
  direct_expense: number
  allocated_overhead_in: number
  allocated_overhead_out: number
  net_surplus: number
}
export interface OrgFinanceResponse {
  organization: { id: string }
  date_range: OrgDateRange
  units: OrgFinanceUnit[]
  per_rule: Array<{
    id: string; source_institution_id: string; target_institution_id: string
    cost_category: string; allocation_method: string; weight_percent: number | null
    allocated_amount: number
  }>
  unallocated_central_expense_by_source: Record<string, number>
  org_totals: {
    direct_revenue: number; direct_expense: number
    allocated_overhead_in: number; allocated_overhead_out: number
    unallocated_central_expense: number; net_surplus: number
  }
  formula: string
}
export interface OrgAdmissionsResponse {
  organization: { id: string }
  date_range: OrgDateRange
  units: Array<{
    id: string; name: string; unit_type: string
    admissions_total: number; admissions_enrolled: number; by_state: Record<string, number>
  }>
  totals: { admissions_total: number; admissions_enrolled: number }
}
export interface OrgCostAllocation {
  id: string; organization_id: string
  source_institution_id: string; target_institution_id: string
  cost_category: string; allocation_method: string
  weight_percent: number | null; effective_from: string; effective_to: string | null
  is_active: boolean; notes: string | null; in_scope: boolean
}

export function useOrgSummary(from?: string, to?: string) {
  return useQuery<OrgSummaryResponse>({
    queryKey: ['org', 'overview', 'summary', from ?? '', to ?? ''],
    queryFn: async () => (await apiClient.get('/api/v1/org/overview/summary', { params: { from_date: from, to_date: to } })).data,
    retry: false,
  })
}

export function useOrgFinance(from?: string, to?: string) {
  return useQuery<OrgFinanceResponse>({
    queryKey: ['org', 'overview', 'finance', from ?? '', to ?? ''],
    queryFn: async () => (await apiClient.get('/api/v1/org/overview/finance', { params: { from_date: from, to_date: to } })).data,
    retry: false,
  })
}

export function useOrgAdmissions(from?: string, to?: string) {
  return useQuery<OrgAdmissionsResponse>({
    queryKey: ['org', 'overview', 'admissions', from ?? '', to ?? ''],
    queryFn: async () => (await apiClient.get('/api/v1/org/overview/admissions', { params: { from_date: from, to_date: to } })).data,
    retry: false,
  })
}

export function useOrgCostAllocations() {
  return useQuery<OrgCostAllocation[]>({
    queryKey: ['org', 'cost-allocations'],
    queryFn: async () => (await apiClient.get('/api/v1/org/cost-allocations')).data,
    retry: false,
  })
}

export interface OrgSharedServiceLink {
  id: string; organization_id: string; service_domain: string
  provider_institution_id: string; consumer_institution_id: string
  status: 'active' | 'suspended' | 'revoked'
  billing_mode: 'wing_collected' | 'provider_direct'
}
export interface OrgSettlementRow {
  collecting_institution_id: string; beneficiary_institution_id: string
  service_domain: string; collected_on_behalf: number
  settled_amount: number; net_payable_balance: number
}
export interface OrgSettlementsResponse {
  organization: { id: string }
  date_range: OrgDateRange
  rows: OrgSettlementRow[]
  totals: { collected_on_behalf: number; settled_amount: number; net_payable_balance: number }
}

export function useOrgSharedServices() {
  return useQuery<OrgSharedServiceLink[]>({
    queryKey: ['org', 'shared-services'],
    queryFn: async () => (await apiClient.get('/api/v1/org/shared-services')).data,
    retry: false,
  })
}

export function useOrgSettlements(from?: string, to?: string) {
  return useQuery<OrgSettlementsResponse>({
    queryKey: ['org', 'overview', 'settlements', from ?? '', to ?? ''],
    queryFn: async () => (await apiClient.get('/api/v1/org/overview/settlements', { params: { from_date: from, to_date: to } })).data,
    retry: false,
  })
}
