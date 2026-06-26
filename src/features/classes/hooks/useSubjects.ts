import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'

export interface Subject {
  id: string
  subject_name: string
  subject_code: string
  department?: string
}

export const useSubjects = () => {
  const { data = [], isLoading: loading } = useQuery<Subject[]>({
    queryKey: ['admin', 'subjects'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/subjects')
      return data as Subject[]
    },
  })

  return { subjects: data, loading }
}
