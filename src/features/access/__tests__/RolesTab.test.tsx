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
    value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, String(v)) }, removeItem: (k: string) => { store.delete(k) }, clear: () => { store.clear() }, key: (i: number) => Array.from(store.keys())[i] ?? null, get length() { return store.size } },
  })
})

vi.mock('../hooks/useAccessConsole', () => ({
  useRoles: () => ({ data: [{ role_key: 'super_admin', name: 'Super Admin', scope_class: 'platform', is_system: true, rank: 100, holders: 1 }, { role_key: 'admin', name: 'Admin', scope_class: 'institution', is_system: true, rank: 90, holders: 1 }], isLoading: false, isPending: false, isFetching: false, error: null, refetch: async () => ({}) }),
  useRoleTemplates: () => ({ data: { templates: [] }, isLoading: false }),
  usePermissionCatalog: () => ({ data: { modules: [], standard_actions: [] }, isLoading: false }),
  useAccessMutations: () => ({ updateRole: { mutate: () => {} }, createRole: { mutate: () => {} }, deleteRole: { mutate: () => {} }, cloneRole: { mutate: () => {} }, resetRole: { mutate: () => {} } }),
}))

vi.mock('../api/accessApi', () => ({ accessApi: { listRoles: async () => [] }, formatAccessError: (e: any) => e?.message ?? 'err' }))
vi.mock('@store/authStore', () => ({ useAuthStore: (selector: any) => selector({ token: 't', logout: () => {} }) }))
vi.mock('@hooks/useMeContext', () => ({ useMeContext: () => ({ data: { must_change_password: false, role_axis: 'academic', permissions: ['role:manage'], navigation: [{ route: '/dashboard/access' }] }, isLoading: false, isError: false, refetch: async () => ({}) }) }))

const qc = new QueryClient()
const theme = createTheme()
function wrap(node: React.ReactNode) { return renderToString(<QueryClientProvider client={qc}><ThemeProvider theme={theme}><MemoryRouter>{node}</MemoryRouter></ThemeProvider></QueryClientProvider>) }

import RolesTab from '../components/RolesTab'

describe('RolesTab', () => {
  it('hides super_admin/platform roles', () => {
    const html = wrap(<RolesTab institutionId="inst" />)
    expect(html).not.toContain('Super Admin')
    expect(html).toContain('Admin')
  })
})
