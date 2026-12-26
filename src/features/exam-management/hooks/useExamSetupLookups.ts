/**
 * Examination-setup lookups.
 *
 * The examination branch does not hold the admin-console permissions that gate
 * `/api/v2/admin/*`, so the setup form reads its dependent options from the
 * examination module's own scoped endpoints. Each hook returns plain arrays
 * from the current institution; filters are pushed to the server where it can
 * narrow the query.
 */
import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type { ExamCategoriesResponse } from '../types'

const BASE = '/api/v1/exam-setup'
export interface SetupDepartment {
  id: string
  name: string
  code: string | null
}

export interface SetupProgram {
  id: string
  name: string
  code: string | null
  department_id: string | null
}

export interface SetupSection {
  id: string
  name: string
  program_id: string | null
  academic_year: string
  semester: string
  department_id: string | null
}

export interface SetupSubject {
  id: string
  subject_name: string
  subject_code: string
  department_id: string | null
  department: string | null
  regulation: string | null
}

const asArray = <T>(data: unknown): T[] => (Array.isArray(data) ? (data as T[]) : [])

export const examSetupKeys = {
  all: ['exam-management', 'setup'] as const,
  categories: () => [...examSetupKeys.all, 'categories'] as const,
  departments: () => [...examSetupKeys.all, 'departments'] as const,
  programs: (departmentId: string) => [...examSetupKeys.all, 'programs', departmentId] as const,
  sections: (filters: { academicYear: string; semester: string; departmentId: string }) =>
    [...examSetupKeys.all, 'sections', filters] as const,
  subjects: (departmentId: string) => [...examSetupKeys.all, 'subjects', departmentId] as const,
}

/**
 * The examination categories this institution may choose from. The list is
 * decided by the backend from the institution's own `institution_type`, so the
 * console carries no hardcoded category vocabulary.
 */
export function useExamCategories() {
  return useQuery<ExamCategoriesResponse>({
    queryKey: examSetupKeys.categories(),
    queryFn: async () =>
      (await apiClient.get(`${BASE}/categories`)).data as ExamCategoriesResponse,
    staleTime: 300_000,
  })
}

export function useSetupDepartments() {
  return useQuery<SetupDepartment[]>({
    queryKey: examSetupKeys.departments(),
    queryFn: async () => asArray<SetupDepartment>((await apiClient.get(`${BASE}/departments`)).data),
    staleTime: 300_000,
  })
}

export function useSetupPrograms(departmentId: string) {
  return useQuery<SetupProgram[]>({
    queryKey: examSetupKeys.programs(departmentId),
    queryFn: async () =>
      asArray<SetupProgram>(
        (
          await apiClient.get(`${BASE}/programs`, {
            params: departmentId ? { department_id: departmentId } : {},
          })
        ).data,
      ),
    staleTime: 300_000,
  })
}

export function useSetupSections(filters: {
  academicYear: string
  semester: string
  departmentId: string
}) {
  const { academicYear, semester, departmentId } = filters
  return useQuery<SetupSection[]>({
    queryKey: examSetupKeys.sections(filters),
    queryFn: async () =>
      asArray<SetupSection>(
        (
          await apiClient.get(`${BASE}/sections`, {
            params: {
              ...(academicYear ? { academic_year: academicYear } : {}),
              ...(semester ? { semester } : {}),
              ...(departmentId ? { department_id: departmentId } : {}),
            },
          })
        ).data,
      ),
    staleTime: 300_000,
  })
}

export function useSetupSubjects(departmentId: string) {
  return useQuery<SetupSubject[]>({
    queryKey: examSetupKeys.subjects(departmentId),
    queryFn: async () =>
      asArray<SetupSubject>(
        (
          await apiClient.get(`${BASE}/subjects`, {
            params: departmentId ? { department_id: departmentId } : {},
          })
        ).data,
      ),
    staleTime: 300_000,
  })
}
