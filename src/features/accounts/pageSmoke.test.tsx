/**
 * Route smoke tests for Accounts sub-pages that previously had UI coverage gaps.
 *
 * No browser/E2E runner is configured in this repo (no Playwright/Cypress and
 * no Testing Library), so these tests server-render each page with its data
 * hooks mocked to an empty/loading state and assert the page heading renders.
 * They guard route→page→heading wiring (the failure mode seen in manual
 * testing) without duplicating the API/service tests in the backend suite.
 */
import React from 'react'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider, createTheme } from '@mui/material'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs'
import { describe, expect, it, vi } from 'vitest'

// Several transitive imports initialise zustand stores that read
// localStorage at module scope; shim it before those modules load.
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

const genericResult = {
  data: undefined,
  isLoading: false,
  isPending: false,
  isFetching: false,
  error: null,
  refetch: async () => ({}),
  mutate: () => {},
  mutateAsync: async () => ({}),
  reset: () => {},
}

const capabilitiesStub = new Proxy(
  {},
  {
    get: (_target, prop) => (prop === 'then' ? undefined : false),
  },
)

vi.mock('../hooks/useAccounts', () =>
  new Proxy(
    {},
    {
      get: (_target, prop) =>
        prop === 'useAccountsCapabilities'
          ? () => capabilitiesStub
          : () => genericResult,
    },
  ),
)

vi.mock('@hooks/useMeContext', () => ({
  useMeContext: () => ({ data: undefined, isLoading: false }),
  useEffectiveAxis: () => 'accounts',
}))

vi.mock('@config/apiClient', () => ({
  default: {
    get: async () => ({ data: undefined }),
    post: async () => ({ data: undefined }),
    put: async () => ({ data: undefined }),
    delete: async () => ({ data: undefined }),
    request: async () => ({ data: undefined }),
    interceptors: { request: { use: () => {} }, response: { use: () => {} } },
  },
  API_BASE_URL: 'http://localhost:8000',
}))

import Fuel from './pages/Fuel'
import FuelEntry from './pages/FuelEntry'
import ManageFuel from './pages/ManageFuel'
import FuelReport from './pages/FuelReport'
import FuelMasters from './pages/FuelMasters'
import ToBeClearedCheques from './pages/ToBeClearedCheques'
import SentForClearanceCheques from './pages/SentForClearanceCheques'
import AccountsChart from './pages/AccountsChart'
import Settings from './pages/Settings'
import VoucherForm from './pages/VoucherForm'

const theme = createTheme()

function renderPage(element: React.ReactElement): string {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderToString(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <ThemeProvider theme={theme}>
          <LocalizationProvider dateAdapter={AdapterDayjs}>{element}</LocalizationProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('accounts sub-page headings (route smoke)', () => {
  it('renders Fuel Register heading on the register page', () => {
    expect(renderPage(<Fuel />)).toContain('Fuel Register')
  })

  it('renders Fuel Entry heading on the entry page', () => {
    expect(renderPage(<FuelEntry />)).toContain('Fuel Entry')
  })

  it('renders Manage Fuel', () => {
    expect(renderPage(<ManageFuel />)).toContain('Manage Fuel')
  })

  it('renders Fuel Report', () => {
    expect(renderPage(<FuelReport />)).toContain('Fuel Report')
  })

  it('renders Fuel Masters', () => {
    expect(renderPage(<FuelMasters />)).toContain('Fuel Masters')
  })

  it('renders To Be Cleared Cheques', () => {
    expect(renderPage(<ToBeClearedCheques />)).toContain('To Be Cleared Cheques')
  })

  it('renders Sent for Clearance Cheques', () => {
    expect(renderPage(<SentForClearanceCheques />)).toContain('Sent for Clearance Cheques')
  })

  it('renders standalone Chart of Accounts', () => {
    expect(renderPage(<AccountsChart />)).toContain('Chart of Accounts')
  })

  it('renders Settings with a single Chart of Accounts and Notification recipients section, without Notification history', () => {
    const html = renderPage(<Settings />)
    expect(html).toContain('Chart of Accounts')
    expect(html).toContain('Notification recipients')
    expect(html).not.toContain('Notification history')
  })

  it('renders legacy New Voucher form', () => {
    expect(renderPage(<VoucherForm />)).toContain('New voucher')
  })
})
