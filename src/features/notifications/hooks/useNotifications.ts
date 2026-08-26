import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray } from '@shared/lib/responseGuards';
import { useNotificationStore } from '../store/notificationStore'
import type {
  NotificationMaster,
  NotificationPreference,
  NotificationMetric,
  NotificationListResponse,
  NotificationInboxResponse,
  NotificationCreateRequest,
  TargetedNotificationRequest,
  TargetedNotificationResponse,
} from '../types'

// ── Admin Notification APIs (admin / super_admin) ──────────────────────

export const useNotificationsList = (params?: {
  page?: number
  perPage?: number
  status?: string
  priority?: string
  notificationType?: string
}) => {
  const queryParams = new URLSearchParams()
  if (params?.page) queryParams.set('page', String(params.page))
  if (params?.perPage) queryParams.set('per_page', String(params.perPage))
  if (params?.status) queryParams.set('status', params.status)
  if (params?.priority) queryParams.set('priority', params.priority)
  if (params?.notificationType) queryParams.set('notification_type', params.notificationType)

  return useQuery<NotificationListResponse>({
    queryKey: ['notifications', params],
    queryFn: async () => {
      const { data } = await apiClient.get<NotificationListResponse>(
        `/api/v1/notifications?${queryParams.toString()}`,
      )
      return data
    },
  })
}

export const useNotification = (id: string) =>
  useQuery<NotificationMaster>({
    queryKey: ['notification', id],
    queryFn: async () => {
      const { data } = await apiClient.get<NotificationMaster>(`/api/v1/notifications/${id}`)
      return data
    },
    enabled: !!id,
  })

export const useCreateNotification = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: NotificationCreateRequest) => {
      const { data } = await apiClient.post('/api/v1/notifications', payload)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export const useUpdateNotificationStatus = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { data } = await apiClient.patch(`/api/v1/notifications/${id}/status`, { status })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

// ── User Inbox APIs (any logged-in user) ──────────────────────────────

export const useInbox = (params?: {
  page?: number
  perPage?: number
  unreadFirst?: boolean
  type?: string
}) => {
  const { setUnreadCount } = useNotificationStore()
  const queryParams = new URLSearchParams()
  if (params?.page) queryParams.set('page', String(params.page))
  if (params?.perPage) queryParams.set('per_page', String(params.perPage))
  if (params?.unreadFirst !== undefined) queryParams.set('unread_first', String(params.unreadFirst))
  if (params?.type) queryParams.set('type', params.type)

  return useQuery<NotificationInboxResponse>({
    queryKey: ['inbox', params],
    queryFn: async () => {
      const { data } = await apiClient.get<NotificationInboxResponse>(
        `/api/v1/user/notifications?${queryParams.toString()}`,
      )
      setUnreadCount(data.unread_count)
      return data
    },
  })
}

export const useMarkRead = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(`/api/v1/user/notifications/${id}/read`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inbox'] })
    },
  })
}

export const useAcknowledge = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(`/api/v1/user/notifications/${id}/acknowledge`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inbox'] })
    },
  })
}

export const useDismiss = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.patch(`/api/v1/user/notifications/${id}/dismiss`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inbox'] })
    },
  })
}

// ── Preferences ────────────────────────────────────────────────────────

export const useNotificationPreferences = () =>
  useQuery<NotificationPreference[]>({
    queryKey: ['notification-preferences'],
    queryFn: async () => {
      const { data } = await apiClient.get<NotificationPreference[]>(
        '/api/v1/notifications/preferences',
      )
      return assertArray<NotificationPreference>(data, 'src/features/notifications/hooks/useNotifications.ts');
    },
  })

export const useUpdatePreference = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      channel: string
      priority_min: string
      enabled: boolean
    }) => {
      const { data } = await apiClient.patch('/api/v1/notifications/preferences', payload)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-preferences'] })
    },
  })
}

// ── Metrics ────────────────────────────────────────────────────────────

export const useNotificationMetrics = (id: string) =>
  useQuery<NotificationMetric>({
    queryKey: ['notification-metrics', id],
    queryFn: async () => {
      const { data } = await apiClient.get<NotificationMetric>(
        `/api/v1/notifications/${id}/metrics`,
      )
      return data
    },
    enabled: !!id,
  })

// ── Targeted Single-User Notification (V2 Admin) ──────────────────────

export const useSendUserNotification = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({
      userId,
      payload,
    }: {
      userId: string
      payload: TargetedNotificationRequest
    }) => {
      const { data } = await apiClient.post<TargetedNotificationResponse>(
        `/api/v2/admin/notifications/user/${userId}`,
        payload,
      )
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}
