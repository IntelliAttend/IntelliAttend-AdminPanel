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

  it('keeps super_admin on infra even with a legacy faculty claim', () => {
    expect(resolveAxis('super_admin', { clearance_axis: 'faculty' })).toBe('infra')
    expect(resolveAxis('super_admin', { clearance_axis: 'faculty' }, 'academic')).toBe('infra')
  })

  it('falls back to the Firebase claim, then the role map', () => {
    expect(resolveAxis('admin', { clearance_axis: 'operational' })).toBe('operational')
    expect(resolveAxis('faculty', undefined)).toBe('faculty')
  })
})
