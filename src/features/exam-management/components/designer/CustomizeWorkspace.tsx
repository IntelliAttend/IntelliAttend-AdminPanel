import { useMeContext } from '@hooks/useMeContext'
import { designDefaults } from '../../design/institutionDefaults'
/**
 * Customize workspace — the FlowCV-style settings navigator.
 *
 * A narrow left rail lists the fifteen customization categories; the selected
 * category renders its controls beside it while the live paper preview stays
 * pinned on the right. Every control writes to the canonical `TemplateDesign`,
 * so the preview and the saved document stay in step.
 */
import { useState, type ReactNode } from 'react'
import {
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  Baseline,
  FileText,
  Image as ImageIcon,
  LayoutTemplate,
  ListOrdered,
  MoveHorizontal,
  PaintBucket,
  PanelBottom,
  PanelTop,
  Pilcrow,
  Plus,
  Scan,
  Settings,
  Square,
  Trash2,
  Type,
} from 'lucide-react'
import collegeCrestUrl from '@assets/college_crest.png?url'
import appLogoUrl from '@assets/logo_square.png?url'
import { BorderControls,
  ColorField,
  FieldRow,
  FontFamilyField,
  FontWeightField,
  NumberField,
  SectionCard,
  SelectField,
  SliderField,
  SwitchRow,
  TextAlignField,
  VerticalAlignField,
} from './controls'
import { ElementAccordion, InfoRow, LogoControls, TextBlockControls, TwoUp } from './fieldGroups'
import DesignBlocksPanel from './DesignBlocksPanel'
import {
  CUSTOMIZE_CATEGORIES,
  CUSTOMIZE_DESCRIPTIONS,
  CUSTOMIZE_LABELS,
  type CustomizeCategory,
} from './customizeCategories'
import {
  type BodyDesign,
  type FooterDesign,
  type HeaderDesign,
  type PageSettings,
  type PrintSides,
  type TemplateDesign,
  type TextWithContent,
} from '../../design/designSchema'
import {
  EDUCATION_LEVEL_LABELS,
  EDUCATION_LEVEL_ORDER,
} from '../../design/questionTypes.catalog'
import {
  formatUpdated,
  type ExamTemplate,
  type ExamTemplateAsset,
  type PaperOrientation,
  type PaperSize,
} from '../../types'
import { D } from './designerTheme'

const CATEGORY_ICONS: Record<CustomizeCategory, ReactNode> = {
  document: <Settings size={16} />,
  page: <FileText size={16} />,
  templates: <LayoutTemplate size={16} />,
  layout: <PanelTop size={16} />,
  margins: <Scan size={16} />,
  spacing: <MoveHorizontal size={16} />,
  typography: <Type size={16} />,
  'font-size': <Pilcrow size={16} />,
  'font-family': <Baseline size={16} />,
  colors: <PaintBucket size={16} />,
  header: <PanelTop size={16} />,
  footer: <PanelBottom size={16} />,
  logos: <ImageIcon size={16} />,
  borders: <Square size={16} />,
  sections: <ListOrdered size={16} />,
}

type FooterTextSlot = 'left_text' | 'center_text' | 'right_text'
const FOOTER_SLOTS: FooterTextSlot[] = ['left_text', 'center_text', 'right_text']

export default function CustomizeWorkspace({
  design,
  onChange,
  readOnly,
  category,
  onCategoryChange,
  template,
  templateId,
  assets,
  onNotify,
  onNavigate,
  onDuplicate,
}: {
  design: TemplateDesign
  onChange: (updater: (prev: TemplateDesign) => TemplateDesign) => void
  readOnly: boolean
  category: CustomizeCategory
  onCategoryChange: (category: CustomizeCategory) => void
  template: ExamTemplate
  templateId: string
  assets: ExamTemplateAsset[]
  onNotify: (message: string, severity: 'success' | 'error') => void
  onNavigate: (path: string) => void
  onDuplicate: () => void
}) {
  const { data: me } = useMeContext()
  const [openFooterSlot, setOpenFooterSlot] = useState<string | null>('left_text')

  const setPage = (patch: Partial<PageSettings>) =>
    onChange((prev) => ({ ...prev, page: { ...prev.page, ...patch } }))
  const setHeader = (patch: Partial<HeaderDesign>) =>
    onChange((prev) => ({ ...prev, header: { ...prev.header, ...patch } }))
  const setFooter = (patch: Partial<FooterDesign>) =>
    onChange((prev) => ({ ...prev, footer: { ...prev.footer, ...patch } }))
  const setBody = (patch: Partial<BodyDesign>) =>
    onChange((prev) => ({ ...prev, body: { ...prev.body, ...patch } }))
  const setMeta = (patch: Partial<TemplateDesign['meta']>) =>
    onChange((prev) => ({ ...prev, meta: { ...prev.meta, ...patch } }))
  const setInstitution = (patch: Partial<HeaderDesign['institution']>) =>
    onChange((prev) => ({
      ...prev,
      header: { ...prev.header, institution: { ...prev.header.institution, ...patch } },
    }))
  const setFooterSlot = (slot: FooterTextSlot, patch: Partial<TextWithContent>) =>
    onChange((prev) => ({
      ...prev,
      footer: { ...prev.footer, [slot]: { ...prev.footer[slot], ...patch } },
    }))

  const applyFooterFamily = (font_family: TextWithContent['font_family']) =>
    setFooter({
      left_text: { ...design.footer.left_text, font_family },
      center_text: { ...design.footer.center_text, font_family },
      right_text: { ...design.footer.right_text, font_family },
    })

  const applyFooterSize = (font_size: number) =>
    setFooter({
      left_text: { ...design.footer.left_text, font_size },
      center_text: { ...design.footer.center_text, font_size },
      right_text: { ...design.footer.right_text, font_size },
    })

  const applyFooterColour = (color: string) =>
    setFooter({
      left_text: { ...design.footer.left_text, color },
      center_text: { ...design.footer.center_text, color },
      right_text: { ...design.footer.right_text, color },
    })

  const applyFooterAlign = (text_align: TextWithContent['text_align']) =>
    setFooter({
      left_text: { ...design.footer.left_text, text_align },
      center_text: { ...design.footer.center_text, text_align },
      right_text: { ...design.footer.right_text, text_align },
    })

  const page = design.page
  const header = design.header
  const footer = design.footer
  const body = design.body

  const renderCategory = () => {
    switch (category) {
      case 'document':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Template"
              description="The document you are editing."
              icon={<FileText size={18} />}
            >
              <InfoRow label="Name" value={<Typography variant="body2">{template.name}</Typography>} />
              <InfoRow
                label="Code"
                value={
                  <Typography variant="body2" sx={{ fontFamily: 'monospace' }}>
                    {template.code}
                  </Typography>
                }
              />
              <InfoRow
                label="Type"
                value={
                  <Chip
                    size="small"
                    variant="outlined"
                    label={template.is_system ? 'Standard · read-only' : 'Institution'}
                  />
                }
              />
              <InfoRow
                label="Status"
                value={<Chip size="small" variant="outlined" label={template.status} />}
              />
              <InfoRow
                label="Last saved"
                value={<Typography variant="body2">{formatUpdated(template.updated_at) ?? '—'}</Typography>}
              />
            </SectionCard>

            <SectionCard
              title="Print preference"
              description="Stored for the PDF renderer; the preview is unaffected."
              icon={<Settings size={18} />}
            >
              <FieldRow label="Print sides">
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={page.print_sides}
                  disabled={readOnly}
                  onChange={(_event, next: PrintSides | null) =>
                    next && setPage({ print_sides: next })
                  }
                >
                  <ToggleButton value="single">Single</ToggleButton>
                  <ToggleButton value="double">Double</ToggleButton>
                </ToggleButtonGroup>
              </FieldRow>
            </SectionCard>

            <SectionCard
              title="Editing behaviour"
              description="How this designer protects your work."
              icon={<Settings size={18} />}
            >
              <Typography variant="body2" color="text.secondary">
                Changes update the preview immediately and are only written when you press Save.
                Leaving with unsaved changes asks for confirmation, and a stale save is detected
                against the server version.
              </Typography>
            </SectionCard>
          </Stack>
        )

      case 'page':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Template identity"
              description="Audience, level and tags used by the template library filter."
              icon={<LayoutTemplate size={18} />}
            >
              <TextField
                size="small"
                label="Template name"
                value={design.meta.name}
                disabled={readOnly}
                onChange={(event) => setMeta({ name: event.target.value })}
                fullWidth
              />
              <TextField
                size="small"
                label="Description"
                value={design.meta.description}
                disabled={readOnly}
                onChange={(event) => setMeta({ description: event.target.value })}
                multiline
                minRows={2}
                fullWidth
              />
              <TwoUp>
                <TextField
                  select
                  size="small"
                  label="Audience"
                  value={design.meta.audience || ''}
                  disabled={readOnly}
                  onChange={(event) =>
                    setMeta({ audience: event.target.value as '' | 'school' | 'college' })
                  }
                  fullWidth
                >
                  <MenuItem value="">Not set</MenuItem>
                  <MenuItem value="school">School</MenuItem>
                  <MenuItem value="college">College / University</MenuItem>
                </TextField>
                <TextField
                  select
                  size="small"
                  label="Education level"
                  value={design.meta.level}
                  disabled={readOnly}
                  onChange={(event) => setMeta({ level: event.target.value })}
                  fullWidth
                >
                  <MenuItem value="">Not set</MenuItem>
                  {EDUCATION_LEVEL_ORDER.map((level) => (
                    <MenuItem key={level} value={level}>
                      {EDUCATION_LEVEL_LABELS[level]}
                    </MenuItem>
                  ))}
                </TextField>
              </TwoUp>
              <TextField
                size="small"
                label="Tags"
                placeholder="e.g. term, board, register"
                value={design.meta.tags.join(', ')}
                disabled={readOnly}
                onChange={(event) =>
                  setMeta({
                    tags: event.target.value
                      .split(',')
                      .map((tag) => tag.trim())
                      .filter(Boolean),
                  })
                }
                fullWidth
              />
            </SectionCard>

            <SectionCard
              title="Paper size"
              description="Only A4, A3 and Legal are supported."
              icon={<FileText size={18} />}
            >
              <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                value={page.size}
                disabled={readOnly}
                onChange={(_event, next: PaperSize | null) => next && setPage({ size: next })}
              >
                <ToggleButton value="A4">A4</ToggleButton>
                <ToggleButton value="A3">A3</ToggleButton>
                <ToggleButton value="LEGAL">Legal</ToggleButton>
              </ToggleButtonGroup>
              <FieldRow label="Orientation">
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={page.orientation}
                  disabled={readOnly}
                  onChange={(_event, next: PaperOrientation | null) =>
                    next && setPage({ orientation: next })
                  }
                >
                  <ToggleButton value="portrait">Portrait</ToggleButton>
                  <ToggleButton value="landscape">Landscape</ToggleButton>
                </ToggleButtonGroup>
              </FieldRow>
              <FieldRow label="Print sides">
                <ToggleButtonGroup
                  exclusive
                  size="small"
                  value={page.print_sides}
                  disabled={readOnly}
                  onChange={(_event, next: PrintSides | null) =>
                    next && setPage({ print_sides: next })
                  }
                >
                  <ToggleButton value="single">Single</ToggleButton>
                  <ToggleButton value="double">Double</ToggleButton>
                </ToggleButtonGroup>
              </FieldRow>
              <Typography variant="caption" color="text.secondary">
                A4 portrait is the default. Changing the page shape re-fits the preview
                automatically.
              </Typography>
            </SectionCard>
          </Stack>
        )

      case 'templates':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Template library"
              description="Switch to another saved template or start from a standard."
              icon={<LayoutTemplate size={18} />}
            >
              <Button
                variant="outlined"
                onClick={() => onNavigate('/dashboard/examinations/templates')}
                sx={{ alignSelf: 'flex-start' }}
              >
                Back to templates
              </Button>
            </SectionCard>

            <SectionCard
              title="This design"
              description="Template details and duplication."
              icon={<LayoutTemplate size={18} />}
            >
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                <Chip size="small" variant="outlined" label={template.is_system ? 'Standard' : 'Institution'} />
                <Chip size="small" variant="outlined" label={template.code} />
              </Stack>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() =>
                    onNavigate(`/dashboard/examinations/templates/${template.id}`)
                  }
                  sx={{}}
                >
                  Open template details
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={onDuplicate}
                  sx={{}}
                >
                  Duplicate template
                </Button>
              </Stack>
            </SectionCard>

            <SectionCard
              title="Quick paper presets"
              description="Apply a common page format without touching content."
              icon={<FileText size={18} />}
            >
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={readOnly}
                  onClick={() => setPage({ size: 'A4', orientation: 'portrait' })}
                  sx={{}}
                >
                  A4 portrait
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={readOnly}
                  onClick={() => setPage({ size: 'A3', orientation: 'portrait' })}
                  sx={{}}
                >
                  A3 portrait
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={readOnly}
                  onClick={() => setPage({ size: 'A3', orientation: 'landscape' })}
                  sx={{}}
                >
                  A3 landscape
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  disabled={readOnly}
                  onClick={() => setPage({ size: 'LEGAL', orientation: 'portrait' })}
                  sx={{}}
                >
                  Legal portrait
                </Button>
              </Stack>
            </SectionCard>
          </Stack>
        )

      case 'layout':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Header layout"
              description="The institutional letterhead at the top of each page."
              icon={<PanelTop size={18} />}
            >
              <SwitchRow
                label="Show header"
                checked={header.enabled}
                onChange={(enabled) => setHeader({ enabled })}
                disabled={readOnly}
              />
              <SliderField
                label="Header height"
                value={header.height}
                min={12}
                max={80}
                step={0.5}
                unit=" mm"
                disabled={readOnly}
                onChange={(height) => setHeader({ height })}
              />
              <SliderField
                label="Space between elements"
                value={header.gap}
                min={0}
                max={30}
                step={0.5}
                unit=" mm"
                disabled={readOnly}
                onChange={(gap) => setHeader({ gap })}
              />
              <FieldRow label="Vertical alignment">
                <VerticalAlignField
                  value={header.vertical_align}
                  onChange={(vertical_align) => setHeader({ vertical_align })}
                  disabled={readOnly}
                />
              </FieldRow>
            </SectionCard>

            <SectionCard
              title="Footer layout"
              description="Repeated at the bottom of every page."
              icon={<PanelBottom size={18} />}
            >
              <SwitchRow
                label="Show footer"
                checked={footer.enabled}
                onChange={(enabled) => setFooter({ enabled })}
                disabled={readOnly}
              />
              <SliderField
                label="Footer height"
                value={footer.height}
                min={8}
                max={60}
                step={0.5}
                unit=" mm"
                disabled={readOnly}
                onChange={(height) => setFooter({ height })}
              />
              <SliderField
                label="Space between elements"
                value={footer.gap}
                min={0}
                max={20}
                step={0.5}
                unit=" mm"
                disabled={readOnly}
                onChange={(gap) => setFooter({ gap })}
              />
            </SectionCard>
          </Stack>
        )

      case 'margins':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Page margins"
              description="All values in millimetres. Elements stay inside this content box."
              icon={<Scan size={18} />}
            >
              <TwoUp>
                <NumberField
                  label="Top"
                  value={page.margins.top}
                  min={5}
                  max={40}
                  step={0.5}
                  unit=" mm"
                  width="100%"
                  disabled={readOnly}
                  onChange={(top) => setPage({ margins: { ...page.margins, top } })}
                />
                <NumberField
                  label="Right"
                  value={page.margins.right}
                  min={5}
                  max={40}
                  step={0.5}
                  unit=" mm"
                  width="100%"
                  disabled={readOnly}
                  onChange={(right) => setPage({ margins: { ...page.margins, right } })}
                />
                <NumberField
                  label="Bottom"
                  value={page.margins.bottom}
                  min={5}
                  max={40}
                  step={0.5}
                  unit=" mm"
                  width="100%"
                  disabled={readOnly}
                  onChange={(bottom) => setPage({ margins: { ...page.margins, bottom } })}
                />
                <NumberField
                  label="Left"
                  value={page.margins.left}
                  min={5}
                  max={40}
                  step={0.5}
                  unit=" mm"
                  width="100%"
                  disabled={readOnly}
                  onChange={(left) => setPage({ margins: { ...page.margins, left } })}
                />
              </TwoUp>
              <Divider />
              <Typography variant="caption" color="text.secondary">
                Presets
              </Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {[
                  { label: 'Compact', value: 12 },
                  { label: 'Normal', value: 18 },
                  { label: 'Wide', value: 24 },
                ].map((preset) => (
                  <Button
                    key={preset.label}
                    size="small"
                    variant="outlined"
                    disabled={readOnly}
                    onClick={() =>
                      setPage({
                        margins: {
                          top: preset.value,
                          right: preset.value,
                          bottom: preset.value,
                          left: preset.value,
                        },
                      })
                    }
                    sx={{}}
                  >
                    {preset.label} · {preset.value} mm
                  </Button>
                ))}
              </Stack>
            </SectionCard>
          </Stack>
        )

      case 'spacing':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Question spacing"
              description="Space inserted between questions in the paper body."
              icon={<MoveHorizontal size={18} />}
            >
              <SliderField
                label="Space between questions"
                value={body.element_spacing}
                min={0}
                max={20}
                step={0.5}
                unit=" mm"
                disabled={readOnly}
                onChange={(element_spacing) => setBody({ element_spacing })}
              />
            </SectionCard>

            <SectionCard
              title="Separator spacing"
              description="Breathing room around the header and footer rules."
              icon={<MoveHorizontal size={18} />}
            >
              <SliderField
                label="Below header separator"
                value={header.separator.spacing}
                min={0}
                max={12}
                step={0.5}
                unit=" mm"
                disabled={readOnly || !header.separator.enabled}
                onChange={(spacing) =>
                  setHeader({ separator: { ...header.separator, spacing } })
                }
              />
              <SliderField
                label="Above footer separator"
                value={footer.separator.spacing}
                min={0}
                max={12}
                step={0.5}
                unit=" mm"
                disabled={readOnly || !footer.separator.enabled}
                onChange={(spacing) =>
                  setFooter({ separator: { ...footer.separator, spacing } })
                }
              />
            </SectionCard>
          </Stack>
        )

      case 'typography':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Question text"
              description="Alignment, leading and tracking for the paper body."
              icon={<Type size={18} />}
            >
              <FontWeightField
                value={body.font_weight}
                onChange={(font_weight) => setBody({ font_weight })}
                disabled={readOnly}
              />
              <FieldRow label="Text alignment">
                <TextAlignField
                  value={body.text_align}
                  onChange={(text_align) => setBody({ text_align })}
                  disabled={readOnly}
                />
              </FieldRow>
              <SliderField
                label="Line spacing"
                value={body.line_height}
                min={0.9}
                max={3}
                step={0.05}
                disabled={readOnly}
                format={(value) => value.toFixed(2)}
                onChange={(line_height) => setBody({ line_height })}
              />
              <SliderField
                label="Letter spacing"
                value={body.letter_spacing}
                min={-1}
                max={4}
                step={0.1}
                unit=" pt"
                disabled={readOnly}
                onChange={(letter_spacing) => setBody({ letter_spacing })}
              />
            </SectionCard>

            <SectionCard
              title="Institution text"
              description="Leading and tracking for the letterhead."
              icon={<PanelTop size={18} />}
            >
              <FontWeightField
                value={header.institution.font_weight}
                onChange={(font_weight) => setInstitution({ font_weight })}
                disabled={readOnly}
              />
              <FieldRow label="Text alignment">
                <TextAlignField
                  value={header.institution.text_align}
                  onChange={(text_align) => setInstitution({ text_align })}
                  disabled={readOnly}
                />
              </FieldRow>
              <SliderField
                label="Line spacing"
                value={header.institution.line_height}
                min={0.9}
                max={2.5}
                step={0.05}
                disabled={readOnly}
                format={(value) => value.toFixed(2)}
                onChange={(line_height) => setInstitution({ line_height })}
              />
            </SectionCard>

            <SectionCard
              title="Footer text"
              description="Applied to all three footer slots at once."
              icon={<PanelBottom size={18} />}
            >
              <FieldRow label="Text alignment">
                <TextAlignField
                  value={footer.left_text.text_align}
                  onChange={applyFooterAlign}
                  disabled={readOnly}
                />
              </FieldRow>
              <SliderField
                label="Letter spacing"
                value={footer.left_text.letter_spacing}
                min={-1}
                max={4}
                step={0.1}
                unit=" pt"
                disabled={readOnly}
                onChange={(letter_spacing) =>
                  setFooter({
                    left_text: { ...footer.left_text, letter_spacing },
                    center_text: { ...footer.center_text, letter_spacing },
                    right_text: { ...footer.right_text, letter_spacing },
                  })
                }
              />
            </SectionCard>
          </Stack>
        )

      case 'font-size':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Text sizes"
              description="Point sizes for each paper region."
              icon={<Pilcrow size={18} />}
            >
              <NumberField
                label="Question text"
                value={body.font_size}
                min={6}
                max={24}
                step={0.5}
                unit=" pt"
                width="100%"
                disabled={readOnly}
                onChange={(font_size) => setBody({ font_size })}
              />
              <NumberField
                label="Institution text"
                value={header.institution.font_size}
                min={6}
                max={32}
                step={0.5}
                unit=" pt"
                width="100%"
                disabled={readOnly}
                onChange={(font_size) => setInstitution({ font_size })}
              />
              <NumberField
                label="Footer slots"
                value={footer.left_text.font_size}
                min={6}
                max={24}
                step={0.5}
                unit=" pt"
                width="100%"
                disabled={readOnly}
                onChange={applyFooterSize}
              />
              <NumberField
                label="Page number"
                value={footer.page_number.font_size}
                min={6}
                max={24}
                step={0.5}
                unit=" pt"
                width="100%"
                disabled={readOnly}
                onChange={(font_size) =>
                  setFooter({ page_number: { ...footer.page_number, font_size } })
                }
              />
            </SectionCard>
          </Stack>
        )

      case 'font-family':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Typefaces"
              description="Fonts available to the paper renderer."
              icon={<Baseline size={18} />}
            >
              <FontFamilyField
                value={body.font_family}
                onChange={(font_family) => setBody({ font_family })}
                disabled={readOnly}
              />
              <FontFamilyField
                value={header.institution.font_family}
                onChange={(font_family) => setInstitution({ font_family })}
                disabled={readOnly}
              />
              <FontFamilyField
                value={footer.left_text.font_family}
                onChange={applyFooterFamily}
                disabled={readOnly}
              />
              <FontFamilyField
                value={footer.page_number.font_family}
                onChange={(font_family) =>
                  setFooter({ page_number: { ...footer.page_number, font_family } })
                }
                disabled={readOnly}
              />
              <Typography variant="caption" color="text.secondary">
                The second field styles the footer slots together; the last field styles the page
                number.
              </Typography>
            </SectionCard>
          </Stack>
        )

      case 'colors':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Text colours"
              description="Applied to the paper body and letterhead."
              icon={<PaintBucket size={18} />}
            >
              <ColorField
                label="Question text"
                value={body.color}
                onChange={(color) => setBody({ color })}
                disabled={readOnly}
              />
              <ColorField
                label="Institution text"
                value={header.institution.color}
                onChange={(color) => setInstitution({ color })}
                disabled={readOnly}
              />
              <ColorField
                label="Footer text"
                value={footer.left_text.color}
                onChange={applyFooterColour}
                disabled={readOnly}
              />
              <ColorField
                label="Page number"
                value={footer.page_number.color}
                onChange={(color) => setFooter({ page_number: { ...footer.page_number, color } })}
                disabled={readOnly}
              />
            </SectionCard>

            <SectionCard
              title="Paper surface"
              description="The page background colour."
              icon={<PaintBucket size={18} />}
            >
              <ColorField
                label="Background"
                value={page.background}
                onChange={(background) => setPage({ background })}
                disabled={readOnly}
              />
            </SectionCard>
          </Stack>
        )

      case 'header':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Header structure"
              description="Show the letterhead and its separator."
              icon={<PanelTop size={18} />}
            >
              <SwitchRow
                label="Show header"
                checked={header.enabled}
                onChange={(enabled) => setHeader({ enabled })}
                disabled={readOnly}
              />
              <SwitchRow
                label="Show separator"
                checked={header.separator.enabled}
                onChange={(enabled) =>
                  setHeader({ separator: { ...header.separator, enabled } })
                }
                disabled={readOnly}
              />
              <SliderField
                label="Header height"
                value={header.height}
                min={12}
                max={80}
                step={0.5}
                unit=" mm"
                disabled={readOnly}
                onChange={(height) => setHeader({ height })}
              />
              <FieldRow label="Vertical alignment">
                <VerticalAlignField
                  value={header.vertical_align}
                  onChange={(vertical_align) => setHeader({ vertical_align })}
                  disabled={readOnly}
                />
              </FieldRow>
            </SectionCard>

            <SectionCard
              title="Institution block"
              description="Name and address shown between the logos."
              icon={<PanelTop size={18} />}
            >
              <SwitchRow
                label="Show institution details"
                checked={header.institution.enabled}
                onChange={(enabled) => setInstitution({ enabled })}
                disabled={readOnly}
              />
              <Stack direction="row" spacing={1} alignItems="center">
                <TextField
                  size="small"
                  label="Institution name"
                  value={header.institution.name}
                  disabled={readOnly}
                  onChange={(event) => setInstitution({ name: event.target.value })}
                  fullWidth
                />
                <Button size="small" variant="outlined" disabled={readOnly || !me?.institution}
                  title="Refresh name and details from the Institution Profile"
                  onClick={() => {
                    const defaults = designDefaults(me?.institution ?? null)
                    setInstitution({
                      name: defaults.institutionName,
                      details: defaults.institutionDetails ?? header.institution.details,
                    })
                  }}>
                  Sync
                </Button>
              </Stack>
              <TextField
                size="small"
                label="Institution details"
                value={header.institution.details}
                disabled={readOnly}
                onChange={(event) => setInstitution({ details: event.target.value })}
                multiline
                minRows={2}
                maxRows={5}
                fullWidth
              />
            </SectionCard>

            <SectionCard
              title="Side text & roll number"
              description="Code number, regulation box and the roll-number grid used by register papers."
              icon={<PanelTop size={18} />}
            >
              <SwitchRow
                label="Show institution logos"
                checked={header.logos_enabled}
                onChange={(logos_enabled) => setHeader({ logos_enabled })}
                disabled={readOnly}
              />
              <SwitchRow
                label="Left header text"
                checked={header.left_text.enabled}
                onChange={(enabled) =>
                  setHeader({ left_text: { ...header.left_text, enabled } })
                }
                disabled={readOnly}
              />
              <TextField
                size="small"
                label="Left text (e.g. Code No: R22A6602)"
                value={header.left_text.text}
                disabled={readOnly || !header.left_text.enabled}
                onChange={(event) =>
                  setHeader({ left_text: { ...header.left_text, text: event.target.value } })
                }
                fullWidth
              />
              <SwitchRow
                label="Box the left text"
                checked={header.left_text.boxed}
                onChange={(boxed) => setHeader({ left_text: { ...header.left_text, boxed } })}
                disabled={readOnly || !header.left_text.enabled}
              />
              <SwitchRow
                label="Right header text"
                checked={header.right_text.enabled}
                onChange={(enabled) =>
                  setHeader({ right_text: { ...header.right_text, enabled } })
                }
                disabled={readOnly}
              />
              <TextField
                size="small"
                label="Right text (e.g. R22)"
                value={header.right_text.text}
                disabled={readOnly || !header.right_text.enabled}
                onChange={(event) =>
                  setHeader({ right_text: { ...header.right_text, text: event.target.value } })
                }
                fullWidth
              />
              <SwitchRow
                label="Box the right text"
                checked={header.right_text.boxed}
                onChange={(boxed) => setHeader({ right_text: { ...header.right_text, boxed } })}
                disabled={readOnly || !header.right_text.enabled}
              />
              <SwitchRow
                label="Roll number grid"
                checked={header.roll_no.enabled}
                onChange={(enabled) => setHeader({ roll_no: { ...header.roll_no, enabled } })}
                disabled={readOnly}
              />
              <TextField
                size="small"
                label="Roll number label"
                value={header.roll_no.label}
                disabled={readOnly || !header.roll_no.enabled}
                onChange={(event) =>
                  setHeader({ roll_no: { ...header.roll_no, label: event.target.value } })
                }
                fullWidth
              />
              <TwoUp>
                <NumberField
                  label="Boxes"
                  value={header.roll_no.boxes}
                  min={0}
                  max={20}
                  step={1}
                  width="100%"
                  disabled={readOnly || !header.roll_no.enabled}
                  onChange={(boxes) => setHeader({ roll_no: { ...header.roll_no, boxes } })}
                />
                <NumberField
                  label="Box width"
                  value={header.roll_no.box_width}
                  min={2}
                  max={20}
                  step={0.5}
                  unit=" mm"
                  width="100%"
                  disabled={readOnly || !header.roll_no.enabled}
                  onChange={(box_width) =>
                    setHeader({ roll_no: { ...header.roll_no, box_width } })
                  }
                />
              </TwoUp>
              <TwoUp>
                <NumberField
                  label="Rows"
                  value={header.roll_no.rows}
                  min={1}
                  max={10}
                  step={1}
                  width="100%"
                  disabled={readOnly || !header.roll_no.enabled}
                  onChange={(rows) => setHeader({ roll_no: { ...header.roll_no, rows } })}
                />
                <NumberField
                  label="Columns"
                  value={header.roll_no.columns}
                  min={1}
                  max={20}
                  step={1}
                  width="100%"
                  disabled={readOnly || !header.roll_no.enabled}
                  onChange={(columns) =>
                    setHeader({ roll_no: { ...header.roll_no, columns } })
                  }
                />
              </TwoUp>
              <SwitchRow
                label="Print index numbers"
                checked={header.roll_no.show_index}
                onChange={(show_index) =>
                  setHeader({ roll_no: { ...header.roll_no, show_index } })
                }
                disabled={readOnly || !header.roll_no.enabled}
              />
              <TextField
                select
                size="small"
                label="Box style"
                value={header.roll_no.box_style}
                disabled={readOnly || !header.roll_no.enabled}
                onChange={(event) =>
                  setHeader({
                    roll_no: {
                      ...header.roll_no,
                      box_style: event.target.value as 'box' | 'underline',
                    },
                  })
                }
                fullWidth
              >
                <MenuItem value="box">Full box</MenuItem>
                <MenuItem value="underline">Underline</MenuItem>
              </TextField>
            </SectionCard>

            <SectionCard
              title="Header rows"
              description="Extra letterhead lines: subject code, regulation, time, maximum marks."
              icon={<FileText size={18} />}
            >
              <Stack spacing={1}>
                {header.rows.map((row) => (
                  <Box
                    key={row.id}
                    sx={{
                      p: 1,
                      border: '1px solid',
                      borderColor: 'divider',
                      borderRadius: 1.5,
                    }}
                  >
                    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mb: 0.75 }}>
                      <NumberField
                        label="Size"
                        value={row.font_size}
                        min={6}
                        max={24}
                        step={1}
                        unit=" pt"
                        width={100}
                        disabled={readOnly}
                        onChange={(font_size) =>
                          setHeader({
                            rows: header.rows.map((candidate) =>
                              candidate.id === row.id ? { ...candidate, font_size } : candidate,
                            ),
                          })
                        }
                      />
                      <Box sx={{ flex: 1 }} />
                      <SwitchRow
                        label="Visible"
                        checked={row.visible}
                        onChange={(visible) =>
                          setHeader({
                            rows: header.rows.map((candidate) =>
                              candidate.id === row.id ? { ...candidate, visible } : candidate,
                            ),
                          })
                        }
                        disabled={readOnly}
                      />
                      <Tooltip title="Remove row">
                        <IconButton
                          size="small"
                          aria-label="Remove header row"
                          disabled={readOnly}
                          onClick={() =>
                            setHeader({
                              rows: header.rows.filter((candidate) => candidate.id !== row.id),
                            })
                          }
                        >
                          <Trash2 size={15} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={0.75}>
                      {(['left', 'center', 'right'] as const).map((slot) => (
                        <TextField
                          key={slot}
                          size="small"
                          label={slot === 'center' ? 'Centre' : slot === 'left' ? 'Left' : 'Right'}
                          value={row[slot]}
                          disabled={readOnly}
                          onChange={(event) =>
                            setHeader({
                              rows: header.rows.map((candidate) =>
                                candidate.id === row.id
                                  ? { ...candidate, [slot]: event.target.value }
                                  : candidate,
                              ),
                            })
                          }
                          sx={{ flex: 1 }}
                        />
                      ))}
                    </Stack>
                  </Box>
                ))}
              </Stack>
              <Button
                size="small"
                startIcon={<Plus size={15} />}
                disabled={readOnly || header.rows.length >= 8}
                onClick={() =>
                  setHeader({
                    rows: [
                      ...header.rows,
                      {
                        id: `row_${Date.now()}_${Math.random().toString(16).slice(2)}`,
                        left: '',
                        center: '',
                        right: '',
                        font_size: 10,
                        visible: true,
                      },
                    ],
                  })
                }
                sx={{ textTransform: 'none', mt: 1 }}
              >
                Add header row
              </Button>
            </SectionCard>

            <SectionCard
              title="Reusable design blocks"
              description="Save and reuse header rows or canvas elements across templates."
              icon={<LayoutTemplate size={18} />}
            >
              <DesignBlocksPanel
                design={design}
                readOnly={readOnly}
                onNotify={onNotify}
                onInsertHeaderRows={(rows) =>
                  setHeader({ rows: [...header.rows, ...rows] })
                }
                onInsertElements={(elements) =>
                  onChange((prev) => ({
                    ...prev,
                    elements: [...prev.elements, ...elements],
                  }))
                }
              />
            </SectionCard>

            <SectionCard
              title="Separator line"
              description="Rule beneath the letterhead."
              icon={<PanelTop size={18} />}
            >
              <BorderControls
                value={header.separator}
                onChange={(border) =>
                  setHeader({ separator: { ...header.separator, ...border } })
                }
                disabled={readOnly || !header.separator.enabled}
              />
              <SliderField
                label="Space below header"
                value={header.separator.spacing}
                min={0}
                max={12}
                step={0.5}
                unit=" mm"
                disabled={readOnly || !header.separator.enabled}
                onChange={(spacing) =>
                  setHeader({ separator: { ...header.separator, spacing } })
                }
              />
            </SectionCard>

            <Button
              size="small"
              variant="outlined"
              startIcon={<ImageIcon size={15} />}
              onClick={() => onCategoryChange('logos')}
              sx={{ alignSelf: 'flex-start' }}
            >
              Edit header logos
            </Button>
          </Stack>
        )

      case 'footer':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Footer structure"
              description="Slots repeated at the bottom of every page."
              icon={<PanelBottom size={18} />}
            >
              <SwitchRow
                label="Show footer"
                checked={footer.enabled}
                onChange={(enabled) => setFooter({ enabled })}
                disabled={readOnly}
              />
              <SliderField
                label="Footer height"
                value={footer.height}
                min={8}
                max={60}
                step={0.5}
                unit=" mm"
                disabled={readOnly}
                onChange={(height) => setFooter({ height })}
              />
              <SliderField
                label="Space between elements"
                value={footer.gap}
                min={0}
                max={20}
                step={0.5}
                unit=" mm"
                disabled={readOnly}
                onChange={(gap) => setFooter({ gap })}
              />
              <SwitchRow
                label="Show separator"
                checked={footer.separator.enabled}
                onChange={(enabled) =>
                  setFooter({ separator: { ...footer.separator, enabled } })
                }
                disabled={readOnly}
              />
              {footer.separator.enabled && (
                <>
                  <BorderControls
                    value={footer.separator}
                    onChange={(border) =>
                      setFooter({ separator: { ...footer.separator, ...border } })
                    }
                    disabled={readOnly}
                  />
                  <SliderField
                    label="Space above footer"
                    value={footer.separator.spacing}
                    min={0}
                    max={12}
                    step={0.5}
                    unit=" mm"
                    disabled={readOnly}
                    onChange={(spacing) =>
                      setFooter({ separator: { ...footer.separator, spacing } })
                    }
                  />
                </>
              )}
            </SectionCard>

            {FOOTER_SLOTS.map((slot, index) => (
              <ElementAccordion
                key={slot}
                title={['Left footer text', 'Centre footer text', 'Right footer text'][index]}
                subtitle={footer[slot].text}
                expanded={openFooterSlot === slot}
                onToggle={(next) => setOpenFooterSlot(next ? slot : null)}
              >
                <SwitchRow
                  label="Show this text"
                  checked={footer[slot].enabled}
                  onChange={(enabled) => setFooterSlot(slot, { enabled })}
                  disabled={readOnly}
                />
                <TextField
                  size="small"
                  label="Footer text"
                  value={footer[slot].text}
                  disabled={readOnly}
                  onChange={(event) => setFooterSlot(slot, { text: event.target.value })}
                  multiline
                  minRows={1}
                  maxRows={3}
                  fullWidth
                />
                <TextBlockControls
                  block={footer[slot]}
                  onChange={(patch) => setFooterSlot(slot, patch)}
                  disabled={readOnly}
                />
              </ElementAccordion>
            ))}

            <ElementAccordion
              title="Page number"
              subtitle={footer.page_number.format}
              expanded={openFooterSlot === 'page_number'}
              onToggle={(next) => setOpenFooterSlot(next ? 'page_number' : null)}
            >
              <SwitchRow
                label="Show page number"
                checked={footer.page_number.enabled}
                onChange={(enabled) =>
                  setFooter({ page_number: { ...footer.page_number, enabled } })
                }
                disabled={readOnly}
              />
              <TextField
                size="small"
                label="Page number format"
                helperText="Use {page} and {pages} as placeholders."
                value={footer.page_number.format}
                disabled={readOnly}
                onChange={(event) =>
                  setFooter({
                    page_number: { ...footer.page_number, format: event.target.value },
                  })
                }
                fullWidth
              />
              <TextBlockControls
                block={footer.page_number}
                onChange={(patch) =>
                  setFooter({ page_number: { ...footer.page_number, ...patch } })
                }
                disabled={readOnly}
              />
            </ElementAccordion>
          </Stack>
        )

      case 'logos':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="College / school logo"
              description="Left slot in the header."
              icon={<ImageIcon size={18} />}
            >
              <LogoControls
                logo={header.left_logo}
                onChange={(patch) =>
                  setHeader({ left_logo: { ...header.left_logo, ...patch } })
                }
                disabled={readOnly}
                templateId={templateId}
                assetKind="college_logo"
                assets={assets}
                fallbackUrl={collegeCrestUrl}
                fallbackLabel="College logo"
                onNotify={onNotify}
              />
            </SectionCard>

            <SectionCard
              title="IntelliAttend logo"
              description="Fixed brand logo in the right slot; only its size can be adjusted."
              icon={<ImageIcon size={18} />}
            >
              <LogoControls
                logo={header.right_logo}
                onChange={(patch) =>
                  setHeader({ right_logo: { ...header.right_logo, ...patch } })
                }
                disabled={readOnly}
                templateId={templateId}
                assetKind="intelliattend_logo"
                assets={assets}
                fallbackUrl={appLogoUrl}
                fallbackLabel="IntelliAttend logo"
                onNotify={onNotify}
                locked
              />
            </SectionCard>
          </Stack>
        )

      case 'borders':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Page surface"
              description="Background and outer border of the sheet."
              icon={<Square size={18} />}
            >
              <ColorField
                label="Background"
                value={page.background}
                onChange={(background) => setPage({ background })}
                disabled={readOnly}
              />
              <SwitchRow
                label="Page border"
                hint="Draw a border around the printable area."
                checked={page.border.enabled}
                onChange={(enabled) => setPage({ border: { ...page.border, enabled } })}
                disabled={readOnly}
              />
              {page.border.enabled && (
                <>
                  <BorderControls
                    value={page.border}
                    onChange={(border) => setPage({ border: { ...page.border, ...border } })}
                    disabled={readOnly}
                  />
                  <SliderField
                    label="Border inset"
                    value={page.border.inset}
                    min={0}
                    max={20}
                    step={0.5}
                    unit=" mm"
                    disabled={readOnly}
                    onChange={(inset) => setPage({ border: { ...page.border, inset } })}
                  />
                </>
              )}
            </SectionCard>

            <SectionCard
              title="Separators"
              description="Header and footer rules."
              icon={<Square size={18} />}
            >
              <SwitchRow
                label="Header separator"
                checked={header.separator.enabled}
                onChange={(enabled) =>
                  setHeader({ separator: { ...header.separator, enabled } })
                }
                disabled={readOnly}
              />
              {header.separator.enabled && (
                <BorderControls
                  value={header.separator}
                  onChange={(border) =>
                    setHeader({ separator: { ...header.separator, ...border } })
                  }
                  disabled={readOnly}
                />
              )}
              <Divider />
              <SwitchRow
                label="Footer separator"
                checked={footer.separator.enabled}
                onChange={(enabled) =>
                  setFooter({ separator: { ...footer.separator, enabled } })
                }
                disabled={readOnly}
              />
              {footer.separator.enabled && (
                <BorderControls
                  value={footer.separator}
                  onChange={(border) =>
                    setFooter({ separator: { ...footer.separator, ...border } })
                  }
                  disabled={readOnly}
                />
              )}
            </SectionCard>
          </Stack>
        )

      case 'sections':
        return (
          <Stack spacing={2}>
            <SectionCard
              title="Section & question text"
              description="These settings drive the body of every paper."
              icon={<ListOrdered size={18} />}
            >
              <FontFamilyField
                value={body.font_family}
                onChange={(font_family) => setBody({ font_family })}
                disabled={readOnly}
              />
              <TwoUp>
                <NumberField
                  label="Font size"
                  value={body.font_size}
                  min={6}
                  max={24}
                  step={0.5}
                  unit=" pt"
                  width="100%"
                  disabled={readOnly}
                  onChange={(font_size) => setBody({ font_size })}
                />
                <FontWeightField
                  value={body.font_weight}
                  onChange={(font_weight) => setBody({ font_weight })}
                  disabled={readOnly}
                />
              </TwoUp>
              <FieldRow label="Text alignment">
                <TextAlignField
                  value={body.text_align}
                  onChange={(text_align) => setBody({ text_align })}
                  disabled={readOnly}
                />
              </FieldRow>
              <SliderField
                label="Line spacing"
                value={body.line_height}
                min={0.9}
                max={3}
                step={0.05}
                disabled={readOnly}
                format={(value) => value.toFixed(2)}
                onChange={(line_height) => setBody({ line_height })}
              />
              <SliderField
                label="Letter spacing"
                value={body.letter_spacing}
                min={-1}
                max={4}
                step={0.1}
                unit=" pt"
                disabled={readOnly}
                onChange={(letter_spacing) => setBody({ letter_spacing })}
              />
              <SliderField
                label="Space between questions"
                value={body.element_spacing}
                min={0}
                max={20}
                step={0.5}
                unit=" mm"
                disabled={readOnly}
                onChange={(element_spacing) => setBody({ element_spacing })}
              />
              <ColorField
                label="Text colour"
                value={body.color}
                onChange={(color) => setBody({ color })}
                disabled={readOnly}
              />
            </SectionCard>

            <SectionCard
              title="Question layout"
              description="Flow the questions as cards, or print the exam register grid."
              icon={<ListOrdered size={18} />}
            >
              <SelectField
                label="Body layout"
                value={body.layout}
                options={[
                  { value: 'flow', label: 'Flowing question cards' },
                  { value: 'tabular', label: 'Register grid (BCLL / CO / Marks)' },
                ]}
                onChange={(value) => setBody({ layout: value as BodyDesign['layout'] })}
                disabled={readOnly}
              />
              <SelectField
                label="Internal choice numbering"
                value={body.choice_numbering}
                options={[
                  { value: 'shared', label: 'Shared number (2, 2)' },
                  { value: 'sequential', label: 'Sequential (2, 3)' },
                ]}
                onChange={(value) =>
                  setBody({ choice_numbering: value as BodyDesign['choice_numbering'] })
                }
                disabled={readOnly}
              />
              {body.layout === 'tabular' && (
                <>
                  <SwitchRow
                    label="BCLL column"
                    checked={body.outcome_columns.bcll}
                    onChange={(bcll) =>
                      setBody({ outcome_columns: { ...body.outcome_columns, bcll } })
                    }
                    disabled={readOnly}
                  />
                  <SwitchRow
                    label="CO(s) column"
                    checked={body.outcome_columns.co}
                    onChange={(co) =>
                      setBody({ outcome_columns: { ...body.outcome_columns, co } })
                    }
                    disabled={readOnly}
                  />
                  <SwitchRow
                    label="Marks column"
                    checked={body.outcome_columns.marks}
                    onChange={(marks) =>
                      setBody({ outcome_columns: { ...body.outcome_columns, marks } })
                    }
                    disabled={readOnly}
                  />
                </>
              )}
            </SectionCard>

            <SectionCard
              title="Section presentation"
              description="Section names, instructions and marks are edited in the Content tab."
              icon={<ListOrdered size={18} />}
            >
              <InfoRow
                label="Section heading"
                value={<Typography variant="body2">Centred · uppercase</Typography>}
                hint="Configured per section in Content."
              />
              <InfoRow
                label="Instructions"
                value={<Typography variant="body2">Per section</Typography>}
                hint="Set the instruction line for each section in Content."
              />
              <InfoRow
                label="Marks"
                value={<Typography variant="body2">Right aligned</Typography>}
                hint="Toggle the marks column per section."
              />
              <InfoRow
                label="Numbering"
                value={<Typography variant="body2">1., 2., 3. …</Typography>}
                hint="Generated from question order."
              />
            </SectionCard>
          </Stack>
        )

      default:
        return null
    }
  }

  return (
    <Box sx={{ display: 'flex', width: '100%', flex: 1, minHeight: 0 }}>
      <Box
        sx={{
          width: 58,
          flexShrink: 0,
          py: 1.75,
          px: 0.75,
          overflowY: { xs: 'visible', md: 'auto' },
          '@container (min-width: 400px)': { width: 176, px: 0.75 },
          '@container (min-width: 620px)': { width: 190, px: 1 },
        }}
      >
        <Stack spacing={0.25}>
          {CUSTOMIZE_CATEGORIES.map((meta) => {
            const selected = meta.id === category
            return (
              <Tooltip key={meta.id} title={meta.label} placement="right" arrow>
                <Button
                  fullWidth
                  size="small"
                  startIcon={CATEGORY_ICONS[meta.id]}
                  onClick={() => onCategoryChange(meta.id)}
                  aria-pressed={selected}
                  sx={{
                    position: 'relative',
                    justifyContent: 'center',
                    textAlign: 'left',
                    textTransform: 'none',
                    fontSize: '0.8rem',
                    fontWeight: selected ? 600 : 500,
                    letterSpacing: '-0.01em',
                    lineHeight: 1.25,
                    minHeight: 36,
                    minWidth: 0,
                    px: 0,
                    py: 0.9,
                    borderRadius: '8px',
                    border: 'none',
                    bgcolor: 'transparent',
                    color: selected ? D.accent : D.textSecondary,
                    '&::before': selected
                      ? {
                          content: '""',
                          position: 'absolute',
                          left: 0,
                          top: 8,
                          bottom: 8,
                          width: 3,
                          borderRadius: 3,
                          bgcolor: D.accent,
                        }
                      : undefined,
                    '& .MuiButton-startIcon': {
                      mr: 0,
                      ml: 0,
                      color: selected ? D.accent : D.textMuted,
                      '& svg': { width: 16, height: 16 },
                    },
                    '&:hover': {
                      bgcolor: 'rgba(29, 27, 23, 0.045)',
                      color: selected ? D.accent : D.text,
                    },
                    '@container (min-width: 400px)': {
                      justifyContent: 'flex-start',
                      px: 1.5,
                      '& .MuiButton-startIcon': { display: 'none' },
                    },
                  }}
                >
                  <Box
                    component="span"
                    sx={{
                      display: 'none',
                      textAlign: 'left',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      '@container (min-width: 400px)': { display: 'inline' },
                    }}
                  >
                    {meta.label}
                  </Box>
                </Button>
              </Tooltip>
            )
          })}
        </Stack>
      </Box>

      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          minHeight: 0,
          overflowY: { xs: 'visible', md: 'auto' },
          px: { xs: 1.75, md: 1.75 },
          pt: { xs: 1.75, md: 2 },
          pb: 3,
        }}
      >
        <Box sx={{ mb: 2.25 }}>
          <Typography
            sx={{
              fontSize: '1.28rem',
              fontWeight: 700,
              letterSpacing: '-0.025em',
              lineHeight: 1.2,
              color: D.text,
            }}
          >
            {CUSTOMIZE_LABELS[category]}
          </Typography>
          <Typography
            sx={{ fontSize: '0.78rem', color: D.textSecondary, mt: 0.5, lineHeight: 1.5 }}
          >
            {CUSTOMIZE_DESCRIPTIONS[category]}
          </Typography>
        </Box>
        {renderCategory()}
      </Box>
    </Box>
  )
}
