/**
 * One template in the library grid. Read-only summary plus the lifecycle
 * actions the current user may take, which vary by bucket:
 *
 *   active   → duplicate, archive, move to Trash
 *   archived → duplicate, restore, move to Trash
 *   trash    → restore (with the scheduled permanent-deletion date shown)
 *
 * The whole card opens the template's configuration/details page; action
 * buttons stop propagation so they never navigate.
 */
import {
  Box,
  Card,
  Chip,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material'
import { Archive, ArchiveRestore, Copy, Trash2, Undo2 } from 'lucide-react'
import TemplateThumbnail from './TemplateThumbnail'
import {
  formatUpdated,
  normaliseOrientation,
  normalisePaperSize,
  templateMeta,
} from '../types'
import { EDUCATION_LEVEL_LABELS } from '../design/questionTypes.catalog'
import type { ExamTemplate, LifecycleFilter } from '../types'

function lifecycleOf(template: ExamTemplate): LifecycleFilter {
  return template.lifecycle ?? (template.status === 'archived' ? 'archived' : 'active')
}

function purgeLabel(iso: string | null | undefined): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function TemplateCard({
  template,
  canManage,
  onOpen,
  onDuplicate,
  onArchive,
  onRestore,
  onTrash,
  onRestoreFromTrash,
}: {
  template: ExamTemplate
  canManage: boolean
  onOpen: (template: ExamTemplate) => void
  onDuplicate: (template: ExamTemplate) => void
  onArchive: (template: ExamTemplate) => void
  onRestore: (template: ExamTemplate) => void
  onTrash: (template: ExamTemplate) => void
  onRestoreFromTrash: (template: ExamTemplate) => void
}) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const updated = formatUpdated(template.updated_at)
  const size = normalisePaperSize(template.design_json?.page?.size)
  const orientation = normaliseOrientation(template.design_json?.page?.orientation)
  const meta = templateMeta(template)
  const lifecycle = lifecycleOf(template)
  const trashed = lifecycle === 'trash'
  const purge = trashed ? purgeLabel(template.purge_after) : null

  return (
    <Card
      role="button"
      tabIndex={0}
      aria-label={`Open ${template.name} details`}
      onClick={() => onOpen(template)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onOpen(template)
        }
      }}
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 2.5,
        boxShadow: 'none',
        border: '1px solid',
        borderColor: 'divider',
        opacity: lifecycle === 'archived' ? 0.82 : trashed ? 0.72 : 1,
        cursor: 'pointer',
        transition: 'border-color 0.2s, box-shadow 0.2s',
        '&:hover': {
          borderColor: alpha(theme.palette.primary.main, 0.45),
          boxShadow: `0 2px 10px ${alpha(theme.palette.text.primary, isDark ? 0.24 : 0.06)}`,
        },
        '&:focus-visible': {
          outline: `2px solid ${theme.palette.primary.main}`,
          outlineOffset: 2,
        },
      }}
    >
      <Box sx={{ p: 1.5, pb: 0 }}>
        <TemplateThumbnail design={template.design_json} />
      </Box>

      <Box sx={{ p: 2, pt: 1.5, display: 'flex', flexDirection: 'column', flexGrow: 1 }}>
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
          {template.is_system ? (
            <Chip size="small" label="Standard" color="primary" variant="outlined" sx={{ fontWeight: 600 }} />
          ) : (
            <Chip size="small" label="Institution" variant="outlined" sx={{ fontWeight: 600 }} />
          )}
          <Chip size="small" label={size} variant="outlined" />
          <Chip size="small" label={orientation} variant="outlined" />
          {meta.audience ? (
            <Chip
              size="small"
              label={meta.audience === 'school' ? 'School' : 'College'}
              color="secondary"
              variant="outlined"
            />
          ) : null}
          {meta.level ? (
            <Chip
              size="small"
              label={EDUCATION_LEVEL_LABELS[meta.level as keyof typeof EDUCATION_LEVEL_LABELS] ?? meta.level}
              variant="outlined"
            />
          ) : null}
          {lifecycle === 'archived' && <Chip size="small" label="Archived" color="default" />}
          {trashed && <Chip size="small" label="In Trash" color="error" variant="outlined" />}
        </Stack>

        <Typography
          variant="subtitle1"
          sx={{
            fontWeight: 700,
            lineHeight: 1.3,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            minHeight: 42,
          }}
          title={template.name}
        >
          {template.name}
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', mb: 1, fontFamily: 'monospace' }}
          noWrap
        >
          {template.code}
        </Typography>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{
            mb: 1.5,
            flexGrow: 1,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            minHeight: 40,
          }}
        >
          {template.description || 'No description provided.'}
        </Typography>

        {trashed && purge ? (
          <Typography variant="caption" color="error.main" sx={{ mb: 1, fontWeight: 600 }}>
            Permanently deletes {purge}
          </Typography>
        ) : null}

        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography variant="caption" color="text.disabled">
            {trashed
              ? `Retention ${template.retention_days ?? 30} days`
              : updated
                ? `Updated ${updated}`
                : 'Not updated yet'}
          </Typography>
          <Stack direction="row" spacing={0.25} alignItems="center">
            {!trashed && (
              <Tooltip title="Duplicate">
                <IconButton
                  size="small"
                  aria-label="Duplicate template"
                  onClick={(event) => {
                    event.stopPropagation()
                    onDuplicate(template)
                  }}
                >
                  <Copy size={17} />
                </IconButton>
              </Tooltip>
            )}
            {canManage && !template.is_system && lifecycle === 'active' && (
              <Tooltip title="Archive">
                <IconButton
                  size="small"
                  aria-label="Archive template"
                  onClick={(event) => {
                    event.stopPropagation()
                    onArchive(template)
                  }}
                >
                  <Archive size={17} />
                </IconButton>
              </Tooltip>
            )}
            {canManage && !template.is_system && lifecycle === 'archived' && (
              <Tooltip title="Restore to active">
                <IconButton
                  size="small"
                  aria-label="Restore template"
                  onClick={(event) => {
                    event.stopPropagation()
                    onRestore(template)
                  }}
                >
                  <Undo2 size={17} />
                </IconButton>
              </Tooltip>
            )}
            {canManage && !template.is_system && lifecycle !== 'trash' && (
              <Tooltip title="Move to Trash">
                <IconButton
                  size="small"
                  color="error"
                  aria-label="Move template to trash"
                  onClick={(event) => {
                    event.stopPropagation()
                    onTrash(template)
                  }}
                >
                  <Trash2 size={17} />
                </IconButton>
              </Tooltip>
            )}
            {canManage && lifecycle === 'trash' && (
              <Tooltip title="Restore from Trash">
                <IconButton
                  size="small"
                  color="primary"
                  aria-label="Restore template from trash"
                  onClick={(event) => {
                    event.stopPropagation()
                    onRestoreFromTrash(template)
                  }}
                >
                  <ArchiveRestore size={17} />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        </Stack>
      </Box>
    </Card>
  )
}
