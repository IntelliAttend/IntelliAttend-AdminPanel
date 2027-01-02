import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { assertArray, assertShape } from '@shared/lib/responseGuards';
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
  enrollment_year?: number;
  status?: string;
  /** ADMIN-004: concurrency token returned by the detail endpoint. */
  updated_at?: string;
  expected_updated_at?: string;

  // Extended profile fields
  phone?: string;
  dob?: string;
  gender?: string;
  personal_email?: string;
  father_name?: string;
  father_phone?: string;
  permanent_address?: string;
  /** Optional ID-card fields (flower_new_one theme). */
  photo_url?: string;
  village?: string;
  category?: string;
  admission_type?: string;
  entrance_rank?: number;
  ssc_school?: string;
  ssc_score?: number;
  ssc_passout_year?: number;
  inter_college?: string;
  inter_score?: number;
  inter_passout_year?: number;
  diploma_college?: string;
  diploma_score?: number;
  diploma_passout_year?: number;
  btech_cgpa?: number;
  backlogs_count?: number;

  // Cumulative attendance from backend (computed over all conducted sessions).
  // Student-roster endpoints expose this as `attendance_pct` (the Department
  // Students page renders it); some endpoints name it `attendance_percentage`.
  attendance_pct?: number;
  attendance_percentage?: number;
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
  section_name?: string;
  room_id?: string;
  status: string;
  session_type?: string;
  started_at?: string;
  created_at?: string;
  slot_start_time?: string;
  slot_end_time?: string;
  present_count?: number;
  absent_count?: number;
}

export interface SessionAttendanceRecord {
  student_id: string;
  student_name: string;
  roll_number: string | null;
  status: string;
  confidence_score: number | null;
  scanned_at: string | null;
}

export interface SessionDetailResponse {
  id: string;
  course_code: string;
  course_name: string;
  course_credits: number | null;
  faculty_id: string;
  faculty_name: string;
  faculty_email: string;
  faculty_employee_id: string | null;
  faculty_designation: string | null;
  section_id: string;
  section_name: string;
  room_id: string;
  room_number: string | null;
  room_building: string | null;
  status: string;
  session_type: string;
  academic_year: string | null;
  semester: string | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string | null;
  submitted_at: string | null;
  slot_start_time: string | null;
  slot_end_time: string | null;
  summary: {
    total_students: number;
    present: number;
    absent: number;
  };
  attendance_records: SessionAttendanceRecord[];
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

export interface SectionDayOverview {
  section_id: string;
  section_name: string;
  total_students: number;
  present: number;
  absent: number;
  percentage: number;
  recorded: boolean;
  sessions_count: number;
  has_session?: boolean;
  scheduled?: boolean;
}

export interface DayViewSession extends SessionRecord {
  conducted: boolean;
}

export interface DayViewCounts {
  total: number;
  conducted: number;
  active: number;
  scheduled?: number;
}

export interface DayViewResponse {
  date: string;
  sections: SectionDayOverview[];
  sessions: DayViewSession[];
  counts: DayViewCounts;
}

export interface DayViewSectionMap {
  [sectionId: string]: SectionDayOverview;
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

export const useStudents = (limit = 100, offset = 0, enabled = true) =>
  useQuery<StudentRecord[]>({
    queryKey: ['admin', 'students', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/students', {
        params: { limit, offset },
      });
      return assertArray<StudentRecord>(data, 'src/hooks/useApi.ts');
    },
    enabled,
    staleTime: 120_000,
  });

export const useStudent = (studentId: string | undefined) =>
  useQuery<StudentRecord>({
    queryKey: ['admin', 'student', studentId],
    queryFn: async () => {
      if (!studentId) throw new Error('Student ID is required');
      const { data } = await apiClient.get(`/api/v2/admin/students/${studentId}`);
      return data;
    },
    enabled: !!studentId,
    staleTime: 60_000,
  });


export const useFaculty = (limit = 100, offset = 0) =>
  useQuery<FacultyRecord[]>({
    queryKey: ['admin', 'faculty', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/faculties', {
        params: { limit, offset },
      });
      return assertArray<FacultyRecord>(data, 'src/hooks/useApi.ts');
    },
    staleTime: 120_000,
  });

export const useSessions = (
  limit = 50,
  offset = 0,
  filters?: { section_id?: string; date_from?: string; date_to?: string },
) =>
  useQuery<SessionRecord[]>({
    queryKey: ['admin', 'sessions', limit, offset, filters],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/sessions', {
        params: { limit, offset, ...(filters ?? {}) },
      });
      const rows = data?.sessions ?? data;
      return Array.isArray(rows) ? rows : [];
    },
    refetchInterval: 30_000,
  });

export const useActiveSessions = () =>
  useQuery<SessionRecord[]>({
    queryKey: ['admin', 'sessions', 'active'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/sessions/active');
      return assertArray<SessionRecord>(data, '/api/v2/admin/sessions/active');
    },
    refetchInterval: 15_000,
  });

export const useSessionDetail = (sessionId: string | undefined) =>
  useQuery<SessionDetailResponse>({
    queryKey: ['admin', 'session', sessionId],
    queryFn: async () => {
      if (!sessionId) throw new Error('Session ID is required');
      const { data } = await apiClient.get(`/api/v2/admin/sessions/${sessionId}`);
      return data;
    },
    enabled: !!sessionId,
    staleTime: 30_000,
  });

export interface AttendanceUpdatePayload {
  student_id: string;
  status: 'present' | 'absent';
}

export const useUpdateSessionAttendance = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ sessionId, attendance }: { sessionId: string; attendance: AttendanceUpdatePayload[] }) => {
      const { data } = await apiClient.put(`/api/v2/admin/sessions/${sessionId}/attendance`, { attendance });
      return data;
    },
    onSuccess: (_data, { sessionId }) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'session', sessionId], exact: false });
      queryClient.invalidateQueries({ queryKey: ['admin', 'sessions'], exact: false });
      queryClient.invalidateQueries({ queryKey: ['admin', 'section-sessions'], exact: false });
      queryClient.invalidateQueries({ queryKey: ['admin', 'section'], exact: false });
      queryClient.invalidateQueries({ queryKey: ['admin', 'sections'], exact: false });
      queryClient.invalidateQueries({ queryKey: ['admin', 'attendance'], exact: false });
      queryClient.invalidateQueries({ queryKey: ['admin', 'all-sessions-attendance'], exact: false });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'], exact: false });
      // FACULTY-003: the faculty dashboard consumes these caches too.
      queryClient.invalidateQueries({ queryKey: ['faculty'], exact: false });
      queryClient.invalidateQueries({ queryKey: ['student'], exact: false });
    },
  });
};

export const useSectionSessions = (sectionId: string | undefined, dateFrom?: string, dateTo?: string) =>
  useQuery<SessionRecord[]>({
    queryKey: ['admin', 'section-sessions', sectionId, dateFrom, dateTo],
    queryFn: async () => {
      if (!sectionId) throw new Error('Section ID is required');
      const params: Record<string, string | number> = { section_id: sectionId, limit: 1000 };
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;
      const { data } = await apiClient.get('/api/v2/admin/sessions', { params });
      const rows = data?.sessions ?? data;
      return Array.isArray(rows) ? rows : [];
    },
    enabled: !!sectionId,
    staleTime: 30_000,
  });

export const useDashboardStats = (enabled = true) =>
  useQuery<DashboardStats>({
    enabled,
    queryKey: ['admin', 'dashboard', 'stats'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/dashboard/stats');
      return assertShape<DashboardStats>(
        data,
        ['total_students', 'avg_attendance', 'active_sessions'],
        '/api/v2/admin/dashboard/stats',
      );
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
      return assertArray<AttendanceTrend>(data, 'src/hooks/useApi.ts');
    },
    staleTime: 60_000,
  });

export const useDayView = (date: string | null) =>
  useQuery<DayViewResponse>({
    queryKey: ['admin', 'dashboard', 'day-view', date],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/dashboard/day-view', {
        params: { date },
      });
      return assertShape<DayViewResponse>(
        data,
        ['date', 'sections', 'sessions', 'counts'],
        '/api/v2/admin/dashboard/day-view',
      );
    },
    enabled: !!date,
    staleTime: 30_000,
  });

export const useTimetableSlots = () =>
  useQuery<TimetableSlot[]>({
    queryKey: ['admin', 'timetable-slots'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/timetable-slots');
      return assertArray<TimetableSlot>(data, 'src/hooks/useApi.ts');
    },
    staleTime: 300_000,
  });

export const useSecurityEvents = (limit = 50) =>
  useQuery<SecurityEvent[]>({
    queryKey: ['admin', 'security-events', limit],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/principal/security/events', {
        params: { limit },
      });
      return assertArray<SecurityEvent>(data, 'src/hooks/useApi.ts');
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

export interface SubjectOfferingPayload {
  program_id?: string | null;
  class_level?: string | null;
  term_id?: string | null;
}

export interface SubjectOffering {
  id: number;
  program_id: string | null;
  class_level: string | null;
  term_id: string | null;
  is_active: boolean;
}

export interface CreateSubjectPayload {
  code: string;
  name: string;
  department_id?: string | null;
  credits?: number | null;
  short_name?: string | null;
  regulation_code?: string | null;
  offerings?: SubjectOfferingPayload[];
}

export const useAddSubjectOffering = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ code, offering }: { code: string; offering: SubjectOfferingPayload }) => {
      const { data } = await apiClient.post(`/api/v2/admin/subjects/${code}/offerings`, offering);
      return data as Record<string, unknown>;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'subjects'] }),
  });
};

export const useRemoveSubjectOffering = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ code, id }: { code: string; id: number }) => {
      await apiClient.delete(`/api/v2/admin/subjects/${code}/offerings/${id}`);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'subjects'] }),
  });
};

export const useCreateSubject = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateSubjectPayload) => {
      const { data } = await apiClient.post('/api/v2/admin/subjects', payload);
      return data as Record<string, unknown>;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin', 'subjects'] });
      await qc.refetchQueries({ queryKey: ['admin', 'subjects'] });
    },
  });
};

export interface InstitutionSettingsSnapshot {
  values: Record<string, unknown>;
  locked_keys: string[];
}

export const useInstitutionSettings = () =>
  useQuery<InstitutionSettingsSnapshot>({
    queryKey: ['institution', 'settings'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/institution/settings');
      const body = data as { values?: Record<string, unknown>; locked_keys?: string[] };
      return { values: body?.values ?? {}, locked_keys: body?.locked_keys ?? [] };
    },
    staleTime: 30_000,
  });

export const useUpdateInstitutionSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (values: Record<string, unknown>) => {
      const { data } = await apiClient.put('/api/v1/institution/settings', { values });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['institution', 'settings'] });
      queryClient.invalidateQueries({ queryKey: ['me', 'context'] });
    },
  });
};

export interface SetupFlowStep {
  key: string
  label: string
  detail: string
  href: string
  control: 'settings' | 'link'
  done: boolean
  count: number | null
  locked: boolean
  source: string
}

export const useSetupFlow = () =>
  useQuery<{
    institution_type: string
    steps: SetupFlowStep[]
    completed: number
    total: number
    ready: boolean
  }>({
    queryKey: ['institution', 'setup-flow'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/institution/setup-flow')
      return data as {
        institution_type: string
        steps: SetupFlowStep[]
        completed: number
        total: number
        ready: boolean
      }
    },
    staleTime: 30_000,
  })

export const useUpdateInstitutionIdentity = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      institution_type: string
      institution_subtype?: string | null
      institution_bands?: string[]
      progression_rule?: string
    }) => {
      const { data } = await apiClient.put('/api/v1/institution/identity', body)
      return data as Record<string, unknown>
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['institution', 'settings'] })
      await qc.invalidateQueries({ queryKey: ['institution', 'onboarding-summary'] })
      await qc.invalidateQueries({ queryKey: ['institution', 'setup-flow'] })
      await qc.invalidateQueries({ queryKey: ['admin', 'settings'] })
      await qc.invalidateQueries({ queryKey: ['me', 'context'] })
    },
  })
}

export const useOnboardingSummary = () =>
  useQuery<Record<string, unknown>>({
    queryKey: ['institution', 'onboarding-summary'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/institution/onboarding-summary')
      return data as Record<string, unknown>
    },
    staleTime: 5 * 60_000,
  })

export interface InstitutionProfile {
  id: string
  name: string
  legal_name: string
  display_name: string
  code: string | null
  slug: string
  status: string
  institution_type: string
  affiliation_board: string | null
  affiliation_code: string | null
  motto: string | null
  managing_trust_name: string | null
  established_year: number | null
  website_url: string | null
  district: string | null
  admissions_phone: string | null
  whatsapp_number: string | null
  official_codes: Record<string, string>
  branding?: {
    logo_url: string | null
    banner_url: string | null
    watermark_url: string | null
    primary_color: string | null
    suggested_primary_color?: string | null
    watermark_mode: 'auto' | 'custom' | 'text' | 'off'
    watermark_opacity: number
    watermark_placement: 'center' | 'tiled'
    watermark_apply_to: Record<string, boolean>
    signature_present?: boolean
    seal_present?: boolean
  }
  legal_locked: boolean
  contact_email: string | null
  contact_phone: string | null
  address_line1: string | null
  address_line2: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string
  timezone: string
  logo_storage_path?: string
  logo_url: string | null
}

export const useInstitutionProfile = () =>
  useQuery<InstitutionProfile>({
    queryKey: ['institution', 'profile'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/institution/profile')
      return data as InstitutionProfile
    },
    staleTime: 60_000,
  })

const invalidateProfile = (qc: ReturnType<typeof useQueryClient>) => {
  void qc.invalidateQueries({ queryKey: ['institution', 'profile'] })
  void qc.invalidateQueries({ queryKey: ['me', 'context'] })
}

export const useUpdateInstitutionProfile = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: Partial<InstitutionProfile>) => {
      const { data } = await apiClient.put('/api/v1/institution/profile', body)
      return data as InstitutionProfile
    },
    onSuccess: () => invalidateProfile(qc),
  })
}

export const useUploadInstitutionLogo = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData()
      form.append('file', file)
      const { data } = await apiClient.post('/api/v1/institution/profile/logo', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return data as InstitutionProfile
    },
    onSuccess: () => invalidateProfile(qc),
  })
}

export const useRemoveInstitutionLogo = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.delete('/api/v1/institution/profile/logo')
      return data as InstitutionProfile
    },
    onSuccess: () => invalidateProfile(qc),
  })
}

export const useUploadInstitutionBanner = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData()
      form.append('file', file)
      const { data } = await apiClient.post('/api/v1/institution/profile/banner', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return data as InstitutionProfile
    },
    onSuccess: () => invalidateProfile(qc),
  })
}

export const useRemoveInstitutionBanner = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.delete('/api/v1/institution/profile/banner')
      return data as InstitutionProfile
    },
    onSuccess: () => invalidateProfile(qc),
  })
}

export const useUploadInstitutionWatermark = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData()
      form.append('file', file)
      const { data } = await apiClient.post('/api/v1/institution/profile/watermark', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return data as InstitutionProfile
    },
    onSuccess: () => invalidateProfile(qc),
  })
}

export const useRemoveInstitutionWatermark = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.delete('/api/v1/institution/profile/watermark')
      return data as InstitutionProfile
    },
    onSuccess: () => invalidateProfile(qc),
  })
}

export interface SettingsScope {
  scope_type?: string;
  scope_id?: string | null;
}

export const useSettings = (scope?: SettingsScope) =>
  useQuery<Record<string, unknown>>({
    queryKey: ['admin', 'settings', scope?.scope_type ?? 'institution', scope?.scope_id ?? 'all'],
    queryFn: async () => {
      // The authoritative typed-settings endpoint (the old v2 stub
      // returned {} and wrote nothing). Response is { values, locked_keys };
      // callers consume the flat values record.
      const { data } = await apiClient.get('/api/v1/institution/settings', {
        params: scope?.scope_type && scope.scope_type !== 'institution'
          ? { scope_type: scope.scope_type, scope_id: scope.scope_id }
          : undefined,
      });
      const values = (data as { values?: Record<string, unknown> })?.values;
      return values ?? data;
    },
    staleTime: 60_000,
  });

type SettingsMutation = Record<string, unknown> | (SettingsScope & { values: Record<string, unknown> });

export const useUpdateSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: SettingsMutation) => {
      const scoped = 'values' in input
      const payload = scoped
        ? input as SettingsScope & { values: Record<string, unknown> }
        : { values: input as Record<string, unknown> }
      const { data } = await apiClient.put('/api/v1/institution/settings', {
        values: payload.values,
        ...(payload.scope_type && payload.scope_type !== 'institution'
          ? { scope_type: payload.scope_type, scope_id: payload.scope_id }
          : {}),
      });
      const values = (data as { values?: Record<string, unknown> })?.values;
      return values ?? data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      queryClient.invalidateQueries({ queryKey: ['institution', 'settings'] });
      queryClient.invalidateQueries({ queryKey: ['institution', 'setup-flow'] });
    },
  });
};

/* ───── Holidays ───── */

export interface HolidayRecord {
  id: number;
  date: string;
  end_date?: string | null;
  name: string;
  category_code: 'holiday' | 'working' | 'exam' | 'academic_plan' | 'event';
  kind?: string; // legacy alias
  reason_code?: string | null;
  notes?: string | null;
  follows_day?: number | null;
  scope_type?: string;
  scope_id?: string | null;
  is_half_day?: boolean;
  half_day_part?: string | null;
  half_day_boundary_time?: string | null;
  payload?: Record<string, unknown>;
  status?: string;
  version_no?: number;
  source_module?: string;
  declared_by?: string | null;
  declared_at?: string | null;
}

export interface HolidayPayload {
  date: string;
  end_date?: string | null;
  name: string;
  category_code: string;
  kind?: string;
  payload?: Record<string, unknown>;
  reason_code?: string | null;
  notes?: string | null;
  follows_day?: number | null;
  scope_type: string;
  scope_id?: string | null;
  is_half_day: boolean;
  half_day_part?: string | null;
  half_day_boundary_time?: string | null;
}

export interface CalendarSource {
  id: string;
  code: string;
  label: string;
  color: string;
  module: string;
  authority_roles: string[];
  visible_by_default: boolean;
  is_active: boolean;
}

export const useCalendarSources = () =>
  useQuery<CalendarSource[]>({
    queryKey: ['admin', 'calendar', 'sources'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/calendar/sources');
      return data as CalendarSource[];
    },
    staleTime: 60_000,
  });

export const useUpdateCalendarSource = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ code, payload }: { code: string; payload: Partial<CalendarSource> }) => {
      const { data } = await apiClient.put(`/api/v2/admin/calendar/sources/${code}`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'calendar'] });
    },
  });
};

export interface AgendaItem {
  id: number;
  origin: 'declaration' | 'day_task' | 'exam_session';
  source_code: string;
  source_label: string;
  color: string;
  title: string;
  start_time?: string | null;
  end_time?: string | null;
  status: string;
  payload?: Record<string, unknown>;
}

export interface DayProfile {
  date: string;
  teaching_state: string;
  is_teaching_day: boolean;
  weekday: number;
  timetable_date: string;
  teaching_window_start?: number | null;
  teaching_window_end?: number | null;
  working_days: number[];
  grid_id?: string | null;
  follows_weekday?: number | null;
  sources?: CalendarSource[];
  agenda?: AgendaItem[];
  declarations: Array<{
    id: number;
    category_code: string;
    name: string;
    impact: string;
    reason_code?: string | null;
    scope_type: string;
    scope_id?: string | null;
    payload?: Record<string, unknown>;
    version_no?: number;
  }>;
}

export const useDayProfile = (day?: string | null) =>
  useQuery<DayProfile>({
    queryKey: ['admin', 'calendar', 'day', day],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/holidays/day', { params: { day } });
      return data as DayProfile;
    },
    enabled: Boolean(day),
    staleTime: 10_000,
  });

/* ─── Timetable versions (draft → validate → publish → retire) ─── */

export interface TimetableVersion {
  id: string
  section_id: string
  term_id: string | null
  grid_id: string | null
  status: 'draft' | 'published' | 'retired'
  version_no: number
  effective_from: string | null
  notes: string | null
  published_at: string | null
  entries: Array<Record<string, unknown>>
}

const TT_VERSIONS = '/api/v2/admin/timetable-versions';

export const useTimetableVersions = (sectionId?: string) =>
  useQuery<TimetableVersion[]>({
    queryKey: ['admin', 'timetable-versions', sectionId ?? 'none'],
    enabled: Boolean(sectionId),
    queryFn: async () => {
      const { data } = await apiClient.get(TT_VERSIONS, { params: { section_id: sectionId } });
      return assertArray<TimetableVersion>(data, TT_VERSIONS);
    },
  });

const invalidateTimetableVersions = (qc: ReturnType<typeof useQueryClient>) =>
  qc.invalidateQueries({ queryKey: ['admin', 'timetable-versions'] });

export const useCreateTimetableVersion = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { section_id: string; term_id?: string | null; notes?: string }) => {
      const { data } = await apiClient.post(TT_VERSIONS, body);
      return data as { id: string };
    },
    onSuccess: () => invalidateTimetableVersions(qc),
  });
};

export const useSyncTimetableVersion = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.post(`${TT_VERSIONS}/${id}/sync-from-slots`);
      return data as { synced: number; section_id: string };
    },
    onSuccess: () => invalidateTimetableVersions(qc),
  });
};

export const useValidateTimetableVersion = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.post(`${TT_VERSIONS}/${id}/validate`);
      return data as { valid: boolean; conflicts: Array<Record<string, unknown>> };
    },
    onSuccess: () => invalidateTimetableVersions(qc),
  });
};

export const usePublishTimetableVersion = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.post(`${TT_VERSIONS}/${id}/publish`, {});
      return data;
    },
    onSuccess: () => invalidateTimetableVersions(qc),
  });
};

export const useRetireTimetableVersion = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.post(`${TT_VERSIONS}/${id}/retire`);
      return data;
    },
    onSuccess: () => invalidateTimetableVersions(qc),
  });
};

export interface CalendarExamSession {
  id: number;
  exam_name: string;
  series?: string | null;
  session_label?: string | null;
  syllabus?: string | null;
  course_code?: string | null;
  section_id?: string | null;
  exam_date: string;
  start_time: string;
  end_time: string;
  seating_start_time?: string | null;
  seating_end_time?: string | null;
  room_id?: string | null;
  declaration_id?: number | null;
  status: string;
  version_no: number;
}

export interface CalendarExamSessionPayload {
  exam_name: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  series?: string | null;
  session_label?: string | null;
  syllabus?: string | null;
  course_code?: string | null;
  section_id?: string | null;
  seating_start_time?: string | null;
  seating_end_time?: string | null;
  room_id?: string | null;
  declaration_id?: number | null;
  status?: string;
}

export const useExamSessions = (day?: string | null) =>
  useQuery<CalendarExamSession[]>({
    queryKey: ['admin', 'calendar', 'exam-sessions', day],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/calendar/exam-sessions', { params: { day } });
      return data as CalendarExamSession[];
    },
    enabled: Boolean(day),
    staleTime: 10_000,
  });

const invalidateExamSessions = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: ['admin', 'calendar', 'exam-sessions'] });
  queryClient.invalidateQueries({ queryKey: ['admin', 'calendar', 'day'] });
};

export const useCreateExamSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CalendarExamSessionPayload) => {
      const { data } = await apiClient.post('/api/v2/admin/calendar/exam-sessions', payload);
      return data;
    },
    onSuccess: () => invalidateExamSessions(queryClient),
  });
};

export const useUpdateExamSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: CalendarExamSessionPayload }) => {
      const { data } = await apiClient.put(`/api/v2/admin/calendar/exam-sessions/${id}`, payload);
      return data;
    },
    onSuccess: () => invalidateExamSessions(queryClient),
  });
};

export const useDeleteExamSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await apiClient.delete(`/api/v2/admin/calendar/exam-sessions/${id}`);
      return data;
    },
    onSuccess: () => invalidateExamSessions(queryClient),
  });
};

export interface CalendarExamSeries {
  id: number;
  institution_id: string;
  term_id: string;
  regulation_id: string | null;
  program_id: string | null;
  code: string;
  name: string;
  exam_kind: string;
  eligible_batches: number[];
  session_windows: string[];
  starts_on: string;
  ends_on: string;
  fee_start_on: string | null;
  fee_end_on: string | null;
  fee_late_slabs: Array<Record<string, unknown>>;
  hall_ticket_rule: Record<string, unknown>;
  result_release_at: string | null;
  result_release_note: string | null;
  status: string;
  version_no: number;
  source_notice_ref: string | null;
}

export interface CalendarExamSeriesPayload {
  code: string;
  name: string;
  term_id: string;
  starts_on: string;
  ends_on: string;
  exam_kind: string;
  regulation_id?: string | null;
  program_id?: string | null;
  eligible_batches?: number[];
  session_windows?: string[];
  fee_start_on?: string | null;
  fee_end_on?: string | null;
  fee_late_slabs?: Array<Record<string, unknown>>;
  hall_ticket_rule?: Record<string, unknown>;
  result_release_at?: string | null;
  result_release_note?: string | null;
  status?: string;
  source_notice_ref?: string | null;
}

export const useExamSeries = (termId?: string | null) =>
  useQuery<CalendarExamSeries[]>({
    queryKey: ['admin', 'calendar', 'exam-series', termId],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/calendar/exam-series', {
        params: termId ? { term_id: termId } : {},
      })
      return data as CalendarExamSeries[]
    },
    staleTime: 10_000,
  })

const invalidateExamSeries = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: ['admin', 'calendar', 'exam-series'] })
}

export const useCreateExamSeries = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: CalendarExamSeriesPayload) => {
      const { data } = await apiClient.post('/api/v2/admin/calendar/exam-series', payload)
      return data
    },
    onSuccess: () => invalidateExamSeries(queryClient),
  })
}

export const useUpdateExamSeries = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: CalendarExamSeriesPayload }) => {
      const { data } = await apiClient.put(`/api/v2/admin/calendar/exam-series/${id}`, payload)
      return data
    },
    onSuccess: () => invalidateExamSeries(queryClient),
  })
}

export interface AuthorityDocument {
  id: number;
  institution_id: string;
  document_type: string;
  title: string;
  source_channel: string;
  source_ref: string | null;
  file_hash: string | null;
  file_path: string | null;
  declared_on: string;
  published_on: string | null;
  effective_from: string | null;
  effective_to: string | null;
  status: string;
  version_no: number;
  supersedes_id: number | null;
  payload: Record<string, unknown>;
  notes: string | null;
}

export interface AuthorityDocumentPayload {
  document_type: string;
  title: string;
  declared_on: string;
  source_channel: string;
  source_ref?: string | null;
  file_hash?: string | null;
  file_path?: string | null;
  effective_from?: string | null;
  effective_to?: string | null;
  payload?: Record<string, unknown>;
  notes?: string | null;
  supersedes_id?: number | null;
}

export const useAuthorityDocuments = (documentType?: string | null) =>
  useQuery<AuthorityDocument[]>({
    queryKey: ['admin', 'calendar', 'authority-documents', documentType],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/calendar/authority-documents', {
        params: documentType ? { document_type: documentType } : {},
      })
      return data as AuthorityDocument[]
    },
    staleTime: 10_000,
  })

const invalidateAuthorityDocuments = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: ['admin', 'calendar', 'authority-documents'] })
}

export const useCreateAuthorityDocument = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: AuthorityDocumentPayload) => {
      const { data } = await apiClient.post('/api/v2/admin/calendar/authority-documents', payload)
      return data
    },
    onSuccess: () => invalidateAuthorityDocuments(queryClient),
  })
}

export const useAuthorityDocumentAction = (action: 'validate' | 'publish' | 'reject') => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason?: string }) => {
      const { data } = await apiClient.post(
        `/api/v2/admin/calendar/authority-documents/${id}/${action}`,
        action === 'reject' ? { reason } : {},
      )
      return data
    },
    onSuccess: () => invalidateAuthorityDocuments(queryClient),
  })
}

export interface CalendarAction {
  id: number;
  name: string;
  action_type: string;
  module_code: string;
  trigger_type: 'time' | 'calendar_event' | 'threshold';
  trigger_date?: string | null;
  trigger_time?: string | null;
  source_code?: string | null;
  scope_type: string;
  scope_id?: string | null;
  conditions: Record<string, unknown>;
  payload: Record<string, unknown>;
  enabled: boolean;
  status: string;
  version_no: number;
  last_dispatched_on?: string | null;
  dispatch_count: number;
}

export interface ActionRegistryItem {
  code: string;
  label: string;
  module: string;
  description: string;
  authority_roles: string[];
}

export interface CalendarActionPayload {
  name: string;
  action_type: string;
  module_code: string;
  trigger_type: string;
  trigger_date?: string | null;
  trigger_time?: string | null;
  source_code?: string | null;
  scope_type?: string;
  scope_id?: string | null;
  conditions?: Record<string, unknown>;
  payload?: Record<string, unknown>;
  enabled?: boolean;
  status?: string;
}

export const useCalendarActions = () =>
  useQuery<CalendarAction[]>({
    queryKey: ['admin', 'calendar', 'actions'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/calendar/actions');
      return data as CalendarAction[];
    },
    staleTime: 30_000,
  });

export const useActionRegistry = () =>
  useQuery<ActionRegistryItem[]>({
    queryKey: ['admin', 'calendar', 'actions', 'registry'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/calendar/actions/registry');
      return data as ActionRegistryItem[];
    },
    staleTime: 300_000,
  });

export const useDueCalendarActions = (day?: string | null, atTime?: string | null) =>
  useQuery<CalendarAction[]>({
    queryKey: ['admin', 'calendar', 'actions', 'due', day, atTime],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/calendar/actions/due', {
        params: { day, at_time: atTime },
      });
      return data as CalendarAction[];
    },
    enabled: Boolean(day && atTime),
    staleTime: 5_000,
  });

const invalidateCalendarActions = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: ['admin', 'calendar', 'actions'] });
};

export const useCreateCalendarAction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CalendarActionPayload) => {
      const { data } = await apiClient.post('/api/v2/admin/calendar/actions', payload);
      return data;
    },
    onSuccess: () => invalidateCalendarActions(queryClient),
  });
};

export const useUpdateCalendarAction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: CalendarActionPayload }) => {
      const { data } = await apiClient.put(`/api/v2/admin/calendar/actions/${id}`, payload);
      return data;
    },
    onSuccess: () => invalidateCalendarActions(queryClient),
  });
};

export const useDeleteCalendarAction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await apiClient.delete(`/api/v2/admin/calendar/actions/${id}`);
      return data;
    },
    onSuccess: () => invalidateCalendarActions(queryClient),
  });
};

export interface CalendarTask {
  id: number;
  target_date: string;
  title: string;
  notes?: string | null;
  task_type: 'task' | 'event' | 'reminder' | 'follow_up';
  status: 'planned' | 'in_progress' | 'done' | 'cancelled';
  start_time?: string | null;
  end_time?: string | null;
  assignee_id?: string | null;
  created_by?: string | null;
}

export interface CalendarTaskPayload {
  target_date: string;
  title: string;
  task_type: string;
  status: string;
  start_time?: string | null;
  end_time?: string | null;
  notes?: string | null;
  assignee_id?: string | null;
}

export const useCalendarTasks = (day?: string | null) =>
  useQuery<CalendarTask[]>({
    queryKey: ['admin', 'calendar', 'day-tasks', day],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/calendar/day-tasks', { params: { day } });
      return data as CalendarTask[];
    },
    enabled: Boolean(day),
    staleTime: 10_000,
  });

const invalidateDayTasks = (queryClient: ReturnType<typeof useQueryClient>) => {
  queryClient.invalidateQueries({ queryKey: ['admin', 'calendar', 'day-tasks'] });
  queryClient.invalidateQueries({ queryKey: ['admin', 'calendar', 'day'] });
};

export const useCalendarTaskMarkers = (year: number, month: number) =>
  useQuery<Record<string, number>>({
    queryKey: ['admin', 'calendar', 'day-tasks', 'markers', year, month],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/calendar/day-tasks/markers', {
        params: { year, month },
      });
      return data as Record<string, number>;
    },
    staleTime: 10_000,
  });

export const useCreateCalendarTask = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CalendarTaskPayload) => {
      const { data } = await apiClient.post('/api/v2/admin/calendar/day-tasks', payload);
      return data;
    },
    onSuccess: () => invalidateDayTasks(queryClient),
  });
};

export const useUpdateCalendarTask = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: CalendarTaskPayload }) => {
      const { data } = await apiClient.put(`/api/v2/admin/calendar/day-tasks/${id}`, payload);
      return data;
    },
    onSuccess: () => invalidateDayTasks(queryClient),
  });
};

export const useSetCalendarTaskStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const { data } = await apiClient.patch(`/api/v2/admin/calendar/day-tasks/${id}/status`, { status });
      return data;
    },
    onSuccess: () => invalidateDayTasks(queryClient),
  });
};

export const useDeleteCalendarTask = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await apiClient.delete(`/api/v2/admin/calendar/day-tasks/${id}`);
      return data;
    },
    onSuccess: () => invalidateDayTasks(queryClient),
  });
};

export const useHolidays = (year?: number) =>
  useQuery<HolidayRecord[]>({
    queryKey: ['admin', 'holidays', year],
    queryFn: async () => {
      const params = year ? { year } : {};
      const { data } = await apiClient.get('/api/v2/admin/holidays', { params });
      return assertArray<HolidayRecord>(data, 'src/hooks/useApi.ts');
    },
    staleTime: 60_000,
  });

export const useCreateHoliday = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: HolidayPayload) => {
      const { data } = await apiClient.post('/api/v2/admin/holidays', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'holidays'] });
    },
  });
};

export const useUpdateHoliday = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: HolidayPayload }) => {
      const { data } = await apiClient.put(`/api/v2/admin/holidays/${id}`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'holidays'] });
    },
  });
};

export const useCreateHolidaysBulk = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { holidays: { date: string; name: string }[] }) => {
      const { data } = await apiClient.post('/api/v2/admin/holidays/bulk', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'holidays'] });
    },
  });
};

export const useDeleteHoliday = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await apiClient.delete(`/api/v2/admin/holidays/${id}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'holidays'] });
    },
  });
};

export const useRooms = () =>
  useQuery<RoomRecord[]>({
    queryKey: ['admin', 'rooms'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/rooms');
      return assertArray<RoomRecord>(data, 'src/hooks/useApi.ts');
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
  last_update_version: string | null;
  last_update_status: string | null;
  last_updated_at: string | null;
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
  live?: boolean;
  /* Host security posture (contract v1) */
  security_risk_level?: string | null;
  av_product?: string | null;
  av_enabled?: boolean | null;
  av_up_to_date?: boolean | null;
  secure_boot?: boolean | null;
  firewall_enabled?: boolean | null;
  security_checked_at?: string | null;
}

export interface BoardSecurityEventRecord {
  id: string;
  board_id: string;
  event_id: string;
  event_type: string;
  risk_level: string;
  evidence: Record<string, unknown>;
  source: string;
  location: string | null;
  usb_drive_label: string | null;
  detected_at: string;
  received_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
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
      return assertArray<SmartBoardRecord>(data, 'src/hooks/useApi.ts');
    },
    staleTime: 60_000,
  });

export const useBoardSecurityEvents = (boardId?: string, source?: 'usb' | 'host') =>
  useQuery<BoardSecurityEventRecord[]>({
    queryKey: ['admin', 'board-security-events', boardId ?? 'all', source ?? 'all'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/admin/security/board-events', {
        params: {
          ...(boardId ? { board_id: boardId } : {}),
          ...(source ? { source } : {}),
        },
      });
      return assertArray<BoardSecurityEventRecord>(data, 'src/hooks/useApi.ts');
    },
    enabled: Boolean(boardId),
    refetchInterval: 30_000,
    staleTime: 15_000,
  });

export const useResolveBoardSecurityEvent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (eventId: string) => {
      const { data } = await apiClient.patch(
        `/api/v1/admin/security/board-events/${encodeURIComponent(eventId)}/resolve`,
      );
      return data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'board-security-events'] });
    },
  });
};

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

export interface BoardCommandRequest {
  command: 'shutdown' | 'restart' | 'cancel_shutdown';
  delay_seconds?: number;
  reason?: string;
}

export interface BoardCommandResponse {
  status: string;
  command_id: string;
  board_id: string;
  command: string;
  delay_seconds: number;
  ws_delivered: boolean;
}

export const useSendBoardCommand = () => {
  return useMutation({
    mutationFn: async ({ boardId, ...payload }: BoardCommandRequest & { boardId: string }) => {
      const { data } = await apiClient.post(`/api/v2/admin/smartboards/${boardId}/command`, payload);
      return data as BoardCommandResponse;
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

export interface SmartBoardProvisionRequest {
  room_id: string;
  device_name?: string;
  department: string;
  year: number;
  section: string;
}

export interface SmartBoardProvisionResponse {
  board_id: string;
  email: string;
  temporary_password: string;
  device_name: string | null;
  room_id: string | null;
  room_number: string | null;
  building: string | null;
  section_id: string | null;
  year: number | null;
}

export const useCreateSmartBoard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SmartBoardProvisionRequest) => {
      const { data } = await apiClient.post('/api/v2/admin/smartboards/provision', payload);
      return data as SmartBoardProvisionResponse;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'smartboards'] });
    },
  });
};

export const useCheckRoomSlots = () => {
  return useMutation({
    mutationFn: async ({ roomId, sectionId }: { roomId: string; sectionId: string }) => {
      const { data } = await apiClient.get('/api/v2/admin/timetable-slots');
      const slots = (data as any[]) || [];
      const count = slots.filter(
        (s: any) => s.room_id === roomId && s.section_id === sectionId,
      ).length;
      return { count, sectionId, roomId };
    },
  });
};

export interface OccupiedSection {
  section_id: string;
  board_id: string;
  device_name: string;
}

export const useRoomSections = (roomId: string | null) => {
  return useQuery<OccupiedSection[]>({
    queryKey: ['admin', 'room-sections', roomId],
    queryFn: async () => {
      if (!roomId) return [];
      const { data } = await apiClient.get(`/api/v2/admin/smartboards/room-sections/${roomId}`);
      return data?.occupied_sections || [];
    },
    enabled: !!roomId,
  });
};

/* ───── SmartBoard Lifecycle: Delete / Reset / Toggle ───── */

export const useDeleteSmartBoard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ boardId, hard = false }: { boardId: string; hard?: boolean }) => {
      const { data } = await apiClient.delete(`/api/v2/admin/smartboards/${boardId}`, {
        params: { hard },
      });
      return data as { status: string; board_id: string };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'smartboards'] });
    },
  });
};

export const useResetSmartBoard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (boardId: string) => {
      const { data } = await apiClient.post(`/api/v2/admin/smartboards/${boardId}/reset-password`);
      return data as {
        board_id: string;
        email: string;
        new_temporary_password: string;
        device_name: string | null;
        room_id: string | null;
        firebase_warning?: string;
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'smartboards'] });
    },
  });
};

export const useToggleSmartBoardStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ boardId, is_active }: { boardId: string; is_active: boolean }) => {
      const { data } = await apiClient.patch(`/api/v2/admin/smartboards/${boardId}/status`, {
        is_active,
      });
      return data as { success: boolean; board: SmartBoardRecord };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'smartboards'] });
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

/* ───── Rooms ───── */

export const useCreateRoom = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      room_number: string;
      building: string;
      floor?: string;
      department_id?: string;
      campus_id?: string;
      latitude?: number;
      longitude?: number;
      geofence_radius?: number;
    }) => {
      const { data } = await apiClient.post('/api/v2/admin/rooms', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'rooms'] });
    },
  });
};

export const useUpdateRoom = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<RoomRecord> & { id: string }) => {
      const { data } = await apiClient.put(`/api/v2/admin/rooms/${id}`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'rooms'] });
    },
  });
};

export const useDeleteRoom = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete(`/api/v2/admin/rooms/${id}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'rooms'] });
    },
  });
};

/* ───── Sections ───── */

export interface SectionRecord {
  id: string;
  name: string;
  class_level?: string | null;
  program_id?: string;
  term_id?: string;
  batch_id?: number;
  academic_year: string;
  semester: string;
  capacity?: number | null;
  color?: string | null;
  student_count: number;
  roster_count?: number;
  created_at?: string;
  updated_at?: string;
}

export const useSections = () =>
  useQuery<SectionRecord[]>({
    queryKey: ['admin', 'sections'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/sections');
      return assertArray<SectionRecord>(data, 'src/hooks/useApi.ts');
    },
    staleTime: 300_000,
  });

export interface SectionDetailStudent {
  student_id: string;
  name: string;
  roll_number: string | null;
  course_count: number;
}

export interface SectionDetailSubject {
  course_code: string;
  course_name: string;
  enrolled_count: number;
}

export interface SectionDetailSlot {
  id: number;
  course_code: string;
  faculty_id: string;
  room_id: string | null;
  day_of_week: string;
  start_time: string | null;
  end_time: string | null;
  slot_type: string;
}

export interface SectionDetailFaculty {
  faculty_id: string;
  name: string;
}

export interface SectionDetailResponse {
  id: string;
  name: string;
  program_id: string | null;
  academic_year: string;
  semester: string;
  student_count: number;
  created_at: string | null;
  updated_at: string | null;
  students: SectionDetailStudent[];
  subjects: SectionDetailSubject[];
  timetable_slots: SectionDetailSlot[];
  faculty: SectionDetailFaculty[];
}

export const useSectionDetail = (sectionId: string | undefined) =>
  useQuery<SectionDetailResponse>({
    queryKey: ['admin', 'section', sectionId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/api/v2/admin/sections/${sectionId}`);
      return data;
    },
    enabled: !!sectionId,
    staleTime: 60_000,
  });

export const useCreateSection = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { name: string; class_level?: string; program_id?: string; term_id?: string; batch_id?: number; academic_year: string; semester: string; capacity?: number; color?: string }) => {
      const { data } = await apiClient.post('/api/v2/admin/sections', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'sections'] });
    },
  });
};

export const useUpdateSection = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<SectionRecord> & { id: string }) => {
      const { data } = await apiClient.put(`/api/v2/admin/sections/${id}`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'sections'] });
    },
  });
};

export const useDeleteSection = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete(`/api/v2/admin/sections/${id}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'sections'] });
    },
  });
};

/* ───── Board Reassignment ───── */

export const useReassignBoard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ boardId, roomId }: { boardId: string; roomId: string }) => {
      const { data } = await apiClient.put(`/api/v2/admin/smartboards/${boardId}/room`, { room_id: roomId });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'smartboards'] });
    },
  });
};

/* ───── Enrollments ───── */

export interface EnrollmentRecord {
  id: number;
  student_id: string;
  student_name?: string;
  course_code: string;
  course_name?: string;
  section_id: string;
  academic_year: string;
  semester: string;
  status: string;
  enrolled_at?: string;
}

export const useEnrollments = (params?: { section_id?: string; course_code?: string }) =>
  useQuery<EnrollmentRecord[]>({
    queryKey: ['admin', 'enrollments', params],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/enrollments', { params });
      return assertArray<EnrollmentRecord>(data, 'src/hooks/useApi.ts');
    },
    staleTime: 120_000,
  });

/* ───── Departments CRUD ───── */

export interface DepartmentRecord {
  id: string;
  institution_id: string;
  name: string;
  code: string;
}

export const useDepartments = () =>
  useQuery<DepartmentRecord[]>({
    queryKey: ['admin', 'departments'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/departments');
      return assertArray<DepartmentRecord>(data, 'src/hooks/useApi.ts');
    },
    staleTime: 300_000,
  });

export const useCreateDepartment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { id?: string; name: string; code: string; institution_id?: string }) => {
      const { data } = await apiClient.post('/api/v2/admin/departments', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'departments'] });
    },
  });
};

export const useUpdateDepartment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: string; name?: string; code?: string }) => {
      const { data } = await apiClient.put(`/api/v2/admin/departments/${id}`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'departments'] });
    },
  });
};

export const useDeleteDepartment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete(`/api/v2/admin/departments/${id}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'departments'] });
    },
  });
};

/* ───── Students CRUD ───── */

export const useCreateStudent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<StudentRecord> & { roll_number: string; name: string; email: string }) => {
      const { data } = await apiClient.post('/api/v2/admin/students', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'students'] });
    },
  });
};

export const useUpdateStudent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<StudentRecord> & { id: string }) => {
      const { data } = await apiClient.put(`/api/v2/admin/students/${id}`, payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'students'] });
    },
  });
};

export const useAllotSection = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ studentIds, sectionId }: { studentIds: string[]; sectionId: string }) => {
      const { data } = await apiClient.post('/api/v2/admin/students/allot-section', { student_ids: studentIds, section_id: sectionId });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'students'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'admissions'] });
    },
  });
};

export const useAllotRollNumbers = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (assignments: Array<{ student_id: string; roll_number: string }>) => {
      const { data } = await apiClient.post('/api/v2/admin/students/allot-roll-numbers', { assignments });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'students'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'admissions'] });
    },
  });
};

export const useDeleteStudent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete(`/api/v2/admin/students/${id}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'students'] });
    },
  });
};

export const useResetStudentDevice = () => {
  return useMutation({
    mutationFn: async (studentId: string) => {
      const { data } = await apiClient.post(`/api/v2/admin/students/${studentId}/reset-device`);
      return data;
    },
  });
};

export const useToggleStudentStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, currentStatus }: { userId: string; currentStatus: string }) => {
      const { data } = await apiClient.post(`/api/v2/admin/students/${userId}/toggle-status`, {
        current_status: currentStatus,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'students'] });
    },
  });
};


// ─────────────────────────────────────────────────────────────────────────────
// Syllabus & Regulation Types and Hooks
// ─────────────────────────────────────────────────────────────────────────────

export interface RegulationRecord {
  id: string;
  code: string;
  name: string;
  effective_year: number;
  total_credits: number;
  min_attendance_pct: number;
  condonation_min_pct: number;
  duration_years: number;
  max_years: number;
  grading_scale: Record<string, unknown>;
  min_cgpa: number;
  program?: string;
}

export interface SyllabusUnitRecord {
  id: string;
  unit_number: number;
  title: string;
  topics: string[];
  hours?: number;
}

export interface LabExperimentRecord {
  id: string;
  week_number: number;
  title: string;
  description?: string;
}

export interface SubjectTextbookRecord {
  id: string;
  book_type: string;
  serial_number: number;
  title: string;
  authors?: string;
  publisher?: string;
  edition?: string;
  url?: string;
}

export interface CourseOutcomeRecord {
  id: string;
  co_number: number;
  description: string;
  bloom_level?: string;
}

export interface SubjectSyllabusRecord {
  course_code: string;
  name: string;
  short_name?: string;
  credits: number;
  regulation: {
    id: string;
    code: string;
    name: string;
  };
  metadata?: {
    subject_type: string;
    year: number;
    semester: number;
    semester_number: number;
    lectures_per_week: number;
    tutorials_per_week: number;
    practicals_per_week: number;
    max_marks_internal: number;
    max_marks_external: number;
    is_mandatory_noncredit: boolean;
    is_elective: boolean;
    elective_pool?: string;
    introduction?: string;
    prerequisites?: string;
  };
  units: SyllabusUnitRecord[];
  lab_experiments: LabExperimentRecord[];
  textbooks: SubjectTextbookRecord[];
  course_outcomes: CourseOutcomeRecord[];
}

export interface TopicCompletionRecord {
  id: string;
  syllabus_unit_id: string;
  topic_index: number;
  faculty_id: string;
  completed_at?: string;
  session_id?: string;
  notes?: string;
}

export interface SyllabusProgressRecord {
  section_id: string;
  course_code: string;
  total_topics: number;
  completed_topics: number;
  overall_percentage: number;
  units: {
    unit_id: string;
    unit_number: number;
    title: string;
    total_topics: number;
    completed_topics: number;
    percentage: number;
  }[];
}

export const useRegulations = () =>
  useQuery<RegulationRecord[]>({
    queryKey: ['syllabus', 'regulations'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/syllabus/regulations');
      return assertArray<RegulationRecord>(data, 'src/hooks/useApi.ts');
    },
    staleTime: 300_000,
  });

export const useSubjectSyllabus = (courseCode: string | undefined, regulation = 'R22') =>
  useQuery<SubjectSyllabusRecord>({
    queryKey: ['syllabus', 'subject', courseCode, regulation],
    queryFn: async () => {
      if (!courseCode) throw new Error('Course code is required');
      const { data } = await apiClient.get(`/api/v2/syllabus/subjects/${courseCode}`, {
        params: { regulation },
      });
      return data;
    },
    enabled: !!courseCode,
    staleTime: 120_000,
  });

export const useSemesterSyllabus = (semesterNumber: number, regulation = 'R22') =>
  useQuery<any[]>({
    queryKey: ['syllabus', 'semester', semesterNumber, regulation],
    queryFn: async () => {
      const { data } = await apiClient.get(`/api/v2/syllabus/semester/${semesterNumber}`, {
        params: { regulation },
      });
      return assertArray<any>(data, 'src/hooks/useApi.ts');
    },
    staleTime: 120_000,
  });

export const useTopicCompletions = (courseCode: string | undefined, sectionId: string | undefined) =>
  useQuery<TopicCompletionRecord[]>({
    queryKey: ['syllabus', 'completions', courseCode, sectionId],
    queryFn: async () => {
      if (!courseCode || !sectionId) throw new Error('Course code and section ID are required');
      const { data } = await apiClient.get(`/api/v2/syllabus/subjects/${courseCode}/completion`, {
        params: { section_id: sectionId },
      });
      return assertArray<TopicCompletionRecord>(data, 'src/hooks/useApi.ts');
    },
    enabled: !!courseCode && !!sectionId,
    refetchInterval: 30_000,
  });

export const useSyllabusProgress = (courseCode: string | undefined, sectionId: string | undefined) =>
  useQuery<SyllabusProgressRecord>({
    queryKey: ['syllabus', 'progress', courseCode, sectionId],
    queryFn: async () => {
      if (!courseCode || !sectionId) throw new Error('Course code and section ID are required');
      const { data } = await apiClient.get(`/api/v2/syllabus/subjects/${courseCode}/progress`, {
        params: { section_id: sectionId },
      });
      return data;
    },
    enabled: !!courseCode && !!sectionId,
    refetchInterval: 30_000,
  });

export const useMarkTopicCompletion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      courseCode: string;
      syllabus_unit_id: string;
      topic_index: number;
      faculty_id: string;
      section_id: string;
      is_completed?: boolean;
      session_id?: string;
      notes?: string;
    }) => {
      const { data } = await apiClient.post(`/api/v2/syllabus/subjects/${payload.courseCode}/completion`, {
        syllabus_unit_id: payload.syllabus_unit_id,
        topic_index: payload.topic_index,
        faculty_id: payload.faculty_id,
        section_id: payload.section_id,
        is_completed: payload.is_completed ?? true,
        session_id: payload.session_id,
        notes: payload.notes,
      });
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['syllabus', 'completions', variables.courseCode, variables.section_id] });
      queryClient.invalidateQueries({ queryKey: ['syllabus', 'progress', variables.courseCode, variables.section_id] });
    },
  });
};

// ─── Faculty Allocations ─────────────────────────────────────────────────────

export interface AllocationRecord {
  id: string;
  institution_id: string;
  faculty_id: string;
  faculty_name?: string;
  faculty_email?: string;
  course_code: string;
  course_name?: string;
  section_id: string;
  section_name?: string;
  academic_year: string;
  semester: number;
  regulation_id: string;
  regulation_code?: string;
  is_primary: boolean;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface AllocationsResponse {
  total: number;
  limit: number;
  offset: number;
  items: AllocationRecord[];
}

export const useAllocations = (filters?: Record<string, any>) =>
  useQuery<AllocationsResponse>({
    queryKey: ['admin', 'allocations', filters],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/allocations', { params: filters });
      return data;
    },
    staleTime: 60_000,
  });

export const useCreateAllocation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Omit<AllocationRecord, 'id' | 'faculty_name' | 'faculty_email' | 'course_name' | 'section_name' | 'regulation_code' | 'created_at' | 'updated_at'>) => {
      const { data } = await apiClient.post('/api/v2/admin/allocations', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'allocations'] });
    },
  });
};

export const useBulkAllocate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      institution_id: string;
      faculty_id: string;
      course_code: string;
      section_ids: string[];
      academic_year: string;
      semester: number;
      regulation_id: string;
      is_primary?: boolean;
    }) => {
      const { data } = await apiClient.post('/api/v2/admin/allocations/bulk', payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'allocations'] });
    },
  });
};

export const useDeleteAllocation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete(`/api/v2/admin/allocations/${id}`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'allocations'] });
    },
  });
};

export const useFacultyList = () =>
  useQuery<FacultyRecord[]>({
    queryKey: ['admin', 'faculty', 'list'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/faculties', { params: { limit: 500 } });
      return assertArray<FacultyRecord>(data, 'src/hooks/useApi.ts');
    },
    staleTime: 300_000,
  });

export interface PlanningPeriod {
  id: number;
  grid_id: string;
  period_number: number;
  label: string;
  start_time: string;
  end_time: string;
  kind: 'class' | 'break' | 'lab';
  sort_order: number;
}

export interface PlanningGrid {
  id: string;
  code: string;
  name: string;
  scope_type: string;
  scope_id?: string | null;
  is_default: boolean;
  source: string;
  periods: PlanningPeriod[];
}

export interface PlanningGridPayload {
  code: string;
  name: string;
  scope_type?: string;
  scope_id?: string | null;
  is_default?: boolean;
}

export interface PlanningPeriodPayload {
  period_number: number;
  label: string;
  start_time: string;
  end_time: string;
  kind?: string;
  sort_order?: number;
}

export const usePlanningGrids = () =>
  useQuery<PlanningGrid[]>({
    queryKey: ['admin', 'planning', 'grids'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/planning/grids');
      return data as PlanningGrid[];
    },
    staleTime: 30_000,
  });

const invalidatePlanningGrids = (queryClient: ReturnType<typeof useQueryClient>) =>
  queryClient.invalidateQueries({ queryKey: ['admin', 'planning', 'grids'] });

export const useCreatePlanningGrid = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: PlanningGridPayload) => {
      const { data } = await apiClient.post('/api/v2/admin/planning/grids', payload);
      return data;
    },
    onSuccess: () => invalidatePlanningGrids(queryClient),
  });
};

export const useUpdatePlanningGrid = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: PlanningGridPayload }) => {
      const { data } = await apiClient.put(`/api/v2/admin/planning/grids/${id}`, payload);
      return data;
    },
    onSuccess: () => invalidatePlanningGrids(queryClient),
  });
};

export const useCreatePlanningPeriod = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ gridId, payload }: { gridId: string; payload: PlanningPeriodPayload }) => {
      const { data } = await apiClient.post(`/api/v2/admin/planning/grids/${gridId}/periods`, payload);
      return data;
    },
    onSuccess: () => invalidatePlanningGrids(queryClient),
  });
};

export const useUpdatePlanningPeriod = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ gridId, periodId, payload }: { gridId: string; periodId: number; payload: PlanningPeriodPayload }) => {
      const { data } = await apiClient.put(`/api/v2/admin/planning/grids/${gridId}/periods/${periodId}`, payload);
      return data;
    },
    onSuccess: () => invalidatePlanningGrids(queryClient),
  });
};

export const useDeletePlanningPeriod = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ gridId, periodId }: { gridId: string; periodId: number }) => {
      const { data } = await apiClient.delete(`/api/v2/admin/planning/grids/${gridId}/periods/${periodId}`);
      return data;
    },
    onSuccess: () => invalidatePlanningGrids(queryClient),
  });
};
