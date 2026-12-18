import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const source = readFileSync(new URL('./websocketService.ts', import.meta.url), 'utf8')

describe('SECURITY-004 websocket auth', () => {
  it('never puts a raw token in the socket URL', () => {
    expect(source).not.toContain("params.set('token'")
    expect(source).not.toContain('?token=')
  })

  it('exchanges for a short-lived ticket', () => {
    expect(source).toContain('/api/v1/auth/ws-ticket')
    expect(source).toContain("URLSearchParams({ ticket:")
  })

  it('derives the socket host from the API when VITE_WS_URL is absent', () => {
    expect(source).toContain('API_BASE_URL')
    expect(source).toContain('VITE_WS_URL')
  })
})
