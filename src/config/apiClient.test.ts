import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import MockAdapter from 'axios-mock-adapter'

/**
 * QE-017 regression: concurrent 401s must share ONE forced Firebase refresh,
 * the original request is replayed once with the fresh token, auth-check
 * endpoints are never retried, and a persistent 401 logs the user out.
 */
vi.mock('@firebase/auth', () => ({ getIdToken: vi.fn() }))
vi.mock('./firebase', () => ({
  auth: { currentUser: { uid: 'qa-user' }, signOut: vi.fn().mockResolvedValue(undefined) },
}))

import { getIdToken } from '@firebase/auth'

let apiClient: typeof import('./apiClient').default
let useAuthStore: typeof import('../store/authStore').useAuthStore
let mock: MockAdapter
const mockedGetIdToken = vi.mocked(getIdToken)

beforeAll(async () => {
  // The auth store reads localStorage at import time, so shim it first
  // (same pattern as src/store/authStore.test.ts).
  const store = new Map<string, string>()
  ;(globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  }
  ;(globalThis as Record<string, unknown>).window = {
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  useAuthStore = (await import('../store/authStore')).useAuthStore
  apiClient = (await import('./apiClient')).default
})

beforeEach(() => {
  mock = new MockAdapter(apiClient)
  useAuthStore.setState({ token: 'stale-token', sessionExpired: false })
  mockedGetIdToken.mockReset()
})

afterEach(() => {
  mock.restore()
  vi.clearAllMocks()
})

describe('apiClient auth interceptors (QE-017)', () => {
  it('single-flight refresh: concurrent 401s share one forced refresh and both retry', async () => {
    let resolveRefresh!: (value: string) => void
    mockedGetIdToken.mockImplementation(
      () => new Promise<string>((resolve) => { resolveRefresh = resolve }),
    )
    const authHeader = (config: { headers?: unknown }) => {
      const headers = (config.headers ?? {}) as Record<string, string>
      return headers.Authorization ?? headers.authorization ?? ''
    }
    mock.onGet('/api/v1/qa-single-flight').reply((config) =>
      authHeader(config) === 'Bearer fresh-token' ? [200, { ok: true }] : [401, { detail: 'expired' }],
    )

    const first = apiClient.get('/api/v1/qa-single-flight')
    const second = apiClient.get('/api/v1/qa-single-flight')

    // Both 401 handlers must join the same in-flight refresh before it resolves.
    await vi.waitFor(() => expect(mockedGetIdToken).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 0))
    resolveRefresh('fresh-token')

    const [a, b] = await Promise.all([first, second])
    expect(a.status).toBe(200)
    expect(b.status).toBe(200)
    expect(mockedGetIdToken).toHaveBeenCalledTimes(1)
    expect(mockedGetIdToken).toHaveBeenCalledWith(expect.anything(), true)
    expect(useAuthStore.getState().token).toBe('fresh-token')
  })

  it('does not refresh or retry auth-check endpoints', async () => {
    mock.onPost('/api/v1/auth/status').reply(401)
    await expect(apiClient.post('/api/v1/auth/status')).rejects.toThrow()
    expect(mockedGetIdToken).not.toHaveBeenCalled()
  })

  it('logs out when the retried request is still 401', async () => {
    mockedGetIdToken.mockResolvedValue('fresh-token')
    mock.onGet('/api/v1/qa-always-401').reply(401)
    await expect(apiClient.get('/api/v1/qa-always-401')).rejects.toThrow()
    expect(useAuthStore.getState().token).toBeNull()
    expect(useAuthStore.getState().user).toBeNull()
    expect(useAuthStore.getState().sessionExpired).toBe(true) // guard must still see the reason
    expect(mock.history.get.length).toBe(2) // original + exactly one retry
  })
})
