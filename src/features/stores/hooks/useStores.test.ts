import { beforeAll, describe, expect, it } from 'vitest'
import { QueryClient } from '@tanstack/react-query'

let invalidateStoresQueries: typeof import('./useStores').invalidateStoresQueries
let storeStockQueryOptions: typeof import('./useStores').storeStockQueryOptions

beforeAll(async () => {
  ;(globalThis as Record<string, unknown>).localStorage = {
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
  const mod = await import('./useStores')
  invalidateStoresQueries = mod.invalidateStoresQueries
  storeStockQueryOptions = mod.storeStockQueryOptions
})

describe('stores cache invalidation', () => {
  it('marks stock queries stale after a stock-changing mutation', async () => {
    const qc = new QueryClient()
    const key = ['stores', 'stock', { location_id: '', search: '' }]
    qc.setQueryData(key, { items: [] })

    await invalidateStoresQueries(qc)

    expect(qc.getQueryState(key)?.isInvalidated).toBe(true)
  })

  it('configures stock queries to refetch on mount instead of showing stale stock', () => {
    expect(storeStockQueryOptions({ location_id: '', search: '' })).toMatchObject({
      staleTime: 0,
      refetchOnMount: 'always',
    })
  })
})
