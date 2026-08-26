export interface TargetConfig {
  board_ids?: string[];
  building?: string;
  floor?: string;
  department?: string;
  section?: string;
  timetable_condition?: 'on_break' | 'no_class' | 'has_class_in_X_min';
  timetable_minutes?: number;
}

export interface ScheduleConfig {
  recurrence: 'daily' | 'weekdays' | 'weekly' | 'custom';
  start_time: string;
  end_time: string;
  days_of_week?: number[];
  start_date?: string;
  end_date?: string;
}

export interface MediaPushRequest {
  title: string;
  media_url: string;
  media_type: 'video' | 'image';
  display_duration_seconds?: number | null;
  target_config: TargetConfig;
  schedule?: ScheduleConfig | null;
}

export interface MediaPushSession {
  id: string;
  title: string;
  media_url: string;
  media_type: string;
  status: string;
  display_duration_seconds?: number | null;
  target_config: TargetConfig;
  schedule_config?: ScheduleConfig | null;
  created_by: string;
  started_at?: string | null;
  expires_at?: string | null;
  created_at: string;
}

export interface MediaPushActionResult {
  id: string;
  title: string;
  status: string;
  targeted_count: number;
  ws_delivered_count: number;
  rest_fallback_count: number;
}

export interface MediaPushUploadResponse {
  url: string;
  storage_path: string;
  media_type: string;
  filename: string;
  size_bytes: number;
}

export interface MediaPushScheduleSession {
  id: string;
  title: string;
  media_url: string;
  media_type: string;
  status: string;
  schedule_config: ScheduleConfig;
  next_fire_at?: string | null;
  last_fired_at?: string | null;
  created_at: string;
}
