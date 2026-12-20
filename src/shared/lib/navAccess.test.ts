import { describe, expect, it } from 'vitest'
import { isRouteAllowedByNavigation, type NavRoute } from './navAccess'

const NAV: NavRoute[] = [
  { route: '/dashboard/academic' },
  { route: '/dashboard/academic/admissions' },
  { route: '/dashboard/accounts/vouchers' },
  { route: '/platform/id-cards' },
]
const LAYOUTS = ['/dashboard/academic']

describe('isRouteAllowedByNavigation', () => {
  it('allows an exact navigation route', () => {
    expect(isRouteAllowedByNavigation('/dashboard/academic/admissions', NAV, LAYOUTS)).toBe(true)
  })

  it('allows a nested detail route under an allowed leaf route', () => {
    expect(isRouteAllowedByNavigation('/dashboard/accounts/vouchers/123', NAV, LAYOUTS)).toBe(true)
    expect(isRouteAllowedByNavigation('/dashboard/accounts/vouchers/new', NAV, LAYOUTS)).toBe(true)
  })

  it('does not let a layout root authorise arbitrary child feature URLs', () => {
    expect(isRouteAllowedByNavigation('/dashboard/academic/leave', NAV, LAYOUTS)).toBe(false)
    expect(isRouteAllowedByNavigation('/dashboard/academic', NAV, LAYOUTS)).toBe(true)
  })

  it('gates a route that is not in the navigation list', () => {
    expect(isRouteAllowedByNavigation('/dashboard/hostel', NAV, LAYOUTS)).toBe(false)
  })

  it('does not confuse sibling prefixes', () => {
    expect(isRouteAllowedByNavigation('/dashboard/accounts/vouchers-extra', NAV, LAYOUTS)).toBe(false)
  })

  it('fails open while the context navigation has not loaded', () => {
    expect(isRouteAllowedByNavigation('/dashboard/hostel', undefined, LAYOUTS)).toBe(true)
    expect(isRouteAllowedByNavigation('/dashboard/hostel', [], LAYOUTS)).toBe(true)
  })

  it('tolerates trailing slashes', () => {
    expect(isRouteAllowedByNavigation('/dashboard/academic/admissions/', NAV, LAYOUTS)).toBe(true)
  })
})
