import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

let WebSocketService: typeof import('./websocketService').WebSocketService

beforeAll(async () => {
  ;(globalThis as Record<string, unknown>).localStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
    clear: () => {},
  }
  ;(globalThis as Record<string, unknown>).window = {
    location: { protocol: 'http:', host: 'localhost:5173' },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
  }
  WebSocketService = (await import('./websocketService')).default
})

class MockWebSocket {
  static OPEN = 1
  static instances: MockWebSocket[] = []
  readyState = 1
  onopen: (() => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null

  constructor(public url: string) {
    MockWebSocket.instances.push(this)
  }

  close() {
    this.readyState = 3
    this.onclose?.()
  }

  send() {}
}

describe('WebSocketService reconnect', () => {
  beforeEach(() => {
    vi.stubGlobal('WebSocket', MockWebSocket)
    vi.stubGlobal('window', {
      location: { protocol: 'http:', host: 'localhost:5173' },
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })
    vi.stubGlobal('document', {
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      visibilityState: 'visible',
    })
    vi.stubGlobal('Notification', undefined)
    MockWebSocket.instances = []
    vi.useFakeTimers()
  })

  afterEach(() => {
    WebSocketService.getInstance().disconnect()
    ;(WebSocketService as unknown as { instance: unknown }).instance = undefined
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('requests a fresh ticket and resubscribes after a dropped socket', async () => {
    const service = WebSocketService.getInstance()
    const futureExp = Math.floor(Date.now() / 1000) + 3600
    const token = `h.${btoa(JSON.stringify({ exp: futureExp }))}.s`
    const acquire = vi.fn()
      .mockResolvedValueOnce('ticket-1')
      .mockResolvedValueOnce('ticket-2')
    ;(service as unknown as { _acquireTicket: unknown })._acquireTicket = acquire

    service.connect(token)
    await vi.advanceTimersByTimeAsync(0)
    expect(MockWebSocket.instances).toHaveLength(1)
    expect(MockWebSocket.instances[0].url).toContain('ticket=ticket-1')

    MockWebSocket.instances[0].onopen?.()
    MockWebSocket.instances[0].onclose?.()
    await vi.advanceTimersByTimeAsync(2000)
    await vi.advanceTimersByTimeAsync(0)

    expect(acquire).toHaveBeenCalledTimes(2)
    expect(MockWebSocket.instances).toHaveLength(2)
    expect(MockWebSocket.instances[1].url).toContain('ticket=ticket-2')
  })
})
