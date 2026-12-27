import { describe, expect, it } from 'vitest'
import { findRouteModule, isRouteAllowedByNavigation, resolveNavPath, type NavRoute } from './navAccess'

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

  it('fails closed while the context navigation has not loaded', () => {
    expect(isRouteAllowedByNavigation('/dashboard/hostel', undefined, LAYOUTS)).toBe(false)
    expect(isRouteAllowedByNavigation('/dashboard/hostel', [], LAYOUTS)).toBe(false)
  })

  it('tolerates trailing slashes', () => {
    expect(isRouteAllowedByNavigation('/dashboard/academic/admissions/', NAV, LAYOUTS)).toBe(true)
  })
})

describe('resolveNavPath', () => {
  it('maps the canonical SmartBoards path back to the caller axis nav entry', () => {
    const nav: NavRoute[] = [{ route: '/dashboard/hod/smartboards' }]
    expect(resolveNavPath('/dashboard/infrastructure/smartboards', nav)).toBe('/dashboard/hod/smartboards')
    expect(isRouteAllowedByNavigation(resolveNavPath('/dashboard/infrastructure/smartboards', nav), nav, [])).toBe(true)
  })

  it('keeps the canonical path when the caller has no SmartBoards nav entry', () => {
    expect(resolveNavPath('/dashboard/infrastructure/smartboards', NAV)).toBe('/dashboard/infrastructure/smartboards')
    expect(isRouteAllowedByNavigation(resolveNavPath('/dashboard/infrastructure/smartboards', NAV), NAV, [])).toBe(false)
  })
})

describe('findRouteModule', () => {
  const routeModules = {
    '/dashboard/academic': 'academics',
    '/dashboard/academic/admissions': 'admissions',
    '/dashboard/infrastructure/platform': 'platform',
  }

  it('uses the longest matching route prefix', () => {
    expect(findRouteModule('/dashboard/academic/admissions/new', routeModules)).toBe('admissions')
    expect(findRouteModule('/dashboard/academic/fees', routeModules)).toBe('academics')
    expect(findRouteModule('/dashboard/infrastructure/platform/', routeModules)).toBe('platform')
  })

  it('does not confuse sibling prefixes and tolerates missing maps', () => {
    expect(findRouteModule('/dashboard/academic/admissions-extra', routeModules)).toBe('academics')
    expect(findRouteModule('/dashboard/hostel', routeModules)).toBeNull()
    expect(findRouteModule('/dashboard/hostel', undefined)).toBeNull()
  })
})
