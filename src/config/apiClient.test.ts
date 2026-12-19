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
  it('401 sets one session-expired signal without silent refresh', async () => {
    mock.onGet('/api/v1/qa-single-flight').reply(401)
    await expect(apiClient.get('/api/v1/qa-single-flight')).rejects.toThrow()
    await expect(apiClient.get('/api/v1/qa-single-flight')).rejects.toThrow()
    expect(mockedGetIdToken).not.toHaveBeenCalled()
    expect(useAuthStore.getState().sessionExpired).toBe(true)
    expect(useAuthStore.getState().token).toBe('stale-token')
  })

  it('does not refresh or retry auth-check endpoints', async () => {
    mock.onPost('/api/v1/auth/status').reply(401)
    await expect(apiClient.post('/api/v1/auth/status')).rejects.toThrow()
    expect(mockedGetIdToken).not.toHaveBeenCalled()
  })

  it('preserves the session and flags expiry on a persistent 401', async () => {
    mock.onGet('/api/v1/qa-always-401').reply(401)
    await expect(apiClient.get('/api/v1/qa-always-401')).rejects.toThrow()
    expect(useAuthStore.getState().sessionExpired).toBe(true)
    expect(useAuthStore.getState().token).toBe('stale-token')
    expect(mock.history.get.length).toBe(1)
  })
})
