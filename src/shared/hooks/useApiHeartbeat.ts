import { useEffect, useState } from 'react'
import apiClient from '@config/apiClient'

/**
 * Monitors API server connectivity.
 */
export const useApiHeartbeat = () => {
  const [connected, setConnected] = useState(true)

  useEffect(() => {
    let cancelled = false

    const check = async () => {
      try {
        await apiClient.get('/health', { timeout: 5000 })
        if (!cancelled) setConnected(true)
      } catch {
        try {
          await apiClient.get('/api/v1/health', { timeout: 5000 })
          if (!cancelled) setConnected(true)
        } catch {
          if (!cancelled) setConnected(false)
        }
      }
    }

    check()
    const interval = setInterval(check, 30_000)
    return () => {
      cancelled = true
      clearInterval(interval)
    }
  }, [])

  return connected
}
