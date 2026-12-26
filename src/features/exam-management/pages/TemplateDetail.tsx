/**
 * Template detail — configuration summary, static thumbnail and assets.
 *
 * No drag-and-drop designer here: this page reads and lightly edits the
 * template's typed configuration, and manages its logos/images.
 */
import { useState, type ReactNode } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material'
import { Copy, LayoutTemplate, Pencil } from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import TemplateThumbnail from '../components/TemplateThumbnail'
import TemplateAssetsPanel from '../components/TemplateAssetsPanel'
import EditTemplateDialog, { type EditTemplateFields } from '../components/EditTemplateDialog'
import DuplicateTemplateDialog from '../components/DuplicateTemplateDialog'
import { ExamPageHeader } from '../components/ExamPageUi'
import { useExamPermissions } from '../hooks/useExamPermissions'
import {
  useDuplicateExamTemplate,
  useExamTemplate,
  useExamTemplatePreview,
  useUpdateExamTemplate,
} from '../hooks/useExamTemplates'
import {
  apiErrorMessage,
  formatUpdated,
  normaliseOrientation,
  normalisePaperSize,
} from '../types'
import type { DuplicateTemplateInput } from '../types'

const SummaryRow = ({ label, value }: { label: string; value: ReactNode }) => (
  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 1 }}>
    <Typography variant="body2" color="text.secondary">
      {label}
    </Typography>
    <Box sx={{ textAlign: 'right' }}>{value}</Box>
  </Stack>
)

export default function TemplateDetail() {
  const { templateId } = useParams<{ templateId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const permissions = useExamPermissions()

  // Forward the page that opened this template (for example an examination
  // being edited) so the designer's Back button can return there.
  const requestedFrom =
    (location.state as { from?: unknown } | null)?.from ??
    new URLSearchParams(location.search).get('from')
  const parentHref =
    typeof requestedFrom === 'string' && requestedFrom.startsWith('/dashboard/')
      ? requestedFrom
      : null

  const templateQuery = useExamTemplate(templateId)
  const previewQuery = useExamTemplatePreview(templateId)
  const updateTemplate = useUpdateExamTemplate()
  const duplicateTemplate = useDuplicateExamTemplate()

  const [snack, setSnack] = useState<SnackbarMessage | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [duplicateOpen, setDuplicateOpen] = useState(false)
  const [duplicateError, setDuplicateError] = useState<string | null>(null)

  const template = templateQuery.data

  const handleEdit = async (fields: EditTemplateFields) => {
    if (!template) return
    setEditError(null)
    try {
      await updateTemplate.mutateAsync({
        templateId: template.id,
        fields,
        expectedUpdatedAt: template.updated_at,
      })
      setEditOpen(false)
      setSnack({ message: 'Template updated.', severity: 'success' })
    } catch (error) {
      const message = apiErrorMessage(error, 'Could not update the template.')
      setEditError(message)
      setSnack({ message, severity: 'error' })
    }
  }

  const handleDuplicate = async (input: DuplicateTemplateInput) => {
    if (!template) return
    setDuplicateError(null)
    try {
      const created = await duplicateTemplate.mutateAsync({ templateId: template.id, input })
      setDuplicateOpen(false)
      setSnack({ message: 'Template duplicated.', severity: 'success' })
      navigate(`/dashboard/examinations/templates/${created.id}`)
    } catch (error) {
      const message = apiErrorMessage(error, 'Could not duplicate the template.')
      setDuplicateError(message)
      setSnack({ message, severity: 'error' })
    }
  }

  if (templateQuery.isLoading) {
    return (
      <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 1200, mx: 'auto' }}>
        <Skeleton width="28%" height={34} />
        <Skeleton width="55%" height={20} sx={{ mb: 3 }} />
        <Stack direction={{ xs: 'column', xl: 'row' }} spacing={3}>
          <Skeleton variant="rounded" width={360} height={360} />
          <Box sx={{ flex: 1 }}>
            <Skeleton variant="rounded" height={220} />
            <Skeleton variant="rounded" height={120} sx={{ mt: 2 }} />
          </Box>
        </Stack>
      </Box>
    )
  }

  if (templateQuery.isError || !template) {
    return (
      <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 900, mx: 'auto' }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          That template could not be found or is not available to your institution.
        </Alert>
        <Button
          startIcon={<LayoutTemplate size={16} />}
          onClick={() => navigate('/dashboard/examinations/templates')}
          sx={{ textTransform: 'none' }}
        >
          Back to template library
        </Button>
      </Box>
    )
  }

  const size = normalisePaperSize(template.design_json?.page?.size)
  const orientation = normaliseOrientation(template.design_json?.page?.orientation)
  const assetCount = previewQuery.data?.assets?.length

  return (
    <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 1560, mx: 'auto' }}>
      <ExamPageHeader
        icon={LayoutTemplate}
        title={template.name}
        description={`${template.code} · ${template.description || 'No description provided.'}`}
        onBack={() => navigate('/dashboard/examinations/templates')}
        backLabel="Template library"
        actions={
          <>
            <Chip
              size="small"
              variant="outlined"
              label={template.code}
              sx={{ fontFamily: 'monospace' }}
            />
            <Button
              variant="outlined"
              startIcon={<Copy size={16} />}
              onClick={() => {
                setDuplicateError(null)
                setDuplicateOpen(true)
              }}
              sx={{ textTransform: 'none' }}
            >
              Duplicate
            </Button>
            {permissions.canManageTemplates && (
              <Button
                variant={template.is_system ? 'outlined' : 'contained'}
                startIcon={<LayoutTemplate size={16} />}
                onClick={() =>
                  navigate(`/dashboard/examinations/templates/${template.id}/designer`, {
                    state: parentHref ? { from: parentHref } : undefined,
                  })
                }
                sx={{ textTransform: 'none' }}
              >
                {template.is_system ? 'View design' : 'Customise design'}
              </Button>
            )}
            {permissions.canManageTemplates && !template.is_system && (
              <Button
                variant="outlined"
                startIcon={<Pencil size={16} />}
                onClick={() => {
                  setEditError(null)
                  setEditOpen(true)
                }}
                sx={{ textTransform: 'none' }}
              >
                Edit details
              </Button>
            )}
          </>
        }
      />

      <Stack direction={{ xs: 'column', xl: 'row' }} spacing={3} alignItems="flex-start">
        <Paper
          variant="outlined"
          sx={{
            p: 2.5,
            borderRadius: 2.5,
            width: { xs: '100%', xl: 360 },
            flexShrink: 0,
          }}
        >
          <TemplateThumbnail design={template.design_json} />
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 2 }}>
            {template.is_system ? (
              <Chip size="small" label="Standard" color="primary" variant="outlined" />
            ) : (
              <Chip size="small" label="Institution" variant="outlined" />
            )}
            <Chip size="small" label={size} variant="outlined" />
            <Chip size="small" label={orientation} variant="outlined" />
            {template.status === 'archived' && <Chip size="small" label="Archived" />}
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
            {template.description || 'No description provided.'}
          </Typography>
        </Paper>

        <Box sx={{ flex: 1, minWidth: 0 }}>
          {template.is_system && (
            <Alert severity="info" sx={{ mb: 2 }}>
              This is a standard template provided by the platform. It is read-only — duplicate it
              to make an editable institution copy.
            </Alert>
          )}

          <Paper variant="outlined" sx={{ p: { xs: 1.75, sm: 2.5 }, borderRadius: 2.5, mb: 3 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Configuration
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {template.is_system ? 'Standard template' : 'Institution template'}
              </Typography>
            </Stack>
            <SummaryRow label="Paper size" value={<Chip size="small" label={size} variant="outlined" />} />
            <Divider />
            <SummaryRow
              label="Orientation"
              value={<Chip size="small" label={orientation} variant="outlined" />}
            />
            <Divider />
            <SummaryRow
              label="Branding"
              value={
                <Chip
                  size="small"
                  label={template.branding_locked ? 'Locked' : 'Editable'}
                  color={template.branding_locked ? 'primary' : 'default'}
                  variant="outlined"
                />
              }
            />
            <Divider />
            <SummaryRow
              label="Design schema version"
              value={<Typography variant="body2">v{template.schema_version}</Typography>}
            />
            <Divider />
            <SummaryRow
              label="Assets"
              value={<Typography variant="body2">{assetCount ?? '—'}</Typography>}
            />
            <Divider />
            <SummaryRow
              label="Last updated"
              value={
                <Typography variant="body2">{formatUpdated(template.updated_at) ?? '—'}</Typography>
              }
            />
          </Paper>

          <TemplateAssetsPanel
            templateId={template.id}
            canManage={permissions.canManageTemplates && !template.is_system}
            onNotify={(message, severity) => setSnack({ message, severity })}
          />
        </Box>
      </Stack>

      {editOpen && (
        <EditTemplateDialog
          key={`edit-${template.id}`}
          template={template}
          onClose={() => setEditOpen(false)}
          onSubmit={handleEdit}
          submitting={updateTemplate.isPending}
          error={editError}
        />
      )}
      {duplicateOpen && (
        <DuplicateTemplateDialog
          key={`dup-${template.id}`}
          template={template}
          onClose={() => setDuplicateOpen(false)}
          onSubmit={handleDuplicate}
          submitting={duplicateTemplate.isPending}
          error={duplicateError}
        />
      )}

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}