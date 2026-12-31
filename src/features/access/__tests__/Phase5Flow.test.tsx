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
})

const genericResult: any = {
  data: [],
  isLoading: false,
  isPending: false,
  isFetching: false,
  error: null,
  refetch: async () => ({}),
  mutate: () => {},
  mutateAsync: async () => ({}),
  reset: () => {},
}

vi.mock('../hooks/useAccessConsole', () => ({
  useRoles: () => genericResult,
  useAssignments: () => genericResult,
  useAccessMutations: () => ({
    provision: { mutateAsync: async () => ({ temp_password: 'tmp' }), isPending: false },
    createAssignment: { mutate: () => {}, isPending: false },
    deleteAssignment: { mutate: () => {}, isPending: false },
  }),
  useInvitations: () => genericResult,
  useInvitationMutations: () => ({
    create: { mutateAsync: async () => ({ invite_token: 'tok' }), isPending: false },
    revoke: { mutate: () => {}, isPending: false },
  }),
  useAcceptInvitation: () => ({ mutateAsync: async () => ({ success: true }), isPending: false }),
  useChangePassword: () => ({ mutateAsync: async () => ({ success: true }), isPending: false }),
}))

vi.mock('../api/accessApi', () => ({
  accessApi: {
    listRoles: async () => [],
    listHostels: async () => [],
    listStockLocations: async () => [],
    provision: async () => ({ temp_password: 'tmp' }),
    createInvitation: async () => ({ invite_token: 'tok' }),
  },
  formatAccessError: (e: any) => e?.message ?? 'err',
}))

vi.mock('@store/authStore', () => ({
  useAuthStore: (selector: any) => selector({ token: 't', logout: () => {} }),
}))

vi.mock('@hooks/useMeContext', () => ({
  useMeContext: () => ({ data: { must_change_password: true, role_axis: 'academic', permissions: [] }, isLoading: false, isError: false, refetch: async () => ({}) }),
}))

const qc = new QueryClient()
const theme = createTheme()

function wrap(node: React.ReactNode) {
  return renderToString(
    <QueryClientProvider client={qc}>
      <ThemeProvider theme={theme}>
        <MemoryRouter>{node}</MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

import ForcePasswordChangePage from '@features/auth/pages/ForcePasswordChangePage'
import AcceptInvitationPage from '../pages/AcceptInvitationPage'
import ProvisionStaffModal from '../components/ProvisionStaffModal'
import InviteStaffModal from '../components/InviteStaffModal'
import InvitationsPanel from '../components/InvitationsPanel'
import MultiRoleEditorDrawer from '../components/MultiRoleEditorDrawer'

describe('Phase5 smoke', () => {
  it('ForcePasswordChangePage renders', () => { expect(wrap(<ForcePasswordChangePage />)).toContain('Change your password') })
  it('AcceptInvitationPage renders', () => { expect(wrap(<AcceptInvitationPage />)).toContain('Accept Invitation') })
  it('ProvisionStaffModal renders', () => { expect(() => wrap(<ProvisionStaffModal open={true} onClose={() => {}} institutionId="inst" />)).not.toThrow() })
  it('InviteStaffModal renders', () => { expect(() => wrap(<InviteStaffModal open={true} onClose={() => {}} institutionId="inst" />)).not.toThrow() })
  it('InvitationsPanel renders', () => { expect(wrap(<InvitationsPanel institutionId="inst" />)).toContain('Invite Staff') })
  it('MultiRoleEditorDrawer renders', () => { expect(() => wrap(<MultiRoleEditorDrawer open={true} user={{ id: 'u', name: 'U' }} onClose={() => {}} institutionId="inst" />)).not.toThrow() })
})
