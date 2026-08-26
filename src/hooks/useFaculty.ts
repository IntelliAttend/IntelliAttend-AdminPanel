import { useQuery } from '@tanstack/react-query';
import apiClient from '../config/apiClient';
import { assertArray } from '@shared/lib/responseGuards';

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
      return assertArray<Record<string, unknown>>(data, '/api/v2/admin/faculties').map((f) => ({
        id: f.id as string,
        name: (f.name as string) || (f.full_name as string),
        email: f.email as string,
        employeeId: (f.employee_id as string) || 'N/A',
        department: (f.department as string) || 'N/A',
        subjects: (f.subjects as string[]) || [],
        status: (f.status as string) || 'Active',
      }));
    },
  });
};
