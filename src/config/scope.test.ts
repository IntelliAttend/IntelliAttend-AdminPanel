import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

/**
 * Org-unit scope storage (QE-001c / QE-007 frontend portion).
 * The header value the API client sends comes from here; the backend must
 * re-verify membership (documented in BUG-TRACKER — not provable here).
 */
let scope: typeof import('./scope')

function installShims() {
  const store = new Map<string, string>()
  const localStorageShim = {
    getItem: (k: string) => (store.has(k) ? (store.get(k) as string) : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  }
  ;(globalThis as Record<string, unknown>).localStorage = localStorageShim
  ;(globalThis as Record<string, unknown>).window = {
    dispatchEvent: () => true,
    addEventListener: () => {},
    removeEventListener: () => {},
  }
  return localStorageShim
}

let shim: ReturnType<typeof installShims>

beforeAll(async () => {
  shim = installShims()
  scope = await import('./scope')
})

beforeEach(() => {
  shim.clear()
})

describe('org-unit scope (QE-001c)', () => {
  it('round-trips the active scope', () => {
    scope.setActiveScope('unit-42')
    expect(scope.getActiveScope()).toBe('unit-42')
  })

  it('clearActiveScope removes the stored scope (used on logout)', () => {
    scope.setActiveScope('unit-42')
    scope.clearActiveScope()
    expect(scope.getActiveScope()).toBeNull()
    expect(shim.getItem(scope.SCOPE_KEY)).toBeNull()
  })

  it('setActiveScope(null) also clears', () => {
    scope.setActiveScope('unit-7')
    scope.setActiveScope(null)
    expect(scope.getActiveScope()).toBeNull()
  })
})
