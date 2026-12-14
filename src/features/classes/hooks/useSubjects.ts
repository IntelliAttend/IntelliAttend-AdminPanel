import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray } from '@shared/lib/responseGuards';
import type { SubjectOffering } from '@hooks/useApi';

export interface Subject {
  id: string
  subject_name: string
  subject_code: string
  department?: string
  department_id?: string | null
  credits?: number | null
  offerings?: SubjectOffering[]
}

export const useSubjects = () => {
  const { data = [], isLoading: loading } = useQuery<Subject[]>({
    queryKey: ['admin', 'subjects'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/subjects')
      return assertArray<Subject>(data, '/api/v2/admin/subjects')
    },
  })

  return { subjects: data, loading }
}
