import apiClient, { API_BASE_URL } from '../../config/apiClient'
import { useAuthStore } from '../../store/authStore'

export type SessionWsEvent =
  | { type: 'otp_verified'; session_id: string }
  | { type: 'otp_failed'; session_id: string; attempt_count: number }
  | { type: 'session_activated'; session_id: string }
  | { type: 'board_connected'; session_id: string }
  | { type: 'faculty_sync'; session_id: string; present_count: number; absent_count: number }
  | { type: 'full_state_sync'; session_id: string; present_count: number; absent_count: number; version: number }
  | { type: 'attendance_update'; session_id: string; student_id: string; status: string }
  | { type: 'unknown'; raw: Record<string, unknown> }

const PING_INTERVAL_MS = 25_000
const PONG_TIMEOUT_MS = 45_000

class WebSocketService {
  private static instance: WebSocketService
  private ws: WebSocket | null = null
  private url: string
  private listeners = new Set<(data: Record<string, unknown>) => void>()
  private sessionListeners = new Set<(event: SessionWsEvent) => void>()
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private pingTimer: ReturnType<typeof setInterval> | null = null
  private pongWatchdogTimer: ReturnType<typeof setInterval> | null = null
  private lastServerMessage: number = 0
  private reconnectDelay = 1000
  private maxReconnectDelay = 30_000
  private sessionId: string | null = null
  private token: string | null = null
  private shouldReconnect = false
  private disposed = false

  private constructor() {
    const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    // Derive from the API host when VITE_WS_URL is not configured. Using the
    // SPA host here points at Vite (port 5173 in dev) and the socket never
    // reaches the backend.
    let derived = `${wsProtocol}//${window.location.host}/ws`
    if (API_BASE_URL) {
      try {
        const u = new URL(API_BASE_URL, window.location.origin)
        derived = `${wsProtocol}//${u.host}/ws`
      } catch { /* keep the SPA-host fallback */ }
    }
    this.url = import.meta.env.VITE_WS_URL || derived

    // ── Lifecycle listeners ────────────────────────────────────────
    document.addEventListener('visibilitychange', this._onVisibilityChange)
    window.addEventListener('online', this._onOnline)
    window.addEventListener('offline', this._onOffline)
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

  // ── Lifecycle handlers ────────────────────────────────────────────

  private _onVisibilityChange = () => {
    if (document.visibilityState === 'visible' && this.shouldReconnect && !this.ws) {
      console.log('[WS] Tab became visible with no socket — reconnecting')
      this.reconnectDelay = 1000
      this._doConnect()
    }
  }

  private _onOnline = () => {
    if (this.shouldReconnect && (!this.ws || this.ws.readyState !== WebSocket.OPEN)) {
      console.log('[WS] Network online — reconnecting')
      this.reconnectDelay = 1000
      this._doConnect()
    }
  }

  private _onOffline = () => {
    console.log('[WS] Network offline — socket will drop')
  }

  // ── Ping / pong health ──────────────────────────────────────────

  private _startPing() {
    this._stopPing()
    this.pingTimer = setInterval(() => {
      this.send({ type: 'ping' })
    }, PING_INTERVAL_MS)
  }

  private _stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer)
      this.pingTimer = null
    }
  }

  private _startPongWatchdog() {
    this._stopPongWatchdog()
    this.lastServerMessage = Date.now()
    this.pongWatchdogTimer = setInterval(() => {
      if (Date.now() - this.lastServerMessage > PONG_TIMEOUT_MS) {
        console.warn('[WS] Pong watchdog: no server message in 45s — forcing reconnect')
        this.ws?.close()
      }
    }, 20_000)
  }

  private _stopPongWatchdog() {
    if (this.pongWatchdogTimer) {
      clearInterval(this.pongWatchdogTimer)
      this.pongWatchdogTimer = null
    }
  }

  // ── Connection management ────────────────────────────────────────

  connect(tokenOverride?: string) {
    this.token = tokenOverride ?? useAuthStore.getState().token
    this.sessionId = null
    this.shouldReconnect = true
    this.disposed = false
    this.reconnectDelay = 1000
    this._doConnect()
  }

  connectForSession(sessionId: string, token?: string) {
    this.disconnect()
    this.sessionId = sessionId
    this.token = token ?? useAuthStore.getState().token
    this.shouldReconnect = true
    this.disposed = false
    this.reconnectDelay = 1000
    this._doConnect()
  }

  /** Update the token used for connections (e.g. after Firebase refresh). */
  updateToken(token: string) {
    this.token = token
  }

  private async _acquireTicket(): Promise<string> {
    const { data } = await apiClient.post<{ ticket: string }>(
      '/api/v1/auth/ws-ticket',
      { session_id: this.sessionId || undefined },
    )
    return data.ticket
  }

  private async _doConnect() {
    if (this.disposed) return
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return

    // Always read the freshest token from the auth store — Firebase
    // auto-refreshes it via onIdTokenChanged (tokens are memory-only now;
    // the durable credential is the httpOnly session cookie).
    const freshToken = useAuthStore.getState().token
    if (freshToken) this.token = freshToken

    // If token looks expired, force a Firebase refresh before connecting.
    // NOTE: the dynamic import MUST point at the real firebase module
    // (src/config/firebase.ts). A wrong path throws and the old code silently
    // fell through to connect with the expired token, causing an infinite
    // 'WS AUTH FAILED: Token expired' reconnect loop.
    if (this.token && this._isTokenLikelyExpired(this.token, 5 * 60_000)) {
      const refreshed = await this._refreshToken()
      if (!refreshed) {
        // We cannot obtain a valid token. Do NOT hammer the server with the
        // dead token — stop reconnecting and surface a session-expired event
        // so the app routes the user back to login.
        console.warn('[WS] Token expired and refresh failed — stopping reconnect')
        this._stopReconnecting()
        window.dispatchEvent(new Event('ia:session-expired'))
        return
      }
    }

    try {
      // SECURITY-004: never put the long-lived Firebase token in the URL.
      // Exchange it for a short-lived, one-time ticket via the authenticated
      // API client; the socket resolves identity/tenant from that ticket.
      const ticket = await this._acquireTicket()
      const params = new URLSearchParams({ ticket: ticket })
      if (this.sessionId) params.set('session_id', this.sessionId)
      const connectUrl = `${this.url}?${params.toString()}`


      this.ws = new WebSocket(connectUrl)

      this.ws.onopen = () => {
        console.log('[WS] Connected')
        this.reconnectDelay = 1000
        this._startPing()
        this._startPongWatchdog()
      }

      this.ws.onmessage = (event) => {
        this.lastServerMessage = Date.now()
        try {
          const data = JSON.parse(event.data) as Record<string, unknown>

          // Ignore pong replies from our app-level ping
          if (data.type === 'pong') return

          this.listeners.forEach((listener) => listener(data))

          // Browser notification for incoming notifications
          if (data.type === 'notification' && 'Notification' in window && Notification.permission === 'granted') {
            const title = String(data.title ?? 'IntelliAttend')
            const body = String(data.body ?? '')
            new Notification(title, { body })
          }

          // Session-scoped event routing
          if (this.sessionId) {
            const parsed = this._parseSessionEvent(data)
            this.sessionListeners.forEach((l) => l(parsed))
          }
        } catch { /* ignore malformed messages */ }
      }

      this.ws.onclose = () => {
        console.log('[WS] Disconnected')
        this.ws = null
        this._stopPing()
        this._stopPongWatchdog()
        if (this.shouldReconnect && !this.disposed) this._scheduleReconnect()
      }

      this.ws.onerror = () => {
        // onclose will fire after this — no need to reconnect here
        this.ws?.close()
      }
    } catch { /* WebSocket not available */ }
  }

  /** Force a fresh Firebase ID token. Returns the token, or null on failure. */
  private async _refreshToken(): Promise<string | null> {
    try {
      const { auth } = await import('../../config/firebase')
      if (auth.currentUser) {
        const { getIdToken } = await import('@firebase/auth')
        const refreshed = await getIdToken(auth.currentUser, true)
        this.token = refreshed
        useAuthStore.getState().setToken(refreshed)
        console.log('[WS] Refreshed expired Firebase token before connect')
        return refreshed
      }
      console.warn('[WS] No Firebase currentUser to refresh token')
    } catch (e) {
      console.warn('[WS] Token refresh failed:', e)
    }
    return null
  }

  private _stopReconnecting() {
    this.shouldReconnect = false
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    this.ws?.close()
    this.ws = null
  }

  /** Quick check if JWT exp claim is in the past (with a safety buffer). */
  private _isTokenLikelyExpired(token: string, bufferMs = 60_000): boolean {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]))
      return typeof payload.exp === 'number' && payload.exp * 1000 < Date.now() - bufferMs
    } catch {
      return false
    }
  }

  private _scheduleReconnect() {
    if (this.reconnectTimer) return
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this._doConnect()
    }, this._addJitter(this.reconnectDelay))
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, this.maxReconnectDelay)
  }

  private _addJitter(delayMs: number): number {
    const jitter = delayMs * 0.25
    const jittered = delayMs + (Math.random() * jitter * 2 - jitter)
    return Math.round(Math.max(500, Math.min(jittered, 120_000)))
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
    this.disposed = true
    this.sessionId = null
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    this._stopPing()
    this._stopPongWatchdog()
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
