/**
 * The single source of truth for what this tenant bought and what this person
 * may do. The server decides modules, capabilities, permissions and dashboards;
 * the UI only renders that decision. Never hard-code a module/role gate again.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'

export interface DashboardDeclaration {
  id: string
  label: string
  module: string
  route: string
}

export interface InstitutionIdentity {
  id: string
  name: string
  legal_name: string
  display_name: string
  code: string | null
  slug: string
  institution_type: string
  affiliation_board: string | null
  affiliation_code: string | null
  address_line1: string | null
  address_line2: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string
  contact_email: string | null
  contact_phone: string | null
  fiscal_year_start_month: number
  progression_rule: string
  address: {
    line1: string | null
    line2: string | null
    city: string | null
    state: string | null
    postal_code: string | null
    country: string
  }
  contact: { email: string | null; phone: string | null }
  status: string
}

export interface MeContext {
  tenant_id: string | null
  institution: InstitutionIdentity | null
  role: string
  persona: string | null
  plan: string
  modules: string[]
  capabilities: string[]
  permissions: string[]
  template: string
  dashboards: DashboardDeclaration[]
}

export function useUpdateInstitutionProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: Record<string, unknown>) => {
      const { data } = await apiClient.put('/api/v1/institution/profile', values)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['me', 'context'] })
      void qc.invalidateQueries({ queryKey: ['institution', 'profile'] })
    },
  })
}

export function useMeContext() {
  return useQuery<MeContext>({
    queryKey: ['me', 'context'],
    queryFn: async () => {
      const { data } = await apiClient.get<MeContext>('/api/v1/me/context')
      return data
    },
    staleTime: 60_000,
    retry: 1,
  })
}

/** Module that owns a sidebar path. Used to hide nav for unbought modules. */
const MODULE_PATHS: Array<[string, string]> = [
  ['/dashboard/academic/admissions', 'admissions'],
  ['/dashboard/academic/fees', 'fees'],
  ['/dashboard/academic/exams', 'examinations'],
  ['/dashboard/academic/report-catalog', 'admin_console'],
  ['/dashboard/academic/reports', 'admin_console'],
  ['/dashboard/academic/messaging', 'notifications'],
  ['/dashboard/academic/notifications', 'notifications'],
  ['/dashboard/academic/curriculum', 'syllabus'],
  ['/dashboard/academic/leave', 'leaves'],
  ['/dashboard/academic/smartboards', 'smartboard'],
  ['/dashboard/academic/media-push', 'media_push'],
  ['/dashboard/academic/resources', 'resources'],
  ['/dashboard/academic/storage', 'resources'],
  ['/dashboard/academic/discipline', 'admin_console'],
  ['/dashboard/academic/integrations', 'admin_console'],
  ['/dashboard/academic/settings', 'admin_console'],
  ['/dashboard/academic/allocation', 'admin_console'],
  ['/dashboard/academic/rooms', 'admin_console'],
  ['/dashboard/academic/boards', 'admin_console'],
  ['/dashboard/academic/students', 'attendance_core'],
  ['/dashboard/academic/faculty', 'attendance_core'],
  ['/dashboard/academic/classes', 'attendance_core'],
  ['/dashboard/academic/timetable', 'attendance_core'],
  ['/dashboard/academic/sessions', 'attendance_core'],
  ['/dashboard/academic/attendance', 'attendance_core'],
  ['/dashboard/infrastructure', 'admin_console'],
  ['/dashboard/oversight', 'admin_console'],
  ['/dashboard/hod', 'attendance_core'],
  ['/dashboard/faculty', 'attendance_core'],
  ['/dashboard/student', 'attendance_core'],
]

export function moduleForPath(path: string): string | null {
  const hit = MODULE_PATHS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))
  return hit ? hit[1] : null
}
