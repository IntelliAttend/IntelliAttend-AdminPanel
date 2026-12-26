/**
 * FlowCV-inspired visual examination-paper template designer.
 *
 * Left: an editing workspace with two top-level modes — Content (institution,
 * logos, header/footer text) and Customize (a FlowCV-style category rail for
 * page, layout, typography, colours and borders). Right: a large, live A4/A3/
 * Legal paper preview that keeps its own scroll while the controls scroll.
 *
 * The canonical design document lives in `design/designSchema.ts` and is saved
 * through the existing Phase 3 template update API with `expected_updated_at`
 * optimistic locking. The saved format is unchanged.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material'
import { ThemeProvider, useTheme } from '@mui/material/styles'
import { ArrowLeft, Copy, Lock, ShieldAlert } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { useMeContext, type MeContext } from '@hooks/useMeContext'
import ContentWorkspace from '../components/designer/ContentWorkspace'
import CustomizeWorkspace from '../components/designer/CustomizeWorkspace'
import DesignerToolbar from '../components/designer/DesignerToolbar'
import DesignerTopBar, {
  type DesignerWorkspaceTab,
} from '../components/designer/DesignerTopBar'
import PaperPreview from '../components/designer/PaperPreview'
import DuplicateTemplateDialog from '../components/DuplicateTemplateDialog'
import {
  type CustomizeCategory,
} from '../components/designer/customizeCategories'
import { useExamPermissions } from '../hooks/useExamPermissions'
import {
  useDuplicateExamTemplate,
  useExamTemplate,
  useExamTemplateAssets,
  useUpdateExamTemplate,
} from '../hooks/useExamTemplates'
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard'
import {
  DESIGN_SCHEMA_VERSION,
  clampDesign,
  cloneDesign,
  createCanvasElement,
  designFingerprint,
  normaliseDesign,
  pageDimensionsPx,
  type CanvasElementType,
  type TemplateDesign,
} from '../design/designSchema'
import { type DesignerSelection } from '../design/selection'
import { designDefaults } from '../design/institutionDefaults'
import { createDesignerTheme, D } from '../components/designer/designerTheme'
import {
  apiErrorCode,
  apiErrorMessage,
  apiErrorStatus,
  type DuplicateTemplateInput,
  type ExamTemplate,
  type PageDesign,
} from '../types'

/** Which Customize category a click in the preview should open. */
const PREVIEW_CATEGORY: Record<DesignerSelection, CustomizeCategory> = {
  page: 'page',
  header: 'header',
  'header.left_logo': 'logos',
  'header.left_text': 'header',
  'header.institution': 'header',
  'header.right_text': 'header',
  'header.right_logo': 'logos',
  'header.roll_no': 'header',
  footer: 'footer',
  'footer.left_text': 'footer',
  'footer.center_text': 'footer',
  'footer.right_text': 'footer',
  'footer.page_number': 'footer',
  body: 'sections',
}

function DesignerWorkspace({
  template,
  institution,
  backHref,
}: {
  template: ExamTemplate
  institution: MeContext['institution']
  backHref: string
}) {
  const navigate = useNavigate()
  const baseTheme = useTheme()
  const designerTheme = useMemo(() => createDesignerTheme(baseTheme), [baseTheme])
  const templateQuery = useExamTemplate(template.id)
  const assetsQuery = useExamTemplateAssets(template.id)
  const updateTemplate = useUpdateExamTemplate()
  const duplicateTemplate = useDuplicateExamTemplate()

  const defaults = useMemo(() => designDefaults(institution), [institution])
  const [design, setDesign] = useState<TemplateDesign>(() =>
    normaliseDesign(template.design_json, defaults),
  )
  const designRef = useRef(design)
  const historyRef = useRef<TemplateDesign[]>([])
  const futureRef = useRef<TemplateDesign[]>([])
  const coalesceRef = useRef<{ key: string; at: number } | null>(null)
  useEffect(() => {
    designRef.current = design
  }, [design])
  const [savedDesign, setSavedDesign] = useState<TemplateDesign>(() =>
    normaliseDesign(template.design_json, defaults),
  )
  const [savedUpdatedAt, setSavedUpdatedAt] = useState<string | null>(template.updated_at)
  const [workspace, setWorkspace] = useState<DesignerWorkspaceTab>('content')
  const [customizeCategory, setCustomizeCategory] = useState<CustomizeCategory>('document')
  const [selection, setSelection] = useState<DesignerSelection>('page')
  const [zoom, setZoom] = useState(0.75)
  const [pageCount, setPageCount] = useState(1)
  const [activePage, setActivePage] = useState(1)
  const [showGuides, setShowGuides] = useState(false)
  const [previewFullscreen, setPreviewFullscreen] = useState(false)
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [conflictOpen, setConflictOpen] = useState(false)
  const [duplicateOpen, setDuplicateOpen] = useState(false)
  const [duplicateError, setDuplicateError] = useState<string | null>(null)
  const previewViewportRef = useRef<HTMLDivElement | null>(null)
  const lastFitKey = useRef<string>('')
  const pageWidth = pageDimensionsPx(design).width
  const pageWidthRef = useRef(pageWidth)

  useEffect(() => {
    pageWidthRef.current = pageWidth
  }, [pageWidth])

  const readOnly = template.is_system
  const dirty = designFingerprint(design) !== designFingerprint(savedDesign)
  const guard = useUnsavedChangesGuard(dirty && !readOnly)

  /**
   * Apply a design change and record an undo snapshot.
   *
   * A drag emits many updates; `coalesceKey` keeps one history entry for the
   * whole gesture instead of one per pointer move.
   */
  const commitDesign = useCallback(
    (
      updater: (current: TemplateDesign) => TemplateDesign,
      options?: { coalesceKey?: string },
    ) => {
      if (readOnly) return
      const previous = designRef.current
      const next = updater(previous)
      if (designFingerprint(next) === designFingerprint(previous)) return
      const key = options?.coalesceKey
      const now = Date.now()
      const coalesced = Boolean(
        key && coalesceRef.current?.key === key && now - coalesceRef.current.at < 2000,
      )
      if (!coalesced) {
        historyRef.current = [...historyRef.current.slice(-99), previous]
        futureRef.current = []
      }
      coalesceRef.current = key ? { key, at: now } : null
      designRef.current = next
      setDesign(next)
    },
    [readOnly],
  )

  const undo = useCallback(() => {
    const history = historyRef.current
    if (history.length === 0) return
    const previous = history[history.length - 1]
    historyRef.current = history.slice(0, -1)
    futureRef.current = [designRef.current, ...futureRef.current].slice(0, 100)
    coalesceRef.current = null
    designRef.current = previous
    setDesign(previous)
  }, [])

  const redo = useCallback(() => {
    const future = futureRef.current
    if (future.length === 0) return
    const next = future[0]
    futureRef.current = future.slice(1)
    historyRef.current = [...historyRef.current.slice(-99), designRef.current]
    coalesceRef.current = null
    designRef.current = next
    setDesign(next)
  }, [])

  const resetHistory = useCallback(() => {
    historyRef.current = []
    futureRef.current = []
    coalesceRef.current = null
  }, [])

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (readOnly) return
      const target = event.target as HTMLElement | null
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return
      }
      if (!(event.metaKey || event.ctrlKey)) return
      const key = event.key.toLowerCase()
      if (key === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
      } else if (key === 'y') {
        event.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [readOnly, undo, redo])
  const assets = useMemo(() => assetsQuery.data ?? [], [assetsQuery.data])

  // Adopt a newer saved design when the page is reopened or a background
  // refetch resolves after mount. This is React's documented "adjust state
  // when a prop changes" pattern; unsaved edits always win.
  const [syncedUpdatedAt, setSyncedUpdatedAt] = useState<string | null>(template.updated_at)
  const freshTemplate = templateQuery.data
  if (freshTemplate && freshTemplate.updated_at !== syncedUpdatedAt) {
    const freshUpdatedAt = freshTemplate.updated_at
    setSyncedUpdatedAt(freshUpdatedAt)
    // Ignore a payload older than what this editor last saved; a background
    // request that started before the save can resolve after it.
    const isNewer =
      !savedUpdatedAt || (freshUpdatedAt !== null && freshUpdatedAt > savedUpdatedAt)
    if (isNewer && !dirty) {
      const incoming = normaliseDesign(freshTemplate.design_json, defaults)
      setSavedUpdatedAt(freshUpdatedAt)
      if (designFingerprint(incoming) !== designFingerprint(savedDesign)) {
        setDesign(incoming)
        setSavedDesign(incoming)
      }
    }
  }

  // A background refetch replaces the document wholesale, so drop undo history
  // rather than let undo jump back to a design the server no longer has.
  useEffect(() => {
    resetHistory()
  }, [syncedUpdatedAt, resetHistory])

  // Stable identity: reads the current page width from a ref so typing in a
  // control never re-creates the resize observer or resets the user's zoom.
  const fitToWidth = useCallback(() => {
    const viewport = previewViewportRef.current
    if (!viewport) return
    const available = Math.max(280, viewport.clientWidth - 48)
    const pageWidth = pageWidthRef.current
    if (pageWidth <= 0) return
    const next = Math.max(0.35, Math.min(1.5, available / pageWidth))
    setZoom(Math.round(next * 100) / 100)
  }, [])

  // Auto-fit on first render and whenever the paper shape changes, but never
  // fight a zoom the user chose while editing the same page. The fit key is
  // only recorded once the timer actually fires, so StrictMode's effect replay
  // cannot cancel the only fit that would have run.
  useEffect(() => {
    const key = `${design.page.size}:${design.page.orientation}`
    if (lastFitKey.current === key) return
    const timer = window.setTimeout(() => {
      lastFitKey.current = key
      fitToWidth()
    }, 80)
    return () => window.clearTimeout(timer)
  }, [design.page.size, design.page.orientation, fitToWidth])

  // Keep the paper fitted when the available preview width changes (for
  // example when the dashboard sidebar is collapsed). Re-runs when full-screen
  // toggles because the preview pane is remounted into the portal.
  useEffect(() => {
    const viewport = previewViewportRef.current
    if (!viewport || typeof ResizeObserver === 'undefined') return
    let timer = 0
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => fitToWidth(), 120)
    })
    observer.observe(viewport)
    return () => {
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [fitToWidth, previewFullscreen])

  // Full-screen preview: Escape leaves it and the page behind cannot scroll.
  // The preview pane stays mounted, so zoom, page and scroll position survive
  // the transition in both Content and Customize modes.
  useEffect(() => {
    if (!previewFullscreen) return
    const handler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setPreviewFullscreen(false)
      }
    }
    window.addEventListener('keydown', handler)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', handler)
      document.body.style.overflow = previousOverflow
    }
  }, [previewFullscreen])

  const handlePageCountChange = (next: number) => {
    setPageCount(next)
    setActivePage((current) => Math.min(current, next))
  }

  const handlePreviewSelect = (next: DesignerSelection) => {
    setSelection(next)
    setWorkspace('customize')
    setCustomizeCategory(PREVIEW_CATEGORY[next])
  }

  const handleInsert = (type: CanvasElementType) => {
    commitDesign((current) => {
      const element = createCanvasElement(type, {
        x: 20,
        y: 55,
        z: current.elements.reduce((max, item) => Math.max(max, item.z), 0) + 1,
      })
      return { ...current, elements: [...current.elements, element] }
    })
  }

  const handleSave = async () => {
    if (readOnly) return
    setSaveError(null)
    const payload = clampDesign(design)
    try {
      const updated = await updateTemplate.mutateAsync({
        templateId: template.id,
        fields: {
          design_json: payload as unknown as PageDesign,
          schema_version: DESIGN_SCHEMA_VERSION,
        },
        expectedUpdatedAt: savedUpdatedAt,
      })
      const saved = normaliseDesign(updated.design_json)
      setDesign(saved)
      setSavedDesign(saved)
      setSavedUpdatedAt(updated.updated_at)
      setSnack({ message: 'Design saved.', severity: 'success' })
    } catch (error) {
      if (apiErrorCode(error) === 'STALE_TEMPLATE' || apiErrorStatus(error) === 409) {
        setConflictOpen(true)
        return
      }
      const message = apiErrorMessage(error, 'Could not save the design.')
      setSaveError(message)
      setSnack({ message, severity: 'error' })
    }
  }

  const reloadLatest = async () => {
    try {
      const fresh = await templateQuery.refetch()
      if (!fresh.data) {
        setSnack({ message: 'Could not reload the template.', severity: 'error' })
        return
      }
      const normalised = normaliseDesign(fresh.data.design_json, designDefaults(institution))
      resetHistory()
      setDesign(normalised)
      setSavedDesign(normalised)
      setSavedUpdatedAt(fresh.data.updated_at)
      setConflictOpen(false)
      setSaveError(null)
      setSnack({ message: 'Loaded the latest saved design.', severity: 'info' })
    } catch (error) {
      setSnack({
        message: apiErrorMessage(error, 'Could not reload the template.'),
        severity: 'error',
      })
    }
  }

  const handleDuplicate = async (input: DuplicateTemplateInput) => {
    setDuplicateError(null)
    try {
      const created = await duplicateTemplate.mutateAsync({ templateId: template.id, input })
      setDuplicateOpen(false)
      setSnack({ message: 'Template duplicated. You can now customise it.', severity: 'success' })
      navigate(`/dashboard/examinations/templates/${created.id}/designer`)
    } catch (error) {
      const message = apiErrorMessage(error, 'Could not duplicate the template.')
      setDuplicateError(message)
      setSnack({ message, severity: 'error' })
    }
  }

  const openDuplicate = () => {
    setDuplicateError(null)
    setDuplicateOpen(true)
  }

  // The preview pane is rendered inline normally and portaled to <body> when
  // full screen, so it can cover the dashboard chrome regardless of the
  // content wrapper's stacking context.
  const previewPane = (
    <Box
      sx={{
        flex: 1,
        minWidth: 0,
        minHeight: { xs: '72vh', md: 0 },
        display: 'flex',
        flexDirection: 'column',
        order: { xs: 1, md: 2 },
        bgcolor: D.surface,
        borderRadius: previewFullscreen ? 0 : '16px',
        border: previewFullscreen ? 'none' : `1px solid ${D.borderSoft}`,
        boxShadow: previewFullscreen ? 'none' : D.cardShadow,
        overflow: 'hidden',
        ...(previewFullscreen && {
          position: 'fixed',
          inset: 0,
          minHeight: 0,
          // Above the app bar (1201) but below MUI dialogs (1300) so the
          // discard/duplicate dialogs still surface over the preview.
          zIndex: 1290,
        }),
      }}
    >
      <DesignerToolbar
        design={design}
        zoom={zoom}
        onZoomChange={setZoom}
        onFit={fitToWidth}
        pageCount={pageCount}
        onPageCountChange={handlePageCountChange}
        activePage={activePage}
        onActivePageChange={setActivePage}
        showGuides={showGuides}
        onShowGuidesChange={setShowGuides}
        onInsert={handleInsert}
        readOnly={readOnly}
        fullscreen={previewFullscreen}
        onToggleFullscreen={() => setPreviewFullscreen((value) => !value)}
      />
      <Box
        ref={previewViewportRef}
        sx={{
          flex: 1,
          minHeight: { xs: '60vh', md: 0 },
          display: 'flex',
          overflow: 'hidden',
        }}
      >
        <PaperPreview
          design={design}
          zoom={zoom}
          pageCount={pageCount}
          selection={selection}
          onSelect={handlePreviewSelect}
          showGuides={showGuides}
          activePage={activePage}
          onDesignChange={commitDesign}
          readOnly={readOnly}
        />
      </Box>
    </Box>
  )

  return (
    <ThemeProvider theme={designerTheme}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: { md: 'calc(100vh - 80px)' },
          minHeight: { xs: '100vh', md: 520 },
          mb: { md: -4 },
          bgcolor: D.bg,
          borderRadius: { md: '18px' },
          border: { md: `1px solid ${D.border}` },
          boxShadow: { md: '0 1px 2px rgba(15, 23, 42, 0.03)' },
          overflow: 'hidden',
        }}
      >
      <DesignerTopBar
        template={template}
        workspace={workspace}
        onWorkspaceChange={setWorkspace}
        onBack={() => guard.requestLeave(backHref)}
        onReset={() => {
          resetHistory()
          setDesign(cloneDesign(savedDesign))
        }}
        onSave={() => void handleSave()}
        dirty={dirty}
        readOnly={readOnly}
        saving={updateTemplate.isPending}
      />

      {template.is_system && (
        <Alert
          severity="info"
          icon={<Lock size={18} />}
          action={
            <Button
              color="inherit"
              size="small"
              startIcon={<Copy size={15} />}
              onClick={openDuplicate}
              sx={{ textTransform: 'none' }}
            >
              Duplicate to customise
            </Button>
          }
          sx={{ mx: { xs: 1.25, md: 1.5 }, mt: 1.25, borderRadius: '12px' }}
        >
          This is a standard template provided by the platform. It is read-only — duplicate it to
          make an editable institution copy.
        </Alert>
      )}

      {saveError && (
        <Alert
          severity="error"
          onClose={() => setSaveError(null)}
          sx={{ mx: { xs: 1.25, md: 1.5 }, mt: 1.25, borderRadius: '12px' }}
        >
          {saveError}
        </Alert>
      )}

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          gap: { xs: 1.25, md: 1.5 },
          p: { xs: 1.25, md: 1.5 },
        }}
      >
        <Box
          sx={{
            width: { xs: '100%', md: '44%', lg: '40%' },
            maxWidth: { md: 620, lg: 580 },
            flexShrink: 0,
            minHeight: { xs: 'auto', md: 0 },
            display: previewFullscreen ? 'none' : 'flex',
            flexDirection: 'column',
            order: { xs: 2, md: 1 },
            containerType: 'inline-size',
          }}
        >
          {workspace === 'content' ? (
            <ContentWorkspace
              design={design}
              onChange={commitDesign}
              readOnly={readOnly}
              templateId={template.id}
              assets={assets}
              onNotify={(message, severity) => setSnack({ message, severity })}
              onOpenCustomize={(category) => {
                setCustomizeCategory(category)
                setWorkspace('customize')
              }}
            />
          ) : (
            <CustomizeWorkspace
              design={design}
              onChange={commitDesign}
              readOnly={readOnly}
              category={customizeCategory}
              onCategoryChange={setCustomizeCategory}
              template={template}
              templateId={template.id}
              assets={assets}
              onNotify={(message, severity) => setSnack({ message, severity })}
              onNavigate={(href) => guard.requestLeave(href)}
              onDuplicate={openDuplicate}
            />
          )}
        </Box>

        {previewFullscreen ? createPortal(previewPane, document.body) : previewPane}
      </Box>

      <Dialog open={Boolean(guard.pendingHref)} onClose={guard.cancelLeave} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Discard unsaved changes?</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2">
            You have changes that have not been saved. Leaving now will discard them.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={guard.cancelLeave} sx={{ textTransform: 'none' }}>
            Keep editing
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={guard.confirmLeave}
            sx={{ textTransform: 'none' }}
          >
            Discard and leave
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={conflictOpen} onClose={() => setConflictOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>This template changed on the server</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            Another user saved this template after you opened it. Your changes are still in the
            designer, but they were not saved — saving again would overwrite their work.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Reload the latest saved design to continue. If you need to keep your edits, copy them
            first; reloading replaces the designer contents.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setConflictOpen(false)} sx={{ textTransform: 'none' }}>
            Keep my changes
          </Button>
          <Button
            variant="contained"
            onClick={() => void reloadLatest()}
            sx={{ textTransform: 'none' }}
          >
            Reload latest
          </Button>
        </DialogActions>
      </Dialog>

      {duplicateOpen && (
        <DuplicateTemplateDialog
          key={`designer-duplicate-${template.id}`}
          template={template}
          onClose={() => setDuplicateOpen(false)}
          onSubmit={handleDuplicate}
          submitting={duplicateTemplate.isPending}
          error={duplicateError}
        />
      )}

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
      </Box>
    </ThemeProvider>
  )
}

export default function TemplateDesigner() {
  const { templateId } = useParams<{ templateId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const permissions = useExamPermissions()
  const meContext = useMeContext()
  const templateQuery = useExamTemplate(templateId)

  // Back follows the page that opened the designer: an examination when the
  // caller passed one, otherwise this template's details/configuration page.
  const requestedFrom =
    (location.state as { from?: unknown } | null)?.from ??
    new URLSearchParams(location.search).get('from')
  const validFrom =
    typeof requestedFrom === 'string' &&
    requestedFrom.startsWith('/dashboard/') &&
    requestedFrom !== location.pathname
  const backHref = validFrom
    ? requestedFrom
    : templateId
      ? `/dashboard/examinations/templates/${templateId}`
      : '/dashboard/examinations/templates'

  if (permissions.loading || templateQuery.isLoading || !meContext.isFetched) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 12 }}>
        <CircularProgress />
      </Box>
    )
  }

  if (!permissions.canManageTemplates) {
    return (
      <Box sx={{ p: 3, maxWidth: 760, mx: 'auto' }}>
        <Alert severity="warning" icon={<ShieldAlert size={20} />} sx={{ mb: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Template designer access required
          </Typography>
          <Typography variant="body2">
            Only users with the examination template management permission can open the designer.
            Faculty cannot change institutional branding or template layout.
          </Typography>
        </Alert>
        <Button
          startIcon={<ArrowLeft size={16} />}
          onClick={() => navigate('/dashboard/examinations/templates')}
          sx={{ textTransform: 'none' }}
        >
          Back to template library
        </Button>
      </Box>
    )
  }

  if (templateQuery.isError || !templateQuery.data) {
    return (
      <Box sx={{ p: 3, maxWidth: 760, mx: 'auto' }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          That template could not be found or is not available to your institution.
        </Alert>
        <Button
          startIcon={<ArrowLeft size={16} />}
          onClick={() => navigate('/dashboard/examinations/templates')}
          sx={{ textTransform: 'none' }}
        >
          Back to template library
        </Button>
      </Box>
    )
  }

  return (
    <DesignerWorkspace
      key={templateQuery.data.id}
      template={templateQuery.data}
      institution={meContext.data?.institution ?? null}
      backHref={backHref}
    />
  )
}
