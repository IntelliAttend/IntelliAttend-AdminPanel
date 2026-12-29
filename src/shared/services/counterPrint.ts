/** Fast path: sends an authorized plain-text document to the paired local print agent. */
const BRIDGE_URL = 'http://127.0.0.1:17890'
export const COUNTER_PRINT_TOKEN_KEY = 'ia.printBridgeToken'

async function getPairingToken(): Promise<string | null> {
  const stored = localStorage.getItem(COUNTER_PRINT_TOKEN_KEY)
  if (stored) return stored
  try {
    const res = await fetch(`${BRIDGE_URL}/pair`)
    if (!res.ok) return null
    const data = (await res.json()) as { token?: string }
    if (!data.token) return null
    localStorage.setItem(COUNTER_PRINT_TOKEN_KEY, data.token)
    return data.token
  } catch {
    return null
  }
}

/** Chrome requires an explicit local-network-access grant from a user gesture. */
export async function ensureLocalNetworkAccess(): Promise<boolean> {
  const perms = navigator.permissions as Permissions & {
    request?: (descriptor: PermissionDescriptor) => Promise<PermissionStatus>
  }
  if (!perms?.request) return true
  try {
    const status = await perms.request({ name: 'local-network-access' as PermissionName })
    return status.state === 'granted'
  } catch {
    return true // browsers that do not implement this permission proceed normally
  }
}

export async function printViaCounterAgent(text: string, idempotencyKey: string): Promise<boolean> {
  if (!(await ensureLocalNetworkAccess())) return false
  let token = await getPairingToken()
  if (!token) return false
  const send = async (authToken: string) => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 2500)
    try {
      const res = await fetch(`${BRIDGE_URL}/print`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
          'X-IA-Idempotency': idempotencyKey,
        },
        body: JSON.stringify({ text, idempotencyKey }),
        signal: controller.signal,
      })
      return res.ok
    } catch {
      return false
    } finally {
      window.clearTimeout(timer)
    }
  }
  if (await send(token)) return true
  // Stored token may be stale after an agent reinstall — re-pair once.
  localStorage.removeItem(COUNTER_PRINT_TOKEN_KEY)
  token = await getPairingToken()
  return token ? send(token) : false
}
