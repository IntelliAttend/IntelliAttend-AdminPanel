/**
 * Designer top navigation.
 *
 * Mirrors the reference editor's floating white bar: a bordered "back" pill,
 * the document identity, a centred Content/Customize switch whose active item
 * uses the pink accent, and quiet save actions on the right. It stays on one
 * row on wide screens and wraps the switch onto its own line when the
 * dashboard sidebar leaves less room.
 */
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  ArrowLeft,
  FileText,
  Lock,
  RotateCcw,
  Save,
  SlidersHorizontal,
} from 'lucide-react'
import type { ExamTemplate } from '../../types'
import { D } from './designerTheme'

export type DesignerWorkspaceTab = 'content' | 'customize'

export default function DesignerTopBar({
  template,
  workspace,
  onWorkspaceChange,
  onBack,
  onReset,
  onSave,
  dirty,
  readOnly,
  saving,
}: {
  template: ExamTemplate
  workspace: DesignerWorkspaceTab
  onWorkspaceChange: (workspace: DesignerWorkspaceTab) => void
  onBack: () => void
  onReset: () => void
  onSave: () => void
  dirty: boolean
  readOnly: boolean
  saving: boolean
}) {
  return (
    <Box
      sx={{
        mx: { xs: 1.25, md: 1.5 },
        mt: { xs: 1.25, md: 1.5 },
        px: { xs: 1.25, md: 1.75 },
        py: { xs: 1, md: 1.15 },
        borderRadius: '16px',
        bgcolor: D.surface,
        border: `1px solid ${D.borderSoft}`,
        boxShadow: D.cardShadow,
        containerType: 'inline-size',
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={{ xs: 1, md: 1.75 }}
        flexWrap="wrap"
        useFlexGap
        sx={{ '@container (min-width: 860px)': { flexWrap: 'nowrap' } }}
      >
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{ minWidth: 0, order: 1 }}
        >
          <Tooltip title="Go back">
            <Button
              onClick={onBack}
              variant="outlined"
              size="small"
              startIcon={<ArrowLeft size={15} />}
              sx={{
                flexShrink: 0,
                minWidth: 0,
                height: 38,
                px: { xs: 1, sm: 1.5 },
                borderRadius: '10px',
                fontWeight: 600,
                color: D.text,
              }}
            >
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                Back
              </Box>
            </Button>
          </Tooltip>

          <Box
            sx={{
              width: '1px',
              height: 24,
              flexShrink: 0,
              bgcolor: D.borderSoft,
              display: { xs: 'none', sm: 'block' },
            }}
          />

          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" alignItems="center" spacing={0.75} sx={{ minWidth: 0 }}>
              <Typography
                noWrap
                sx={{
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  fontSize: { xs: '0.9rem', md: '0.95rem' },
                  color: D.text,
                  maxWidth: { xs: 160, sm: 230, lg: 300 },
                }}
              >
                {template.name}
              </Typography>
              <Box
                component="span"
                sx={{
                  display: { xs: 'none', sm: 'inline-flex' },
                  alignItems: 'center',
                  gap: 0.4,
                  px: 0.75,
                  py: 0.2,
                  borderRadius: '6px',
                  bgcolor: D.surfaceMuted,
                  color: D.textSecondary,
                  fontSize: '0.63rem',
                  fontWeight: 600,
                  letterSpacing: '0.01em',
                  flexShrink: 0,
                }}
              >
                {template.is_system && <Lock size={10} />}
                {template.is_system ? 'Standard' : 'Institution'}
              </Box>
              {dirty && (
                <Box
                  component="span"
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 0.5,
                    px: 0.75,
                    py: 0.2,
                    borderRadius: '6px',
                    bgcolor: D.warnSoft,
                    color: D.warn,
                    fontSize: '0.63rem',
                    fontWeight: 600,
                    flexShrink: 0,
                  }}
                >
                  <Box
                    component="span"
                    sx={{ width: 5, height: 5, borderRadius: '50%', bgcolor: D.warn }}
                  />
                  Unsaved
                </Box>
              )}
            </Stack>
            <Typography
              noWrap
              sx={{
                fontFamily: 'monospace',
                fontSize: '0.64rem',
                color: D.textMuted,
                mt: 0.15,
                display: { xs: 'none', sm: 'block' },
              }}
            >
              {template.code}
            </Typography>
          </Box>
        </Stack>

        <Box
          sx={{
            order: 3,
            flex: '1 0 100%',
            display: 'flex',
            justifyContent: 'flex-start',
            minWidth: 0,
            '@container (min-width: 860px)': {
              order: 2,
              flex: 1,
              justifyContent: 'center',
            },
          }}
        >
          <Tabs
            value={workspace}
            onChange={(_event, next: DesignerWorkspaceTab) => onWorkspaceChange(next)}
            aria-label="Designer workspace"
            variant="standard"
            scrollButtons={false}
            textColor="inherit"
            sx={{
              minHeight: 40,
              '& .MuiTabs-indicator': { display: 'none' },
              '& .MuiTabs-flexContainer': { gap: '4px' },
              '& .MuiTab-root': {
                minHeight: 38,
                minWidth: 0,
                px: { xs: 1.25, sm: 1.75 },
                py: 0,
                borderRadius: '10px',
                textTransform: 'none',
                fontWeight: 600,
                fontSize: '0.84rem',
                letterSpacing: '-0.005em',
                color: D.textSecondary,
                transition: 'color 140ms ease, background-color 140ms ease',
                '& .MuiTab-iconWrapper': { marginRight: '7px', marginBottom: '0 !important' },
                '&:hover': { backgroundColor: 'rgba(29, 27, 23, 0.045)', color: D.text },
                '&.Mui-selected': {
                  backgroundColor: D.accentSoft,
                  color: D.accentDark,
                  '& .MuiTab-iconWrapper': { color: D.accentDark },
                },
              },
            }}
          >
            <Tab
              value="content"
              icon={<FileText size={16} />}
              iconPosition="start"
              label="Content"
            />
            <Tab
              value="customize"
              icon={<SlidersHorizontal size={16} />}
              iconPosition="start"
              label="Customize"
            />
          </Tabs>
        </Box>

        {!readOnly ? (
          <Stack
            direction="row"
            alignItems="center"
            spacing={0.75}
            sx={{
              order: 2,
              flexShrink: 0,
              '@container (min-width: 860px)': { order: 3, ml: 'auto' },
            }}
          >
            <Button
              size="small"
              variant="outlined"
              startIcon={<RotateCcw size={14} />}
              disabled={!dirty || saving}
              onClick={onReset}
              sx={{ height: 38, px: 1.5 }}
            >
              Reset
            </Button>
            <Button
              size="small"
              variant="contained"
              startIcon={
                saving ? <CircularProgress size={14} color="inherit" /> : <Save size={15} />
              }
              disabled={!dirty || saving}
              onClick={onSave}
              sx={{
                height: 38,
                px: 2,
                borderRadius: '10px',
                fontWeight: 650,
                bgcolor: D.dark,
                '&:hover': { bgcolor: D.darkHover },
              }}
            >
              {saving ? 'Saving…' : 'Save design'}
            </Button>
          </Stack>
        ) : (
          <Chip
            size="small"
            icon={<Lock size={12} />}
            label="Read-only"
            variant="outlined"
            sx={{
              order: 2,
              flexShrink: 0,
              '@container (min-width: 860px)': { order: 3, ml: 'auto' },
            }}
          />
        )}
      </Stack>
    </Box>
  )
}
