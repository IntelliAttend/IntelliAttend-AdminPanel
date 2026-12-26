import { describe, expect, it } from 'vitest'
import { resolveAxis } from '@shared/lib/axis'

describe('axis resolution', () => {
  it('prefers the server-defined axis over the Firebase claim', () => {
    expect(resolveAxis('admin', { clearance_axis: 'operational' }, 'custom_axis'))
      .toBe('custom_axis')
  })

  it('keeps super_admin on infra even with a legacy faculty claim', () => {
    expect(resolveAxis('super_admin', { clearance_axis: 'faculty' })).toBe('infra')
    expect(resolveAxis('super_admin', { clearance_axis: 'faculty' }, 'academic')).toBe('infra')
  })

  it('falls back to the Firebase claim, then a neutral default', () => {
    expect(resolveAxis('admin', { clearance_axis: 'operational' })).toBe('operational')
    expect(resolveAxis('institution_defined_role', undefined)).toBe('academic')
  })

  it('keeps the server axis authoritative for institution-defined roles', () => {
    expect(resolveAxis('campus_coordinator', {}, 'student')).toBe('student')
  })
})
