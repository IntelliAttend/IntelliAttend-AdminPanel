export type Timeframe = "Days" | "Week" | "Month"

import { useTheme } from '@mui/material'

/** Light-first SaaS surface tokens with dark-mode parity. */
export function useAnalyticsTokens() {
  const { palette } = useTheme()
  const isDark = palette.mode === 'dark'
  return {
    isDark,
    canvas: isDark ? '#0B0F19' : '#F6F8FB',
    surface: isDark ? '#111827' : '#FFFFFF',
    border: isDark ? 'rgba(255,255,255,0.08)' : '#EAECF0',
    hairline: isDark ? 'rgba(255,255,255,0.06)' : '#F1F3F6',
    text: isDark ? '#F9FAFB' : '#101828',
    muted: isDark ? '#9CA3AF' : '#667085',
    pillActive: isDark ? '#F9FAFB' : '#111827',
    pillActiveText: isDark ? '#111827' : '#FFFFFF',
    shadow: isDark ? 'none' : '0 1px 2px rgba(16,24,40,0.04)',
    blue: '#2563EB',
    teal: '#14B8A6',
    emerald: '#10B981',
    amber: '#F59E0B',
    coral: '#F43F5E',
  }
}
