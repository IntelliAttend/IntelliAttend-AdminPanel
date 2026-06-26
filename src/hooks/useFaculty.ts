import { useQuery } from '@tanstack/react-query';
import apiClient from '../config/apiClient';

export interface FacultyMember {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  department: string;
  subjects: string[];
  status: string;
}

export const useFaculty = () => {
  return useQuery<FacultyMember[]>({
    queryKey: ['faculty'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/faculties', {
        params: { limit: 200 },
      });
      return (data as any[]).map((f) => ({
        id: f.id,
        name: f.name || f.full_name,
        email: f.email,
        employeeId: f.employee_id || 'N/A',
        department: f.department || 'N/A',
        subjects: f.subjects || [],
        status: f.status || 'Active',
      }));
    },
  });
};
