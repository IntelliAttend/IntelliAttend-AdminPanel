import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '../config/apiClient';

export interface StudentRecord {
  id: string;
  student_id: string;
  name: string;
  full_name: string;
  email: string;
  roll_number?: string;
  department_id?: string;
  department?: string;
  section_id?: string;
  section?: string;
  year?: number;
  status?: string;
}

export interface FacultyRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  employee_id?: string;
  designation?: string;
  department_id?: string;
  department?: string;
  status?: string;
  temporary_password?: string;
}

export interface SessionRecord {
  id: string;
  course_code?: string;
  subject_name?: string;
  faculty_id?: string;
  section_id?: string;
  room_id?: string;
  status: string;
  session_type?: string;
  started_at?: string;
  created_at?: string;
  present_count?: number;
}

export interface DashboardStats {
  total_students: number;
  total_faculty: number;
  active_sessions: number;
  today_sessions: number;
  total_departments: number;
  total_sections: number;
  avg_attendance: number;
  defaulters_count: number;
}

export interface TimetableSlot {
  id: string;
  course_code: string;
  subject_code: string;
  subject_name: string;
  section_id?: string;
  section?: string;
  department: string;
  class_teacher?: string;
  room: string;
  room_id?: string;
  day_of_week: string;
  start_time: string;
  end_time: string;
  slot_type?: string;
}

export interface AttendanceTrend {
  date: string;
  avg_pct: number;
}

export interface SecurityEvent {
  event_id: string;
  id?: string;
  actor_id: string;
  action_type: string;
  resource: string;
  resource_id?: string;
  description?: string;
  details?: Record<string, unknown>;
  created_at?: string;
  resolved?: boolean;
}

export interface RoomRecord {
  id: string;
  room_number: string;
  building?: string;
  floor?: string;
  status: string;
  latitude?: number;
  longitude?: number;
  geofence_radius?: number;
}

export const useStudents = (limit = 100, offset = 0) =>
  useQuery<StudentRecord[]>({
    queryKey: ['admin', 'students', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/students', {
        params: { limit, offset },
      });
      return data;
    },
    staleTime: 120_000,
  });

export const useFaculty = (limit = 100, offset = 0) =>
  useQuery<FacultyRecord[]>({
    queryKey: ['admin', 'faculty', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/faculties', {
        params: { limit, offset },
      });
      return data;
    },
    staleTime: 120_000,
  });

export const useSessions = (limit = 50, offset = 0) =>
  useQuery<SessionRecord[]>({
    queryKey: ['admin', 'sessions', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/sessions', {
        params: { limit, offset },
      });
      return data;
    },
    refetchInterval: 30_000,
  });

export const useActiveSessions = () =>
  useQuery<SessionRecord[]>({
    queryKey: ['admin', 'sessions', 'active'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/sessions/active');
      return data;
    },
    refetchInterval: 15_000,
  });

export const useDashboardStats = () =>
  useQuery<DashboardStats>({
    queryKey: ['admin', 'dashboard', 'stats'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/dashboard/stats');
      return data;
    },
    staleTime: 60_000,
  });

export const useAttendanceTrends = (days = 30) =>
  useQuery<AttendanceTrend[]>({
    queryKey: ['admin', 'dashboard', 'attendance-trends', days],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/dashboard/attendance-trends', {
        params: { days },
      });
      return data;
    },
    staleTime: 60_000,
  });

export const useTimetableSlots = () =>
  useQuery<TimetableSlot[]>({
    queryKey: ['admin', 'timetable-slots'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/timetable-slots');
      return data;
    },
    staleTime: 300_000,
  });

export const useSecurityEvents = (limit = 50) =>
  useQuery<SecurityEvent[]>({
    queryKey: ['admin', 'security-events', limit],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/admin/security/events', {
        params: { limit },
      });
      return data;
    },
    staleTime: 30_000,
  });

export const useSubjects = () =>
  useQuery<Record<string, unknown>[]>({
    queryKey: ['admin', 'subjects'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/subjects');
      return data;
    },
    staleTime: 300_000,
  });

export const useSettings = () =>
  useQuery<Record<string, unknown>>({
    queryKey: ['admin', 'settings'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/settings');
      return data;
    },
    staleTime: 60_000,
  });

export const useRooms = () =>
  useQuery<RoomRecord[]>({
    queryKey: ['admin', 'rooms'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/rooms');
      return data;
    },
    staleTime: 300_000,
  });

/* ───── SmartBoards ───── */

export interface SmartBoardRecord {
  board_id: string;
  name: string | null;
  email: string | null;
  room_id: string | null;
  room_number: string | null;
  building: string | null;
  floor: string | null;
  device_name: string | null;
  status: string;
  auth_status: string;
  is_active: boolean;
  institution_name: string | null;
  last_heartbeat_at: string | null;
  last_telemetry_at: string | null;
  app_version: string | null;
  screen_state: string | null;
  created_at: string | null;
  /* Hardware */
  hardware_fingerprint: string | null;
  os_name: string | null;
  os_version: string | null;
  firmware_version: string | null;
  brand: string | null;
  model: string | null;
  motherboard_serial: string | null;
  disk_serial: string | null;
  cpu_id: string | null;
  cpu_model: string | null;
  cpu_cores: number | null;
  cpu_arch: string | null;
  ram_gb: number | null;
  ram_total_gb: number | null;
  storage_type: string | null;
  storage_total_gb: number | null;
  mac_address: string | null;
  network_wifi_mac: string | null;
  network_ip: string | null;
  screen_resolution: string | null;
  screen_size_inch: number | null;
  touch_capable: boolean | null;
  /* Telemetry */
  cpu_load_percent: number | null;
  memory_usage_mb: number | null;
  storage_free_gb: number | null;
  ram_free_gb: number | null;
  network_latency_ms: number | null;
}

export interface SmartBoardNotifyRequest {
  title: string;
  body: string;
  type: string;
  priority: string;
  display_mode: string;
  target_type: 'all' | 'building' | 'board_ids';
  target_value?: string | string[];
  duration_seconds?: number | null;
  requires_acknowledgement?: boolean;
  location?: string | null;
  safe_exit?: string | null;
  assembly_point?: string | null;
  precautionary_steps?: string[] | null;
}

export const useSmartBoards = () =>
  useQuery<SmartBoardRecord[]>({
    queryKey: ['admin', 'smartboards'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/smartboards');
      return data;
    },
    staleTime: 60_000,
  });

export const useSendSmartBoardNotification = () => {
  return useMutation({
    mutationFn: async (req: SmartBoardNotifyRequest) => {
      const { data } = await apiClient.post('/api/v2/admin/smartboards/notify', req);
      return data;
    },
  });
};

export const useTriggerBoardUpdate = () => {
  return useMutation({
    mutationFn: async (boardId: string) => {
      const { data } = await apiClient.post(`/api/v2/admin/smartboards/${boardId}/trigger-update`);
      return data as { status: string; board_id: string; version: string; triggered: boolean };
    },
  });
};

export interface PushUpdateAllResponse {
  status: string;
  version: string;
  targeted_count: number;
  ws_delivered_count: number;
  rest_fallback_count: number;
  errors: number;
}

export const usePushUpdateAll = () => {
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post('/api/v2/admin/smartboards/push-update-all');
      return data as PushUpdateAllResponse;
    },
  });
};

/* ───── Faculty Mutations ───── */

export const useCreateFaculty = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<FacultyRecord> & { name: string; email: string }) => {
      const { data } = await apiClient.post('/api/v2/admin/faculties', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'faculty'] });
    },
  });
};

export const useUpdateFaculty = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<FacultyRecord> & { id: string }) => {
      const { data } = await apiClient.put(`/api/v2/admin/faculties/${id}`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'faculty'] });
    },
  });
};

export const useDeleteFaculty = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete(`/api/v2/admin/faculties/${id}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'faculty'] });
    },
  });
};
