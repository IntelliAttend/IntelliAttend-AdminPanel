import React, { createContext, useContext, useMemo, useState } from 'react'
import { ThemeProvider, createTheme } from '@mui/material/styles'
import { CssBaseline } from '@mui/material'

type ThemeMode = 'light' | 'dark'

interface ThemeContextValue {
  mode: ThemeMode
  toggleTheme: () => void
}

const ThemeCtx = createContext<ThemeContextValue>({ mode: 'light', toggleTheme: () => {} })

// eslint-disable-next-line react-refresh/only-export-components
export const useThemeMode = () => useContext(ThemeCtx)

const STORAGE_KEY = 'intelliattend-theme'

export const ThemeContextProvider = ({ children }: { children: React.ReactNode }) => {
  const [mode, setMode] = useState<ThemeMode>(
    () => (localStorage.getItem(STORAGE_KEY) as ThemeMode) || 'light',
  )

  const toggleTheme = () =>
    setMode((prev) => {
      const next = prev === 'light' ? 'dark' : 'light'
      localStorage.setItem(STORAGE_KEY, next)
      return next
    })

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          // QE-015 contrast: previous mains failed WCAG AA with white text
          // (primary #14B8A6 = 2.49:1). Darkened steps keep the same hues and
          // pass ≥4.5:1 vs white — primary 5.47:1, success 5.02:1,
          // warning 5.02:1, error 4.83:1 (computed from these hex values).
          primary: { main: '#0F766E', light: '#F0FDFA', dark: '#0F766E', contrastText: '#FFFFFF' },
          secondary: { main: '#A3E635', light: '#F7FEE7', dark: '#4D7C0F', contrastText: '#0F172A' },
          error: { main: '#DC2626', contrastText: '#FFFFFF' },
          success: { main: '#15803D', contrastText: '#FFFFFF' },
          warning: { main: '#B45309', contrastText: '#FFFFFF' },
          background: {
            default: mode === 'light' ? '#F8FAFC' : '#050505',
            paper: mode === 'light' ? '#FFFFFF' : '#121212',
          },
          text: {
            primary: mode === 'light' ? '#0F172A' : '#F9FAFB',
            secondary: mode === 'light' ? '#475569' : '#8E9AA6',
          },
          divider: mode === 'light' ? '#E2E8F0' : '#1E1E1E',
        },
        typography: {
          fontFamily: '"Inter", "Roboto", "system-ui", sans-serif',
          h1: { fontWeight: 800 },
          h2: { fontWeight: 800 },
          h3: { fontWeight: 700 },
          h4: { fontWeight: 700 },
          h5: { fontWeight: 600 },
          h6: { fontWeight: 600 },
          subtitle1: { fontWeight: 600 },
          subtitle2: { fontWeight: 500 },
        },
        shape: { borderRadius: 14 },
        components: {
          MuiButton: {
            styleOverrides: {
              root: {
                textTransform: 'none',
                borderRadius: 10,
                padding: '8px 20px',
                fontWeight: 600,
                boxShadow: 'none',
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                '&:hover': {
                  boxShadow: 'none',
                  transform: 'translateY(-1px)',
                },
                '&:active': {
                  transform: 'translateY(1px)',
                }
              },
            },
          },
          MuiCard: {
            styleOverrides: {
              root: {
                borderRadius: 16,
                backgroundImage: 'none',
                boxShadow: mode === 'light' ? '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)' : 'none',
                border: '1px solid',
                borderColor: mode === 'light' ? '#E2E8F0' : '#1F2937',
                transition: 'transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease',
              },
            },
          },
          MuiListItemButton: {
            styleOverrides: {
              root: {
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              },
            },
          },
          MuiPaper: {
            styleOverrides: {
              root: {
                backgroundImage: 'none',
              },
            },
          },
          MuiTextField: {
            defaultProps: {
              variant: 'outlined',
              size: 'small',
            },
          },
        },
      }),
    [mode],
  )

  return (
    <ThemeCtx.Provider value={{ mode, toggleTheme }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ThemeCtx.Provider>
  )
}
