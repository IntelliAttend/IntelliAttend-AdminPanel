import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

/** Active branch/campus storage; the API client sends it as X-Campus-ID. */
let campus: typeof import('./campus')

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
  campus = await import('./campus')
})

beforeEach(() => {
  shim.clear()
})

describe('active campus', () => {
  it('round-trips the active campus', () => {
    campus.setActiveCampus('shantiniketan:CBSE')
    expect(campus.getActiveCampus()).toBe('shantiniketan:CBSE')
  })

  it('clearActiveCampus removes the stored campus', () => {
    campus.setActiveCampus('shantiniketan:CBSE')
    campus.clearActiveCampus()
    expect(campus.getActiveCampus()).toBeNull()
    expect(shim.getItem(campus.CAMPUS_KEY)).toBeNull()
  })

  it('setActiveCampus(null) also clears', () => {
    campus.setActiveCampus('shantiniketan:SN')
    campus.setActiveCampus(null)
    expect(campus.getActiveCampus()).toBeNull()
  })
})
