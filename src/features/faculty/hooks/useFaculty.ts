import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray } from '@shared/lib/responseGuards';

export interface FacultyMember {
  id: string
  full_name: string
  name?: string
  email: string
  department_id?: string
  status?: string
  designation?: string
}

export const useFaculty = () => {
  const { data = [], isLoading: loading } = useQuery<FacultyMember[]>({
    queryKey: ['admin', 'faculty'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/faculties', {
        params: { limit: 200 },
      })
      return assertArray<FacultyMember>(data, '/api/v2/admin/faculties')
    },
  })

  return { faculty: data, loading }
}
