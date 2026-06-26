import { useQuery } from '@tanstack/react-query';
import apiClient from '../config/apiClient';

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
      return (data as any[]).map((s) => ({
        id: s.id || s.student_id,
        name: s.name || s.full_name,
        email: s.email,
        rollNumber: s.roll_number || s.id,
        department: s.department || 'N/A',
        section: s.section || s.section_id || 'N/A',
        year: s.year || 0,
        attendance: s.attendance_percentage || 0,
        status: s.status || 'Active',
      }));
    },
  });
};
