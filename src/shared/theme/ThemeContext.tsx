import React, { createContext, useContext, useMemo, useState } from 'react'
import { ThemeProvider, createTheme } from '@mui/material/styles'
import { CssBaseline } from '@mui/material'

type ThemeMode = 'light' | 'dark'

interface ThemeContextValue {
  mode: ThemeMode
  toggleTheme: () => void
}

const ThemeCtx = createContext<ThemeContextValue>({ mode: 'light', toggleTheme: () => {} })

export const useThemeMode = () => useContext(ThemeCtx)

export const ThemeContextProvider = ({ children }: { children: React.ReactNode }) => {
  const [mode, setMode] = useState<ThemeMode>('light')

  const toggleTheme = () => setMode((prev) => (prev === 'light' ? 'dark' : 'light'))

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: { main: '#6750A4', light: '#EADDFF', dark: '#21005D', contrastText: '#FFFFFF' },
          secondary: { main: '#625B71', light: '#E8DEF8', dark: '#1D192B', contrastText: '#FFFFFF' },
          error: { main: '#B3261E' },
          background: { default: mode === 'light' ? '#FFFBFE' : '#1C1B1F', paper: mode === 'light' ? '#FFFFFF' : '#2B2930' },
        },
        typography: { fontFamily: '"Roboto", "Inter", "system-ui", sans-serif' },
        shape: { borderRadius: 12 },
        components: {
          MuiButton: { styleOverrides: { root: { textTransform: 'none', borderRadius: 20, padding: '8px 24px' } } },
          MuiCard: { styleOverrides: { root: { borderRadius: 16 } } },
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
