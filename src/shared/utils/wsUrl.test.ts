import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildTicketWsUrl,
  isLegacyTokenMode,
  isWsTicketMode,
  legacyTokenAllowed,
} from './wsUrl'

describe('wsUrl (QE-002 / RC-01a)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('builds a ticket URL without any bearer token', () => {
    const url = buildTicketWsUrl('wss://example.test/ws', 'abc123ticket')
    expect(url).toBe('wss://example.test/ws?ticket=abc123ticket')
    expect(url).not.toContain('token=')
    expect(url).not.toContain('Bearer')
  })

  it('includes session_id when scoped', () => {
    const url = buildTicketWsUrl('wss://example.test/ws', 't1', 'sess-9')
    expect(url).toContain('ticket=t1')
    expect(url).toContain('session_id=sess-9')
  })

  it('ticket mode is the default (no env flag needed)', () => {
    vi.stubEnv('VITE_WS_AUTH', '')
    expect(isWsTicketMode()).toBe(true)
    expect(isLegacyTokenMode()).toBe(false)
  })

  it('legacy token mode is a dev-only opt-in', () => {
    // Vitest runs as a dev build (DEV=true): explicit opt-in selects legacy.
    vi.stubEnv('VITE_WS_AUTH', 'token')
    expect(isLegacyTokenMode()).toBe(true)
    expect(isWsTicketMode()).toBe(false)
  })

  it('production mode can never select the legacy token path (pure gate)', () => {
    // Simulates a production build (DEV=false) even with VITE_WS_AUTH=token:
    // the predicate must refuse, which is what makes the production branch
    // unreachable in the compiled bundle.
    expect(legacyTokenAllowed(false, 'token')).toBe(false)
    expect(legacyTokenAllowed(false, 'ticket')).toBe(false)
    expect(legacyTokenAllowed(false, undefined)).toBe(false)
    expect(legacyTokenAllowed(true, 'token')).toBe(true)
    expect(legacyTokenAllowed(true, undefined)).toBe(false)
  })

  it('omits session_id when not scoped', () => {
    expect(buildTicketWsUrl('wss://example.test/ws', 't1')).toBe('wss://example.test/ws?ticket=t1')
  })

  it('URL-encodes ticket and session_id', () => {
    const url = buildTicketWsUrl('wss://example.test/ws', 'a&b=c', 'sess 1')
    expect(url).toContain('ticket=a%26b%3Dc')
    expect(url).toContain('session_id=sess+1')
    expect(url).not.toContain('token=')
  })
})
