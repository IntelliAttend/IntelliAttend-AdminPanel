import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

/**
 * QE-001 regression: the bearer token must never be persisted to
 * localStorage, a legacy stored token must not be hydrated, and logout
 * must clear the org-unit scope (QE-001c).
 */
let useAuthStore: typeof import('./authStore').useAuthStore

function installShims() {
  const store = new Map<string, string>()
  store.set('ia_admin_token', 'legacy-persisted-token') // pre-migration state
  const localStorageShim = {
    getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  }
  ;(globalThis as Record<string, unknown>).localStorage = localStorageShim
  ;(globalThis as Record<string, unknown>).sessionStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
    clear: () => {},
  }
  ;(globalThis as Record<string, unknown>).window = {
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  return { store, localStorageShim }
}

let env: ReturnType<typeof installShims>

beforeAll(async () => {
  env = installShims()
  const mod = await import('./authStore')
  useAuthStore = mod.useAuthStore
})

beforeEach(() => {
  env.localStorageShim.clear()
  useAuthStore.getState().logout()
})

describe('authStore token handling (QE-001)', () => {
  it('does not hydrate a token from localStorage', () => {
    expect(useAuthStore.getState().token).toBeNull()
  })

  it('setToken keeps the token in memory only and purges legacy storage', () => {
    env.localStorageShim.setItem('ia_admin_token', 'legacy-persisted-token')
    useAuthStore.getState().setToken('fresh-memory-token')
    expect(useAuthStore.getState().token).toBe('fresh-memory-token')
    expect(env.localStorageShim.getItem('ia_admin_token')).toBeNull()
  })

  it('logout clears token, user state and the org-unit scope', () => {
    env.localStorageShim.setItem('ia_active_org_unit', 'unit-42')
    useAuthStore.getState().setToken('tok')
    useAuthStore.getState().logout()
    const state = useAuthStore.getState()
    expect(state.token).toBeNull()
    expect(state.user).toBeNull()
    expect(env.localStorageShim.getItem('ia_active_org_unit')).toBeNull()
    expect(env.localStorageShim.getItem('ia_admin_token')).toBeNull()
  })
})
