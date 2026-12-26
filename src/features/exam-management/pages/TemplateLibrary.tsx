/**
 * Examination Template Library.
 *
 * Standard (centrally provided) templates and the institution's own templates
 * in one card grid, split into Active / Archived / Trash buckets with the same
 * lifecycle actions everywhere. The list API has no pagination, so paging is a
 * presentation concern here.
 */
import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  InputAdornment,
  Pagination,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { FilePlus2, LayoutTemplate, RotateCcw, Search, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { Reveal } from '@shared/components/Reveal'
import ExamManagementTabs from '../components/ExamManagementTabs'
import TemplateCard from '../components/TemplateCard'
import CreateTemplateDialog from '../components/CreateTemplateDialog'
import DuplicateTemplateDialog from '../components/DuplicateTemplateDialog'
import ArchiveTemplateDialog from '../components/ArchiveTemplateDialog'
import ConfirmActionDialog from '../components/ConfirmActionDialog'
import LifecycleTabs from '../components/LifecycleTabs'
import TrashDialog from '../components/TrashDialog'
import { ExamEmptyState, ExamPageHeader } from '../components/ExamPageUi'
import { useExamPermissions } from '../hooks/useExamPermissions'
import {
  useArchiveExamTemplate,
  useCreateExamTemplate,
  useDuplicateExamTemplate,
  useExamTemplates,
  useRestoreExamTemplate,
  useRestoreTemplateFromTrash,
  useStandardTemplates,
  useTrashExamTemplate,
} from '../hooks/useExamTemplates'
import { apiErrorMessage, filterTemplates, visibleTemplates } from '../types'
import type {
  CreateTemplateInput,
  DuplicateTemplateInput,
  ExamTemplate,
  LifecycleFilter,
  TemplateScope,
} from '../types'

const PAGE_SIZE = 12

const SCOPES: { value: TemplateScope; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'standard', label: 'Standard' },
  { value: 'institution', label: 'Institution' },
]

export default function TemplateLibrary() {
  const navigate = useNavigate()
  const permissions = useExamPermissions()

  const [lifecycle, setLifecycle] = useState<LifecycleFilter>('active')
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState<TemplateScope>('all')
  const [page, setPage] = useState(1)
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [duplicateTarget, setDuplicateTarget] = useState<ExamTemplate | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<ExamTemplate | null>(null)
  const [restoreTarget, setRestoreTarget] = useState<ExamTemplate | null>(null)
  const [trashTarget, setTrashTarget] = useState<ExamTemplate | null>(null)
  const [restoreTrashTarget, setRestoreTrashTarget] = useState<ExamTemplate | null>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)

  const bucketQuery = useExamTemplates(lifecycle)
  const standardQuery = useStandardTemplates()
  const createTemplate = useCreateExamTemplate()
  const duplicateTemplate = useDuplicateExamTemplate()
  const archiveTemplate = useArchiveExamTemplate()
  const restoreTemplate = useRestoreExamTemplate()
  const trashTemplate = useTrashExamTemplate()
  const restoreFromTrash = useRestoreTemplateFromTrash()

  const bucketTemplates = useMemo(
    () => visibleTemplates(bucketQuery.data ?? []),
    [bucketQuery.data],
  )
  const standardTemplates = useMemo(
    () => visibleTemplates(standardQuery.data ?? []),
    [standardQuery.data],
  )

  const activeList = useMemo(
    () => (scope === 'standard' ? standardTemplates : bucketTemplates),
    [scope, standardTemplates, bucketTemplates],
  )
  const filtered = useMemo(
    () => filterTemplates(activeList, { search, scope }),
    [activeList, search, scope],
  )

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const isLoading =
    scope === 'standard' ? standardQuery.isLoading : bucketQuery.isLoading
  const isError = scope === 'standard' ? standardQuery.isError : bucketQuery.isError
  const refetch = scope === 'standard' ? standardQuery.refetch : bucketQuery.refetch

  const standardCount = bucketTemplates.filter((t) => t.is_system).length
  const institutionCount = bucketTemplates.filter((t) => !t.is_system).length
  const hasFilters = Boolean(search) || scope !== 'all'

  const resetFilters = () => {
    setScope('all')
    setScope('all')
    setSearch('')
    setPage(1)
  }

  const closeDialogs = () => {
    setArchiveTarget(null)
    setRestoreTarget(null)
    setTrashTarget(null)
    setRestoreTrashTarget(null)
    setDialogError(null)
  }

  const handleCreate = async (input: CreateTemplateInput) => {
    setDialogError(null)
    try {
      const created = await createTemplate.mutateAsync(input)
      setCreateOpen(false)
      setSnack({ message: 'Template created.', severity: 'success' })
      navigate(`/dashboard/examinations/templates/${created.id}`)
    } catch (error) {
      const message = apiErrorMessage(error, 'Could not create the template.')
      setDialogError(message)
      setSnack({ message, severity: 'error' })
    }
  }

  const handleDuplicate = async (input: DuplicateTemplateInput) => {
    if (!duplicateTarget) return
    setDialogError(null)
    try {
      const created = await duplicateTemplate.mutateAsync({ templateId: duplicateTarget.id, input })
      setDuplicateTarget(null)
      setSnack({ message: 'Template duplicated.', severity: 'success' })
      navigate(`/dashboard/examinations/templates/${created.id}`)
    } catch (error) {
      const message = apiErrorMessage(error, 'Could not duplicate the template.')
      setDialogError(message)
      setSnack({ message, severity: 'error' })
    }
  }

  const runDialogAction = async (
    action: () => Promise<unknown>,
    successMessage: string,
    fallbackError: string,
  ) => {
    setDialogError(null)
    try {
      await action()
      closeDialogs()
      setSnack({ message: successMessage, severity: 'success' })
    } catch (error) {
      const message = apiErrorMessage(error, fallbackError)
      setDialogError(message)
      setSnack({ message, severity: 'error' })
    }
  }

  const handleArchive = () =>
    archiveTarget &&
    runDialogAction(
      () => archiveTemplate.mutateAsync(archiveTarget.id),
      'Template archived.',
      'Could not archive the template.',
    )

  const handleRestore = () =>
    restoreTarget &&
    runDialogAction(
      () => restoreTemplate.mutateAsync(restoreTarget.id),
      'Template restored.',
      'Could not restore the template.',
    )

  const handleTrash = (input: { retention_days: number }) =>
    trashTarget &&
    runDialogAction(
      () => trashTemplate.mutateAsync({ templateId: trashTarget.id, input }),
      'Template moved to Trash.',
      'Could not move the template to Trash.',
    )

  const handleRestoreFromTrash = () =>
    restoreTrashTarget &&
    runDialogAction(
      () => restoreFromTrash.mutateAsync(restoreTrashTarget.id),
      'Template restored from Trash.',
      'Could not restore the template.',
    )

  if (!permissions.loading && !permissions.isBranch) {
    return (
      <Box sx={{ p: 3, maxWidth: 900, mx: 'auto' }}>
        <Alert severity="info">
          Examination template management is available to the examination branch only.
        </Alert>
      </Box>
    )
  }

  const emptyTitle =
    lifecycle === 'trash'
      ? 'Trash is empty'
      : lifecycle === 'archived'
        ? 'No archived templates'
        : 'No templates found'
  const emptyDescription = search
    ? 'Try a different search term or reset the filters.'
    : lifecycle === 'active'
      ? 'Create a template to get started, or duplicate a standard template.'
      : 'Items you move here will appear in this list.'

  return (
    <Box>
      <ExamManagementTabs value="templates" />
      <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 1560, mx: 'auto' }}>
        <Reveal>
          <ExamPageHeader
            icon={LayoutTemplate}
            title="Paper templates"
            description="Standard templates provided by the platform, and your institution's own designs."
            actions={
              permissions.canManageTemplates ? (
                <Button
                  variant="contained"
                  startIcon={<FilePlus2 size={17} />}
                  onClick={() => {
                    setDialogError(null)
                    setCreateOpen(true)
                  }}
                  sx={{ textTransform: 'none' }}
                >
                  New template
                </Button>
              ) : undefined
            }
          />
        </Reveal>

        <LifecycleTabs
            value={lifecycle}
            onChange={(next) => {
              setLifecycle(next)
              setPage(1)
              setScope(next === 'active' ? scope : 'all')
            }}
          />

        <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, mb: 2.5, mt: 2, borderRadius: 2.5 }}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={1.5}
            alignItems={{ md: 'center' }}
            justifyContent="space-between"
            flexWrap="wrap"
            useFlexGap
          >
            <TextField
              size="small"
              placeholder="Search templates by name or code"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              sx={{ flex: 1, maxWidth: { md: 420 } }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={15} />
                  </InputAdornment>
                ),
                endAdornment: search ? (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      aria-label="Clear template search"
                      onClick={() => {
                        setSearch('')
                        setPage(1)
                      }}
                    >
                      <X size={14} />
                    </IconButton>
                  </InputAdornment>
                ) : undefined,
              }}
            />

            <Stack
              direction="row"
              spacing={1.5}
              alignItems="center"
              flexWrap="wrap"
              useFlexGap
              sx={{ ml: { md: 'auto' } }}
            >
              {lifecycle === 'active' && (
                <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Typography variant="caption" color="text.secondary" sx={{ mr: 0.5 }}>
                    Scope
                  </Typography>
                  {SCOPES.map((option) => (
                    <Chip
                      key={option.value}
                      size="small"
                      label={
                        option.value === 'standard'
                          ? `Standard ${standardCount}`
                          : option.value === 'institution'
                            ? `Institution ${institutionCount}`
                            : 'All'
                      }
                      color={scope === option.value ? 'primary' : 'default'}
                      variant={scope === option.value ? 'filled' : 'outlined'}
                      onClick={() => {
                        setScope(option.value)
                        setPage(1)
                      }}
                    />
                  ))}
                </Stack>
              )}
              {hasFilters && (
                <Button
                  size="small"
                  startIcon={<RotateCcw size={14} />}
                  onClick={resetFilters}
                  sx={{ textTransform: 'none' }}
                >
                  Reset filters
                </Button>
              )}
            </Stack>
          </Stack>
        </Paper>

        {isError ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void refetch()}>
                Retry
              </Button>
            }
          >
            Could not load templates.
          </Alert>
        ) : isLoading ? (
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: {
                xs: '1fr',
                sm: 'repeat(2, 1fr)',
                md: 'repeat(3, 1fr)',
                lg: 'repeat(4, 1fr)',
              },
            }}
          >
            {Array.from({ length: 8 }).map((_, index) => (
              <Paper key={index} variant="outlined" sx={{ borderRadius: 2.5, overflow: 'hidden' }}>
                <Skeleton variant="rectangular" height={170} />
                <Box sx={{ p: 1.75 }}>
                  <Skeleton width="65%" height={22} />
                  <Skeleton width="40%" height={16} />
                  <Stack direction="row" spacing={0.75} sx={{ mt: 1 }}>
                    <Skeleton variant="rounded" width={70} height={22} />
                    <Skeleton variant="rounded" width={54} height={22} />
                  </Stack>
                </Box>
              </Paper>
            ))}
          </Box>
        ) : paged.length === 0 ? (
          <ExamEmptyState
            icon={LayoutTemplate}
            title={emptyTitle}
            description={emptyDescription}
            action={
              hasFilters ? (
                <Button onClick={resetFilters} sx={{ textTransform: 'none' }}>
                  Reset filters
                </Button>
              ) : lifecycle === 'active' && permissions.canManageTemplates ? (
                <Button
                  variant="contained"
                  startIcon={<FilePlus2 size={16} />}
                  onClick={() => {
                    setDialogError(null)
                    setCreateOpen(true)
                  }}
                  sx={{ textTransform: 'none' }}
                >
                  New template
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Stack
              direction="row"
              alignItems="baseline"
              justifyContent="space-between"
              sx={{ mb: 1.25 }}
            >
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {filtered.length} template{filtered.length === 1 ? '' : 's'}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Page {safePage} of {totalPages}
              </Typography>
            </Stack>
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: {
                  xs: '1fr',
                  sm: 'repeat(2, 1fr)',
                  md: 'repeat(3, 1fr)',
                  lg: 'repeat(4, 1fr)',
                },
              }}
            >
              {paged.map((template) => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  canManage={permissions.canManageTemplates}
                  onOpen={(t) => navigate(`/dashboard/examinations/templates/${t.id}`)}
                  onDuplicate={(t) => {
                    setDialogError(null)
                    setDuplicateTarget(t)
                  }}
                  onArchive={(t) => {
                    setDialogError(null)
                    setArchiveTarget(t)
                  }}
                  onRestore={(t) => {
                    setDialogError(null)
                    setRestoreTarget(t)
                  }}
                  onTrash={(t) => {
                    setDialogError(null)
                    setTrashTarget(t)
                  }}
                  onRestoreFromTrash={(t) => {
                    setDialogError(null)
                    setRestoreTrashTarget(t)
                  }}
                />
              ))}
            </Box>
          </>
        )}

        {totalPages > 1 && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
            <Pagination
              count={totalPages}
              page={safePage}
              onChange={(_e, value) => setPage(value)}
              color="primary"
            />
          </Box>
        )}

        <CreateTemplateDialog
          key={createOpen ? 'create-open' : 'create-closed'}
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onSubmit={handleCreate}
          submitting={createTemplate.isPending}
          error={createOpen ? dialogError : null}
        />
        {duplicateTarget && (
          <DuplicateTemplateDialog
            key={duplicateTarget.id}
            template={duplicateTarget}
            onClose={() => setDuplicateTarget(null)}
            onSubmit={handleDuplicate}
            submitting={duplicateTemplate.isPending}
            error={dialogError}
          />
        )}
        {archiveTarget && (
          <ArchiveTemplateDialog
            key={archiveTarget.id}
            template={archiveTarget}
            onClose={() => setArchiveTarget(null)}
            onConfirm={handleArchive}
            submitting={archiveTemplate.isPending}
            error={dialogError}
          />
        )}
        {restoreTarget && (
          <ConfirmActionDialog
            key={restoreTarget.id}
            open
            title="Restore template"
            confirmLabel="Restore"
            message={
              <>
                Restore <strong>{restoreTarget.name}</strong> to the active list? It will be
                offered for new question papers again.
              </>
            }
            submitting={restoreTemplate.isPending}
            error={dialogError}
            onClose={() => setRestoreTarget(null)}
            onConfirm={handleRestore}
          />
        )}
        {trashTarget && (
          <TrashDialog
            key={trashTarget.id}
            open
            kind="template"
            name={trashTarget.name}
            submitting={trashTemplate.isPending}
            error={dialogError}
            onClose={() => setTrashTarget(null)}
            onConfirm={handleTrash}
          />
        )}
        {restoreTrashTarget && (
          <ConfirmActionDialog
            key={restoreTrashTarget.id}
            open
            title="Restore from Trash"
            confirmLabel="Restore"
            message={
              <>
                Restore <strong>{restoreTrashTarget.name}</strong> from Trash? Its scheduled
                permanent deletion is cancelled.
              </>
            }
            submitting={restoreFromTrash.isPending}
            error={dialogError}
            onClose={() => setRestoreTrashTarget(null)}
            onConfirm={handleRestoreFromTrash}
          />
        )}

        <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
      </Box>
    </Box>
  )
}