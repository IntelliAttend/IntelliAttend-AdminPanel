/** Namespaced localStorage for the isolated mock feature only. */
import { createSeedStore, STORE_VERSION } from './mockData'
import type { MockStore } from './types'

export const MOCK_STORAGE_KEY = 'ia_mock_idcards_v1'
export const MOCK_STORE_EVENT = 'ia-mock-idcards-changed'

let cache: MockStore | null = null

function isStore(value: unknown): value is MockStore {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<MockStore>
  return (
    candidate.version === STORE_VERSION &&
    Array.isArray(candidate.templates) &&
    Array.isArray(candidate.people) &&
    Array.isArray(candidate.orders) &&
    Array.isArray(candidate.cards) &&
    Array.isArray(candidate.inventory) &&
    Array.isArray(candidate.assignments) &&
    Array.isArray(candidate.zones) &&
    Array.isArray(candidate.readers) &&
    Array.isArray(candidate.events) &&
    Boolean(candidate.institution)
  )
}

export function loadStore(): MockStore {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(MOCK_STORAGE_KEY)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (isStore(parsed)) {
        cache = parsed
        return parsed
      }
    }
  } catch {
    // Corrupt mock data is replaced by a fresh demo seed.
  }
  cache = createSeedStore()
  saveStore(cache)
  return cache
}

export function saveStore(store: MockStore): void {
  cache = store
  try {
    localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(store))
    window.dispatchEvent(new CustomEvent(MOCK_STORE_EVENT))
  } catch {
    // Storage may be unavailable — keep working in memory.
  }
}

export function updateStore(mutator: (store: MockStore) => void): MockStore {
  const store = loadStore()
  const next: MockStore = {
    ...store,
    templates: [...store.templates],
    people: [...store.people],
    orders: [...store.orders],
    cards: [...store.cards],
    inventory: [...store.inventory],
    assignments: [...store.assignments],
    zones: [...store.zones],
    readers: [...store.readers],
    events: [...store.events],
    institution: { ...store.institution },
  }
  mutator(next)
  saveStore(next)
  return next
}

export function resetMockStore(): MockStore {
  const fresh = createSeedStore()
  saveStore(fresh)
  return fresh
}
