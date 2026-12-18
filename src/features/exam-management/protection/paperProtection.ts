/**
 * Confidential examination-paper protection.
 *
 * Three deliberately lightweight layers, all reusable across the Exam Cell
 * review workspace and the faculty paper editor:
 *
 * 1. `ConfidentialWatermark` — a non-interactive, tiled diagonal watermark
 *    carrying the signed-in identity, institution and the current minute.
 *    It is painted as a single CSS background, so it costs one composited
 *    layer instead of one DOM node per repetition.
 * 2. `ConfidentialPaperGuard` — best-effort screenshot/print warnings for the
 *    events browsers actually expose (PrintScreen keydown, macOS screenshot
 *    shortcuts, Ctrl/Cmd+P) plus the print stylesheet class.
 * 3. `useConfidentialStamp` — identity/institution/time source shared by the
 *    watermark and the guard.
 *
 * Browsers cannot reliably detect operating-system screenshots or external
 * screen recorders; this module never claims otherwise and only reacts to
 * events the page can genuinely observe.
 */
import { useEffect, useMemo, useState } from 'react'
import { useMeContext } from '@hooks/useMeContext'
import { useAuthStore } from '@store/authStore'

/** Class added to <html> while a confidential paper surface is mounted. */
export const CONFIDENTIAL_PRINT_CLASS = 'ia-confidential-paper'

export const CONFIDENTIAL_WARNING = {
  title: 'Confidential Examination Material',
  lines: [
    'Screenshot or copying of this examination paper is not permitted.',
    'This activity may be recorded for security and auditing purposes.',
  ],
} as const

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function formatStampTime(date: Date): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

/**
 * Identity, institution and minute-accurate timestamp for the watermark.
 * Recomputes when Firebase identity, institution context or the minute change.
 */
export function useConfidentialStamp(): string[] {
  const { data: me } = useMeContext()
  const user = useAuthStore((state) => state.user)
  const role = useAuthStore((state) => state.role)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const identity = user?.email || user?.displayName || role || 'Signed-in user'
  const institution =
    me?.institution?.display_name ||
    me?.institution?.name ||
    me?.institution?.legal_name ||
    me?.tenant_id ||
    'Institution'

  return useMemo(
    () => [identity, institution, formatStampTime(now)],
    [identity, institution, now],
  )
}
