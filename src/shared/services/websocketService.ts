export type SessionWsEvent =
  | { type: 'otp_verified'; session_id: string }
  | { type: 'otp_failed'; session_id: string; attempt_count: number }
  | { type: 'session_activated'; session_id: string }
  | { type: 'board_connected'; session_id: string }
  | { type: 'faculty_sync'; session_id: string; present_count: number; absent_count: number }
  | { type: 'full_state_sync'; session_id: string; present_count: number; absent_count: number; version: number }
  | { type: 'attendance_update'; session_id: string; student_id: string; status: string }
  | { type: 'unknown'; raw: Record<string, unknown> }

class WebSocketService {
  private static instance: WebSocketService
  private ws: WebSocket | null = null
  private url: string
  private listeners = new Set<(data: Record<string, unknown>) => void>()
  private sessionListeners = new Set<(event: SessionWsEvent) => void>()
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private reconnectDelay = 1000
  private maxReconnectDelay = 30000
  private sessionId: string | null = null
  private token: string | null = null
  private shouldReconnect = false

  private constructor() {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.url = import.meta.env.VITE_WS_URL ?? `${wsProtocol}//${window.location.host}/ws`
  }

  static getInstance(): WebSocketService {
    if (!WebSocketService.instance) {
      WebSocketService.instance = new WebSocketService()
    }
    return WebSocketService.instance
  }

  static requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission()
    }
  }

  connect(tokenOverride?: string) {
    if (this.ws?.readyState === WebSocket.OPEN) return
    try {
      const token = tokenOverride ?? localStorage.getItem('ia_admin_token')
      this.ws = new WebSocket(`${this.url}${token ? `?token=${token}` : ''}`)
      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          this.listeners.forEach((listener) => listener(data))
          if (data.type === 'notification' && 'Notification' in window && Notification.permission === 'granted') {
            new Notification(data.title ?? 'IntelliAttend', { body: data.body })
          }
        } catch { /* ignore malformed messages */ }
      }
      this.ws.onclose = () => { this.ws = null }
      this.ws.onerror = () => { this.ws?.close() }
    } catch { /* WebSocket not available */ }
  }

  connectForSession(sessionId: string, token?: string) {
    this.disconnect()
    this.sessionId = sessionId
    this.token = token ?? localStorage.getItem('ia_admin_token')
    this.shouldReconnect = true
    this.reconnectDelay = 1000
    this._openSessionSocket()
  }

  private _openSessionSocket() {
    if (!this.sessionId) return
    try {
      const params = new URLSearchParams({ session_id: this.sessionId })
      if (this.token) params.set('token', this.token)
      params.set('token_type', 'firebase')
      this.ws = new WebSocket(`${this.url}?${params.toString()}`)

      this.ws.onopen = () => {
        this.reconnectDelay = 1000
      }

      this.ws.onmessage = (event) => {
        try {
          const raw = JSON.parse(event.data) as Record<string, unknown>
          this.listeners.forEach((l) => l(raw))
          const parsed = this._parseSessionEvent(raw)
          this.sessionListeners.forEach((l) => l(parsed))
        } catch { /* ignore */ }
      }

      this.ws.onclose = () => {
        this.ws = null
        if (this.shouldReconnect) this._scheduleReconnect()
      }

      this.ws.onerror = () => {
        this.ws?.close()
      }
    } catch { /* ignore */ }
  }

  private _scheduleReconnect() {
    if (this.reconnectTimer) return
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this._openSessionSocket()
    }, this.reconnectDelay)
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, this.maxReconnectDelay)
  }

  private _parseSessionEvent(raw: Record<string, unknown>): SessionWsEvent {
    const t = String(raw.type || raw.event || '').toLowerCase()
    if (t === 'otp_verified' || t === 'OTP_VERIFIED') {
      return { type: 'otp_verified', session_id: String(raw.session_id || this.sessionId || '') }
    }
    if (t === 'otp_failed' || t === 'OTP_FAILED') {
      return {
        type: 'otp_failed',
        session_id: String(raw.session_id || this.sessionId || ''),
        attempt_count: Number(raw.attempt_count || 0),
      }
    }
    if (t === 'session_activated' || t === 'SESSION_ACTIVATED') {
      return { type: 'session_activated', session_id: String(raw.session_id || this.sessionId || '') }
    }
    if (t === 'board_connected' || t === 'BOARD_CONNECTED') {
      return { type: 'board_connected', session_id: String(raw.session_id || this.sessionId || '') }
    }
    if (t === 'faculty_sync') {
      return {
        type: 'faculty_sync',
        session_id: String(raw.session_id || this.sessionId || ''),
        present_count: Number(raw.present_count || 0),
        absent_count: Number(raw.absent_count || 0),
      }
    }
    if (t === 'full_state_sync') {
      return {
        type: 'full_state_sync',
        session_id: String(raw.session_id || this.sessionId || ''),
        present_count: Number(raw.present_count || 0),
        absent_count: Number(raw.absent_count || 0),
        version: Number(raw.version || 0),
      }
    }
    if (t === 'attendance_update') {
      return {
        type: 'attendance_update',
        session_id: String(raw.session_id || this.sessionId || ''),
        student_id: String(raw.student_id || ''),
        status: String(raw.status || ''),
      }
    }
    return { type: 'unknown', raw }
  }

  disconnect() {
    this.shouldReconnect = false
    this.sessionId = null
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    this.ws?.close()
    this.ws = null
  }

  send(data: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data))
    }
  }

  subscribe(listener: (data: Record<string, unknown>) => void) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  subscribeSession(listener: (event: SessionWsEvent) => void) {
    this.sessionListeners.add(listener)
    return () => this.sessionListeners.delete(listener)
  }
}

export default WebSocketService
