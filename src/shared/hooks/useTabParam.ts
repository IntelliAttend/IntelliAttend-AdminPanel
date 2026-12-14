import { useSearchParams } from 'react-router-dom'

/**
 * UI-010: tab state lives in the URL (?tab=N) so deep links, refresh and
 * browser history all work. Falls back to a default index for invalid values.
 */
export function useTabParam(
  defaultIndex = 0,
): [number, (next: number) => void] {
  const [params, setParams] = useSearchParams()
  const raw = Number(params.get('tab'))
  const active = Number.isInteger(raw) && raw >= 0 ? raw : defaultIndex

  const setActive = (next: number) => {
    setParams(
      (prev) => {
        const updated = new URLSearchParams(prev)
        updated.set('tab', String(next))
        return updated
      },
      { replace: true },
    )
  }
  return [active, setActive]
}
