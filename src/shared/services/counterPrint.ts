/** Fast path: sends exact plain-text receipt to the local IntelliAttend Print Agent. */
const BRIDGE_URL = 'http://127.0.0.1:17890'
const TOKEN_KEY = 'ia.printBridgeToken'

async function pair(): Promise<string | null> {
  try {
    const res = await fetch(`${BRIDGE_URL}/pair`)
    if (!res.ok) return null
    const { token } = (await res.json()) as { token?: string }
    if (token) localStorage.setItem(TOKEN_KEY, token)
    return token || null
  } catch {
    return null
  }
}

export async function printViaCounterAgent(text: string, idempotencyKey: string): Promise<boolean> {
  const send = async (token: string) => {
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => ctrl.abort(), 4000)
    try {
      const res = await fetch(`${BRIDGE_URL}/print`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-IA-Idempotency': idempotencyKey,
        },
        body: JSON.stringify({ text, idempotencyKey }),
        signal: ctrl.signal,
      })
      return res.ok
    } catch {
      return false
    } finally {
      window.clearTimeout(timer)
    }
  }
  const token = localStorage.getItem(TOKEN_KEY) || (await pair())
  if (!token) return false
  if (await send(token)) return true
  localStorage.removeItem(TOKEN_KEY)
  const refreshed = await pair()
  return refreshed ? send(refreshed) : false
}
