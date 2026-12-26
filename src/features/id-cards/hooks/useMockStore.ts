import { useSyncExternalStore } from 'react'
import { loadStore, MOCK_STORE_EVENT } from '../storage'
import type { MockStore } from '../types'

function subscribe(callback: () => void): () => void {
  window.addEventListener(MOCK_STORE_EVENT, callback)
  window.addEventListener('storage', callback)
  return () => {
    window.removeEventListener(MOCK_STORE_EVENT, callback)
    window.removeEventListener('storage', callback)
  }
}

export function useMockStore(): MockStore {
  return useSyncExternalStore(subscribe, loadStore, loadStore)
}
