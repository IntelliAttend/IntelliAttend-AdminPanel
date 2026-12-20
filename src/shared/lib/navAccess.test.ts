import { describe, expect, it } from 'vitest'
import { isRouteAllowedByNavigation, type NavRoute } from './navAccess'

const NAV: NavRoute[] = [
  { route: '/dashboard/academic' },
  { route: '/dashboard/academic/admissions' },
  { route: '/dashboard/accounts/vouchers' },
  { route: '/platform/id-cards' },
]

describe('isRouteAllowedByNavigation', () => {
  it('allows an exact navigation route', () => {
    expect(isRouteAllowedByNavigation('/dashboard/academic/admissions', NAV)).toBe(true)
  })

  it('allows a nested detail route under an allowed list route', () => {
    expect(isRouteAllowedByNavigation('/dashboard/accounts/vouchers/123', NAV)).toBe(true)
    expect(isRouteAllowedByNavigation('/dashboard/accounts/vouchers/new', NAV)).toBe(true)
  })

  it('allows a child of a layout route', () => {
    expect(isRouteAllowedByNavigation('/dashboard/academic/students', NAV)).toBe(true)
  })

  it('gates a route that is not in the navigation list', () => {
    expect(isRouteAllowedByNavigation('/dashboard/hostel', NAV)).toBe(false)
    expect(isRouteAllowedByNavigation('/dashboard/accounts/hostel-entry', NAV)).toBe(false)
  })

  it('does not confuse sibling prefixes', () => {
    expect(isRouteAllowedByNavigation('/dashboard/accounts/vouchers-extra', NAV)).toBe(false)
  })

  it('fails open while the context navigation has not loaded', () => {
    expect(isRouteAllowedByNavigation('/dashboard/hostel', undefined)).toBe(true)
    expect(isRouteAllowedByNavigation('/dashboard/hostel', [])).toBe(true)
  })

  it('tolerates trailing slashes', () => {
    expect(isRouteAllowedByNavigation('/dashboard/academic/admissions/', NAV)).toBe(true)
  })
})
