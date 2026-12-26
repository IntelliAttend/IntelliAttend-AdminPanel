/**
 * Warn before losing unsaved designer changes.
 *
 * BrowserRouter has no data-router blocker, so this covers the two ways a user
 * can actually leave: closing/reloading the tab (`beforeunload`) and clicking
 * any same-origin link. The page renders a MUI dialog for the pending link and
 * calls `confirmLeave` only when the user chooses to discard.
 */
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

export interface UnsavedChangesGuard {
  /** Destination waiting for confirmation, or null when nothing is pending. */
  pendingHref: string | null
  /** Navigate away immediately (used when the page is not dirty). */
  requestLeave: (href: string) => void
  /** Discard edits and continue to the pending destination. */
  confirmLeave: () => void
  /** Stay on the designer. */
  cancelLeave: () => void
}

export function useUnsavedChangesGuard(dirty: boolean): UnsavedChangesGuard {
  const navigate = useNavigate()
  const [pendingHref, setPendingHref] = useState<string | null>(null)

  const requestLeave = useCallback(
    (href: string) => {
      if (dirty) setPendingHref(href)
      else navigate(href)
    },
    [dirty, navigate],
  )

  const confirmLeave = useCallback(() => {
    const href = pendingHref
    setPendingHref(null)
    if (href) navigate(href)
  }, [navigate, pendingHref])

  const cancelLeave = useCallback(() => setPendingHref(null), [])

  useEffect(() => {
    if (!dirty) return

    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }

    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return
      }
      const anchor = (event.target as HTMLElement | null)?.closest?.('a[href]')
      if (!(anchor instanceof HTMLAnchorElement)) return
      if (anchor.target === '_blank' || anchor.hasAttribute('download')) return

      const href = anchor.getAttribute('href')
      if (!href || href.startsWith('#')) return

      const url = new URL(anchor.href, window.location.href)
      if (url.origin !== window.location.origin) return
      if (url.pathname === window.location.pathname && url.search === window.location.search) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      setPendingHref(url.pathname + url.search + url.hash)
    }

    window.addEventListener('beforeunload', onBeforeUnload)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      document.removeEventListener('click', onClick, true)
    }
  }, [dirty])

  return { pendingHref, requestLeave, confirmLeave, cancelLeave }
}
