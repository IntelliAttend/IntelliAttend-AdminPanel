/**
 * React Query hooks — all read-only, zero writes.
 * Every hook hits a specific GET endpoint on the FastAPI backend.
 */
import { useQuery } from '@tanstack/react-query';
import apiClient from '../config/apiClient';

// ─── Types aligned with backend schemas ───────────────────────────────────

export interface Department {
  department_id: string;
  name: string;
  code: string;
  institution_id: string;
  campus_id?: string;
  status: string;
}

export interface DatabaseSnapshot {
  campuses: Record<string, any>[];
  departments: Record<string, any>[];
  blocks: Record<string, any>[];
  rooms: Record<string, any>[];
  sections: Record<string, any>[];
  subjects: Record<string, any>[];
  students_count: number;
  faculty_count: number;
  wifi_count: number;
}

export interface ActiveSession {
  session_id: string;
  faculty_id: string;
  course_id?: string;
  subject_name?: string;
  room_id?: string;
  status: string;
  created_at?: string;
  student_count?: number;
  present_count?: number;
}

export interface SecurityEvent {
  event_id: string;
  actor_id: string;
  action_type: string;
  resource: string;
  resource_id?: string;
  details?: Record<string, any>;
  created_at?: string;
  resolved?: boolean;
}

export interface PulseMetrics {
  active_sessions: number;
  total_students_present: number;
  avg_attendance_rate: number;
  suspicious_flags: number;
}

// ─── Hooks ────────────────────────────────────────────────────────────────

/** Full institutional snapshot — students_count, departments, rooms, etc. */
export const useSnapshot = () =>
  useQuery<DatabaseSnapshot>({
    queryKey: ['admin', 'snapshot'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/admin/snapshot');
      return data;
    },
    staleTime: 300_000,
    gcTime: 600_000,
  });

/** All departments (optionally filtered by institution) */
export const useDepartments = (institutionId?: string) =>
  useQuery<Department[]>({
    queryKey: ['admin', 'departments', institutionId],
    queryFn: async () => {
      const params = institutionId ? { institution_id: institutionId } : {};
      const { data } = await apiClient.get('/api/v1/admin/departments', { params });
      return data;
    },
    staleTime: 300_000,
    gcTime: 600_000,
  });

/** All currently active attendance sessions */
export const useActiveSessions = () =>
  useQuery<{ sessions: ActiveSession[] }>({
    queryKey: ['sessions', 'active'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/session/active');
      return data;
    },
    refetchInterval: 30_000, // Poll every 30 s for live monitoring
  });

/** Session details by ID */
export const useSessionDetail = (sessionId: string) =>
  useQuery({
    queryKey: ['sessions', sessionId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/api/v1/session/${sessionId}`);
      return data;
    },
    enabled: !!sessionId,
  });

/** Master timetable */
export const useMasterTimetable = () =>
  useQuery({
    queryKey: ['admin', 'timetable'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/admin/timetable/master');
      return data;
    },
    staleTime: 600_000, // Timetables change very rarely
    gcTime: 900_000,
  });

/** Security / audit events */
export const useSecurityEvents = (limit = 50, unresolvedOnly = false) =>
  useQuery<SecurityEvent[]>({
    queryKey: ['admin', 'security-events', limit, unresolvedOnly],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/admin/security/events', {
        params: { limit, unresolved_only: unresolvedOnly },
      });
      return data;
    },
    staleTime: 30_000,
  });

/** Analytics: operational pulse */
export const usePulse = () =>
  useQuery<PulseMetrics>({
    queryKey: ['analytics', 'pulse'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/analytics/pulse');
      return data;
    },
    refetchInterval: 60_000,
  });

/** Analytics: suspicious activity */
export const useSuspiciousActivity = (days = 7) =>
  useQuery({
    queryKey: ['analytics', 'suspicious', days],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/analytics/suspicious', {
        params: { days },
      });
      return data;
    },
    staleTime: 60_000,
  });

/** Analytics: attendance heatmap */
export const useAttendanceHeatmap = (days = 7) =>
  useQuery({
    queryKey: ['analytics', 'heatmap', days],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/analytics/heatmap', {
        params: { days },
      });
      return data;
    },
    staleTime: 120_000,
  });

/** Analytics: intelligence report (combined all layers) */
export const useIntelligenceReport = (days = 7) =>
  useQuery({
    queryKey: ['analytics', 'intelligence', days],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/analytics/intelligence/report', {
        params: { days },
      });
      return data;
    },
    staleTime: 120_000,
  });

/** All SmartBoards for an institution */
export const useSmartboards = (institutionId: string) =>
  useQuery({
    queryKey: ['admin', 'smartboards', institutionId],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/admin/infrastructure/smartboards', {
        params: { institution_id: institutionId },
      });
      return data;
    },
    enabled: !!institutionId,
    staleTime: 120_000,
  });

/** Server health */
export const useServerHealth = () =>
  useQuery({
    queryKey: ['health'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/health');
      return data;
    },
    refetchInterval: 30_000,
  });

export const fetchStudents = async (limit = 100) => {
  const { data } = await apiClient.get('/api/v1/admin/students', { params: { limit } });
  return data;
};

export const useStudents = (limit = 100) =>
  useQuery<any[]>({
    queryKey: ['admin', 'students', limit],
    queryFn: () => fetchStudents(limit),
    staleTime: 120_000, // 2 minutes
    gcTime: 300_000,
  });

export const fetchFaculty = async (limit = 100) => {
  const { data } = await apiClient.get('/api/v1/admin/faculty', { params: { limit } });
  return data;
};

export const useFaculty = (limit = 100) =>
  useQuery<any[]>({
    queryKey: ['admin', 'faculty', limit],
    queryFn: () => fetchFaculty(limit),
    staleTime: 120_000, // 2 minutes
    gcTime: 300_000,
  });
