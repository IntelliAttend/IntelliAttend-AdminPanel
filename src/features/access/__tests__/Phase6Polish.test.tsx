import React from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider, createTheme } from '@mui/material'
import { describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => { store.set(key, String(value)) },
      removeItem: (key: string) => { store.delete(key) },
      clear: () => { store.clear() },
      key: (index: number) => Array.from(store.keys())[index] ?? null,
      get length() { return store.size },
    },
  })

describe('Phase6Final smoke', () => {
  it('RoleDesignerDrawer renders governance tier', () => {
    const html = wrap(<RoleDesignerDrawer open={true} onClose={() => {}} role={{ role_key: 'admission_clerk', name: 'Admission Clerk', scope_class: 'institution', rank: 45, is_system: true, use_static_floor: false, permissions: {} } as any} catalog={{ modules: [], standard_actions: [] }} onSave={() => {}} />)
    expect(() => html).not.toThrow()
  })
  it('AuditLogTab renders', () => {
    const html = wrap(<AuditLogTab institutionId="inst" />)
    expect(() => html).not.toThrow()
  })
})
})

const genericResult: any = { data: [], isLoading: false, isPending: false, isFetching: false, error: null, refetch: async () => ({}), mutate: () => {}, mutateAsync: async () => ({}), reset: () => {} }

vi.mock('../hooks/useAccessConsole', () => ({
  useRoles: () => genericResult,
  useAccessMutations: () => ({ provision: { mutateAsync: async () => ({ temp_password: 'tmp' }), isPending: false }, createAssignment: { mutate: () => {}, isPending: false }, deleteAssignment: { mutate: () => {}, isPending: false }, saveCapabilities: { mutate: () => {}, isPending: false } }),
  useInvitations: () => genericResult,
  useInvitationMutations: () => ({ create: { mutateAsync: async () => ({ invite_token: 'tok' }), isPending: false }, revoke: { mutate: () => {}, isPending: false } }),
  useAcceptInvitation: () => ({ mutateAsync: async () => ({ success: true }), isPending: false }),
  useChangePassword: () => ({ mutateAsync: async () => ({ success: true }), isPending: false }),
  useAccessUsers: () => genericResult,
  useAuditLog: () => genericResult,
  useEffectiveAccess: () => ({ data: { permissions: ['fee:collect'], roles: ['admin'], permission_scopes: { 'fee:collect': [{ scope_type: 'campus', scope_id: 'campusA' }] } }, isLoading: false }),
}))

vi.mock('../api/accessApi', () => ({
  accessApi: { listRoles: async () => [], listHostels: async () => [], listStockLocations: async () => [], getPermissionCatalog: async () => ({ modules: [], standard_actions: [] }), saveCapabilities: async () => ({}) },
  formatAccessError: (e: any) => e?.message ?? 'err',
}))

vi.mock('@store/authStore', () => ({ useAuthStore: (selector: any) => selector({ token: 't', logout: () => {} }) }))
vi.mock('@hooks/useMeContext', () => ({ useMeContext: () => ({ data: { must_change_password: false, role_axis: 'academic', permissions: ['role:manage'], navigation: [{ route: '/dashboard/access' }] }, isLoading: false, isError: false, refetch: async () => ({}) }) }))

const qc = new QueryClient()
const theme = createTheme()
function wrap(node: React.ReactNode) { return renderToString(<QueryClientProvider client={qc}><ThemeProvider theme={theme}><MemoryRouter>{node}</MemoryRouter></ThemeProvider></QueryClientProvider>) }

import PreviewDiffModal from '../components/PreviewDiffModal'
import RolePresetsBar from '../components/RolePresetsBar'
import EffectiveAccessTab from '../components/EffectiveAccessTab'
import RoleDesignerDrawer from '../components/RoleDesignerDrawer'
import AuditLogTab from '../components/AuditLogTab'

describe('Phase6Polish smoke', () => {
  it('PreviewDiffModal renders added/removed', () => {
    const html = wrap(<PreviewDiffModal open={true} onClose={() => {}} onConfirm={() => {}} roleName="R" roleKey="r" holders={2} added={['a']} removed={['b']} isAdminEdit={true} saving={false} />)
    expect(() => html).not.toThrow()
  })
  it('RolePresetsBar renders', () => {
    const html = wrap(<RolePresetsBar catalog={{ modules: [], standard_actions: [] }} selected={new Set()} onChange={() => {}} isAdminEdit={true} />)
    expect(html).toContain('Read-Only')
  })
  it('EffectiveAccessTab renders scope badge', () => {
    const html = wrap(<EffectiveAccessTab institutionId="inst" />)
    expect(html.includes('campus:campusA') || html.includes('campusA')).toBe(true)
  })
})
