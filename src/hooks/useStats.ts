import { useQuery } from '@tanstack/react-query';
import apiClient from '../config/apiClient';

export interface Stats {
  totalStudents: number;
  avgAttendance: string;
  activeSessions: number;
  defaultersCount: number;
}

export const useStats = () => {
  return useQuery<Stats>({
    queryKey: ['stats'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/dashboard/stats');
      return {
        totalStudents: data.total_students ?? 0,
        avgAttendance: typeof data.avg_attendance === 'number'
          ? data.avg_attendance.toFixed(1)
          : (data.avg_attendance ?? '0.0'),
        activeSessions: data.active_sessions ?? 0,
        defaultersCount: data.defaulters_count ?? 0,
      };
    },
    refetchInterval: 60_000,
  });
};
