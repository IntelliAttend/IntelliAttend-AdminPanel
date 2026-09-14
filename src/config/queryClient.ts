import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
      refetchOnWindowFocus: false,
      refetchOnMount: false,
      refetchOnReconnect: false,
      retry: 1,
    },
  },
})

/**
 * Clear all cached queries and cancel any currently in-flight requests.
 * Called on user logout or account switch to prevent stale data leaks
 * and race conditions between different user sessions.
 */
export const resetQueryCache = async () => {
  try {
    await queryClient.cancelQueries()
    queryClient.clear()
  } catch (err) {
    console.error('Failed to reset query cache', err)
  }
}
