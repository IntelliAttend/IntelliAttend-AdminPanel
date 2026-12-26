/**
 * IntelliAttend-themed visual language for the examination template designer.
 *
 * The designer keeps FlowCV's UI structure and quality — a light workspace,
 * white cards with soft shadows, a floated top bar, a plain-text settings rail
 * and pill controls — but every colour comes from the existing IntelliAttend
 * theme: slate surfaces/text and the teal primary accent.
 *
 * The theme is scoped to the designer subtree so the rest of the admin panel is
 * untouched. No behaviour, data or API touches this file.
 */
import { alpha, createTheme, type Theme } from '@mui/material/styles'

export const D = {
  // Surfaces (theme background default / paper)
  bg: '#F8FAFC',
  canvas: '#F1F5F9',
  surface: '#FFFFFF',
  surfaceMuted: '#F8FAFC',
  surfaceSunken: '#F8FAFC',

  // Lines (theme divider)
  border: '#E2E8F0',
  borderSoft: '#EDF1F6',
  borderStrong: '#CBD5E1',

  // Type (theme text)
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  ink: '#0F172A',

  // Accents (theme primary teal)
  accent: '#14B8A6',
  accentDark: '#0F766E',
  accentSoft: '#F0FDFA',
  accentBorder: 'rgba(20, 184, 166, 0.4)',
  dark: '#14B8A6',
  darkHover: '#0F766E',

  // Feedback
  warn: '#B45309',
  warnSoft: '#FFFBEB',
  danger: '#EF4444',
  dangerSoft: '#FEF2F2',

  // Elevation
  cardShadow: '0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.05)',
  cardShadowHover: '0 2px 4px rgba(15, 23, 42, 0.05), 0 14px 34px rgba(15, 23, 42, 0.08)',
  barShadow: '0 1px 2px rgba(15, 23, 42, 0.04), 0 10px 30px rgba(15, 23, 42, 0.08)',
} as const

export function createDesignerTheme(base: Theme) {
  return createTheme(base, {
    palette: {
      // The editor is a light workspace regardless of the dashboard scheme so
      // every surface and control stays consistent with the reference layout.
      mode: 'light',
      primary: {
        main: D.accent,
        dark: D.accentDark,
        light: D.accentSoft,
        contrastText: '#FFFFFF',
      },
      secondary: { main: D.accentDark, contrastText: '#FFFFFF' },
      background: { default: D.bg, paper: D.surface },
      text: { primary: D.text, secondary: D.textSecondary, disabled: D.textMuted },
      divider: D.border,
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: base.typography.fontFamily,
      button: { textTransform: 'none', fontWeight: 600, letterSpacing: '-0.005em' },
      body2: { fontSize: '0.84rem', lineHeight: 1.55 },
      caption: { fontSize: '0.72rem', lineHeight: 1.45 },
    },
    components: {
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
            fontSize: '0.82rem',
            letterSpacing: '-0.005em',
            borderRadius: 10,
            minHeight: 38,
            padding: '8px 16px',
            boxShadow: 'none',
            transition: 'background-color 140ms ease, border-color 140ms ease, color 140ms ease',
            '&:hover': { boxShadow: 'none', transform: 'none' },
            '&:active': { transform: 'none' },
          },
          sizeSmall: { minHeight: 32, fontSize: '0.78rem', padding: '6px 12px' },
          text: {
            color: D.textSecondary,
            padding: '8px 10px',
            '&:hover': { backgroundColor: alpha(D.text, 0.05), color: D.text },
          },
          outlined: {
            borderColor: D.border,
            backgroundColor: D.surface,
            color: D.text,
            '&:hover': {
              borderColor: D.borderStrong,
              backgroundColor: D.surfaceMuted,
              color: D.text,
            },
            '&.Mui-disabled': { borderColor: D.borderSoft, color: D.textMuted },
          },
          contained: {
            backgroundColor: D.dark,
            color: '#FFFFFF',
            '&:hover': { backgroundColor: D.darkHover },
            '&.Mui-disabled': { backgroundColor: D.border, color: D.textMuted },
          },
          containedPrimary: {
            backgroundColor: D.dark,
            color: '#FFFFFF',
            '&:hover': { backgroundColor: D.darkHover },
          },
          startIcon: {
            marginRight: 7,
            marginLeft: 0,
            '& > *:nth-of-type(1)': { fontSize: 16 },
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            color: D.textSecondary,
            '&:hover': { backgroundColor: alpha(D.text, 0.06), color: D.text },
            '&.Mui-disabled': { color: '#CBD5E1' },
          },
        },
      },
      MuiInputBase: {
        styleOverrides: {
          root: { fontSize: '0.84rem', color: D.text },
          input: { '&::placeholder': { color: D.textMuted, opacity: 1 } },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            backgroundColor: D.surface,
            '& .MuiOutlinedInput-notchedOutline': { borderColor: D.border, borderWidth: 1 },
            '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: D.borderStrong },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderColor: D.accent,
              borderWidth: 1,
            },
            '&.Mui-focused': { boxShadow: `0 0 0 3px ${alpha(D.accent, 0.16)}` },
            '&.Mui-disabled': { backgroundColor: D.surfaceMuted },
            '&.Mui-disabled .MuiOutlinedInput-notchedOutline': { borderColor: D.borderSoft },
          },
        },
      },
      MuiInputLabel: {
        styleOverrides: {
          root: {
            fontSize: '0.84rem',
            color: D.textSecondary,
            '&.Mui-focused': { color: D.accentDark },
            '&.Mui-disabled': { color: D.textMuted },
          },
        },
      },
      MuiFormHelperText: {
        styleOverrides: {
          root: { fontSize: '0.7rem', color: D.textMuted, marginLeft: 2, marginTop: 5 },
        },
      },
      MuiSelect: {
        styleOverrides: {
          select: { fontSize: '0.84rem' },
          icon: { color: D.textMuted },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            marginTop: 4,
            borderRadius: 12,
            border: `1px solid ${D.border}`,
            backgroundColor: D.surface,
            boxShadow: D.barShadow,
          },
          list: { padding: 6 },
        },
      },
      MuiMenuItem: {
        styleOverrides: {
          root: {
            minHeight: 36,
            borderRadius: 8,
            fontSize: '0.82rem',
            color: D.text,
            '&:hover': { backgroundColor: D.surfaceMuted },
            '&.Mui-selected': {
              backgroundColor: D.accentSoft,
              color: D.accentDark,
              '&:hover': { backgroundColor: alpha(D.accent, 0.16) },
            },
          },
        },
      },
      MuiToggleButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
            fontSize: '0.78rem',
            lineHeight: 1.2,
            padding: '7px 14px',
            borderRadius: 10,
            color: D.textSecondary,
            borderColor: D.border,
            backgroundColor: D.surface,
            '&:hover': { backgroundColor: D.surfaceMuted, color: D.text },
            '&.Mui-selected': {
              backgroundColor: D.accentSoft,
              borderColor: D.accentBorder,
              color: D.accentDark,
              '&:hover': { backgroundColor: alpha(D.accent, 0.16) },
            },
            '&.Mui-disabled': { color: D.textMuted, backgroundColor: D.surfaceMuted },
          },
        },
      },
      MuiToggleButtonGroup: {
        styleOverrides: {
          root: {
            gap: 8,
            '& .MuiToggleButtonGroup-grouped': {
              margin: 0,
              border: `1px solid ${D.border}`,
              borderRadius: 10,
              '&:not(:first-of-type)': {
                marginLeft: 0,
                borderLeft: `1px solid ${D.border}`,
              },
              '&.Mui-selected': { borderColor: D.accentBorder },
            },
          },
        },
      },
      MuiSwitch: {
        styleOverrides: {
          thumb: { boxShadow: '0 1px 2px rgba(15, 23, 42, 0.22)' },
        },
      },
      MuiSlider: {
        styleOverrides: {
          root: { color: D.accent, height: 4, padding: '12px 0' },
          rail: { backgroundColor: D.border, opacity: 1 },
          track: { border: 'none' },
          thumb: {
            width: 14,
            height: 14,
            '&:hover, &.Mui-focusVisible': { boxShadow: `0 0 0 5px ${alpha(D.accent, 0.16)}` },
          },
        },
      },
      MuiChip: {
        styleOverrides: {
          root: { borderRadius: 8, fontWeight: 600, fontSize: '0.7rem', height: 24 },
          outlined: {
            borderColor: D.border,
            color: D.textSecondary,
            backgroundColor: 'transparent',
          },
          filled: { backgroundColor: D.surfaceMuted, color: D.textSecondary },
        },
      },
      MuiTooltip: {
        styleOverrides: {
          tooltip: {
            backgroundColor: D.ink,
            borderRadius: 8,
            padding: '6px 10px',
            fontSize: '0.68rem',
            fontWeight: 500,
          },
          arrow: { color: D.ink },
        },
      },
      MuiDivider: {
        styleOverrides: { root: { borderColor: D.borderSoft } },
      },
      MuiDialog: {
        styleOverrides: {
          paper: { borderRadius: 18, boxShadow: D.barShadow, border: `1px solid ${D.border}` },
        },
      },
      MuiDialogTitle: {
        styleOverrides: { root: { fontSize: '1.05rem', fontWeight: 700, padding: '20px 22px 10px' } },
      },
      MuiDialogContent: {
        styleOverrides: { root: { padding: '10px 22px 18px' } },
      },
      MuiDialogActions: {
        styleOverrides: { root: { padding: '10px 22px 20px', gap: 8 } },
      },
      MuiAlert: {
        styleOverrides: {
          root: { borderRadius: 12, fontSize: '0.8rem', alignItems: 'center' },
          standardInfo: {
            backgroundColor: D.surfaceMuted,
            color: D.text,
            border: `1px solid ${D.border}`,
            '& .MuiAlert-icon': { color: D.textSecondary },
          },
          standardError: {
            backgroundColor: D.dangerSoft,
            color: D.danger,
            border: '1px solid #FECACA',
          },
        },
      },
    },
  })
}
