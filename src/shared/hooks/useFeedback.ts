import { useCallback, useEffect, useState } from 'react'

export interface FeedbackState {
  text: string
  error: boolean
  /** Changes on every show() so identical messages restart the timer. */
  id: number
}

/**
 * Banner feedback that clears itself after `timeoutMs` (7s by default).
 * show(text, error) replaces any current message and restarts the timer.
 */
export function useFeedback(timeoutMs = 7000) {
  const [feedback, setFeedback] = useState<FeedbackState | null>(null)

  const show = useCallback((text: string, error = false) => {
    setFeedback({ text, error, id: Date.now() })
  }, [])

  const clear = useCallback(() => setFeedback(null), [])

  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(null), timeoutMs)
    return () => window.clearTimeout(timer)
  }, [feedback, timeoutMs])

  return { feedback, show, clear }
}
