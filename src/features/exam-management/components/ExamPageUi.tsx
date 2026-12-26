/**
 * Shared presentation primitives for the Examination Branch pages.
 *
 * They mirror the visual language of the Review workspace (type scale,
 * spacing, radii, tinted icons and quiet empty states) so every exam page
 * reads as one product without each page re-implementing the same markup.
 */
import type { ComponentType, ReactNode } from 'react'
import {
  Box,
  Button,
  Paper,
  Stack,
  Typography,
  alpha,
} from '@mui/material'
import { ArrowLeft } from 'lucide-react'

type IconComponent = ComponentType<{ size?: number | string }>

/** Standard page title block, with an optional back link and action cluster. */
export function ExamPageHeader({
  title,
  description,
  actions,
  icon,
  onBack,
  backLabel = 'Back',
}: {
  title: string
  description?: string
  actions?: ReactNode
  icon?: IconComponent
  onBack?: () => void
  backLabel?: string
}) {
  const Icon = icon
  return (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      justifyContent="space-between"
      alignItems={{ md: 'flex-end' }}
      spacing={2}
      sx={{ mb: 2.5 }}
    >
      <Box sx={{ minWidth: 0 }}>
        {onBack && (
          <Button
            size="small"
            startIcon={<ArrowLeft size={15} />}
            onClick={onBack}
            sx={{ mb: 1, ml: -0.5, textTransform: 'none' }}
          >
            {backLabel}
          </Button>
        )}
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
          {Icon && (
            <Box
              sx={(theme) => ({
                width: 38,
                height: 38,
                borderRadius: 2,
                flexShrink: 0,
                display: 'grid',
                placeItems: 'center',
                color: 'primary.main',
                bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.18 : 0.1),
                border: '1px solid',
                borderColor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.3 : 0.18),
              })}
            >
              <Icon size={19} />
            </Box>
          )}
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.01em' }} noWrap>
            {title}
          </Typography>
        </Stack>
        {description && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, maxWidth: 820 }}>
            {description}
          </Typography>
        )}
      </Box>
      {actions && (
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          flexWrap="wrap"
          useFlexGap
          sx={{ flexShrink: 0, alignSelf: { xs: 'flex-start', md: 'auto' } }}
        >
          {actions}
        </Stack>
      )}
    </Stack>
  )
}

/** A bordered surface with an optional section title and trailing actions. */
export function ExamPanel({
  title,
  description,
  actions,
  children,
  sx,
}: {
  title?: string
  description?: string
  actions?: ReactNode
  children: ReactNode
  sx?: object
}) {
  return (
    <Paper
      variant="outlined"
      sx={{ borderRadius: 2.5, p: { xs: 1.5, sm: 2 }, ...sx }}
    >
      {(title || actions) && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
          spacing={1}
          sx={{ mb: 1.5 }}
        >
          <Box sx={{ minWidth: 0 }}>
            {title && (
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                {title}
              </Typography>
            )}
            {description && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                {description}
              </Typography>
            )}
          </Box>
          {actions}
        </Stack>
      )}
      {children}
    </Paper>
  )
}

/** The shared quiet empty state used across the examination pages. */
export function ExamEmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: IconComponent
  title: string
  description?: string
  action?: ReactNode
}) {
  return (
    <Box
      sx={(theme) => ({
        textAlign: 'center',
        py: { xs: 6, sm: 8 },
        px: 2,
        borderRadius: 2.5,
        border: '1px dashed',
        borderColor: 'divider',
        bgcolor: alpha(theme.palette.text.primary, theme.palette.mode === 'dark' ? 0.02 : 0.012),
      })}
    >
      <Box
        sx={(theme) => ({
          width: 52,
          height: 52,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          mx: 'auto',
          bgcolor: alpha(theme.palette.primary.main, 0.1),
          color: 'primary.main',
        })}
      >
        <Icon size={24} />
      </Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mt: 1.5 }}>
        {title}
      </Typography>
      {description && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ mt: 0.5, maxWidth: 540, mx: 'auto' }}
        >
          {description}
        </Typography>
      )}
      {action && <Box sx={{ mt: 2 }}>{action}</Box>}
    </Box>
  )
}