import { describe, expect, it } from 'vitest'
import { loginPathForPathname } from './authRouting'

describe('loginPathForPathname (QE-022)', () => {
  it('routes student-expenses portal sessions back to the portal login', () => {
    expect(loginPathForPathname('/student-expenses/dashboard')).toBe('/student-expenses/login')
    expect(loginPathForPathname('/student-expenses/login')).toBe('/student-expenses/login')
  })

  it('routes everything else to the staff login', () => {
    expect(loginPathForPathname('/dashboard/accounts')).toBe('/login')
    expect(loginPathForPathname('/login')).toBe('/login')
    expect(loginPathForPathname('/')).toBe('/login')
  })
})
