/**
 * Live paper preview.
 *
 * The page is laid out at its true physical size (millimetres → CSS pixels at
 * 96 dpi) and then scaled with a transform for zoom. That keeps the preview
 * faithful to the stored design and means the same millimetre values can drive
 * a server-side PDF renderer later.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  Box,
  Divider,
  IconButton,
  MenuItem,
  Select,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  alpha,
} from '@mui/material'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Copy,
  Italic,
  Trash2,
  Underline,
  X,
} from 'lucide-react'
import collegeCrestUrl from '@assets/college_crest.png?url'
import appLogoUrl from '@assets/logo_square.png?url'
import { useArtifactUrl } from '../../hooks/useArtifactUrl'
import {
  PX_PER_MM,
  PX_PER_PT,
  designPageDimensions,
  examDateShortLabel,
  fontCss,
  formatPageNumber,
  type BorderSetting,
  type CanvasElement,
  type ExamDetails,
  type FooterDesign,
  type HeaderDesign,
  type LogoBlock,
  type SectionDesign,
  type SectionTextStyle,
  type TemplateDesign,
  type TextWithContent,
  type VerticalAlignment,
} from '../../design/designSchema'
import { type DesignerSelection } from '../../design/selection'
import {
  computeGuides,
  screenPxToMm,
  GUIDE_COLOR,
  type AlignElement,
  type Box as AlignBox,
  type GuideLine,
  type PageGeometry,
} from '../../design/alignment'
import { D } from './designerTheme'

const ACCENT = D.accent
const GUIDE_PX = 6


function px(mm: number): number {
  return mm * PX_PER_MM
}

/**
 * MUI's `sx` multiplies numeric margin/padding/gap values by the theme spacing
 * unit (8px). Always pass spacing properties a CSS string so millimetres stay
 * millimetres.
 */
function cssPx(mm: number): string {
  return `${px(mm)}px`
}

function pt(value: number): number {
  return value * PX_PER_PT
}

function flexAlign(value: 'left' | 'center' | 'right'): string {
  return value === 'left' ? 'flex-start' : value === 'center' ? 'center' : 'flex-end'
}

function flexVAlign(value: VerticalAlignment): string {
  return value === 'top' ? 'flex-start' : value === 'center' ? 'center' : 'flex-end'
}

function borderCss(border: BorderSetting, enabled = true): string {
  if (!enabled || border.style === 'none' || border.width <= 0) return 'none'
  return `${px(border.width)}px ${border.style} ${border.color}`
}

function selectionSx(active: boolean) {
  return {
    outline: `${active ? 2 : 1}px ${active ? 'solid' : 'dashed'} ${
      active ? ACCENT : 'transparent'
    }`,
    outlineOffset: '2px',
    borderRadius: '2px',
    bgcolor: active ? alpha(ACCENT, 0.05) : 'transparent',
    cursor: 'pointer',
    transition: 'outline-color 120ms ease, background-color 120ms ease',
    '&:hover': {
      outlineColor: alpha(ACCENT, active ? 1 : 0.55),
    },
  }
}

/** Selectable regions in the interactive layer (separate from panel selection). */
type ExamTextKey =
  | 'date'
  | 'time'
  | 'subject_name'
  | 'subject_code'
  | 'course'
  | 'duration'
  | 'max_marks'

type Target =
  | { kind: 'canvas'; id: string }
  | { kind: 'sectionTitle'; id: string }
  | { kind: 'sectionInstructions'; id: string }
  | { kind: 'institution' }
  | { kind: 'institutionDetails' }
  | { kind: 'headerLeftText' }
  | { kind: 'headerRightText' }
  | { kind: 'headerLeftLogo' }
  | { kind: 'headerRightLogo' }
  | { kind: 'footerLeftText' }
  | { kind: 'footerCenterText' }
  | { kind: 'footerRightText' }
  | { kind: 'footerPageNumber' }
  | { kind: 'examField'; field: ExamTextKey }
  | { kind: 'header' }
  | { kind: 'footer' }

interface TextStyle {
  font_family: TemplateDesign['body']['font_family']
  font_size: number
  font_weight: number
  italic: boolean
  underline: boolean
  color: string
  text_align: TemplateDesign['body']['text_align']
}

interface TextStylePatch {
  font_family?: TextStyle['font_family']
  font_size?: number
  font_weight?: number
  italic?: boolean
  underline?: boolean
  color?: string
  text_align?: TextStyle['text_align']
}

interface InteractionApi {
  canEdit: boolean
  zoom: number
  design: TemplateDesign
  active: Target | null
  editing: Target | null
  guides: GuideLine[]
  select: (target: Target) => void
  clear: () => void
  beginEdit: (target: Target) => void
  commitText: (target: Target, text: string) => void
  cancelEdit: () => void
  beginDrag: (event: React.PointerEvent, target: Target) => void
  beginResize: (event: React.PointerEvent, id: string, corner: string) => void
  patchStyle: (target: Target, patch: TextStylePatch) => void
  patchCanvas: (id: string, patch: Partial<CanvasElement>) => void
  removeElement: (id: string) => void
  duplicateElement: (id: string) => void
  moveLayer: (id: string, delta: number) => void
}

const InteractionContext = createContext<InteractionApi | null>(null)

function useInteraction(): InteractionApi {
  const value = useContext(InteractionContext)
  if (!value) throw new Error('PaperPreview interaction context is missing')
  return value
}

function sameTarget(a: Target | null, b: Target | null): boolean {
  if (a === b) return true
  if (!a || !b || a.kind !== b.kind) return false
  if ('id' in a && 'id' in b) return a.id === b.id
  if ('field' in a && 'field' in b) return a.field === b.field
  return true
}

/** Stable identity for a target, used as the alignment element key. */
function targetKey(target: Target): string {
  if ('id' in target) return `${target.kind}:${target.id}`
  if ('field' in target) return `${target.kind}:${target.field}`
  return target.kind
}

function targetLabel(target: Target): string {
  switch (target.kind) {
    case 'canvas':
      return 'Element'
    case 'sectionTitle':
      return 'Section heading'
    case 'sectionInstructions':
      return 'Section instructions'
    case 'institution':
      return 'Institution name'
    case 'institutionDetails':
      return 'Institution details'
    case 'headerLeftText':
    case 'headerRightText':
    case 'headerLeftLogo':
    case 'headerRightLogo':
      return 'Header'
    case 'footerLeftText':
    case 'footerCenterText':
    case 'footerRightText':
    case 'footerPageNumber':
      return 'Footer'
    case 'examField':
      return 'Exam details'
    case 'header':
      return 'Header'
    case 'footer':
      return 'Footer'
    default:
      return 'Element'
  }
}

function pageGeometry(design: TemplateDesign): PageGeometry {
  const dims = designPageDimensions(design)
  return { width: dims.width, height: dims.height, margins: design.page.margins }
}

/** Measure a node in page-relative millimetres (unscaled). */
function measureBox(node: HTMLElement, pageRoot: HTMLElement, pageWidthMm: number): AlignBox {
  const rect = node.getBoundingClientRect()
  const page = pageRoot.getBoundingClientRect()
  // The page has a 1px design border; correct for it so content-relative
  // millimetres agree with the schema values the PDF renderer consumes.
  const pxPerMm = page.width / (pageWidthMm + 2 / PX_PER_MM)
  const borderPx = (page.width - pageWidthMm * pxPerMm) / 2
  const originX = page.left + borderPx
  const originY = page.top + borderPx
  return {
    left: (rect.left - originX) / pxPerMm,
    top: (rect.top - originY) / pxPerMm,
    right: (rect.right - originX) / pxPerMm,
    bottom: (rect.bottom - originY) / pxPerMm,
  }
}

/**
 * Collect the measured alignment elements on one page, excluding the node being
 * dragged (and its descendants) so an element never snaps to itself.
 */
function collectAlignables(
  pageRoot: HTMLElement,
  exclude: HTMLElement | null,
  pageWidthMm: number,
): AlignElement[] {
  const nodes = Array.from(pageRoot.querySelectorAll<HTMLElement>('[data-ia-align]'))
  const out: AlignElement[] = []
  for (const node of nodes) {
    if (exclude && (node === exclude || exclude.contains(node) || node.contains(exclude))) continue
    const key = node.dataset.iaKey
    if (!key) continue
    let target: unknown = null
    if (node.dataset.iaTarget) {
      try {
        target = JSON.parse(node.dataset.iaTarget)
      } catch {
        target = null
      }
    }
    out.push({
      key,
      label: node.dataset.iaLabel || 'Element',
      box: measureBox(node, pageRoot, pageWidthMm),
      kind: node.dataset.iaKind === 'canvas' ? 'canvas' : 'flow',
      target,
      locked: node.dataset.iaLocked === '1',
    })
  }
  return out
}

function elementById(design: TemplateDesign, id: string): CanvasElement | undefined {
  return design.elements.find((element) => element.id === id)
}

function patchElement(
  design: TemplateDesign,
  id: string,
  patch: Partial<CanvasElement>,
): TemplateDesign {
  return {
    ...design,
    elements: design.elements.map((element) =>
      element.id === id ? { ...element, ...patch } : element,
    ),
  }
}

function patchSection(
  design: TemplateDesign,
  id: string,
  patch: Partial<SectionDesign>,
): TemplateDesign {
  return {
    ...design,
    sections: design.sections.map((section) =>
      section.id === id ? { ...section, ...patch } : section,
    ),
  }
}

function targetTransform(design: TemplateDesign, target: Target): { x: number; y: number; rotation: number } | null {
  switch (target.kind) {
    case 'canvas': {
      const element = elementById(design, target.id)
      return element ? { x: element.x, y: element.y, rotation: element.rotation } : null
    }
    case 'sectionTitle':
    case 'sectionInstructions': {
      const section = design.sections.find((item) => item.id === target.id)
      const style = section
        ? target.kind === 'sectionTitle'
          ? section.title_style
          : section.instructions_style
        : null
      return style ? { x: style.offset_x, y: style.offset_y, rotation: style.rotation } : null
    }
    case 'institution':
      return {
        x: design.header.institution.offset_x,
        y: design.header.institution.offset_y,
        rotation: design.header.institution.rotation,
      }
    case 'institutionDetails':
      return {
        x: design.header.institution.offset_x,
        y: design.header.institution.offset_y,
        rotation: 0,
      }
    case 'headerLeftText':
      return {
        x: design.header.left_text.offset_x,
        y: design.header.left_text.offset_y,
        rotation: design.header.left_text.rotation,
      }
    case 'headerRightText':
      return {
        x: design.header.right_text.offset_x,
        y: design.header.right_text.offset_y,
        rotation: design.header.right_text.rotation,
      }
    case 'headerLeftLogo':
      return {
        x: design.header.left_logo.offset_x,
        y: design.header.left_logo.offset_y,
        rotation: design.header.left_logo.rotation,
      }
    case 'headerRightLogo':
      return {
        x: design.header.right_logo.offset_x,
        y: design.header.right_logo.offset_y,
        rotation: design.header.right_logo.rotation,
      }
    case 'footerLeftText':
      return {
        x: design.footer.left_text.offset_x,
        y: design.footer.left_text.offset_y,
        rotation: design.footer.left_text.rotation,
      }
    case 'footerCenterText':
      return {
        x: design.footer.center_text.offset_x,
        y: design.footer.center_text.offset_y,
        rotation: design.footer.center_text.rotation,
      }
    case 'footerRightText':
      return {
        x: design.footer.right_text.offset_x,
        y: design.footer.right_text.offset_y,
        rotation: design.footer.right_text.rotation,
      }
    case 'footerPageNumber':
      return {
        x: design.footer.page_number.offset_x,
        y: design.footer.page_number.offset_y,
        rotation: design.footer.page_number.rotation,
      }
    case 'examField':
      return {
        x: design.exam.offset_x,
        y: design.exam.offset_y,
        rotation: design.exam.rotation,
      }
    case 'header':
      return { x: design.header.offset_x, y: design.header.offset_y, rotation: design.header.rotation }
    case 'footer':
      return { x: design.footer.offset_x, y: design.footer.offset_y, rotation: design.footer.rotation }
    default:
      return null
  }
}

function setTargetPosition(
  design: TemplateDesign,
  target: Target,
  x: number,
  y: number,
): TemplateDesign {
  if (target.kind === 'canvas') return patchElement(design, target.id, { x, y })
  const patch = { offset_x: x, offset_y: y }
  switch (target.kind) {
    case 'sectionTitle':
      return patchSection(design, target.id, {
        title_style: {
          ...(design.sections.find((s) => s.id === target.id)?.title_style as SectionTextStyle),
          ...patch,
        },
      })
    case 'sectionInstructions':
      return patchSection(design, target.id, {
        instructions_style: {
          ...(design.sections.find((s) => s.id === target.id)
            ?.instructions_style as SectionTextStyle),
          ...patch,
        },
      })
    case 'institution':
    case 'institutionDetails':
      return {
        ...design,
        header: {
          ...design.header,
          institution: { ...design.header.institution, ...patch },
        },
      }
    case 'headerLeftText':
      return {
        ...design,
        header: { ...design.header, left_text: { ...design.header.left_text, ...patch } },
      }
    case 'headerRightText':
      return {
        ...design,
        header: { ...design.header, right_text: { ...design.header.right_text, ...patch } },
      }
    case 'headerLeftLogo':
      return {
        ...design,
        header: { ...design.header, left_logo: { ...design.header.left_logo, ...patch } },
      }
    case 'headerRightLogo':
      return {
        ...design,
        header: { ...design.header, right_logo: { ...design.header.right_logo, ...patch } },
      }
    case 'footerLeftText':
      return {
        ...design,
        footer: { ...design.footer, left_text: { ...design.footer.left_text, ...patch } },
      }
    case 'footerCenterText':
      return {
        ...design,
        footer: { ...design.footer, center_text: { ...design.footer.center_text, ...patch } },
      }
    case 'footerRightText':
      return {
        ...design,
        footer: { ...design.footer, right_text: { ...design.footer.right_text, ...patch } },
      }
    case 'footerPageNumber':
      return {
        ...design,
        footer: { ...design.footer, page_number: { ...design.footer.page_number, ...patch } },
      }
    case 'examField':
      return { ...design, exam: { ...design.exam, ...patch } }
    case 'header':
      return { ...design, header: { ...design.header, ...patch } }
    case 'footer':
      return { ...design, footer: { ...design.footer, ...patch } }
    default:
      return design
  }
}

function targetTextStyle(design: TemplateDesign, target: Target): TextStyle | null {
  switch (target.kind) {
    case 'canvas': {
      const element = elementById(design, target.id)
      return element
        ? {
            font_family: element.font_family,
            font_size: element.font_size,
            font_weight: element.font_weight,
            italic: element.italic,
            underline: element.underline,
            color: element.color,
            text_align: element.text_align,
          }
        : null
    }
    case 'sectionTitle':
    case 'sectionInstructions': {
      const section = design.sections.find((item) => item.id === target.id)
      const style = section
        ? target.kind === 'sectionTitle'
          ? section.title_style
          : section.instructions_style
        : null
      return style
        ? {
            font_family: style.font_family,
            font_size: style.font_size,
            font_weight: style.font_weight,
            italic: style.italic,
            underline: style.underline,
            color: style.color,
            text_align: style.text_align,
          }
        : null
    }
    case 'institution':
      return {
        font_family: design.header.institution.font_family,
        font_size: design.header.institution.font_size,
        font_weight: design.header.institution.font_weight,
        italic: design.header.institution.italic,
        underline: design.header.institution.underline,
        color: design.header.institution.color,
        text_align: design.header.institution.text_align,
      }
    case 'institutionDetails':
      return {
        font_family: design.header.institution.font_family,
        font_size: design.header.institution.details_font_size || design.header.institution.font_size,
        font_weight: design.header.institution.details_font_weight,
        italic: false,
        underline: false,
        color: design.header.institution.details_color || design.header.institution.color,
        text_align: design.header.institution.text_align,
      }
    case 'headerLeftText':
    case 'headerRightText': {
      const block =
        target.kind === 'headerLeftText' ? design.header.left_text : design.header.right_text
      return {
        font_family: block.font_family,
        font_size: block.font_size,
        font_weight: block.font_weight,
        italic: block.italic,
        underline: block.underline,
        color: block.color,
        text_align: block.text_align,
      }
    }
    case 'footerLeftText':
    case 'footerCenterText':
    case 'footerRightText':
    case 'footerPageNumber': {
      const block =
        target.kind === 'footerLeftText'
          ? design.footer.left_text
          : target.kind === 'footerCenterText'
            ? design.footer.center_text
            : target.kind === 'footerRightText'
              ? design.footer.right_text
              : design.footer.page_number
      return {
        font_family: block.font_family,
        font_size: block.font_size,
        font_weight: block.font_weight,
        italic: block.italic,
        underline: block.underline,
        color: block.color,
        text_align: block.text_align,
      }
    }
    default:
      return null
  }
}

function setTargetTextStyle(
  design: TemplateDesign,
  target: Target,
  patch: TextStylePatch,
): TemplateDesign {
  if (target.kind === 'canvas') return patchElement(design, target.id, patch)
  if (target.kind === 'sectionTitle' || target.kind === 'sectionInstructions') {
    const section = design.sections.find((item) => item.id === target.id)
    if (!section) return design
    const key = target.kind === 'sectionTitle' ? 'title_style' : 'instructions_style'
    return patchSection(design, target.id, { [key]: { ...section[key], ...patch } })
  }
  if (target.kind === 'institution' || target.kind === 'institutionDetails') {
    const institution = design.header.institution
    if (target.kind === 'institutionDetails') {
      return {
        ...design,
        header: {
          ...design.header,
          institution: {
            ...institution,
            details_font_size:
              patch.font_size !== undefined ? patch.font_size : institution.details_font_size,
            details_font_weight:
              patch.font_weight !== undefined
                ? patch.font_weight
                : institution.details_font_weight,
            details_color: patch.color !== undefined ? patch.color : institution.details_color,
          },
        },
      }
    }
    return {
      ...design,
      header: {
        ...design.header,
        institution: { ...institution, ...patch, details_color: institution.details_color },
      },
    }
  }
  if (target.kind === 'headerLeftText' || target.kind === 'headerRightText') {
    const key = target.kind === 'headerLeftText' ? 'left_text' : 'right_text'
    return {
      ...design,
      header: { ...design.header, [key]: { ...design.header[key], ...patch } },
    }
  }
  if (
    target.kind === 'footerLeftText' ||
    target.kind === 'footerCenterText' ||
    target.kind === 'footerRightText' ||
    target.kind === 'footerPageNumber'
  ) {
    const key =
      target.kind === 'footerLeftText'
        ? 'left_text'
        : target.kind === 'footerCenterText'
          ? 'center_text'
          : target.kind === 'footerRightText'
            ? 'right_text'
            : 'page_number'
    return {
      ...design,
      footer: { ...design.footer, [key]: { ...design.footer[key], ...patch } },
    }
  }
  return design
}

function targetText(design: TemplateDesign, target: Target): string {
  switch (target.kind) {
    case 'canvas':
      return elementById(design, target.id)?.text ?? ''
    case 'sectionTitle':
      return design.sections.find((s) => s.id === target.id)?.title ?? ''
    case 'sectionInstructions':
      return design.sections.find((s) => s.id === target.id)?.instructions ?? ''
    case 'institution':
      return design.header.institution.name
    case 'institutionDetails':
      return design.header.institution.details
    case 'headerLeftText':
      return design.header.left_text.text
    case 'headerRightText':
      return design.header.right_text.text
    case 'footerLeftText':
      return design.footer.left_text.text
    case 'footerCenterText':
      return design.footer.center_text.text
    case 'footerRightText':
      return design.footer.right_text.text
    case 'footerPageNumber':
      return design.footer.page_number.format
    case 'examField':
      return design.exam[target.field]
    default:
      return ''
  }
}

function setTargetText(design: TemplateDesign, target: Target, text: string): TemplateDesign {
  switch (target.kind) {
    case 'canvas':
      return patchElement(design, target.id, { text })
    case 'sectionTitle':
      return patchSection(design, target.id, { title: text })
    case 'sectionInstructions':
      return patchSection(design, target.id, { instructions: text })
    case 'institution':
      return {
        ...design,
        header: {
          ...design.header,
          institution: { ...design.header.institution, name: text },
        },
      }
    case 'institutionDetails':
      return {
        ...design,
        header: {
          ...design.header,
          institution: { ...design.header.institution, details: text },
        },
      }
    case 'headerLeftText':
      return {
        ...design,
        header: { ...design.header, left_text: { ...design.header.left_text, text } },
      }
    case 'headerRightText':
      return {
        ...design,
        header: { ...design.header, right_text: { ...design.header.right_text, text } },
      }
    case 'footerLeftText':
      return {
        ...design,
        footer: { ...design.footer, left_text: { ...design.footer.left_text, text } },
      }
    case 'footerCenterText':
      return {
        ...design,
        footer: { ...design.footer, center_text: { ...design.footer.center_text, text } },
      }
    case 'footerRightText':
      return {
        ...design,
        footer: { ...design.footer, right_text: { ...design.footer.right_text, text } },
      }
    case 'footerPageNumber':
      return {
        ...design,
        footer: { ...design.footer, page_number: { ...design.footer.page_number, format: text } },
      }
    case 'examField':
      return { ...design, exam: { ...design.exam, [target.field]: text } }
    default:
      return design
  }
}

function selectableProps(label: string, onSelect: () => void) {
  return {
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': label,
    onClick: (event: React.MouseEvent) => {
      event.stopPropagation()
      onSelect()
    },
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        event.stopPropagation()
        onSelect()
      }
    },
  }
}

function textStyleSx(style: TextStyle) {
  return {
    fontFamily: fontCss(style.font_family),
    fontSize: pt(style.font_size),
    fontWeight: style.font_weight,
    fontStyle: style.italic ? 'italic' : 'normal',
    textDecoration: style.underline ? 'underline' : 'none',
    color: style.color,
    textAlign: style.text_align,
    whiteSpace: 'pre-line' as const,
    overflowWrap: 'anywhere' as const,
  }
}

/**
 * A text region that can be selected, dragged and edited in place.
 *
 * Text is committed on blur/Enter, so React never re-writes the DOM while the
 * caret is moving. Every commit goes through the shared design document.
 */
function EditableText({
  target,
  value,
  style,
  singleLine = true,
  sx,
  as = 'div',
}: {
  target: Target
  value: string
  style: TextStyle
  singleLine?: boolean
  sx?: object
  as?: 'div' | 'span'
}) {
  const api = useInteraction()
  const active = sameTarget(api.active, target)
  const editing = sameTarget(api.editing, target)
  const ref = useRef<HTMLElement | null>(null)
  const cancelled = useRef(false)
  const transform = target.kind === 'canvas' ? null : targetTransform(api.design, target)

  useEffect(() => {
    if (!editing || !ref.current) return
    const node = ref.current
    node.focus()
    const range = document.createRange()
    range.selectNodeContents(node)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
  }, [editing])

  return (
    <Box
      ref={ref}
      component={as}
      data-ia-align={api.canEdit && target.kind !== 'canvas' ? 'true' : undefined}
      data-ia-key={api.canEdit && target.kind !== 'canvas' ? targetKey(target) : undefined}
      data-ia-label={api.canEdit && target.kind !== 'canvas' ? targetLabel(target) : undefined}
      data-ia-kind={api.canEdit && target.kind !== 'canvas' ? 'flow' : undefined}
      data-ia-target={
        api.canEdit && target.kind !== 'canvas' ? JSON.stringify(target) : undefined
      }
      role={api.canEdit ? 'button' : undefined}
      tabIndex={api.canEdit ? 0 : undefined}
      aria-label={active ? 'Selected text' : undefined}
      suppressContentEditableWarning
      contentEditable={editing}
      onPointerDown={(event: React.PointerEvent<HTMLElement>) => {
        if (!api.canEdit || editing) return
        event.stopPropagation()
        api.select(target)
        api.beginDrag(event, target)
      }}
      onDoubleClick={(event: React.MouseEvent) => {
        if (!api.canEdit) return
        event.stopPropagation()
        api.beginEdit(target)
      }}
      onBlur={() => {
        if (!editing) return
        if (cancelled.current) {
          cancelled.current = false
          api.cancelEdit()
          return
        }
        api.commitText(target, ref.current?.textContent ?? '')
      }}
      onKeyDown={(event: React.KeyboardEvent<HTMLElement>) => {
        if (!editing) return
        event.stopPropagation()
        const modifier = event.metaKey || event.ctrlKey
        if (modifier && ['b', 'i', 'u'].includes(event.key.toLowerCase())) {
          event.preventDefault()
          const key = event.key.toLowerCase()
          if (key === 'b') api.patchStyle(target, { font_weight: style.font_weight >= 600 ? 400 : 700 })
          if (key === 'i') api.patchStyle(target, { italic: !style.italic })
          if (key === 'u') api.patchStyle(target, { underline: !style.underline })
          return
        }
        if (event.key === 'Escape') {
          event.preventDefault()
          cancelled.current = true
          ref.current?.blur()
          return
        }
        if (event.key === 'Enter' && (singleLine || !event.shiftKey)) {
          event.preventDefault()
          ref.current?.blur()
        }
      }}
      sx={{
        ...textStyleSx(style),
        transform: transform
          ? `translate(${px(transform.x)}px, ${px(transform.y)}px) rotate(${transform.rotation}deg)`
          : undefined,
        ...(api.canEdit
          ? {
              outline: active ? `2px solid ${ACCENT}` : '1px dashed transparent',
              outlineOffset: '2px',
              borderRadius: '2px',
              backgroundColor: active ? alpha(ACCENT, 0.06) : 'transparent',
              cursor: editing ? 'text' : 'move',
              transition: 'outline-color 120ms ease, background-color 120ms ease',
              '&:hover': { outlineColor: alpha(ACCENT, active ? 1 : 0.5) },
            }
          : {}),
        ...sx,
      }}
    >
      {value}
    </Box>
  )
}

function MiniNumber({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
}) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
      <Typography sx={{ fontSize: '0.62rem', color: D.textMuted, fontWeight: 700 }}>
        {label}
      </Typography>
      <Box
        component="input"
        type="number"
        value={Number.isFinite(value) ? Math.round(value * 10) / 10 : 0}
        min={min}
        max={max}
        step={step}
        onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
          const next = Number(event.target.value)
          if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, next)))
        }}
        sx={{
          width: 48,
          height: 26,
          px: 0.4,
          fontSize: '0.7rem',
          border: `1px solid ${D.border}`,
          borderRadius: '6px',
          bgcolor: '#fff',
        }}
      />
    </Box>
  )
}

function SelectionToolbar() {
  const api = useInteraction()
  if (!api.canEdit || !api.active) return null
  const target = api.active
  const style = targetTextStyle(api.design, target)
  const canvas = target.kind === 'canvas' ? elementById(api.design, target.id) : null
  const isCanvas = Boolean(canvas)
  const label = canvas
    ? `${canvas.type === 'text' ? 'Text' : canvas.type} · ${Math.round(canvas.x)}, ${Math.round(canvas.y)} mm`
    : target.kind === 'sectionTitle'
      ? 'Section heading'
      : target.kind === 'sectionInstructions'
        ? 'Section instructions'
        : target.kind.startsWith('header')
          ? 'Header text'
          : target.kind.startsWith('footer')
            ? 'Footer text'
            : target.kind === 'institution'
              ? 'Institution name'
              : 'Text'

  return (
    <Box
      sx={{
        position: 'absolute',
        top: 8,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 30,
        display: 'flex',
        alignItems: 'center',
        gap: 0.5,
        px: 1,
        py: 0.5,
        borderRadius: '10px',
        border: `1px solid ${D.border}`,
        bgcolor: 'rgba(255,255,255,0.97)',
        boxShadow: '0 8px 24px rgba(15,23,42,0.14)',
        backdropFilter: 'blur(6px)',
        maxWidth: 'calc(100% - 24px)',
        flexWrap: 'wrap',
      }}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <Typography sx={{ fontSize: '0.66rem', fontWeight: 700, color: D.textSecondary, px: 0.5 }}>
        {label}
      </Typography>
      <Divider orientation="vertical" flexItem sx={{ mx: 0.4 }} />
      {style && (
        <>
          <Tooltip title="Bold (⌘/Ctrl+B)">
            <IconButton
              size="small"
              aria-label="Bold"
              color={style.font_weight >= 600 ? 'primary' : 'default'}
              onClick={() =>
                api.patchStyle(target, { font_weight: style.font_weight >= 600 ? 400 : 700 })
              }
            >
              <Bold size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Italic (⌘/Ctrl+I)">
            <IconButton
              size="small"
              aria-label="Italic"
              color={style.italic ? 'primary' : 'default'}
              onClick={() => api.patchStyle(target, { italic: !style.italic })}
            >
              <Italic size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Underline (⌘/Ctrl+U)">
            <IconButton
              size="small"
              aria-label="Underline"
              color={style.underline ? 'primary' : 'default'}
              onClick={() => api.patchStyle(target, { underline: !style.underline })}
            >
              <Underline size={14} />
            </IconButton>
          </Tooltip>
          <Select
            size="small"
            value={style.font_size}
            onChange={(event) => api.patchStyle(target, { font_size: Number(event.target.value) })}
            sx={{ height: 28, fontSize: '0.72rem', minWidth: 64, '& fieldset': { border: 'none' } }}
            inputProps={{ 'aria-label': 'Font size' }}
          >
            {[7, 8, 9, 10, 11, 12, 13, 14, 16, 18, 20, 24].map((size) => (
              <MenuItem key={size} value={size} sx={{ fontSize: '0.75rem' }}>
                {size} pt
              </MenuItem>
            ))}
          </Select>
          <Box
            component="input"
            type="color"
            aria-label="Text colour"
            value={style.color}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
              api.patchStyle(target, { color: event.target.value })
            }
            sx={{
              width: 24,
              height: 24,
              p: 0,
              border: `1px solid ${D.border}`,
              borderRadius: '6px',
              bgcolor: 'transparent',
              cursor: 'pointer',
            }}
          />
          <ToggleButtonGroup size="small" exclusive value={style.text_align} sx={{ height: 28 }}>
            {(
              [
                ['left', AlignLeft],
                ['center', AlignCenter],
                ['right', AlignRight],
              ] as const
            ).map(([value, Icon]) => (
              <ToggleButton
                key={value}
                value={value}
                aria-label={`Align ${value}`}
                onClick={() => api.patchStyle(target, { text_align: value })}
                sx={{ px: 0.6, py: 0, border: 'none' }}
              >
                <Icon size={14} />
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </>
      )}
      {isCanvas && canvas && (
        <>
          <Divider orientation="vertical" flexItem sx={{ mx: 0.4 }} />
          <MiniNumber
            label="W"
            value={canvas.width}
            min={2}
            max={400}
            onChange={(width) => api.patchCanvas(canvas.id, { width })}
          />
          <MiniNumber
            label="H"
            value={canvas.height}
            min={canvas.type === 'line' ? 0 : 2}
            max={400}
            onChange={(height) => api.patchCanvas(canvas.id, { height })}
          />
          <MiniNumber
            label="∠"
            value={canvas.rotation}
            min={-180}
            max={180}
            onChange={(rotation) => api.patchCanvas(canvas.id, { rotation })}
          />
          {canvas.type !== 'text' && (
            <MiniNumber
              label="Border"
              value={canvas.border.width}
              min={0}
              max={4}
              step={0.25}
              onChange={(width) =>
                api.patchCanvas(canvas.id, { border: { ...canvas.border, width } })
              }
            />
          )}
          <Tooltip title="Bring forward">
            <IconButton size="small" aria-label="Bring forward" onClick={() => api.moveLayer(canvas.id, 1)}>
              <ArrowUp size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Send backward">
            <IconButton size="small" aria-label="Send backward" onClick={() => api.moveLayer(canvas.id, -1)}>
              <ArrowDown size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Duplicate (⌘/Ctrl+D)">
            <IconButton size="small" aria-label="Duplicate" onClick={() => api.duplicateElement(canvas.id)}>
              <Copy size={14} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton
              size="small"
              aria-label="Delete element"
              color="error"
              onClick={() => api.removeElement(canvas.id)}
            >
              <Trash2 size={14} />
            </IconButton>
          </Tooltip>
        </>
      )}
      <Tooltip title="Close">
        <IconButton size="small" aria-label="Close selection" onClick={api.clear}>
          <X size={14} />
        </IconButton>
      </Tooltip>
    </Box>
  )
}


function LogoImage({
  logo,
  fallbackUrl,
  alt,
}: {
  logo: LogoBlock
  fallbackUrl: string
  alt: string
}) {
  const urlQuery = useArtifactUrl(logo.artifact_id)
  const src = logo.artifact_id ? urlQuery.data : fallbackUrl
  return (
    <Box
      sx={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {src ? (
        <Box
          component="img"
          src={src}
          alt={alt}
          draggable={false}
          sx={{ width: '100%', height: '100%', objectFit: logo.fit }}
        />
      ) : (
        <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.55rem' }}>
          Logo
        </Typography>
      )}
    </Box>
  )
}

function LogoSlot({
  logo,
  target,
  fallbackUrl,
  alt,
  columnWidth,
  selected,
  onSelect,
}: {
  logo: LogoBlock
  target: Target
  fallbackUrl: string
  alt: string
  columnWidth: number
  selected: boolean
  onSelect: () => void
}) {
  const api = useInteraction()
  const active = sameTarget(api.active, target)
  if (!logo.enabled) return null
  return (
    <Box
      {...selectableProps(`${alt} logo`, onSelect)}
      onPointerDown={(event: React.PointerEvent) => {
        if (!api.canEdit) return
        event.stopPropagation()
        api.select(target)
        api.beginDrag(event, target)
      }}
      sx={{
        flex: `0 0 ${px(columnWidth)}px`,
        display: 'flex',
        justifyContent: flexAlign(logo.align),
        alignSelf: flexVAlign(logo.valign),
        ...selectionSx(selected || active),
      }}
    >
      <Box
        data-ia-align={api.canEdit ? 'true' : undefined}
        data-ia-key={api.canEdit ? targetKey(target) : undefined}
        data-ia-label={api.canEdit ? targetLabel(target) : undefined}
        data-ia-kind={api.canEdit ? 'flow' : undefined}
        data-ia-target={api.canEdit ? JSON.stringify(target) : undefined}
        sx={{
          width: px(logo.width),
          height: px(logo.height),
          borderRadius: cssPx(logo.radius),
          border: borderCss(logo.border),
          overflow: 'hidden',
          flexShrink: 0,
          transform: `translate(${px(logo.offset_x)}px, ${px(logo.offset_y)}px) rotate(${logo.rotation}deg)`,
        }}
      >
        <LogoImage logo={logo} fallbackUrl={fallbackUrl} alt={alt} />
      </Box>
    </Box>
  )
}

function InstitutionSlot({
  header,
  selected,
  onSelect,
}: {
  header: HeaderDesign
  selected: boolean
  onSelect: () => void
}) {
  const institution = header.institution
  if (!institution.enabled) return null
  const nameStyle = {
    font_family: institution.font_family,
    font_size: institution.font_size,
    font_weight: institution.font_weight,
    italic: institution.italic,
    underline: institution.underline,
    color: institution.color,
    text_align: institution.text_align,
  } as TextStyle
  const detailStyle = {
    ...nameStyle,
    font_size:
      institution.details_font_size > 0 ? institution.details_font_size : institution.font_size * 0.68,
    font_weight: institution.details_font_weight || 400,
    color: institution.details_color || alpha(institution.color, 0.82),
  } as TextStyle
  return (
    <Box
      {...selectableProps('Institution details', onSelect)}
      sx={{ flex: 1, minWidth: 0, ...selectionSx(selected) }}
    >
      <EditableText
        target={{ kind: 'institution' }}
        value={institution.name}
        style={nameStyle}
        singleLine={false}
        sx={{
          mt: cssPx(institution.margin_top),
          mb: cssPx(institution.margin_bottom),
        }}
      />
      {institution.details.trim().length > 0 && (
        <EditableText
          target={{ kind: 'institutionDetails' }}
          value={institution.details}
          style={detailStyle}
          singleLine={false}
          sx={{ mt: cssPx(1) }}
        />
      )}
    </Box>
  )
}

function HeaderTextSlot({
  block,
  target,
  selected,
  onSelect,
}: {
  block: HeaderDesign['left_text']
  target: Target
  selected: boolean
  onSelect: () => void
}) {
  if (!block.enabled || !block.text.trim()) return null
  return (
    <Box
      {...selectableProps('Header text', onSelect)}
      sx={{ minWidth: 0, ...selectionSx(selected) }}
    >
      <EditableText
        target={target}
        value={block.text}
        style={{
          font_family: block.font_family,
          font_size: block.font_size,
          font_weight: block.font_weight,
          italic: block.italic,
          underline: block.underline,
          color: block.color,
          text_align: block.text_align,
        }}
        sx={{
          border: block.boxed ? `1px solid ${block.color}` : 'none',
          borderRadius: block.boxed ? '2px' : 0,
          px: block.boxed ? cssPx(2.5) : 0,
          py: block.boxed ? cssPx(0.5) : 0,
        }}
      />
    </Box>
  )
}

function RollNoRow({
  roll,
  selected,
  onSelect,
}: {
  roll: HeaderDesign['roll_no']
  selected: boolean
  onSelect: () => void
}) {
  if (!roll.enabled) return null
  const rows = Math.max(1, roll.rows || 1)
  const columns = Math.max(1, roll.columns || roll.boxes || 1)
  const underline = roll.box_style === 'underline'
  return (
    <Box
      {...selectableProps('Roll number grid', onSelect)}
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: cssPx(2.5),
        ...selectionSx(selected),
      }}
    >
      <Box component="span" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
        {roll.label}
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: `repeat(${columns}, ${px(roll.box_width)}px)`,
        }}
      >
        {Array.from({ length: rows * columns }).map((_, index) => (
          <Box
            key={index}
            sx={{
              width: px(roll.box_width),
              height: px(roll.box_height),
              border: underline ? 'none' : '1px solid currentColor',
              borderBottom: underline ? '1px solid currentColor' : undefined,
              ml: underline ? 0 : index % columns === 0 ? 0 : '-1px',
              boxSizing: 'border-box',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.6em',
            }}
          >
            {roll.show_index ? index + 1 : ''}
          </Box>
        ))}
      </Box>
    </Box>
  )
}

function HeaderBlock({
  header,
  exam,
  body,
  selected,
  selection,
  onSelect,
}: {
  header: HeaderDesign
  exam: ExamDetails
  body: TemplateDesign['body']
  selected: DesignerSelection
  selection: DesignerSelection
  onSelect: (selection: DesignerSelection) => void
}) {
  const api = useInteraction()
  if (!header.enabled) return null
  const logos = header.logos_enabled
  const active = sameTarget(api.active, { kind: 'header' })
  // The IntelliAttend logo is a fixed brand mark for branded templates; plain
  // academic letterheads (logos disabled) keep only text and institution lines.
  const rightLogo: LogoBlock = {
    ...header.right_logo,
    enabled: logos && header.right_logo.enabled,
    artifact_id: null,
  }
  const leftLogo: LogoBlock = { ...header.left_logo, enabled: logos && header.left_logo.enabled }
  const leftTextOn = header.left_text.enabled && header.left_text.text.trim().length > 0
  const rightTextOn = header.right_text.enabled && header.right_text.text.trim().length > 0
  return (
    <Box
      {...selectableProps('Header', () => onSelect('header'))}
      onPointerDown={(event: React.PointerEvent) => {
        if (!api.canEdit || event.target !== event.currentTarget) return
        event.stopPropagation()
        api.select({ kind: 'header' })
        api.beginDrag(event, { kind: 'header' })
      }}
      sx={{
        minHeight: px(header.height),
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: cssPx(1),
        boxSizing: 'border-box',
        transform: `translate(${px(header.offset_x)}px, ${px(header.offset_y)}px) rotate(${header.rotation}deg)`,
        pb: header.separator.enabled ? cssPx(header.separator.spacing) : '0px',
        borderBottom: borderCss(header.separator, header.separator.enabled),
        ...selectionSx(selected === 'header' || active),
      }}
    >
      {/* Exam codes live on their own line above the letterhead so they never
          press against the logos (matches the printed register layout). */}
      {(leftTextOn || rightTextOn) && (
        <Box
          data-ia-header-codes
          sx={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: cssPx(header.gap),
            width: '100%',
          }}
        >
          <Box sx={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
            {leftTextOn && (
              <HeaderTextSlot
                block={header.left_text}
                target={{ kind: 'headerLeftText' }}
                selected={selection === 'header.left_text'}
                onSelect={() => onSelect('header.left_text')}
              />
            )}
          </Box>
          <Box sx={{ flexShrink: 0, textAlign: 'right' }}>
            {rightTextOn && (
              <HeaderTextSlot
                block={header.right_text}
                target={{ kind: 'headerRightText' }}
                selected={selection === 'header.right_text'}
                onSelect={() => onSelect('header.right_text')}
              />
            )}
          </Box>
        </Box>
      )}
      {header.rows
        .filter((row) => row.visible)
        .map((row) => (
          <Box
            key={row.id}
            data-ia-header-row
            sx={{
              display: 'flex',
              gap: cssPx(header.gap),
              width: '100%',
              fontSize: pt(row.font_size),
            }}
          >
            <Box sx={{ flex: 1, minWidth: 0, textAlign: 'left' }}>{row.left}</Box>
            <Box sx={{ flex: 1, minWidth: 0, textAlign: 'center' }}>{row.center}</Box>
            <Box sx={{ flex: 1, minWidth: 0, textAlign: 'right' }}>{row.right}</Box>
          </Box>
        ))}
      <Box
        sx={{
          display: 'flex',
          alignItems: flexVAlign(header.vertical_align),
          gap: cssPx(header.gap),
          minHeight: 0,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-start',
            flexShrink: 0,
            minWidth: 0,
          }}
        >
          <LogoSlot
            logo={leftLogo}
            target={{ kind: 'headerLeftLogo' }}
            fallbackUrl={collegeCrestUrl}
            alt="College logo"
            columnWidth={leftLogo.width}
            selected={selection === 'header.left_logo'}
            onSelect={() => onSelect('header.left_logo')}
          />
        </Box>
        <InstitutionSlot
          header={header}
          selected={selection === 'header.institution'}
          onSelect={() => onSelect('header.institution')}
        />
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            flexShrink: 0,
            minWidth: 0,
          }}
        >
          <LogoSlot
            logo={rightLogo}
            target={{ kind: 'headerRightLogo' }}
            fallbackUrl={appLogoUrl}
            alt="IntelliAttend logo"
            columnWidth={rightLogo.width}
            selected={selection === 'header.right_logo'}
            onSelect={() => onSelect('header.right_logo')}
          />
        </Box>
      </Box>
      <RollNoRow
        roll={header.roll_no}
        selected={selection === 'header.roll_no'}
        onSelect={() => onSelect('header.roll_no')}
      />
      {/* Examination details print inside the header, above the separator. */}
      <ExamDetailsBlock exam={exam} body={body} />
    </Box>
  )
}

function FooterText({
  block,
  target,
  label,
  selected,
  onSelect,
  grow = 1,
}: {
  block: TextWithContent
  target: Target
  label: string
  selected: boolean
  onSelect: () => void
  grow?: number
}) {
  if (!block.enabled) return null
  return (
    <Box
      {...selectableProps(label, onSelect)}
      sx={{ flex: grow, minWidth: 0, ...selectionSx(selected) }}
    >
      <EditableText
        target={target}
        value={block.text}
        style={{
          font_family: block.font_family,
          font_size: block.font_size,
          font_weight: block.font_weight,
          italic: block.italic,
          underline: block.underline,
          color: block.color,
          text_align: block.text_align,
        }}
        sx={{ mt: cssPx(block.margin_top), mb: cssPx(block.margin_bottom) }}
      />
    </Box>
  )
}

function FooterBlock({
  footer,
  pageNumber,
  pageCount,
  selected,
  selection,
  onSelect,
}: {
  footer: FooterDesign
  pageNumber: number
  pageCount: number
  selected: DesignerSelection
  selection: DesignerSelection
  onSelect: (selection: DesignerSelection) => void
}) {
  const api = useInteraction()
  if (!footer.enabled) return null
  const number = footer.page_number
  const active = sameTarget(api.active, { kind: 'footer' })
  return (
    <Box
      {...selectableProps('Footer', () => onSelect('footer'))}
      onPointerDown={(event: React.PointerEvent) => {
        if (!api.canEdit || event.target !== event.currentTarget) return
        event.stopPropagation()
        api.select({ kind: 'footer' })
        api.beginDrag(event, { kind: 'footer' })
      }}
      sx={{
        height: px(footer.height),
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        gap: cssPx(footer.gap),
        boxSizing: 'border-box',
        transform: `translate(${px(footer.offset_x)}px, ${px(footer.offset_y)}px) rotate(${footer.rotation}deg)`,
        pt: footer.separator.enabled ? cssPx(footer.separator.spacing) : '0px',
        borderTop: borderCss(footer.separator, footer.separator.enabled),
        ...selectionSx(selected === 'footer' || active),
      }}
    >
      <FooterText
        block={footer.left_text}
        target={{ kind: 'footerLeftText' }}
        label="Left footer text"
        selected={selection === 'footer.left_text'}
        onSelect={() => onSelect('footer.left_text')}
      />
      <FooterText
        block={footer.center_text}
        target={{ kind: 'footerCenterText' }}
        label="Centre footer text"
        selected={selection === 'footer.center_text'}
        onSelect={() => onSelect('footer.center_text')}
      />
      <FooterText
        block={footer.right_text}
        target={{ kind: 'footerRightText' }}
        label="Right footer text"
        selected={selection === 'footer.right_text'}
        onSelect={() => onSelect('footer.right_text')}
      />
      {number.enabled && (
        <Box
          {...selectableProps('Page number', () =>
            onSelect('footer.page_number'),
          )}
          sx={{ flex: '0 0 auto', ...selectionSx(selection === 'footer.page_number') }}
        >
          <EditableText
            target={{ kind: 'footerPageNumber' }}
            value={formatPageNumber(number.format, pageNumber, pageCount)}
            style={{
              font_family: number.font_family,
              font_size: number.font_size,
              font_weight: number.font_weight,
              italic: number.italic,
              underline: number.underline,
              color: number.color,
              text_align: number.text_align,
            }}
            sx={{ whiteSpace: 'nowrap' }}
          />
        </Box>
      )}
    </Box>
  )
}

function ExamDetailsBlock({
  exam,
  body,
}: {
  exam: ExamDetails
  body: TemplateDesign['body']
}) {
  if (!exam.enabled) return null
  const entries: Array<{ key: string; label: string; value: string; field?: ExamTextKey }> = []
  const add = (label: string, field: ExamTextKey, value: string) => {
    const trimmed = value.trim()
    if (trimmed) entries.push({ key: field, label, value: trimmed, field })
  }
  add('Date', 'date', examDateShortLabel(exam.date))
  add('Time', 'time', exam.time)
  add('Subject', 'subject_name', exam.subject_name)
  add('Maximum marks', 'max_marks', exam.max_marks)
  for (const row of exam.extra_rows ?? []) {
    if (row.visible && row.label.trim() && row.value.trim()) {
      entries.push({ key: row.id, label: row.label.trim(), value: row.value.trim() })
    }
  }
  if (entries.length === 0) return null
  const valueStyle = {
    font_family: body.font_family,
    font_size: body.font_size,
    font_weight: 700,
    italic: false,
    underline: false,
    color: body.color,
    text_align: body.text_align,
  } as TextStyle
  // Two balanced columns: consecutive details fill left then right, and a
  // final unpaired detail spans the full width on its natural side. This keeps
  // every combination of selected fields free of empty cells and blank labels.
  const pairs: Array<typeof entries> = []
  for (let index = 0; index < entries.length; index += 2) {
    pairs.push(entries.slice(index, index + 2))
  }
  return (
    <Box
      component="div"
      sx={{
        display: 'grid',
        rowGap: cssPx(1.2),
        fontWeight: 700,
        fontSize: '1em',
        breakInside: 'avoid',
      }}
    >
      {pairs.map((pair, rowIndex) => (
        <Box
          key={rowIndex}
          component="div"
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            columnGap: cssPx(6),
            alignItems: 'baseline',
          }}
        >
          {pair.map((entry, cellIndex) => {
            const right =
              pair.length === 1
                ? entry.field === 'time' || entry.field === 'max_marks'
                : cellIndex === 1
            return (
              <Box
                key={entry.key}
                component="div"
                sx={{
                  display: 'flex',
                  gap: cssPx(1.5),
                  minWidth: 0,
                  alignItems: 'baseline',
                  gridColumn: pair.length === 1 ? '1 / -1' : undefined,
                  justifyContent: right ? 'flex-end' : 'flex-start',
                  textAlign: right ? 'right' : 'left',
                }}
              >
                <Box component="span" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {entry.label}:
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  {entry.field ? (
                    <EditableText
                      target={{ kind: 'examField', field: entry.field }}
                      value={entry.value}
                      style={{ ...valueStyle, text_align: right ? 'right' : body.text_align }}
                    />
                  ) : (
                    entry.value
                  )}
                </Box>
              </Box>
            )
          })}
        </Box>
      ))}
    </Box>
  )
}

function SectionBlock({
  section,
  body,
  index,
  lineColor,
}: {
  section: SectionDesign
  body: TemplateDesign['body']
  index: number
  lineColor: string
}) {
  const showMarks = section.marks_display
  const tabular = body.layout === 'tabular'
  const cols = body.outcome_columns
  const gridColumns = '7mm 7mm minmax(0,1fr) 12mm 15mm 14mm'
  const titleStyle: TextStyle = {
    font_family: section.title_style.font_family,
    font_size: section.title_style.font_size,
    font_weight: section.title_style.font_weight,
    italic: section.title_style.italic,
    underline: section.title_style.underline,
    color: section.title_style.color,
    text_align: section.title_style.text_align,
  }
  const instructionsStyle: TextStyle = {
    font_family: section.instructions_style.font_family,
    font_size: section.instructions_style.font_size,
    font_weight: section.instructions_style.font_weight,
    italic: section.instructions_style.italic,
    underline: section.instructions_style.underline,
    color: section.instructions_style.color,
    text_align: section.instructions_style.text_align,
  }
  if (tabular) {
    return (
      <Box component="div" sx={{ mb: cssPx(body.element_spacing + 1.5) }}>
        <EditableText
          target={{ kind: 'sectionTitle', id: section.id }}
          value={section.title}
          style={titleStyle}
          sx={{ textAlign: 'center', letterSpacing: px(0.5), mb: cssPx(Math.max(1.5, body.element_spacing)) }}
        />
        {section.instructions.trim().length > 0 && (
          <EditableText
            target={{ kind: 'sectionInstructions', id: section.id }}
            value={section.instructions}
            style={instructionsStyle}
            singleLine={false}
            sx={{ textAlign: 'center', mb: cssPx(body.element_spacing) }}
          />
        )}
        {index === 0 && (
          <Box
            component="div"
            sx={{
              display: 'grid',
              gridTemplateColumns: gridColumns,
              columnGap: '2mm',
              fontWeight: 700,
              fontSize: '0.78em',
              pb: '0.6mm',
              mb: '1.2mm',
            }}
          >
            <Box />
            <Box />
            <Box />
            <Box>{cols.bcll ? 'BCLL' : ''}</Box>
            <Box>{cols.co ? 'CO(s)' : ''}</Box>
            <Box sx={{ textAlign: 'right' }}>{cols.marks ? 'Marks' : ''}</Box>
          </Box>
        )}
        {Array.from({ length: section.questions }).map((_, questionIndex) => (
          <Box
            key={questionIndex}
            component="div"
            sx={{
              display: 'grid',
              gridTemplateColumns: gridColumns,
              columnGap: '2mm',
              alignItems: 'start',
              mb: `${body.element_spacing ? body.element_spacing * 0.6 : 1}mm`,
            }}
          >
            <Box component="span" sx={{ fontWeight: 600 }}>
              {questionIndex === 0 ? index + 1 : ''}
            </Box>
            <Box component="span" sx={{ fontWeight: 600 }}>
              {String.fromCharCode(65 + questionIndex)}
            </Box>
            <Box>
              <Box sx={{ height: 1, bgcolor: lineColor, mb: 1 }} />
              <Box sx={{ height: 1, bgcolor: lineColor, width: `${62 + ((questionIndex + index * 3) * 9) % 30}%` }} />
            </Box>
            <Box component="span" sx={{ fontSize: '0.9em' }}>
              {cols.bcll ? 'L1' : ''}
            </Box>
            <Box component="span" sx={{ fontSize: '0.9em' }}>
              {cols.co ? 'CO-I' : ''}
            </Box>
            <Box component="span" sx={{ textAlign: 'right' }}>
              {cols.marks ? `[${section.marks_per_question}M]` : ''}
            </Box>
          </Box>
        ))}
      </Box>
    )
  }
  return (
    <Box component="div" sx={{ mb: cssPx(body.element_spacing + 1.5) }}>
      <EditableText
        target={{ kind: 'sectionTitle', id: section.id }}
        value={section.title}
        style={titleStyle}
        sx={{ textAlign: 'center', letterSpacing: px(0.5), mb: cssPx(Math.max(1.5, body.element_spacing)) }}
      />
      {(section.instructions.trim().length > 0 || showMarks) && (
        <Box
          component="div"
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            mb: cssPx(body.element_spacing),
            gap: cssPx(4),
          }}
        >
          <Box component="div" sx={{ minWidth: 0, flex: 1 }}>
            {section.instructions.trim().length > 0 && (
              <EditableText
                target={{ kind: 'sectionInstructions', id: section.id }}
                value={section.instructions}
                style={instructionsStyle}
                singleLine={false}
              />
            )}
          </Box>
          {showMarks && (
            <Box component="span" sx={{ whiteSpace: 'nowrap', fontSize: '0.82em', color: alpha(body.color, 0.72) }}>
              Marks
            </Box>
          )}
        </Box>
      )}
      <Stack spacing={`${px(body.element_spacing)}px`}>
        {Array.from({ length: section.questions }).map((_, questionIndex) => (
          <Box
            key={questionIndex}
            sx={{ display: 'flex', gap: cssPx(3), alignItems: 'flex-start' }}
          >
            <Box component="span" sx={{ width: px(7), flexShrink: 0 }}>
              {questionIndex + 1}.
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Box sx={{ height: 1, bgcolor: lineColor, mb: 1.1 }} />
              <Box
                sx={{
                  height: 1,
                  bgcolor: lineColor,
                  width: `${62 + (((questionIndex + index * 3) * 9) % 30)}%`,
                }}
              />
            </Box>
            {showMarks && (
              <Box component="span" sx={{ width: px(9), flexShrink: 0, textAlign: 'right' }}>
                {section.marks_per_question}
              </Box>
            )}
          </Box>
        ))}
      </Stack>
    </Box>
  )
}

function CanvasArtifactImage({ element }: { element: CanvasElement }) {
  const urlQuery = useArtifactUrl(element.artifact_id)
  if (!urlQuery.data) {
    return (
      <Box
        sx={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '0.55rem',
          color: 'text.disabled',
        }}
      >
        Image
      </Box>
    )
  }
  return (
    <Box
      component="img"
      src={urlQuery.data}
      alt=""
      draggable={false}
      sx={{ width: '100%', height: '100%', objectFit: element.fit }}
    />
  )
}

function CanvasItem({
  element,
  offsetX,
  offsetY,
}: {
  element: CanvasElement
  offsetX: number
  offsetY: number
}) {
  const api = useInteraction()
  const target: Target = { kind: 'canvas', id: element.id }
  const active = sameTarget(api.active, target)
  const editing = sameTarget(api.editing, target)
  const isLine = element.type === 'line'

  const fill =
    element.fill_opacity > 0
      ? alpha(element.fill, element.fill_opacity)
      : element.type === 'text'
        ? 'transparent'
        : 'transparent'

  return (
    <Box
      data-ia-align={api.canEdit ? 'true' : undefined}
      data-ia-key={api.canEdit ? targetKey(target) : undefined}
      data-ia-label={api.canEdit ? `${element.type === 'text' ? 'Text' : element.type} element` : undefined}
      data-ia-kind={api.canEdit ? 'canvas' : undefined}
      data-ia-locked={api.canEdit && element.locked ? '1' : undefined}
      data-ia-target={api.canEdit ? JSON.stringify(target) : undefined}
      onPointerDown={(event: React.PointerEvent) => {
        if (!api.canEdit || editing) return
        event.stopPropagation()
        api.select(target)
        api.beginDrag(event, target)
      }}
      onDoubleClick={(event: React.MouseEvent) => {
        if (!api.canEdit || element.type !== 'text') return
        event.stopPropagation()
        api.beginEdit(target)
      }}
      sx={{
        position: 'absolute',
        left: px(offsetX + element.x),
        top: px(offsetY + element.y),
        width: px(element.width),
        height: isLine ? px(Math.max(element.border.width, 0.5)) : px(element.height),
        transform: `rotate(${element.rotation}deg)`,
        transformOrigin: 'top left',
        zIndex: 8 + element.z,
        boxSizing: 'border-box',
        bgcolor: isLine ? element.border.color : fill,
        border: isLine
          ? 'none'
          : element.border.width > 0 && element.border.style !== 'none'
            ? borderCss(element.border)
            : 'none',
        borderRadius: element.type === 'ellipse' ? '50%' : cssPx(element.radius),
        overflow: element.type === 'text' || element.type === 'image' ? 'visible' : 'hidden',
        cursor: element.locked ? 'default' : editing ? 'text' : 'move',
        outline: active ? `2px solid ${ACCENT}` : api.canEdit ? '1px dashed transparent' : 'none',
        outlineOffset: '2px',
        '&:hover': api.canEdit ? { outlineColor: alpha(ACCENT, active ? 1 : 0.5) } : undefined,
      }}
    >
      {element.type === 'text' && (
        <EditableText
          target={target}
          value={element.text}
          style={{
            font_family: element.font_family,
            font_size: element.font_size,
            font_weight: element.font_weight,
            italic: element.italic,
            underline: element.underline,
            color: element.color,
            text_align: element.text_align,
          }}
          singleLine={false}
          sx={{ width: '100%', height: '100%', lineHeight: element.line_height, letterSpacing: px(element.letter_spacing) }}
        />
      )}
      {element.type === 'image' && <CanvasArtifactImage element={element} />}
      {active &&
        api.canEdit &&
        !editing &&
        !isLine &&
        ['nw', 'ne', 'sw', 'se'].map((corner) => (
          <Box
            key={corner}
            role="presentation"
            onPointerDown={(event) => {
              event.stopPropagation()
              api.beginResize(event, element.id, corner)
            }}
            sx={{
              position: 'absolute',
              width: 8,
              height: 8,
              bgcolor: '#fff',
              border: `1.5px solid ${ACCENT}`,
              borderRadius: '2px',
              [corner.includes('n') ? 'top' : 'bottom']: -4,
              [corner.includes('w') ? 'left' : 'right']: -4,
              cursor: `${corner}-resize`,
            }}
          />
        ))}
    </Box>
  )
}

function CanvasLayer({ pageNumber }: { pageNumber: number }) {
  const api = useInteraction()
  const elements = api.design.elements
    .filter((element) => element.page === 'all' || (element.page === 'first' && pageNumber === 1))
    .slice()
    .sort((a, b) => a.z - b.z)
  if (elements.length === 0) return null
  const margins = api.design.page.margins
  return (
    <>
      {elements.map((element) => (
        <CanvasItem
          key={element.id}
          element={element}
          offsetX={margins.left}
          offsetY={margins.top}
        />
      ))}
    </>
  )
}

/**
 * Editor-only overlay for the yellow smart guides.
 *
 * Rendered above the page (but below the toolbar) so nothing here can reach the
 * saved design or the server-side PDF. The guides are visual only.
 */
function AlignmentOverlay() {
  const api = useInteraction()
  if (!api.canEdit) return null
  const guides = api.guides
  if (guides.length === 0) return null
  return (
    <Box sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 26 }}>
      {guides.map((guide, index) =>
        guide.axis === 'x' ? (
          <Box
            key={`guide-x-${index}`}
            sx={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: px(guide.position),
              width: 0,
              borderLeft: `1px solid ${GUIDE_COLOR}`,
              boxShadow: '0 0 0 0.5px rgba(234, 179, 8, 0.45)',
            }}
          />
        ) : (
          <Box
            key={`guide-y-${index}`}
            sx={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: px(guide.position),
              height: 0,
              borderTop: `1px solid ${GUIDE_COLOR}`,
              boxShadow: '0 0 0 0.5px rgba(234, 179, 8, 0.45)',
            }}
          />
        ),
      )}
    </Box>
  )
}

function BodyPlaceholder({
  design,
  selected,
  onSelect,
}: {
  design: TemplateDesign
  selected: boolean
  onSelect: () => void
}) {
  const body = design.body
  const lineColor = alpha(body.color, 0.16)
  const sections = design.sections
  return (
    <Box
      {...selectableProps('Paper body', onSelect)}
      sx={{
        flex: 1,
        minHeight: 0,
        overflow: 'hidden',
        pt: cssPx(5),
        fontFamily: fontCss(body.font_family),
        fontSize: pt(body.font_size),
        fontWeight: body.font_weight,
        lineHeight: body.line_height,
        letterSpacing: px(body.letter_spacing),
        color: body.color,
        textAlign: body.text_align,
        ...selectionSx(selected),
      }}
    >
      {sections.map((section, index) => (
        <SectionBlock
          key={section.id}
          section={section}
          body={body}
          index={index}
          lineColor={lineColor}
        />
      ))}
      {sections.length === 0 && (
        <Box
          component="div"
          sx={{
            textAlign: 'center',
            fontSize: '0.85em',
            color: alpha(body.color, 0.5),
            mt: cssPx(body.element_spacing),
          }}
        >
          No sections yet. Add sections in the Content tab.
        </Box>
      )}
    </Box>
  )
}

function PageSheet({
  design,
  pageNumber,
  pageCount,
  selected,
  selection,
  onSelect,
  showGuides,
  renderBody,
}: {
  design: TemplateDesign
  pageNumber: number
  pageCount: number
  selected: DesignerSelection
  selection: DesignerSelection
  onSelect: (selection: DesignerSelection) => void
  showGuides: boolean
  renderBody?: (pageIndex: number) => React.ReactNode
}) {
  const dims = designPageDimensions(design)
  const width = px(dims.width)
  const height = px(dims.height)
  const margins = design.page.margins
  const api = useInteraction()

  return (
    <Box
      data-ia-page={pageNumber}
      onClick={() => {
        onSelect('page')
        api.clear()
      }}
      sx={{
        width,
        height,
        position: 'relative',
        bgcolor: design.page.background,
        overflow: 'hidden',
        boxSizing: 'border-box',
        borderRadius: '3px',
        border: '1px solid',
        borderColor: D.border,
        boxShadow: '0 1px 2px rgba(15, 23, 42, 0.06), 0 12px 32px rgba(15, 23, 42, 0.10)',
      }}
    >
      {design.page.border.enabled && (
        <Box
          sx={{
            position: 'absolute',
            inset: cssPx(design.page.border.inset),
            border: borderCss(design.page.border),
            pointerEvents: 'none',
            zIndex: 3,
          }}
        />
      )}

      <Box
        sx={{
          position: 'absolute',
          top: px(margins.top),
          right: px(margins.right),
          bottom: px(margins.bottom),
          left: px(margins.left),
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
        }}
      >
        {/* The letterhead prints on the first page only; later pages start
            directly with the remaining questions. */}
        {pageNumber === 1 && (
          <HeaderBlock
            header={design.header}
            exam={design.exam}
            body={design.body}
            selected={selected}
            selection={selection}
            onSelect={onSelect}
          />
        )}
        {renderBody ? (
          <>
            <Box
              data-ia-paper-body
              sx={{
                flex: 1,
                minHeight: 0,
                overflow: 'hidden',
                pt: cssPx(5),
                fontFamily: fontCss(design.body.font_family),
                fontSize: pt(design.body.font_size),
                fontWeight: design.body.font_weight,
                lineHeight: design.body.line_height,
                letterSpacing: px(design.body.letter_spacing),
                color: design.body.color,
                textAlign: design.body.text_align,
              }}
            >
              {renderBody(pageNumber - 1)}
            </Box>
          </>
        ) : (
          <BodyPlaceholder
            design={design}
            selected={selection === 'body'}
            onSelect={() => onSelect('body')}
          />
        )}
        <FooterBlock
          footer={design.footer}
          pageNumber={pageNumber}
          pageCount={pageCount}
          selected={selected}
          selection={selection}
          onSelect={onSelect}
        />
      </Box>

      <CanvasLayer pageNumber={pageNumber} />

      <AlignmentOverlay />

      {showGuides && (
        <Box sx={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 4 }}>
          <Box
            sx={{
              position: 'absolute',
              top: px(margins.top),
              right: px(margins.right),
              bottom: px(margins.bottom),
              left: px(margins.left),
              border: `1px dashed ${alpha('#0ea5e9', 0.5)}`,
            }}
          />
          {design.header.enabled && (
            <Box
              sx={{
                position: 'absolute',
                top: px(margins.top + design.header.height),
                left: px(margins.left),
                right: px(margins.right),
                borderTop: `1px dashed ${alpha('#f59e0b', 0.7)}`,
              }}
            />
          )}
          {design.footer.enabled && (
            <Box
              sx={{
                position: 'absolute',
                bottom: px(margins.bottom + design.footer.height),
                left: px(margins.left),
                right: px(margins.right),
                borderTop: `1px dashed ${alpha('#f59e0b', 0.7)}`,
              }}
            />
          )}
        </Box>
      )}
    </Box>
  )
}

/**
 * Mounts a page's canvas only when it is near the scroll viewport. The shell
 * keeps the page's fixed size, so deferring off-screen pages never shifts the
 * layout. Only used for authored paper content (`renderBody`); the template
 * designer keeps every page mounted.
 */
function PageCanvas({
  lazy,
  width,
  height,
  children,
}: {
  lazy: boolean
  width: number
  height: number
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(
    !lazy || typeof IntersectionObserver === 'undefined',
  )
  useEffect(() => {
    if (!lazy || visible) return
    const node = ref.current
    if (!node) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      // Mount a little ahead of the viewport so scrolling stays smooth.
      { rootMargin: '800px 0px' },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [lazy, visible])
  return (
    <Box ref={ref} sx={{ width, height, position: 'relative' }}>
      {visible ? children : null}
    </Box>
  )
}

export default function PaperPreview({
  design,
  zoom,
  pageCount,
  selection,
  onSelect,
  showGuides,
  renderBody,
  activePage,
  onDesignChange,
  readOnly = false,
  thumbnail = false,
}: {
  design: TemplateDesign
  zoom: number
  pageCount: number
  selection: DesignerSelection
  onSelect: (selection: DesignerSelection) => void
  showGuides: boolean
  /** When provided, replaces the designer's placeholder body per page. */
  renderBody?: (pageIndex: number) => React.ReactNode
  /** 1-based page to scroll into view when the toolbar changes page. */
  activePage?: number
  /** Enables direct manipulation; every change persists through this handler. */
  onDesignChange?: (
    updater: (design: TemplateDesign) => TemplateDesign,
    options?: { coalesceKey?: string },
  ) => void
  readOnly?: boolean
  /** Static miniature: no padding, scrolling or interaction (card previews). */
  thumbnail?: boolean
}) {
  const dims = designPageDimensions(design)
  const scaledWidth = px(dims.width) * zoom
  const scaledHeight = px(dims.height) * zoom
  const pageRefs = useRef<Array<HTMLDivElement | null>>([])
  const didMount = useRef(false)
  const shapeKey = `${design.page.size}:${design.page.orientation}`
  const lastShapeKey = useRef(shapeKey)
  const [active, setActive] = useState<Target | null>(null)
  const [editing, setEditing] = useState<Target | null>(null)
  const [guides, setGuides] = useState<GuideLine[]>([])
  const designRef = useRef(design)
  const zoomRef = useRef(zoom)
  const canEdit = Boolean(onDesignChange) && !readOnly
  const canEditRef = useRef(canEdit)
  const editingRef = useRef<Target | null>(null)
  const onChangeRef = useRef(onDesignChange)
  useEffect(() => {
    designRef.current = design
  }, [design])
  useEffect(() => {
    zoomRef.current = zoom
  }, [zoom])
  useEffect(() => {
    canEditRef.current = canEdit
  }, [canEdit])
  useEffect(() => {
    editingRef.current = editing
  }, [editing])
  useEffect(() => {
    onChangeRef.current = onDesignChange
  }, [onDesignChange])

  const apply = useCallback(
    (updater: (current: TemplateDesign) => TemplateDesign, coalesceKey?: string) => {
      onChangeRef.current?.(updater, coalesceKey ? { coalesceKey } : undefined)
    },
    [],
  )

  const clear = useCallback(() => {
    setActive(null)
    setEditing(null)
  }, [])

  const select = useCallback((target: Target) => {
    setActive(target)
    setEditing((current) => (sameTarget(current, target) ? current : null))
  }, [])

  const beginEdit = useCallback((target: Target) => {
    setActive(target)
    setEditing(target)
  }, [])

  const commitText = useCallback(
    (target: Target, text: string) => {
      setEditing(null)
      if (!canEditRef.current) return
      if (targetText(designRef.current, target) === text) return
      apply((current) => setTargetText(current, target, text))
    },
    [apply],
  )

  const cancelEdit = useCallback(() => setEditing(null), [])

  const beginDrag = useCallback(
    (event: React.PointerEvent, target: Target) => {
      if (!canEditRef.current || event.button !== 0) return
      if (sameTarget(editingRef.current, target)) return
      const start = targetTransform(designRef.current, target)
      if (!start) return
      const outer = event.currentTarget as HTMLElement
      const measureNode = outer.querySelector<HTMLElement>('[data-ia-align]') ?? outer
      const pageRoot = outer.closest<HTMLElement>('[data-ia-page]')
      const geo = pageGeometry(designRef.current)
      const startBox = pageRoot ? measureBox(measureNode, pageRoot, geo.width) : null
      const others = pageRoot ? collectAlignables(pageRoot, measureNode, geo.width) : []
      const originX = event.clientX
      const originY = event.clientY
      const coalesceKey = `drag-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      let moved = false

      const move = (moveEvent: PointerEvent) => {
        const scale = zoomRef.current || 1
        const dxmm = (moveEvent.clientX - originX) / scale / PX_PER_MM
        const dymm = (moveEvent.clientY - originY) / scale / PX_PER_MM

        // Purely visual guides — the element follows the pointer exactly.
        if (startBox) {
          const box: AlignBox = {
            left: startBox.left + dxmm,
            top: startBox.top + dymm,
            right: startBox.right + dxmm,
            bottom: startBox.bottom + dymm,
          }
          setGuides(computeGuides(box, others, geo, screenPxToMm(GUIDE_PX, scale, PX_PER_MM)))
        }
        const round = (value: number) => Math.round(value * 10) / 10
        moved = true
        apply(
          (current) =>
            setTargetPosition(current, target, round(start.x + dxmm), round(start.y + dymm)),
          coalesceKey,
        )
      }
      const up = () => {
        window.removeEventListener('pointermove', move)
        setGuides([])
        if (!moved) setActive(target)
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up, { once: true })
    },
    [apply],
  )

  const beginResize = useCallback(
    (event: React.PointerEvent, id: string, corner: string) => {
      if (!canEditRef.current) return
      const element = elementById(designRef.current, id)
      if (!element) return
      event.stopPropagation()
      const outer = event.currentTarget as HTMLElement
      const measureNode = outer.closest<HTMLElement>('[data-ia-align]') ?? outer
      const pageRoot = measureNode.closest<HTMLElement>('[data-ia-page]')
      const geo = pageGeometry(designRef.current)
      const startBox = pageRoot ? measureBox(measureNode, pageRoot, geo.width) : null
      const others = pageRoot ? collectAlignables(pageRoot, measureNode, geo.width) : []
      const originX = event.clientX
      const originY = event.clientY
      const coalesceKey = `resize-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      const startWidth = element.width
      const startHeight = element.height
      const isLine = element.type === 'line'

      const move = (moveEvent: PointerEvent) => {
        const scale = zoomRef.current || 1
        const dx = (moveEvent.clientX - originX) / scale / PX_PER_MM
        const dy = (moveEvent.clientY - originY) / scale / PX_PER_MM
        const round = (value: number) => Math.round(value * 10) / 10
        const width = Math.max(
          isLine ? 2 : 4,
          round(startWidth + (corner.includes('e') ? dx : -dx)),
        )
        const height = Math.max(
          isLine ? 0 : 4,
          round(startHeight + (corner.includes('s') ? dy : -dy)),
        )

        if (startBox) {
          const box: AlignBox = {
            left: startBox.left,
            top: startBox.top,
            right: startBox.left + width,
            bottom: startBox.top + (isLine ? 0 : height),
          }
          setGuides(computeGuides(box, others, geo, screenPxToMm(GUIDE_PX, scale, PX_PER_MM)))
        }
        apply((current) => patchElement(current, id, { width, height }), coalesceKey)
      }
      const up = () => {
        window.removeEventListener('pointermove', move)
        setGuides([])
      }
      window.addEventListener('pointermove', move)
      window.addEventListener('pointerup', up, { once: true })
    },
    [apply],
  )

  const patchStyle = useCallback(
    (target: Target, patch: TextStylePatch) => {
      if (!canEditRef.current) return
      apply((current) => setTargetTextStyle(current, target, patch))
    },
    [apply],
  )

  const patchCanvas = useCallback(
    (id: string, patch: Partial<CanvasElement>) => {
      if (!canEditRef.current) return
      apply((current) => patchElement(current, id, patch))
    },
    [apply],
  )

  const removeElement = useCallback(
    (id: string) => {
      if (!canEditRef.current) return
      apply((current) => ({
        ...current,
        elements: current.elements.filter((element) => element.id !== id),
      }))
      setActive((current) => (current?.kind === 'canvas' && current.id === id ? null : current))
    },
    [apply],
  )

  const duplicateElement = useCallback(
    (id: string) => {
      if (!canEditRef.current) return
      const source = elementById(designRef.current, id)
      if (!source) return
      const copy: CanvasElement = {
        ...source,
        id: `element-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        x: source.x + 3,
        y: source.y + 3,
        z: source.z + 1,
      }
      apply((current) => ({ ...current, elements: [...current.elements, copy] }))
      setActive({ kind: 'canvas', id: copy.id })
    },
    [apply],
  )

  const moveLayer = useCallback(
    (id: string, delta: number) => {
      if (!canEditRef.current) return
      const sorted = [...designRef.current.elements].sort((a, b) => a.z - b.z)
      const index = sorted.findIndex((element) => element.id === id)
      const neighbour = sorted[index + (delta > 0 ? 1 : -1)]
      if (index < 0 || !neighbour) return
      apply((current) => ({
        ...current,
        elements: current.elements.map((element) =>
          element.id === id
            ? { ...element, z: neighbour.z }
            : element.id === neighbour.id
              ? { ...element, z: sorted[index].z }
              : element,
        ),
      }))
    },
    [apply],
  )

  const nudge = useCallback(
    (target: Target, dx: number, dy: number) => {
      if (!canEditRef.current) return
      const key = `nudge-${target.kind}-${'id' in target ? target.id : ''}-${
        'field' in target ? target.field : ''
      }`
      apply((designDoc) => {
        const current = targetTransform(designDoc, target)
        if (!current) return designDoc
        return setTargetPosition(designDoc, target, current.x + dx, current.y + dy)
      }, key)
    },
    [apply],
  )

  const apiValue = useMemo<InteractionApi>(
    () => ({
      canEdit,
      zoom,
      design,
      active,
      editing,
      guides,
      select,
      clear,
      beginEdit,
      commitText,
      cancelEdit,
      beginDrag,
      beginResize,
      patchStyle,
      patchCanvas,
      removeElement,
      duplicateElement,
      moveLayer,
    }),
    [
      canEdit,
      zoom,
      design,
      active,
      editing,
      guides,
      select,
      clear,
      beginEdit,
      commitText,
      cancelEdit,
      beginDrag,
      beginResize,
      patchStyle,
      patchCanvas,
      removeElement,
      duplicateElement,
      moveLayer,
    ],
  )

  // Delete/duplicate selected free-form elements and arrow-nudge any selection.
  useEffect(() => {
    if (!canEdit) return
    const handler = (event: KeyboardEvent) => {
      if (!active || editing) return
      const tag = (event.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') return
      if (active.kind === 'canvas') {
        if (event.key === 'Delete' || event.key === 'Backspace') {
          event.preventDefault()
          removeElement(active.id)
          return
        }
        if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'd') {
          event.preventDefault()
          duplicateElement(active.id)
          return
        }
      }
      if (event.key.startsWith('Arrow')) {
        event.preventDefault()
        const step = event.shiftKey ? 5 : 1
        if (event.key === 'ArrowLeft') nudge(active, -step, 0)
        if (event.key === 'ArrowRight') nudge(active, step, 0)
        if (event.key === 'ArrowUp') nudge(active, 0, -step)
        if (event.key === 'ArrowDown') nudge(active, 0, step)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [canEdit, active, editing, nudge, removeElement, duplicateElement])

  useEffect(() => {
    if (!activePage) return
    // The first render should not move the page; only toolbar navigation should.
    if (!didMount.current) {
      didMount.current = true
      return
    }
    const target = pageRefs.current[activePage - 1]
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [activePage])

  // When the paper shape changes the page grows or shrinks dramatically, so
  // return the reader to the top of the page they were viewing.
  useEffect(() => {
    if (lastShapeKey.current === shapeKey) return
    lastShapeKey.current = shapeKey
    const target = pageRefs.current[(activePage ?? 1) - 1]
    target?.scrollIntoView({ block: 'start' })
  }, [shapeKey, activePage])

  return (
    <InteractionContext.Provider value={apiValue}>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          position: 'relative',
          pointerEvents: thumbnail ? 'none' : undefined,
        }}
      >
        <SelectionToolbar />
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflow: thumbnail ? 'hidden' : 'auto',
            p: thumbnail ? 0 : { xs: 2, md: 3 },
            pt: thumbnail ? 0 : { xs: 2.5, md: 3.5 },
            bgcolor: thumbnail ? 'transparent' : D.canvas,
          }}
        >
          <Stack spacing={thumbnail ? 0 : 3.5} alignItems="center">
            {Array.from({ length: pageCount }).map((_, index) => (
              <Box
                key={index}
                ref={(node: HTMLDivElement | null) => {
                  pageRefs.current[index] = node
                }}
                sx={{ width: scaledWidth, maxWidth: '100%', scrollMarginTop: thumbnail ? 0 : 16 }}
              >
                {!thumbnail && (
                  <Typography
                    sx={{
                      display: 'inline-block',
                      mb: 1.25,
                      px: 1.1,
                      py: 0.35,
                      borderRadius: '999px',
                      bgcolor: 'rgba(255, 255, 255, 0.86)',
                      border: `1px solid ${D.borderSoft}`,
                      color: D.textSecondary,
                      fontWeight: 600,
                      fontSize: '0.65rem',
                      letterSpacing: '0.01em',
                    }}
                  >
                    Page {index + 1} of {pageCount}
                  </Typography>
                )}
                <PageCanvas
                  lazy={Boolean(renderBody)}
                  width={scaledWidth}
                  height={scaledHeight}
                >
                  <Box
                    sx={{
                      width: px(dims.width),
                      height: px(dims.height),
                      transform: `scale(${zoom})`,
                      transformOrigin: 'top left',
                    }}
                  >
                    <PageSheet
                      design={design}
                      pageNumber={index + 1}
                      pageCount={pageCount}
                      selected={selection}
                      selection={selection}
                      onSelect={onSelect}
                      showGuides={showGuides}
                      renderBody={renderBody}
                    />
                  </Box>
                </PageCanvas>
              </Box>
            ))}
          </Stack>
        </Box>
      </Box>
    </InteractionContext.Provider>
  )
}
