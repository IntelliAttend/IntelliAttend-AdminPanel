/**
 * Shared design tokens for all feature dashboards.
 * Every person building a dashboard should use these tokens
 * to maintain visual consistency while allowing creative layouts.
 *
 * IMPORT: import { tokens } from '@shared/theme/tokens'
 */

export const tokens = {
  /** Card container — use on every Card component */
  card: {
    borderRadius: 2.5,
    boxShadow: 'none' as const,
    border: '1px solid' as const,
    // borderColor comes from theme — use: borderColor: isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  },

  /** Card with hover effect — for clickable cards */
  cardHover: {
    borderRadius: 2.5,
    boxShadow: 'none' as const,
    border: '1px solid' as const,
    transition: 'transform 0.2s, box-shadow 0.2s',
    '&:hover': {
      transform: 'translateY(-2px)',
      boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
    },
  },

  /** Page header section */
  header: {
    mb: 3,
  },

  /** Section title inside pages */
  sectionTitle: {
    fontWeight: 700 as const,
    letterSpacing: '-0.02em' as const,
  },

  /** Stat card — for KPI/overview numbers */
  statCard: {
    p: 2.5,
    borderRadius: 2.5,
    boxShadow: 'none' as const,
    border: '1px solid' as const,
  },

  /** Table container */
  table: {
    minWidth: 800,
  },

  /** Table header cell */
  tableHeaderCell: {
    fontWeight: 700 as const,
    fontSize: '0.74rem',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.04em' as const,
    color: 'text.secondary',
  },

  /** Primary brand color — use for accents, not backgrounds */
  brand: {
    teal: '#0d9488',
    green: '#10b981',
    amber: '#f59e0b',
    red: '#ef4444',
  },

  /** Dark mode border helper */
  getBorder: (isDark: boolean, alpha: (color: string, opacity: number) => string) =>
    isDark ? alpha('#fff', 0.08) : '#e2e8f0',

  /** Dark mode header background helper */
  getHeaderBg: (isDark: boolean) =>
    isDark ? '#1a1a1a' : '#f8fafc',

  /** Dark mode card background helper */
  getCardBg: (isDark: boolean) =>
    isDark ? '#121212' : '#ffffff',
} as const
