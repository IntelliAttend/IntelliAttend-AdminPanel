/**
 * Cross-tab auth coordination.
 *
 * Firebase shares its auth state across tabs via IndexedDB, but the
 * `ia_explicit_logout` marker lives in per-tab sessionStorage. Without
 * coordination, a stale marker in an idle tab calls `auth.signOut()` when
 * Firebase syncs a fresh sign-in to that tab — signing out every other tab
 * and bouncing the active user back to /login.
 */
export type AuthSyncMessage = { type: 'signed-in' | 'signed-out' }

const CHANNEL_NAME = 'ia-auth-session'
const STORAGE_KEY = 'ia_auth_sync'

let channel: BroadcastChannel | null = null

const getChannel = (): BroadcastChannel | null => {
  if (typeof BroadcastChannel === 'undefined') return null
  if (!channel) channel = new BroadcastChannel(CHANNEL_NAME)
  return channel
}

export const broadcastAuthEvent = (type: AuthSyncMessage['type']): void => {
  getChannel()?.postMessage({ type } satisfies AuthSyncMessage)
  // Fallback for environments without BroadcastChannel.
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ type, at: Date.now() }))
  } catch {
    /* storage unavailable */
  }
}

export const subscribeAuthEvents = (
  onMessage: (message: AuthSyncMessage) => void,
): (() => void) => {
  const ch = getChannel()
  const onChannelMessage = (event: MessageEvent<AuthSyncMessage>) => {
    const data = event.data
    if (data && (data.type === 'signed-in' || data.type === 'signed-out')) {
      onMessage(data)
    }
  }
  ch?.addEventListener('message', onChannelMessage)

  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return
    try {
      const parsed = JSON.parse(event.newValue) as AuthSyncMessage & { at?: number }
      if (
        (parsed.type === 'signed-in' || parsed.type === 'signed-out') &&
        (typeof parsed.at !== 'number' || Date.now() - parsed.at < 5000)
      ) {
        onMessage({ type: parsed.type })
      }
    } catch {
      /* ignore malformed payloads */
    }
  }
  window.addEventListener('storage', onStorage)

  return () => {
    ch?.removeEventListener('message', onChannelMessage)
    window.removeEventListener('storage', onStorage)
  }
}
