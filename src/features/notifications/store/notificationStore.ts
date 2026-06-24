import { create } from 'zustand'

interface NotificationStore {
  unreadCount: number
  bellRinging: boolean
  setUnreadCount: (count: number) => void
  setBellRinging: (ringing: boolean) => void
  clearUnread: () => void
}

export const useNotificationStore = create<NotificationStore>((set) => ({
  unreadCount: 0,
  bellRinging: false,
  setUnreadCount: (count) =>
    set({ unreadCount: count, bellRinging: count > 0 }),
  setBellRinging: (ringing) => set({ bellRinging: ringing }),
  clearUnread: () => set({ unreadCount: 0, bellRinging: false }),
}))
