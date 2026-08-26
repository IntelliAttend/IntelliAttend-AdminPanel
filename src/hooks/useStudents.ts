import { useQuery } from '@tanstack/react-query';
import apiClient from '../config/apiClient';
import { assertArray } from '@shared/lib/responseGuards';

export interface Student {
  id: string;
  name: string;
  email: string;
  rollNumber: string;
  department: string;
  section: string;
  year: number;
  attendance: number;
  status: string;
}

export const useStudents = (limit = 500, offset = 0) => {
  return useQuery<Student[]>({
    queryKey: ['students', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/students', {
        params: { limit, offset },
      });
      return assertArray<Record<string, unknown>>(data, '/api/v2/admin/students').map((s) => ({
        id: (s.id as string) || (s.student_id as string),
        name: (s.name as string) || (s.full_name as string),
        email: s.email as string,
        rollNumber: (s.roll_number as string) || (s.id as string),
        department: (s.department as string) || 'N/A',
        section: (s.section as string) || (s.section_id as string) || 'N/A',
        year: (s.year as number) || 0,
        attendance: (s.attendance_percentage as number) || 0,
        status: (s.status as string) || 'Active',
      }));
    },
  });
};
