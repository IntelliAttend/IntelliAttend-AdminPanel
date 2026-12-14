/**
 * Paper preview driven by the selected template and the authored content.
 *
 * Reuses the Phase 5 `PaperPreview` for page geometry, header, footer and
 * branding so the editor never duplicates the designer. Only the body is
 * supplied here: real sections, questions, choices and marks.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Box, Button, Chip, Dialog, IconButton, Stack, Tooltip, Typography, alpha } from '@mui/material'
import { Maximize2, Minus, MoveHorizontal, Plus, X } from 'lucide-react'
import PaperPreview from '../designer/PaperPreview'
import { PX_PER_MM, designPageDimensions, type TemplateDesign } from '../../design/designSchema'
import {
  paginatePaper,
  paperMarks,
  docHasContent,
  docFromText,
  docToText,
  type PaperQuestionDraft,
  type PaperSectionDraft,
  type PreviewBlock,
} from '../../design/paperContent'
import { QUESTION_KIND_OPTIONS } from '../../design/paperContent'
import { kindHasOptions, questionDef } from '../../design/questionKinds'
import DocRenderer from './DocRenderer'
import ArtifactThumb from './panels/ArtifactThumb'
import { ConfidentialWatermark } from '../../protection/PaperProtectionOverlay'
import { useConfidentialStamp } from '../../protection/paperProtection'

function optionLetter(index: number): string {
  return String.fromCharCode(97 + (index % 26))
}

interface PreviewEditApi {
  onEditSection?: (sectionId: string, patch: Partial<PaperSectionDraft>) => void
  onEditQuestion?: (questionId: string, patch: Partial<PaperQuestionDraft>) => void
}

/** One-line text region that becomes editable on double-click. */
function PlainEditable({
  value,
  onChange,
  sx,
}: {
  value: string
  onChange: (value: string) => void
  sx?: object
}) {
  const [editing, setEditing] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)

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
      contentEditable={editing}
      suppressContentEditableWarning
      title={editing ? undefined : 'Double-click to edit'}
      onDoubleClick={(event) => {
        event.stopPropagation()
        setEditing(true)
      }}
      onBlur={() => {
        if (!editing) return
        setEditing(false)
        const text = ref.current?.textContent ?? ''
        if (text !== value) onChange(text)
      }}
      onKeyDown={(event) => {
        if (!editing) return
        event.stopPropagation()
        if (event.key === 'Escape' || event.key === 'Enter') {
          event.preventDefault()
          ref.current?.blur()
        }
      }}
      sx={{
        cursor: editing ? 'text' : 'inherit',
        borderRadius: '2px',
        '&:focus': { outline: '2px solid #7c3aed', outlineOffset: '2px' },
        ...sx,
      }}
    >
      {value}
    </Box>
  )
}

/** Rich question content stays read-only until double-clicked, then edits as plain text. */
function EditableDoc({
  question,
  onChange,
}: {
  question: PaperQuestionDraft
  onChange?: (patch: Partial<PaperQuestionDraft>) => void
}) {
  const [editing, setEditing] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)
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
  if (!onChange) return <DocRenderer doc={question.content} />
  if (editing) {
    return (
      <Box
        ref={ref}
        component="div"
        contentEditable
        suppressContentEditableWarning
        onBlur={() => {
          setEditing(false)
          const text = ref.current?.textContent ?? ''
          if (text !== docToText(question.content)) onChange({ content: docFromText(text) })
        }}
        onKeyDown={(event) => {
          event.stopPropagation()
          if (event.key === 'Escape') {
            event.preventDefault()
            ref.current?.blur()
          }
        }}
        sx={{ minHeight: '1.4em', outline: '2px solid #7c3aed', outlineOffset: '2px' }}
      >
        {docToText(question.content)}
      </Box>
    )
  }
  return (
    <Box
      component="div"
      title="Double-click to edit"
      onDoubleClick={(event) => {
        event.stopPropagation()
        setEditing(true)
      }}
      sx={{ cursor: 'text' }}
    >
      <DocRenderer doc={question.content} />
    </Box>
  )
}

function EditableMarks({
  value,
  onChange,
}: {
  value: number
  onChange?: (value: number) => void
}) {
  if (!onChange) return <>{value}</>
  return (
    <PlainEditable
      value={String(value)}
      onChange={(text) => {
        const next = Number.parseInt(text.replace(/[^0-9]/g, ''), 10)
        if (Number.isFinite(next) && next !== value) onChange(next)
      }}
      sx={{ display: 'inline-block' }}
    />
  )
}

function QuestionBlock({
  question,
  number,
  combinedMarks,
  onChange,
}: {
  question: PaperQuestionDraft
  number?: string
  combinedMarks?: string
  onChange?: (patch: Partial<PaperQuestionDraft>) => void
}) {
  const kindLabel = QUESTION_KIND_OPTIONS.find((option) => option.value === question.kind)?.label
    ?? questionDef(question.kind).label
  return (
    <Box sx={{ display: 'flex', gap: '2mm', alignItems: 'flex-start', mb: '2mm' }}>
      <Box component="span" sx={{ minWidth: '9mm', fontWeight: 600, flexShrink: 0 }}>
        {number}.
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <EditableDoc question={question} onChange={onChange} />
        {kindHasOptions(question.kind) && question.options.length > 0 && (
          <Box sx={{ mt: '1mm', display: 'grid', gridTemplateColumns: '1fr 1fr', columnGap: '4mm' }}>
            {question.options.map((option, index) => (
              <Box key={option.id} sx={{ display: 'flex', gap: '1.5mm', fontSize: '0.92em' }}>
                <span>({optionLetter(index)})</span>
                {option.text ? (
                  <span>{option.text}</span>
                ) : option.artifact_id ? (
                  <ArtifactThumb artifactId={option.artifact_id} alt={`Option ${index + 1}`} size={26} />
                ) : (
                  <span>—</span>
                )}
              </Box>
            ))}
          </Box>
        )}
        {(question.kind === 'practical' || question.kind === 'numerical') && (
          <Box component="span" sx={{ fontSize: '0.72em', color: 'text.secondary' }}>
            [{kindLabel}]
          </Box>
        )}
      </Box>
      <Box component="span" sx={{ minWidth: '8mm', textAlign: 'right', flexShrink: 0 }}>
        {combinedMarks ? (
          combinedMarks
        ) : question.children.length > 0 ? (
          ''
        ) : (
          <EditableMarks
            value={question.marks}
            onChange={onChange ? (marks) => onChange({ marks }) : undefined}
          />
        )}
      </Box>
    </Box>
  )
}

interface TabularInfo {
  bcll: boolean
  co: boolean
  marks: boolean
  columns: string
  spacing: number
}

/**
 * The single register-grid template shared by the column header and every
 * question row, in both the paper editor preview and the PDF renderer
 * (`pdf_renderer`). Keeping one literal means the BCLL / CO(s) / Marks headings
 * can never drift away from the values printed beneath them.
 */
const TABULAR_COLUMNS = '7mm 7mm minmax(0,1fr) 12mm 15mm 14mm'

function TableHeaderRow({ info }: { info: TabularInfo }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: info.columns,
        columnGap: '2mm',
        fontWeight: 700,
        fontSize: '0.78em',
        letterSpacing: '0.02em',
        mb: '1.2mm',
        pb: '0.6mm',
      }}
    >
      <Box />
      <Box />
      <Box />
      <Box>{info.bcll ? 'BCLL' : ''}</Box>
      <Box>{info.co ? 'CO(s)' : ''}</Box>
      <Box sx={{ textAlign: 'right' }}>{info.marks ? 'Marks' : ''}</Box>
    </Box>
  )
}

function TabularQuestionRow({
  question,
  number,
  info,
  showNumber,
  onChange,
}: {
  question: PaperQuestionDraft
  number?: string
  info: TabularInfo
  showNumber: boolean
  onChange?: (patch: Partial<PaperQuestionDraft>) => void
}) {
  const match = /^(\d+)\(([a-z])\)$/.exec(number ?? '')
  const parentNumber = match ? match[1] : (number ?? '')
  const childLetter = match ? match[2].toUpperCase() : ''
  // An empty parent is only a numbering wrapper; its rows come from children.
  if (question.children.length > 0 && !docHasContent(question.content)) return null
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: info.columns,
        columnGap: '2mm',
        alignItems: 'start',
        mb: `${info.spacing}mm`,
        breakInside: 'avoid',
      }}
    >
      <Box component="span" sx={{ fontWeight: 600 }}>
        {showNumber ? parentNumber : ''}
      </Box>
      <Box component="span" sx={{ fontWeight: 600 }}>
        {childLetter}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <EditableDoc question={question} onChange={onChange} />
        {kindHasOptions(question.kind) && question.options.length > 0 && (
          <Box
            sx={{
              mt: '0.5mm',
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              columnGap: '4mm',
            }}
          >
            {question.options.map((option, index) => (
              <Box key={option.id} sx={{ display: 'flex', gap: '1.5mm', fontSize: '0.92em' }}>
                <span>({optionLetter(index)})</span>
                {option.text ? (
                  <span>{option.text}</span>
                ) : option.artifact_id ? (
                  <ArtifactThumb artifactId={option.artifact_id} alt={`Option ${index + 1}`} size={26} />
                ) : (
                  <span>—</span>
                )}
              </Box>
            ))}
          </Box>
        )}
      </Box>
      <Box component="span" sx={{ fontSize: '0.9em' }}>
        {info.bcll ? question.bcll : ''}
      </Box>
      <Box component="span" sx={{ fontSize: '0.9em' }}>
        {info.co ? question.co : ''}
      </Box>
      <Box component="span" sx={{ textAlign: 'right' }}>
        {info.marks && question.children.length === 0 && question.marks > 0 ? (
          <>
            [
            <EditableMarks
              value={question.marks}
              onChange={onChange ? (marks) => onChange({ marks }) : undefined}
            />
            M]
          </>
        ) : (
          ''
        )}
      </Box>
    </Box>
  )
}

function Block({
  block,
  tabular,
  showNumber = true,
  edit,
}: {
  block: PreviewBlock
  tabular: TabularInfo | null
  showNumber?: boolean
  edit?: PreviewEditApi
}) {
  if (block.kind === 'section') {
    const title = edit?.onEditSection && block.sectionId ? (
      <PlainEditable
        value={block.text ?? ''}
        onChange={(value) => edit.onEditSection?.(block.sectionId as string, { title: value })}
        sx={{ textTransform: tabular ? 'none' : 'uppercase' }}
      />
    ) : (
      block.text
    )
    return (
      <Box sx={{ mb: '2mm' }}>
        <Box
          sx={{
            textAlign: 'center',
            fontWeight: 700,
            letterSpacing: '0.04em',
            textTransform: tabular ? 'none' : 'uppercase',
            mt: '1mm',
          }}
        >
          {title}
        </Box>
        {block.sectionMarksText ? (
          <Box
            sx={{
              fontWeight: 600,
              whiteSpace: 'nowrap',
              textAlign: block.sectionMarksAlign ?? 'right',
            }}
          >
            ({block.sectionMarksText})
          </Box>
        ) : null}
        {block.attemptLabel ? (
          <Box
            sx={{
              textAlign: 'center',
              fontStyle: 'italic',
              fontSize: '0.82em',
              color: 'text.secondary',
              mt: '-1mm',
            }}
          >
            {block.attemptLabel}
          </Box>
        ) : null}
      </Box>
    )
  }
  if (block.kind === 'instructions') {
    // Paper-level note stays left-aligned; a section's instruction line is the
    // centred, bold sub-heading used by register-style papers.
    const isSectionInstruction = Boolean(block.sectionId)
    const style = {
      fontSize: '0.86em',
      fontStyle: tabular ? 'normal' : 'italic',
      fontWeight: isSectionInstruction && tabular ? 600 : 400,
      textAlign: isSectionInstruction && tabular ? 'center' : 'left',
      color: tabular ? 'inherit' : 'text.secondary',
      mb: '2mm',
      whiteSpace: 'pre-wrap',
    } as const
    if (edit?.onEditSection && block.sectionId) {
      return (
        <PlainEditable
          value={block.text ?? ''}
          onChange={(instructions) =>
            edit.onEditSection?.(block.sectionId as string, { instructions })
          }
          sx={style}
        />
      )
    }
    return <Box sx={style}>{block.text}</Box>
  }
  if (block.kind === 'table-header') {
    return tabular ? <TableHeaderRow info={tabular} /> : null
  }
  if (block.kind === 'or') {
    return (
      <Box sx={{ textAlign: 'center', fontWeight: 700, fontSize: '0.9em', my: '1.5mm' }}>
        OR
      </Box>
    )
  }
  if (!block.question) return null
  const questionChange =
    edit?.onEditQuestion && block.questionId
      ? (patch: Partial<PaperQuestionDraft>) =>
          edit.onEditQuestion?.(block.questionId as string, patch)
      : undefined
  if (tabular) {
    return (
      <TabularQuestionRow
        question={block.question}
        number={block.number}
        info={tabular}
        showNumber={showNumber}
        onChange={questionChange}
      />
    )
  }
  return (
    <QuestionBlock
      question={block.question}
      number={block.number}
      combinedMarks={block.combinedMarks}
      onChange={questionChange}
    />
  )
}

const DEFAULT_HINT =
  'Template layout and branding come from the selected template. Page breaks are approximate until PDF rendering.'

const MIN_ZOOM = 0.15
const MAX_ZOOM = 1.6

/**
 * One preview surface: toolbar (page/mark info + zoom + full-screen) plus the
 * scrollable paper canvas. The zoom defaults to fit-to-width and re-fits
 * whenever this surface is resized (for example when the split divider moves).
 */
function PreviewPane({
  design,
  pageCount,
  totalMarks,
  renderBody,
  hint,
  expanded,
  onToggleFullscreen,
  watermark,
}: {
  design: TemplateDesign
  pageCount: number
  totalMarks: number
  renderBody: (pageIndex: number) => React.ReactNode
  hint: string
  expanded: boolean
  onToggleFullscreen: () => void
  watermark: readonly string[]
}) {
  // Both surfaces open at a true 100% (no automatic enlargement); the inline
  // pane still shrinks to fit when it is narrower than the page, and manual
  // zoom is always available.
  const [zoom, setZoom] = useState(1)
  const [autoFit, setAutoFit] = useState(!expanded)
  const viewportRef = useRef<HTMLDivElement>(null)

  const fitToWidth = useCallback(() => {
    const element = viewportRef.current
    if (!element) return
    const pageWidth = designPageDimensions(design).width * PX_PER_MM
    // The preview canvas adds ~24px padding on each side.
    const available = element.clientWidth - 48
    if (pageWidth <= 0 || available <= 0) return
    // Never enlarge past 100%: a page that already fits stays at natural size
    // instead of being blown up to the zoom ceiling.
    setZoom(Number(Math.min(1, MAX_ZOOM, Math.max(MIN_ZOOM, available / pageWidth)).toFixed(2)))
  }, [design])

  // Re-fit to width whenever this preview surface changes size while the user
  // has not taken manual control of the zoom. ResizeObserver also fires once on
  // observe, which establishes the initial fit-to-width.
  useEffect(() => {
    const element = viewportRef.current
    if (!element) return
    const observer = new ResizeObserver(() => {
      if (autoFit) fitToWidth()
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [autoFit, fitToWidth])

  const zoomBy = (delta: number) => {
    setAutoFit(false)
    setZoom((value) => Number(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value + delta)).toFixed(2)))
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}>
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{
          px: 1.5,
          py: 0.75,
          borderBottom: '1px solid',
          borderColor: 'divider',
          bgcolor: 'background.paper',
          flexShrink: 0,
        }}
      >
        <Typography
          variant="caption"
          sx={{ fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'text.secondary' }}
        >
          Preview
        </Typography>
        <Chip size="small" label={`${pageCount} page${pageCount === 1 ? '' : 's'}`} variant="outlined" />
        <Chip size="small" label={`${totalMarks} marks`} variant="outlined" />
        <Box sx={{ flex: 1 }} />
        <Tooltip title="Zoom out">
          <IconButton size="small" aria-label="Zoom out" onClick={() => zoomBy(-0.06)}>
            <Minus size={14} />
          </IconButton>
        </Tooltip>
        <Typography variant="caption" sx={{ minWidth: 38, textAlign: 'center' }}>
          {Math.round(zoom * 100)}%
        </Typography>
        <Tooltip title="Zoom in">
          <IconButton size="small" aria-label="Zoom in" onClick={() => zoomBy(0.06)}>
            <Plus size={14} />
          </IconButton>
        </Tooltip>
        <Tooltip title="Fit to width">
          <IconButton
            size="small"
            aria-label="Fit to width"
            onClick={() => {
              setAutoFit(true)
              fitToWidth()
            }}
          >
            <MoveHorizontal size={15} />
          </IconButton>
        </Tooltip>
        <Tooltip title="Full screen">
          <IconButton
            size="small"
            aria-label="Full screen"
            onClick={onToggleFullscreen}
            sx={{ display: expanded ? 'none' : 'inline-flex' }}
          >
            <Maximize2 size={15} />
          </IconButton>
        </Tooltip>
        <Button
          size="small"
          variant="outlined"
          startIcon={<X size={15} />}
          onClick={onToggleFullscreen}
          sx={{
            display: expanded ? 'inline-flex' : 'none',
            textTransform: 'none',
            borderRadius: 2,
            ml: 0.5,
          }}
        >
          Close preview
        </Button>
      </Stack>
      <Box ref={viewportRef} sx={{ flex: 1, minHeight: 0, display: 'flex', position: 'relative' }}>
        <PaperPreview
          design={design}
          zoom={zoom}
          pageCount={pageCount}
          selection="page"
          onSelect={() => undefined}
          showGuides={false}
          renderBody={renderBody}
        />
        <ConfidentialWatermark lines={watermark} />
      </Box>
      <Box
        sx={{
          px: 1.5,
          py: 0.75,
          borderTop: '1px solid',
          borderColor: 'divider',
          bgcolor: (t) => alpha(t.palette.text.primary, 0.02),
          flexShrink: 0,
        }}
      >
        <Typography variant="caption" color="text.secondary">
          {hint}
        </Typography>
      </Box>
    </Box>
  )
}

export default memo(function PaperContentPreview({
  design,
  sections,
  paperInstructions,
  readOnlyHint,
  onEditSection,
  onEditQuestion,
}: {
  design: TemplateDesign
  sections: PaperSectionDraft[]
  paperInstructions?: string | null
  readOnlyHint?: string
  onEditSection?: (sectionId: string, patch: Partial<PaperSectionDraft>) => void
  onEditQuestion?: (questionId: string, patch: Partial<PaperQuestionDraft>) => void
}) {
  const [fullscreen, setFullscreen] = useState(false)
  // Confidential-paper watermark: identity + institution + current minute.
  // Shared by the inline pane and the full-screen dialog.
  const watermark = useConfidentialStamp()
  const pages = useMemo(
    () => paginatePaper(sections, design, paperInstructions),
    [sections, design, paperInstructions],
  )
  const stats = useMemo(() => paperMarks(sections), [sections])
  const edit = useMemo<PreviewEditApi>(
    () => ({ onEditSection, onEditQuestion }),
    [onEditSection, onEditQuestion],
  )
  const tabular = useMemo<TabularInfo | null>(
    () =>
      design.body.layout === 'tabular'
        ? {
            bcll: design.body.outcome_columns.bcll,
            co: design.body.outcome_columns.co,
            marks: design.body.outcome_columns.marks,
            columns: TABULAR_COLUMNS,
            spacing: 1.6,
          }
        : null,
    [design.body.layout, design.body.outcome_columns],
  )
  const renderBody = useCallback(
    (pageIndex: number) => {
      // In a tabular paper the leading number is printed only on the first row
      // of each question group, mirroring the register layout.
      let lastNumber = ''
      return (
        <Box>
          {(pages[pageIndex] ?? []).map((block) => {
            let showNumber = true
            if (tabular && block.kind === 'question') {
              const match = /^(\d+)\(([a-z])\)$/.exec(block.number ?? '')
              const parent = match ? match[1] : (block.number ?? '')
              if (match) {
                if (parent === lastNumber) showNumber = false
                else lastNumber = parent
              }
            }
            return <Block key={block.key} block={block} tabular={tabular} showNumber={showNumber} edit={edit} />
          })}
        </Box>
      )
    },
    [pages, tabular, edit],
  )
  const hint = readOnlyHint ?? DEFAULT_HINT

  return (
    <>
      <PreviewPane
        design={design}
        pageCount={pages.length}
        totalMarks={stats.total}
        renderBody={renderBody}
        hint={hint}
        expanded={false}
        onToggleFullscreen={() => setFullscreen(true)}
        watermark={watermark}
      />
      <Dialog
        open={fullscreen}
        onClose={() => setFullscreen(false)}
        fullScreen
        PaperProps={{ sx: { bgcolor: 'background.default' } }}
      >
        <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
          <PreviewPane
            design={design}
            pageCount={pages.length}
            totalMarks={stats.total}
            renderBody={renderBody}
            hint={hint}
            expanded
            onToggleFullscreen={() => setFullscreen(false)}
            watermark={watermark}
          />
        </Box>
      </Dialog>
    </>
  )
})
