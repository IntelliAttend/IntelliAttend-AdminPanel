/** Fast path: sends an authorized plain-text document to the paired local print agent. */
const BRIDGE_URL = 'http://127.0.0.1:17890'

export const COUNTER_PRINT_TOKEN_KEY = 'ia.printBridgeToken'

export async function printViaCounterAgent(text: string, idempotencyKey: string): Promise<boolean> {
  const token = localStorage.getItem(COUNTER_PRINT_TOKEN_KEY)
  if (!token) return false
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 2500)
  try {
    const res = await fetch(`${BRIDGE_URL}/print`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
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
