/**
 * Exam Branch faculty lookup for the assignment picker.
 *
 * The shared `useFaculty` hook calls `/api/v2/admin/faculties`, which is gated
 * by the admin-console permissions (`report:view`/`room:view`) — the Exam
 * Branch does not hold those and must not be given them. This hook uses the
 * examination-scoped lookup instead, which is authorised by the paper
 * assignment/review permissions the branch already has.
 */
import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray } from '@shared/lib/responseGuards'

export interface ExamFacultyMember {
  id: string
  full_name?: string
  name?: string
  email: string
  department_id?: string | null
  status?: string
  designation?: string
}

export const useExamFaculty = (search?: string) => {
  const query = useQuery<ExamFacultyMember[]>({
    queryKey: ['exam-management', 'exam-faculty', search ?? ''],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/exam-papers/faculty', {
        params: { limit: 200, ...(search ? { search } : {}) },
      })
      return assertArray<ExamFacultyMember>(data, '/api/v1/exam-papers/faculty')
    },
  })

  return { faculty: query.data ?? [], loading: query.isLoading, error: query.error }
}
