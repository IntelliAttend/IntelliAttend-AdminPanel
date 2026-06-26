import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'

export interface FacultyMember {
  id: string
  full_name: string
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
      return data as FacultyMember[]
    },
  })

  return { faculty: data, loading }
}
