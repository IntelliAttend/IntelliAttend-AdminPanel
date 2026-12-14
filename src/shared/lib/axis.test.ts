import { describe, expect, it } from 'vitest'
import { mapRoleToAxis, resolveAxis } from './axis'

describe('UI-031 tenant-owned role names', () => {
  it('falls back to a usable axis for institution-defined roles', () => {
    expect(mapRoleToAxis('campus_coordinator')).toBe('academic')
    expect(mapRoleToAxis(null)).toBe('unknown')
  })

  it('keeps server axis authoritative over the legacy map', () => {
    expect(resolveAxis('campus_coordinator', {}, 'student')).toBe('student')
    expect(resolveAxis('admin', { clearance_axis: 'faculty' }, 'academic')).toBe('academic')
    expect(resolveAxis('super_admin', {}, 'academic')).toBe('infra')
  })
})
