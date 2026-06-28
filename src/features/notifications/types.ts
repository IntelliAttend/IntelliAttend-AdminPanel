export type NotificationPriority = 'P1' | 'P2' | 'P3'
export type NotificationStatus = 'DRAFT' | 'SCHEDULED' | 'DISPATCHING' | 'ACTIVE' | 'EXPIRED' | 'ARCHIVED'
export type DisplayMode = 'full_screen' | 'overlay' | 'reminder' | 'default'
export type NotificationType = 'broadcast' | 'emergency' | 'attendance' | 'academic' | 'placement' | 'system' | 'chat'
export type SourceType = 'admin' | 'system' | 'attendance' | 'academic' | 'placement' | 'emergency'

export interface NotificationMaster {
  id: string
  institution_id: string
  version: number
  source_type: string
  notification_type: string
  priority: string
  severity: number | null
  status: string
  title: string | null
  body: string | null
  target_spec: Record<string, unknown> | null
  audience_count: number | null
  audience_hash: string | null
  requires_acknowledgement: boolean
  created_by: string | null
  created_at: string
  updated_at: string
  scheduled_at: string | null
  expires_at: string | null
}

export interface NotificationInboxItem {
  id: string
  notification_id: string | null
  type: string
  priority: string | null
  notification_type: string | null
  severity: number | null
  requires_acknowledgement: boolean
  acknowledged: boolean
  acknowledged_at: string | null
  dismissed: boolean
  dismissed_at: string | null
  event_id: string | null
  title: string | null
  body: string | null
  data: Record<string, unknown> | null
  read: boolean
  created_at: string
}

export interface NotificationPreference {
  channel: string
  priority_min: string
  enabled: boolean
}

export interface NotificationMetric {
  notification_id: string
  sent_count: number
  ws_delivered: number
  fcm_sent: number
  fcm_delivered: number
  read_count: number
  ack_count: number
  dismiss_count: number
}

export interface NotificationListResponse {
  notifications: NotificationMaster[]
  total: number
}

export interface NotificationInboxResponse {
  notifications: NotificationInboxItem[]
  total: number
  unread_count: number
}

export interface TargetedNotificationRequest {
  title: string
  body: string
  priority: NotificationPriority
  notification_type: NotificationType
  requires_acknowledgement?: boolean
  severity?: number | null
}

export interface TargetedNotificationResponse {
  success: boolean
  notification_id: string
  message: string
}

export interface NotificationCreateRequest {
  title: string
  body: string
  priority: NotificationPriority
  notification_type: NotificationType
  source_type: SourceType
  target_spec: Record<string, unknown>
  requires_acknowledgement?: boolean
  severity?: number | null
  display_mode?: DisplayMode | null
  duration_seconds?: number | null
  scheduled_at?: string | null
  expires_at?: string | null
}
