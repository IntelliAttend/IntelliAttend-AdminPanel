import { describe, it, expect } from 'vitest'
import { dashboardVisibility } from './dashboardVisibility'

describe('dashboardVisibility', () => {
  it('admissions-only user sees no setup, KPIs, fees or sections', () => {
    const v = dashboardVisibility(['admission:view', 'admission:submit'], ['admissions'])
    expect(v.setupKeys).toEqual([])
    expect(v.totalStudents).toBe(false)
    expect(v.totalFaculty).toBe(false)
    expect(v.attendance).toBe(false)
    expect(v.feeCollection).toBe(false)
    expect(v.sectionsSessions).toBe(false)
  })
  it('institution admin sees setup and authorized cards', () => {
    const v = dashboardVisibility(
      ['academic:manage', 'config:update', 'student:view', 'fee:view', 'attendance:view'],
      ['attendance_core', 'fees', 'admin_console'],
    )
    expect(v.setupKeys).toEqual(['campus', 'course', 'section', 'fee'])
    expect(v.totalStudents).toBe(true)
    expect(v.attendance).toBe(true)
    expect(v.feeCollection).toBe(true)
  })
})
