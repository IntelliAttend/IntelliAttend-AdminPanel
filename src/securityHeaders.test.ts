import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const headers = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8')

describe('SECURITY-009 SPA headers', () => {
  it('denies framing and MIME sniffing', () => {
    expect(headers).toContain('X-Frame-Options: DENY')
    expect(headers).toContain('X-Content-Type-Options: nosniff')
    expect(headers).toContain("frame-ancestors 'none'")
  })

  it('sets a Content-Security-Policy', () => {
    expect(headers).toContain('Content-Security-Policy:')
  })
})
