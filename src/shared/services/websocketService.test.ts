import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * RC-01a: ticket-first WebSocket connect.
 *  - ticket request body carries purpose:"web" (backend contract)
 *  - connect URL carries ?ticket= and never token=
 *  - reconnect mints a FRESH ticket (tickets are single-use)
 * Network is fully mocked (apiClient + WebSocket); no real calls.
 */
const hoisted = vi.hoisted(() => ({
  postCalls: [] as Array<{ url: string; body: unknown }>,
  wsUrls: [] as string[],
  ticketSeq: 0,
}))

vi.mock('../../config/apiClient', () => ({
  default: {
    post: vi.fn(async (url: string, body: unknown) => {
      hoisted.postCalls.push({ url, body })
      hoisted.ticketSeq += 1
      return { data: { ticket: `ticket-${hoisted.ticketSeq}` } }
    }),
  },
}))

class FakeWebSocket {
  static OPEN = 1
  static CONNECTING = 0
  static CLOSING = 2
  static CLOSED = 3
  readyState = 1
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: (() => void) | null = null
  onerror: (() => void) | null = null

  constructor(url: string) {
    hoisted.wsUrls.push(url)
  }

  send() {}
  close() {
    this.readyState = 3
    this.onclose?.()
  }
}

let WebSocketService: typeof import('./websocketService').default

function installBrowserStubs() {
  const store = new Map<string, string>()
  ;(globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  }
  ;(globalThis as Record<string, unknown>).window = {
    location: { protocol: 'http:', host: 'localhost:5173' },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
  }
  ;(globalThis as Record<string, unknown>).document = {
    addEventListener: () => {},
    removeEventListener: () => {},
    visibilityState: 'visible',
  }
  ;(globalThis as Record<string, unknown>).WebSocket = FakeWebSocket
}

beforeAll(async () => {
  installBrowserStubs()
  vi.stubEnv('VITE_WS_AUTH', '') // ticket mode is the default now
  const mod = await import('./websocketService')
  WebSocketService = mod.default
})

beforeEach(() => {
  hoisted.postCalls.length = 0
  hoisted.wsUrls.length = 0
  hoisted.ticketSeq = 0
  WebSocketService.getInstance().disconnect()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('websocketService ticket connect (RC-01a)', () => {
  it('requests a web-purpose ticket and connects with ?ticket= only', async () => {
    const service = WebSocketService.getInstance()
    service.connect()

    // Let _doConnect resolve the mocked ticket request.
    await vi.waitFor(() => expect(hoisted.wsUrls.length).toBe(1))

    expect(hoisted.postCalls).toHaveLength(1)
    expect(hoisted.postCalls[0].url).toBe('/api/v1/websocket/ticket')
    expect(hoisted.postCalls[0].body).toEqual({ session_id: null, purpose: 'web' })
    expect(hoisted.wsUrls[0]).toContain('ticket=ticket-1')
    expect(hoisted.wsUrls[0]).not.toContain('token=')
    expect(hoisted.wsUrls[0]).not.toContain('token_type')
  })

  it('mints a fresh ticket on reconnect instead of reusing the old one', async () => {
    vi.useFakeTimers()
    const service = WebSocketService.getInstance()
    service.connect()
    await vi.waitFor(() => expect(hoisted.wsUrls.length).toBe(1))
    expect(hoisted.wsUrls[0]).toContain('ticket=ticket-1')

    const ws = (service as unknown as { ws: FakeWebSocket }).ws
    ws.readyState = 3
    ws.onclose?.()

    await vi.advanceTimersByTimeAsync(3000)

    expect(hoisted.postCalls).toHaveLength(2)
    expect(hoisted.postCalls[1].body).toEqual({ session_id: null, purpose: 'web' })
    expect(hoisted.wsUrls).toHaveLength(2)
    expect(hoisted.wsUrls[1]).toContain('ticket=ticket-2')
    expect(hoisted.wsUrls[1]).not.toContain('ticket=ticket-1')
    expect(hoisted.wsUrls[1]).not.toContain('token=')
  })
})
