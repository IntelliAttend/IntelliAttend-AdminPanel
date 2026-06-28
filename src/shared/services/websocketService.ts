class WebSocketService {
  private static instance: WebSocketService
  private ws: WebSocket | null = null
  private url: string

  private constructor() {
    this.url = import.meta.env.VITE_WS_URL ?? `ws://${window.location.hostname}:8000/ws`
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

  connect() {
    if (this.ws?.readyState === WebSocket.OPEN) return
    try {
      const token = localStorage.getItem('ia_admin_token')
      this.ws = new WebSocket(`${this.url}${token ? `?token=${token}` : ''}`)
      this.ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data)
          if (data.type === 'notification' && 'Notification' in window && Notification.permission === 'granted') {
            new Notification(data.title ?? 'IntelliAttend', { body: data.body })
          }
        } catch { /* ignore malformed messages */ }
      }
      this.ws.onclose = () => { this.ws = null }
      this.ws.onerror = () => { this.ws?.close() }
    } catch { /* WebSocket not available */ }
  }

  disconnect() {
    this.ws?.close()
    this.ws = null
  }

  send(data: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data))
    }
  }
}

export default WebSocketService
