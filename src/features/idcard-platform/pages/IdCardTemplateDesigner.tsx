import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, Chip, CircularProgress, Dialog, DialogActions,
  DialogContent, DialogTitle, Divider, IconButton, MenuItem, Stack, Tab, Tabs,
  TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material'
import {
  ArrowLeft, CheckCircle, Download, Eye, Magnet, Redo2, RotateCcw, Save,
  Undo2, Upload, ZoomIn, ZoomOut,
} from 'lucide-react'
import CardDesignRenderer from '../../id-cards/components/CardDesignRenderer'
import {
  DESIGN_PERSONAS, DESIGN_PREVIEW_CARD, DESIGN_PREVIEW_INSTITUTION,
} from '../../id-cards/design/sampleData'
import type {
  CardDesign, DesignElement, DesignElementType, DesignFieldKey, DesignSide,
} from '../../id-cards/design/types'
import {
  createBlueprint, getBlueprint, idcardPlatformKeys, platformErrorMessage,
  publishBlueprint, updateBlueprint,
} from '../api/idcardPlatformApi'
import type { BlueprintFormValues } from '../types'
import {
  BLUEPRINT_AUDIENCES, detailToForm, formToPayload, formToPreviewTemplate,
} from '../utils/blueprintForm'
import {
  BLANK_DESIGN, DESIGN_PRESETS, cloneDesign, designForOrientation, findPreset,
  type DesignPreset,
} from '../utils/designPresets'
import { designFields, validateDesign } from '../utils/designValidation'
import {
  createElement, createFieldElement, newElementId, reorderStack,
} from '../utils/designEditor'
import DesignerCanvas from '../components/designer/DesignerCanvas'
import ElementPalette, { type DesignerAsset } from '../components/designer/ElementPalette'
import PropertiesPanel from '../components/designer/PropertiesPanel'
import DesignerPreview from '../components/designer/DesignerPreview'

interface EditorState {
  form: BlueprintFormValues
  /** Whole-form snapshots so undo also restores orientation and other meta. */
  past: BlueprintFormValues[]
  future: BlueprintFormValues[]
}

interface Selection {
  side: DesignSide
  id: string
}

const BUILTIN_ASSETS: DesignerAsset[] = [
  { id: 'adventure-front', label: 'Adventure front', src: '/idcard-assets/adventure-front.png' },
  { id: 'adventure-back', label: 'Adventure back', src: '/idcard-assets/adventure-back.png' },
  { id: 'adventure-logo', label: 'Adventure crest', src: '/idcard-assets/adventure-logo.png' },
  { id: 'adventure-front-landscape', label: 'Adventure front (landscape)', src: '/idcard-assets/adventure-front-landscape.png' },
  { id: 'adventure-back-landscape', label: 'Adventure back (landscape)', src: '/idcard-assets/adventure-back-landscape.png' },
  { id: 'sports-front', label: 'Sports Champion front', src: '/idcard-assets/sports-champion-front.png' },
  { id: 'sports-back', label: 'Sports Champion back', src: '/idcard-assets/sports-champion-back.png' },
  { id: 'sports-front-landscape', label: 'Sports Champion front (landscape)', src: '/idcard-assets/sports-champion-front-landscape.png' },
  { id: 'sports-back-landscape', label: 'Sports Champion back (landscape)', src: '/idcard-assets/sports-champion-back-landscape.png' },
]

// Bottom "Use … preset" shortcuts: portrait/base presets only. Landscape
// duplicates remain available from the New-template menu but are redundant here.
const PRESET_BUTTONS = DESIGN_PRESETS.filter((preset) => !preset.id.endsWith('-landscape'))

function buildForm(preset: DesignPreset): BlueprintFormValues {
  const design = cloneDesign(preset.design)
  return {
    template_code: preset.code,
    name: preset.defaultName,
    audience: preset.audience,
    orientation: design.orientation,
    description: preset.description,
    front_layout: {},
    back_layout: {},
    palette: {
      header: design.palette.ink,
      body: design.palette.panel,
      ink: design.palette.ink,
      accent: design.palette.accent,
    },
    field_layout: designFields(design),
    animation_preset: '',
    design,
  }
}

function initialForm(presetId: string | null): BlueprintFormValues {
  return buildForm(findPreset(presetId))
}

export default function IdCardTemplateDesigner() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { blueprintId } = useParams<{ blueprintId?: string }>()
  const [searchParams] = useSearchParams()
  const isNew = !blueprintId

  const [state, setState] = useState<EditorState>(() => ({
    form: initialForm(searchParams.get('preset')),
    past: [],
    future: [],
  }))
  const [activeSide, setActiveSide] = useState<DesignSide>('front')
  const [selection, setSelection] = useState<Selection | null>(null)
  const [zoom, setZoom] = useState(1)
  const [grid] = useState(8)
  const [snap, setSnap] = useState(true)
  const [bottomTab, setBottomTab] = useState(0)
  const [personaId, setPersonaId] = useState(DESIGN_PERSONAS[0].id)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [validationOpen, setValidationOpen] = useState(false)
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  // Auto-dismiss banners after ~6s (manual × still works); a new message restarts the timer.
  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(null), 6000)
    return () => window.clearTimeout(timer)
  }, [feedback])
  const [saving, setSaving] = useState(false)
  const [uploadedAssets, setUploadedAssets] = useState<DesignerAsset[]>([])
  const [legacyNotice, setLegacyNotice] = useState(false)
  const loadedRef = useRef<string | null>(null)
  const skipLoadRef = useRef(false)
  // The form exactly as loaded (or newly created from its preset). Reset
  // returns here; updated on load and on every successful save.
  const resetBaselineRef = useRef<BlueprintFormValues>(state.form)
  const shortcutsRef = useRef({
    undo: () => {},
    redo: () => {},
    deleteElement: () => {},
    hasSelection: false,
  })

  const blueprintQuery = useQuery({
    queryKey: [...idcardPlatformKeys.blueprints, blueprintId],
    queryFn: () => getBlueprint(blueprintId as string),
    enabled: Boolean(blueprintId),
  })

  useEffect(() => {
    const detail = blueprintQuery.data
    if (!detail || loadedRef.current === detail.id) return
    if (skipLoadRef.current) {
      skipLoadRef.current = false
      loadedRef.current = detail.id
      return
    }
    loadedRef.current = detail.id
    const form = detailToForm(detail)
    if (!form.design) {
      form.design = cloneDesign(BLANK_DESIGN)
      setLegacyNotice(true)
    }
    setState({ form, past: [], future: [] })
    resetBaselineRef.current = form
    setSelection(null)
    setActiveSide('front')
  }, [blueprintQuery.data])

  const form = state.form
  const design = form.design
  const template = useMemo(() => formToPreviewTemplate(form), [form])
  const validation = useMemo(
    () => design
      ? validateDesign(design, form.template_code, form.name)
      : { errors: ['This template has no design document.'], warnings: [], ready: false },
    [design, form.template_code, form.name],
  )

  const selectedElement = useMemo(() => {
    if (!selection || !design) return null
    return design.sides[selection.side].elements.find((element) => element.id === selection.id) ?? null
  }, [selection, design])

  const layers = design?.sides[activeSide].elements ?? []
  const bothSides = design?.meta.card_style !== 'FRONT'

  useEffect(() => {
    if (!bothSides && activeSide === 'back') {
      setActiveSide('front')
      setSelection(null)
    }
  }, [bothSides, activeSide])

  useEffect(() => {
    if (!bothSides && bottomTab === 1) setBottomTab(0)
  }, [bothSides, bottomTab])

  const patchForm = (patch: Partial<BlueprintFormValues>) => {
    setState((current) => ({ ...current, form: { ...current.form, ...patch } }))
  }

  const patchDesign = (updater: (current: CardDesign) => CardDesign, record = true) => {
    setState((current) => {
      if (!current.form.design) return current
      const next = updater(current.form.design)
      return {
        ...current,
        past: record ? [...current.past.slice(-49), current.form] : current.past,
        future: record ? [] : current.future,
        form: { ...current.form, design: next },
      }
    })
  }

  const beginChange = (current: CardDesign) => {
    setState((value) => ({
      ...value,
      past: [...value.past.slice(-49), { ...value.form, design: current }],
      future: [],
    }))
  }

  const previewDesign = (next: CardDesign) => {
    setState((value) => ({ ...value, form: { ...value.form, design: next } }))
  }

  const undo = () => {
    setState((current) => {
      if (!current.past.length || !current.form.design) return current
      const previous = current.past[current.past.length - 1]
      return {
        ...current,
        past: current.past.slice(0, -1),
        future: [current.form, ...current.future].slice(0, 50),
        form: previous,
      }
    })
  }

  const redo = () => {
    setState((current) => {
      if (!current.future.length || !current.form.design) return current
      const next = current.future[0]
      return {
        ...current,
        past: [...current.past, current.form].slice(-50),
        future: current.future.slice(1),
        form: next,
      }
    })
  }

  const hasResetChanges = JSON.stringify(form) !== JSON.stringify(resetBaselineRef.current)

  // One-press undo of everything done in this session, back to the template
  // exactly as loaded. The pre-reset form goes onto the undo stack, so
  // Ctrl+Z (or the undo button) brings the edits back.
  const resetTemplate = () => {
    if (!hasResetChanges) return
    const baseline = resetBaselineRef.current
    setState((current) => ({
      ...current,
      past: [...current.past.slice(-49), current.form],
      future: [],
      form: typeof structuredClone === 'function' ? structuredClone(baseline) : baseline,
    }))
    setSelection(null)
    setFeedback({ text: 'Template reset to its original design. Press Ctrl+Z to undo the reset.', error: false })
  }

  const selectElement = (side: DesignSide, id: string | null) => {
    setActiveSide(side)
    setSelection(id ? { side, id } : null)
  }

  const updateElement = (patch: Partial<DesignElement>) => {
    if (!selection) return
    patchDesign((current) => ({
      ...current,
      sides: {
        ...current.sides,
        [selection.side]: {
          ...current.sides[selection.side],
          elements: current.sides[selection.side].elements.map((element) =>
            element.id === selection.id ? { ...element, ...patch } : element),
        },
      },
    }))
  }

  const appendElements = (elements: DesignElement[]) => {
    if (!design) return
    const side = activeSide
    patchDesign((current) => ({
      ...current,
      sides: {
        ...current.sides,
        [side]: {
          ...current.sides[side],
          elements: [...current.sides[side].elements, ...elements],
        },
      },
    }))
    const last = elements[elements.length - 1]
    if (last) setSelection({ side, id: last.id })
  }

  const addElement = (type: DesignElementType) => {
    if (!design) return
    appendElements([createElement(type, design)])
  }

  const addField = (field: DesignFieldKey) => {
    if (!design) return
    appendElements([createFieldElement(field, design)])
  }

  const addQuote = () => {
    if (!design) return
    const quote = createElement('text', design)
    quote.id = newElementId('quote')
    quote.text = 'Bright\nMinds\nBrighter\nTomorrows'
    quote.x = Math.round(design.canvas.width * 0.11)
    quote.y = Math.round(design.canvas.height * 0.72)
    quote.w = Math.round(design.canvas.width * 0.28)
    quote.h = Math.round(design.canvas.height * 0.18)
    quote.fontSize = design.orientation === 'LANDSCAPE' ? 18 : 22
    quote.fontWeight = 500
    quote.fontFamily = 'Caveat'
    quote.color = design.palette.ink
    quote.wrap = true
    quote.rotation = -8
    appendElements([quote])
  }

  const addComponent = (kind: 'header' | 'accent' | 'wave') => {
    if (!design) return
    if (kind === 'header') {
      const logo = createElement('logo', design)
      logo.id = newElementId('header_logo')
      logo.x = 32; logo.y = 32; logo.w = 100; logo.h = 100
      const title = createFieldElement('institutionName', design)
      title.x = 150; title.y = 40; title.w = 350; title.h = 38
      title.fontSize = 26; title.fontWeight = 800; title.align = 'left'
      const tagline = createFieldElement('institutionTagline', design)
      tagline.x = 150; tagline.y = 88; tagline.w = 350; tagline.h = 20
      tagline.fontSize = 12; tagline.fontWeight = 500; tagline.align = 'left'
      const rule = createElement('shape', design)
      rule.id = newElementId('header_rule')
      rule.shape = 'rect'; rule.x = 150; rule.y = 82; rule.w = 200; rule.h = 2
      rule.fill = design.palette.accent; rule.stroke = undefined; rule.radius = 0
      appendElements([logo, title, rule, tagline])
      return
    }
    if (kind === 'accent') {
      const shape = createElement('shape', design)
      shape.id = newElementId('accent')
      shape.x = 60; shape.y = 60; shape.w = 240; shape.h = 120
      shape.fill = design.palette.accent; shape.stroke = undefined; shape.opacity = 0.9
      appendElements([shape])
      return
    }
    const wave = createElement('shape', design)
    wave.id = newElementId('wave')
    wave.shape = 'ellipse'
    // Proportional so the wave stays a bottom-edge accent on both canvases.
    wave.x = Math.round(design.canvas.width * -0.11)
    wave.y = Math.round(design.canvas.height * 0.76)
    wave.w = Math.round(design.canvas.width * 1.22)
    wave.h = Math.round(design.canvas.height * 0.3)
    wave.fill = design.palette.accent; wave.stroke = undefined; wave.opacity = 0.28
    appendElements([wave])
  }

  const setBackground = (src: string) => {
    patchDesign((current) => ({
      ...current,
      sides: {
        ...current.sides,
        [activeSide]: { ...current.sides[activeSide], background: src },
      },
    }))
  }

  const addImage = (src: string) => {
    if (!design) return
    const element = createElement('image', design)
    element.asset = src
    appendElements([element])
  }

  const uploadAsset = (file: File) => {
    if (file.size > 4 * 1024 * 1024) {
      setFeedback({ text: 'Image is larger than 4 MB. Choose a smaller file.', error: true })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const src = String(reader.result ?? '')
      if (!src) return
      setUploadedAssets((current) => [
        ...current,
        { id: `upload_${Date.now()}`, label: file.name, src },
      ])
      setFeedback({ text: `${file.name} added to assets.`, error: false })
    }
    reader.onerror = () => setFeedback({ text: 'Could not read that image.', error: true })
    reader.readAsDataURL(file)
  }

  const deleteElement = () => {
    if (!selection) return
    patchDesign((current) => ({
      ...current,
      sides: {
        ...current.sides,
        [selection.side]: {
          ...current.sides[selection.side],
          elements: current.sides[selection.side].elements.filter((element) => element.id !== selection.id),
        },
      },
    }))
    setSelection(null)
  }

  // Keep the latest handlers in a ref so the window listener is attached once
  // and never captures a stale selection or undo stack.
  shortcutsRef.current = { undo, redo, deleteElement, hasSelection: Boolean(selection) }

  useEffect(() => {
    const isEditable = (target: EventTarget | null) => {
      const element = target as HTMLElement | null
      if (!element) return false
      const tag = element.tagName?.toLowerCase()
      return tag === 'input' || tag === 'textarea' || tag === 'select' || element.isContentEditable
    }

    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()

      // Let the browser handle native undo/redo while typing in a field.
      if (isEditable(event.target)) return

      if (mod && key === 'z') {
        event.preventDefault()
        if (event.shiftKey) shortcutsRef.current.redo()
        else shortcutsRef.current.undo()
        return
      }
      if (mod && key === 'y') {
        event.preventDefault()
        shortcutsRef.current.redo()
        return
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (!shortcutsRef.current.hasSelection) return
        event.preventDefault()
        shortcutsRef.current.deleteElement()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const duplicateElement = () => {
    if (!selectedElement || !selection) return
    const copy: DesignElement = {
      ...selectedElement,
      id: newElementId(`${selectedElement.type}_copy`),
      x: selectedElement.x + 12,
      y: selectedElement.y + 12,
      z: (selectedElement.z ?? 0) + 1,
    }
    appendElements([copy])
  }

  const toggleVisible = (id: string) => {
    patchDesign((current) => ({
      ...current,
      sides: {
        ...current.sides,
        [activeSide]: {
          ...current.sides[activeSide],
          elements: current.sides[activeSide].elements.map((element) =>
            element.id === id ? { ...element, visible: element.visible === false } : element),
        },
      },
    }))
  }

  const toggleLocked = (id: string) => {
    patchDesign((current) => ({
      ...current,
      sides: {
        ...current.sides,
        [activeSide]: {
          ...current.sides[activeSide],
          elements: current.sides[activeSide].elements.map((element) =>
            element.id === id ? { ...element, locked: !element.locked } : element),
        },
      },
    }))
  }

  const reorderLayer = (id: string, direction: 'up' | 'down') => {
    patchDesign((current) => {
      const elements = current.sides[activeSide].elements
      const next = reorderStack(elements, id, direction)
      if (next === elements) return current
      return {
        ...current,
        sides: {
          ...current.sides,
          [activeSide]: { ...current.sides[activeSide], elements: next },
        },
      }
    })
  }

  const patchMeta = (patch: Partial<CardDesign['meta']>) => {
    patchDesign((current) => ({ ...current, meta: { ...current.meta, ...patch } }))
  }

  const patchPalette = (patch: Partial<CardDesign['palette']>) => {
    patchDesign((current) => ({ ...current, palette: { ...current.palette, ...patch } }))
  }

  const patchTypography = (patch: Partial<CardDesign['typography']>) => {
    patchDesign((current) => ({ ...current, typography: { ...current.typography, ...patch } }))
  }

  const patchOrientation = (orientation: 'PORTRAIT' | 'LANDSCAPE') => {
    if (form.orientation === orientation && design?.orientation === orientation) return
    // Single update so the undo snapshot captures the form BEFORE the switch.
    setState((current) => {
      if (!current.form.design) return current
      return {
        ...current,
        past: [...current.past.slice(-49), current.form],
        future: [],
        form: {
          ...current.form,
          orientation,
          design: designForOrientation(current.form.design, orientation),
        },
      }
    })
    setFeedback({
      text: orientation === 'LANDSCAPE'
        ? 'Switched to the CR80 landscape layout (860 × 540).'
        : 'Switched to the CR80 portrait layout (540 × 860).',
      error: false,
    })
  }

  const handleMetaChange = (patch: Partial<BlueprintFormValues>) => {
    if (patch.orientation) {
      patchOrientation(patch.orientation)
      return
    }
    patchForm(patch)
  }

  const addTag = (tag: string) => {
    const value = tag.trim()
    if (!value) return
    patchMeta({ tags: [...new Set([...design?.meta.tags ?? [], value])] })
  }

  const removeTag = (tag: string) => {
    patchMeta({ tags: (design?.meta.tags ?? []).filter((item) => item !== tag) })
  }

  const saveDraft = async (): Promise<string | null> => {
    if (!design) return null
    const check = validateDesign(design, form.template_code, form.name)
    if (!check.ready) {
      setValidationOpen(true)
      setFeedback({ text: check.errors[0] ?? 'Fix the validation issues before saving.', error: true })
      return null
    }
    setSaving(true)
    try {
      const payload = formToPayload(form)
      if (blueprintId) {
        await updateBlueprint(blueprintId, payload)
        resetBaselineRef.current = form
        await queryClient.invalidateQueries({ queryKey: idcardPlatformKeys.blueprints })
        setFeedback({ text: 'Draft saved.', error: false })
        return blueprintId
      }
      const created = await createBlueprint(payload)
      resetBaselineRef.current = form
      await queryClient.invalidateQueries({ queryKey: idcardPlatformKeys.blueprints })
      setFeedback({ text: 'Draft created.', error: false })
      skipLoadRef.current = true
      loadedRef.current = created.id
      navigate(`/platform/id-cards/templates/${created.id}/design`, { replace: true })
      return created.id
    } catch (error) {
      setFeedback({ text: platformErrorMessage(error), error: true })
      return null
    } finally {
      setSaving(false)
    }
  }

  const publish = async () => {
    const id = await saveDraft()
    if (!id) return
    setSaving(true)
    try {
      const version = await publishBlueprint(id)
      await queryClient.invalidateQueries({ queryKey: idcardPlatformKeys.blueprints })
      setFeedback({ text: `Version ${version.version} published.`, error: false })
    } catch (error) {
      setFeedback({ text: platformErrorMessage(error), error: true })
    } finally {
      setSaving(false)
    }
  }

  const download = () => {
    const blob = new Blob([JSON.stringify(form, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${form.template_code || 'id-card-template'}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const applyPreset = (presetId: string) => {
    const preset = findPreset(presetId)
    // Keep the previous form on the undo stack so a mis-click is reversible.
    setState((current) => ({
      form: buildForm(preset),
      past: [...current.past.slice(-49), current.form],
      future: [],
    }))
    setSelection(null)
    setLegacyNotice(false)
  }

  const assets = [...BUILTIN_ASSETS, ...uploadedAssets]
  const bottomPersona = DESIGN_PERSONAS.find((item) => item.id === personaId) ?? DESIGN_PERSONAS[0]

  if (blueprintId && blueprintQuery.isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
        <CircularProgress />
      </Box>
    )
  }

  if (blueprintId && blueprintQuery.error) {
    return (
      <Alert severity="error" sx={{ m: 3 }}>
        {platformErrorMessage(blueprintQuery.error)}
      </Alert>
    )
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, bgcolor: 'background.default', minHeight: '100vh' }}>
      <Stack spacing={2}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, flexWrap: 'wrap' }}>
          <IconButton onClick={() => navigate('/platform/id-cards/templates')} sx={{ mt: 0.5 }}>
            <ArrowLeft size={20} />
          </IconButton>
          <Box sx={{ flex: 1, minWidth: 220 }}>
            <Typography variant="h5" sx={{ fontWeight: 800 }}>ID Card Template Designer</Typography>
            <Typography variant="body2" color="text.secondary">
              Create and customise professional ID-card templates. Existing themes are untouched.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Tooltip title="Save this design as a draft — institutions cannot use it yet.">
              <span>
                <Button
                  variant="outlined" startIcon={saving ? <CircularProgress size={14} /> : <Save size={15} />}
                  onClick={() => void saveDraft()} disabled={saving} sx={{ textTransform: 'none' }}
                >
                  Save Draft
                </Button>
              </span>
            </Tooltip>
            <Tooltip title="See the finished card with sample student/staff data.">
              <span>
                <Button variant="outlined" startIcon={<Eye size={15} />} onClick={() => setPreviewOpen(true)} sx={{ textTransform: 'none' }}>
                  Preview
                </Button>
              </span>
            </Tooltip>
            <Tooltip title="Check sizes, overlaps and required fields before publishing.">
              <span>
                <Button variant="outlined" startIcon={<CheckCircle size={15} />} onClick={() => setValidationOpen(true)} sx={{ textTransform: 'none' }}>
                  Validate
                </Button>
              </span>
            </Tooltip>
            <Tooltip title="Save and publish this version so institutions can select and use it.">
              <span>
                <Button
                  variant="contained" startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <Upload size={15} />}
                  onClick={() => void publish()} disabled={saving} sx={{ textTransform: 'none' }}
                >
                  Publish Template
                </Button>
              </span>
            </Tooltip>
            <Tooltip title="Download this design as a JSON backup file.">
              <span>
                <Button variant="outlined" startIcon={<Download size={15} />} onClick={download} sx={{ textTransform: 'none' }}>
                  Download
                </Button>
              </span>
            </Tooltip>
          </Stack>
        </Box>

        {feedback && (
          <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)}>
            {feedback.text}
          </Alert>
        )}
        {legacyNotice && (
          <Alert severity="warning" onClose={() => setLegacyNotice(false)}>
            This blueprint had no data-driven design, so a blank design was loaded. Saving will add one;
            the published legacy theme stays available until you publish a new version.
          </Alert>
        )}

        <Card sx={{ p: 2, boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', md: '1.3fr 0.8fr 0.8fr 0.8fr 0.8fr' } }}>
            <TextField
              size="small" label="Template name" required value={form.name}
              onChange={(event) => patchForm({ name: event.target.value })}
            />
            <TextField
              size="small" label="Template code" required value={form.template_code}
              onChange={(event) => patchForm({ template_code: event.target.value.toUpperCase() })}
              disabled={!isNew}
              helperText={!isNew ? 'Code is fixed after creation' : undefined}
            />
            <TextField
              size="small" select label="Category" value={design?.meta.category ?? 'SCHOOL'}
              onChange={(event) => patchMeta({ category: event.target.value as CardDesign['meta']['category'] })}
            >
              <MenuItem value="SCHOOL">School</MenuItem>
              <MenuItem value="COLLEGE">College</MenuItem>
              <MenuItem value="BOTH">Both</MenuItem>
            </TextField>
            <TextField
              size="small" select label="Audience" value={form.audience}
              onChange={(event) => patchForm({ audience: event.target.value })}
            >
              {BLUEPRINT_AUDIENCES.map((item) => (
                <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>
              ))}
            </TextField>
            <ToggleButtonGroup
              exclusive size="small" value={form.orientation}
              onChange={(_, value: 'PORTRAIT' | 'LANDSCAPE' | null) => { if (value) patchOrientation(value) }}
              sx={{
                '& .MuiToggleButton-root': { py: 0.75, textTransform: 'none', flex: 1 },
                '& .MuiToggleButton-root.Mui-selected': { bgcolor: 'primary.main', color: 'primary.contrastText' },
                '& .MuiToggleButton-root.Mui-selected:hover': { bgcolor: 'primary.dark' },
              }}
            >
              <ToggleButton value="PORTRAIT">Portrait</ToggleButton>
              <ToggleButton value="LANDSCAPE">Landscape</ToggleButton>
            </ToggleButtonGroup>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
            <Typography variant="caption" color="text.secondary">Tags</Typography>
            {(design?.meta.tags ?? []).map((tag) => (
              <Chip key={tag} size="small" label={tag} onDelete={() => removeTag(tag)} />
            ))}
            <TextField
              size="small" placeholder="Add tag + Enter"
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  addTag((event.target as HTMLInputElement).value)
                  ;(event.target as HTMLInputElement).value = ''
                }
              }}
              sx={{ width: 170, '& input': { py: 0.6, fontSize: '0.78rem' } }}
            />
            <Box sx={{ flex: 1 }} />
            <Typography variant="caption" color="text.secondary">
              {design?.meta.card_size ?? 'CR80'} · {design?.meta.card_style === 'FRONT' ? 'Front only' : 'Both sides'}
            </Typography>
          </Box>
        </Card>

        {design ? (
          <>
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', lg: '250px minmax(0, 1fr) 330px' },
                alignItems: 'stretch',
              }}
            >
              <Card sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5, minHeight: 560, maxHeight: { lg: 'calc(100vh - 230px)' }, overflow: 'hidden' }}>
                <ElementPalette
                  design={design}
                  activeSide={activeSide}
                  assets={assets}
                  onAddElement={addElement}
                  onAddField={addField}
                  onAddQuote={addQuote}
                  onAddComponent={addComponent}
                  onSetBackground={setBackground}
                  onAddImage={addImage}
                  onUpload={uploadAsset}
                />
              </Card>

              <Card sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, p: 1, borderBottom: '1px solid', borderColor: 'divider', flexWrap: 'wrap' }}>
                  <Tooltip title="Undo (Ctrl+Z)"><span><IconButton size="small" onClick={undo} disabled={!state.past.length}><Undo2 size={16} /></IconButton></span></Tooltip>
                  <Tooltip title="Redo (Ctrl+Shift+Z)"><span><IconButton size="small" onClick={redo} disabled={!state.future.length}><Redo2 size={16} /></IconButton></span></Tooltip>
                  <Tooltip title="Reset this template to its original design — undo all changes made in this session (Ctrl+Z brings them back)">
                    <span>
                      <Button
                        size="small" variant="outlined" startIcon={<RotateCcw size={13} />}
                        onClick={resetTemplate} disabled={!hasResetChanges}
                        sx={{ textTransform: 'none', borderRadius: '8px', py: 0.25, fontSize: '0.72rem' }}
                      >
                        Reset
                      </Button>
                    </span>
                  </Tooltip>
                  <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
                  <IconButton size="small" onClick={() => setZoom((value) => Math.max(0.5, Number((value - 0.1).toFixed(2))))}><ZoomOut size={16} /></IconButton>
                  <Typography variant="caption" sx={{ width: 44, textAlign: 'center', fontWeight: 600 }}>{Math.round(zoom * 100)}%</Typography>
                  <IconButton size="small" onClick={() => setZoom((value) => Math.min(1.6, Number((value + 0.1).toFixed(2))))}><ZoomIn size={16} /></IconButton>
                  <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />
                  <Tooltip title="Snap to grid">
                    <IconButton size="small" color={snap ? 'primary' : 'default'} onClick={() => setSnap((value) => !value)}><Magnet size={16} /></IconButton>
                  </Tooltip>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: { xs: 'none', xl: 'block' }, whiteSpace: 'nowrap', ml: 0.5 }}
                  >
                    Ctrl+Z undo · Ctrl+Shift+Z redo · Del remove
                  </Typography>
                  <Box sx={{ flex: 1 }} />
                  <ToggleButtonGroup
                    exclusive size="small" value={activeSide}
                    onChange={(_, value: DesignSide | null) => { if (value) { setActiveSide(value); setSelection(null) } }}
                    sx={{
                      '& .MuiToggleButton-root': { py: 0.25, px: 1.2, fontSize: '0.7rem', textTransform: 'none' },
                      '& .MuiToggleButton-root.Mui-selected': { bgcolor: 'primary.main', color: 'primary.contrastText' },
                      '& .MuiToggleButton-root.Mui-selected:hover': { bgcolor: 'primary.dark' },
                    }}
                  >
                    <ToggleButton value="front">Front</ToggleButton>
                    <ToggleButton value="back" disabled={!bothSides}>Back</ToggleButton>
                  </ToggleButtonGroup>
                </Box>
                <Box
                  sx={{
                    flex: 1, overflow: 'auto', p: 2.5,
                    backgroundColor: 'background.default',
                  }}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      flexDirection: design?.orientation === 'LANDSCAPE' ? 'column' : 'row',
                      gap: 3,
                      alignItems: design?.orientation === 'LANDSCAPE' ? 'center' : 'flex-start',
                      justifyContent: 'center',
                      minWidth: 'max-content',
                      mx: 'auto',
                    }}
                  >
                    <Box sx={{ width: (design?.orientation === 'LANDSCAPE' ? 420 : 340) * zoom, flexShrink: 0 }}>
                      <DesignerCanvas
                        side="front"
                        design={design}
                        selectedId={selection?.side === 'front' ? selection.id : null}
                        onSelect={selectElement}
                        onBeginChange={beginChange}
                        onPreview={previewDesign}
                        grid={grid}
                        snap={snap}
                        person={bottomPersona.person}
                        card={DESIGN_PREVIEW_CARD}
                        institution={DESIGN_PREVIEW_INSTITUTION}
                        template={template}
                        qrValue={DESIGN_PREVIEW_CARD.verificationRef}
                      />
                    </Box>
                    {bothSides && (
                      <Box sx={{ width: (design?.orientation === 'LANDSCAPE' ? 420 : 340) * zoom, flexShrink: 0 }}>
                        <DesignerCanvas
                          side="back"
                          design={design}
                          selectedId={selection?.side === 'back' ? selection.id : null}
                          onSelect={selectElement}
                          onBeginChange={beginChange}
                          onPreview={previewDesign}
                          grid={grid}
                          snap={snap}
                          person={bottomPersona.person}
                          card={DESIGN_PREVIEW_CARD}
                          institution={DESIGN_PREVIEW_INSTITUTION}
                          template={template}
                          qrValue={DESIGN_PREVIEW_CARD.verificationRef}
                        />
                      </Box>
                    )}
                  </Box>
                </Box>
              </Card>

              <Card sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5, minHeight: 560, maxHeight: { lg: 'calc(100vh - 230px)' }, overflow: 'hidden' }}>
                <PropertiesPanel
                  form={form}
                  selected={selectedElement}
                  activeSide={activeSide}
                  layers={layers}
                  validation={validation}
                  onMetaChange={handleMetaChange}
                  onDesignMetaChange={patchMeta}
                  onPaletteChange={patchPalette}
                  onTypographyChange={patchTypography}
                  onUpdateElement={updateElement}
                  onDeleteElement={deleteElement}
                  onDuplicateElement={duplicateElement}
                  onToggleVisible={toggleVisible}
                  onToggleLocked={toggleLocked}
                  onReorderLayer={reorderLayer}
                  onSelectLayer={(id) => setSelection({ side: activeSide, id })}
                />
              </Card>
            </Box>

            <Card sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
              <Tabs value={bottomTab} onChange={(_, value: number) => setBottomTab(value)} sx={{ minHeight: 42, px: 1 }}>
                <Tab label="Front Preview" sx={{ minHeight: 42, textTransform: 'none', fontWeight: 600 }} />
                <Tab label="Back Preview" disabled={!bothSides} sx={{ minHeight: 42, textTransform: 'none', fontWeight: 600 }} />
                <Tab label="Test with Sample Data" sx={{ minHeight: 42, textTransform: 'none', fontWeight: 600 }} />
                <Tab label="Advanced Simulator" sx={{ minHeight: 42, textTransform: 'none', fontWeight: 600 }} />
              </Tabs>
              <Divider />
              <Box sx={{ p: 2 }}>
                {(bottomTab === 0 || bottomTab === 1) && (
                  <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
                    <Box sx={{ width: design.orientation === 'LANDSCAPE' ? 320 : 220 }}>
                      <CardDesignRenderer
                        side={bottomTab === 0 ? 'front' : 'back'}
                        card={DESIGN_PREVIEW_CARD}
                        person={bottomPersona.person}
                        template={template}
                        institution={DESIGN_PREVIEW_INSTITUTION}
                        design={design}
                        qrValue={DESIGN_PREVIEW_CARD.verificationRef}
                      />
                    </Box>
                    <Box>
                      <Typography sx={{ fontWeight: 700 }}>{form.name || 'Untitled template'}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {bottomTab === 0 ? 'Front' : 'Back'} preview with sample data.
                      </Typography>
                      <Stack direction="row" spacing={1} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                        <Chip size="small" label={`${design.canvas.width} × ${design.canvas.height}`} />
                        <Chip size="small" label={design.meta.card_size} />
                        <Chip size="small" label={design.meta.card_style === 'FRONT' ? 'Front only' : 'Both sides'} />
                      </Stack>
                    </Box>
                  </Box>
                )}

                {(bottomTab === 2 || bottomTab === 3) && (
                  <Stack spacing={2}>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      {DESIGN_PERSONAS.map((persona) => (
                        <Chip
                          key={persona.id}
                          size="small"
                          label={persona.label}
                          color={persona.id === bottomPersona.id ? 'primary' : 'default'}
                          variant={persona.id === bottomPersona.id ? 'filled' : 'outlined'}
                          onClick={() => setPersonaId(persona.id)}
                        />
                      ))}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {bottomPersona.hint} · stress-test long names, missing photos and empty optional fields before publishing.
                    </Typography>
                    <Box
                      sx={{
                        display: 'flex',
                        flexDirection: design.orientation === 'LANDSCAPE' ? 'column' : 'row',
                        alignItems: design.orientation === 'LANDSCAPE' ? 'center' : 'flex-start',
                        gap: 3,
                        flexWrap: 'wrap',
                      }}
                    >
                      {((design.meta.card_style === 'FRONT' ? ['front'] : ['front', 'back']) as DesignSide[]).map((side) => (
                        <Box key={side} sx={{ width: design.orientation === 'LANDSCAPE' ? 320 : 220 }}>
                          <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', display: 'block', mb: 0.75 }}>
                            {side}
                          </Typography>
                          <CardDesignRenderer
                            side={side}
                            card={DESIGN_PREVIEW_CARD}
                            person={bottomPersona.person}
                            template={template}
                            institution={DESIGN_PREVIEW_INSTITUTION}
                            design={design}
                            qrValue={DESIGN_PREVIEW_CARD.verificationRef}
                          />
                        </Box>
                      ))}
                    </Box>
                  </Stack>
                )}
              </Box>
            </Card>
          </>
        ) : (
          <Alert
            severity="info"
            action={<Button onClick={() => applyPreset('adventure')}>Use Adventure preset</Button>}
          >
            This template has no data-driven design yet. Start from a preset to open the canvas.
          </Alert>
        )}

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="caption" color="text.secondary">
            {design ? `${design.canvas.width} × ${design.canvas.height} design units · ${design.meta.card_size}` : 'No design'}
          </Typography>
          <Stack direction="row" spacing={1}>
            {PRESET_BUTTONS.map((preset) => (
              <Button key={preset.id} size="small" variant="text" onClick={() => applyPreset(preset.id)} sx={{ textTransform: 'none' }}>
                Use {preset.name.replace(/ — (Portrait|Landscape)$/, '')} preset
              </Button>
            ))}
          </Stack>
        </Box>
      </Stack>

      <DesignerPreview
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        form={form}
        personaId={personaId}
        onPersonaChange={setPersonaId}
      />

      <Dialog open={validationOpen} onClose={() => setValidationOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Template validation</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.25}>
            {validation.errors.length === 0 && validation.warnings.length === 0 && (
              <Alert severity="success">No issues found. The template is ready to publish.</Alert>
            )}
            {validation.errors.map((message) => (
              <Alert key={message} severity="error">{message}</Alert>
            ))}
            {validation.warnings.map((message) => (
              <Alert key={message} severity="warning">{message}</Alert>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setValidationOpen(false)} sx={{ textTransform: 'none' }}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
