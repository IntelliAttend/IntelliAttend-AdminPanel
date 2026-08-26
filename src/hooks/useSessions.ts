import { useQuery } from '@tanstack/react-query';
import apiClient from '../config/apiClient';
import { assertArray } from '@shared/lib/responseGuards';

export interface Session {
  id: string;
  facultyName: string;
  courseName: string;
  sectionId: string;
  status: string;
  createdAt: string | null;
  presentCount: number;
  totalEnrolled: number;
}

export const useSessions = (maxResults = 50) => {
  return useQuery<Session[]>({
    queryKey: ['sessions', maxResults],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/sessions', {
        params: { limit: maxResults },
      });
      return assertArray<Record<string, unknown>>(data, '/api/v2/admin/sessions').map((s) => ({
        id: s.id as string,
        facultyName: (s.faculty_name as string) || 'Unknown',
        courseName: (s.subject_name as string) || (s.course_code as string) || 'N/A',
        sectionId: (s.section_id as string) || 'N/A',
        status: s.status as string,
        createdAt: (s.created_at as string) || (s.started_at as string) || null,
        presentCount: (s.present_count as number) || 0,
        totalEnrolled: (s.total_enrolled as number) || 0,
      }));
    },
    refetchInterval: 30_000,
  });
};
