import { create } from 'zustand'

interface RealtimeNotification {
  notificationId: string
  title: string
  body: string
  priority: string
  notificationType: string
  displayMode: string
  timestamp: string
  requiresAcknowledgement: boolean
}

interface NotificationStore {
  unreadCount: number
  bellRinging: boolean
  realtimeNotifications: RealtimeNotification[]
  setUnreadCount: (count: number) => void
  setBellRinging: (ringing: boolean) => void
  clearUnread: () => void
  addRealtimeNotification: (notification: RealtimeNotification) => void
  clearRealtimeNotifications: () => void
}

export const useNotificationStore = create<NotificationStore>((set) => ({
  unreadCount: 0,
  bellRinging: false,
  realtimeNotifications: [],
  setUnreadCount: (count) =>
    set({ unreadCount: count, bellRinging: count > 0 }),
  setBellRinging: (ringing) => set({ bellRinging: ringing }),
  clearUnread: () => set({ unreadCount: 0, bellRinging: false }),
  addRealtimeNotification: (notification) =>
    set((state) => ({
      realtimeNotifications: [notification, ...state.realtimeNotifications].slice(0, 50),
      unreadCount: state.unreadCount + 1,
      bellRinging: true,
    })),
  clearRealtimeNotifications: () => set({ realtimeNotifications: [] }),
}))
