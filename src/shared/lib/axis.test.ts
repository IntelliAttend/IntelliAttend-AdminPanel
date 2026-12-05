import { describe, expect, it } from 'vitest'
import { mapRoleToAxis, resolveAxis } from '@shared/lib/axis'

describe('axis resolution', () => {
  it('maps the legacy roles', () => {
    expect(mapRoleToAxis('admin')).toBe('academic')
    expect(mapRoleToAxis('super_admin')).toBe('infra')
    expect(mapRoleToAxis('institution_admin')).toBe('infra')
    expect(mapRoleToAxis('hod')).toBe('hod')
    expect(mapRoleToAxis('principal')).toBe('oversight')
  })

  it('prefers the server-defined axis over the Firebase claim and the map', () => {
    expect(resolveAxis('admin', { clearance_axis: 'operational' }, 'custom_axis'))
      .toBe('custom_axis')
  })

  it('maps every accounts persona onto the accounts axis', () => {
    for (const persona of [
      'accounts',
      'accounts_admin',
      'accounts_accountant',
      'accounts_manager',
      'accounts_auditor',
      'accounts_read_only',
    ]) {
      expect(mapRoleToAxis(persona)).toBe('accounts')
    }
  })

  it('falls back to the Firebase claim, then the role map', () => {
    expect(resolveAxis('admin', { clearance_axis: 'operational' })).toBe('operational')
    expect(resolveAxis('faculty', undefined)).toBe('faculty')
  })
})
