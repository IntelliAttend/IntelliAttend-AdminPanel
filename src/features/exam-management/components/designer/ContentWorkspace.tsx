/**
 * Content workspace — the writing-focused half of the redesigned designer.
 *
 * Only fields that exist in the canonical design document are editable here.
 * Examination title, subject, instructions and questions are supplied by each
 * examination paper, so they are surfaced as context rather than duplicated
 * into the template schema. Their appearance is styled from Customize.
 */
import { useState } from 'react'
import {
  Box,
  Button,
  Chip,
  IconButton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  ArrowDown,
  ArrowUp,
  Building2,
  FileText,
  Hash,
  Image as ImageIcon,
  ListTree,
  PanelBottom,
  PanelTop,
  Plus,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import collegeCrestUrl from '@assets/college_crest.png?url'
import appLogoUrl from '@assets/logo_square.png?url'
import { NumberField, SectionCard, SwitchRow } from './controls'
import { ElementAccordion, LogoControls, TwoUp } from './fieldGroups'
import type { CustomizeCategory } from './customizeCategories'
import {
  createBlankSection,
  examDateLabel,
  MAX_SECTIONS,
  type ExamDetails,
  type FooterDesign,
  type HeaderDesign,
  type SectionDesign,
  type TemplateDesign,
} from '../../design/designSchema'
import type { ExamTemplateAsset } from '../../types'
import { D } from './designerTheme'

export default function ContentWorkspace({
  design,
  onChange,
  readOnly,
  templateId,
  assets,
  onNotify,
  onOpenCustomize,
}: {
  design: TemplateDesign
  onChange: (updater: (prev: TemplateDesign) => TemplateDesign) => void
  readOnly: boolean
  templateId: string
  assets: ExamTemplateAsset[]
  onNotify: (message: string, severity: 'success' | 'error') => void
  onOpenCustomize: (category: CustomizeCategory) => void
}) {
  const [openLogo, setOpenLogo] = useState<'left' | 'right' | null>('left')

  const setHeader = (patch: Partial<HeaderDesign>) =>
    onChange((prev) => ({ ...prev, header: { ...prev.header, ...patch } }))
  const setFooter = (patch: Partial<FooterDesign>) =>
    onChange((prev) => ({ ...prev, footer: { ...prev.footer, ...patch } }))

  const setExam = (patch: Partial<ExamDetails>) =>
    onChange((prev) => ({ ...prev, exam: { ...prev.exam, ...patch } }))
  const setSections = (updater: (sections: SectionDesign[]) => SectionDesign[]) =>
    onChange((prev) => ({ ...prev, sections: updater(prev.sections) }))
  const updateSection = (id: string, patch: Partial<SectionDesign>) =>
    setSections((list) =>
      list.map((section) => (section.id === id ? { ...section, ...patch } : section)),
    )
  const moveSection = (index: number, delta: number) =>
    setSections((list) => {
      const target = index + delta
      if (target < 0 || target >= list.length) return list
      const next = [...list]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  const removeSection = (id: string) =>
    setSections((list) => list.filter((section) => section.id !== id))
  const addSection = () => setSections((list) => [...list, createBlankSection(list.length)])

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', width: '100%', minHeight: 0 }}>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: { xs: 'visible', md: 'auto' },
          px: { xs: 1.5, md: 1.75 },
          py: { xs: 1.5, md: 1.25 },
          pb: 3,
        }}
      >
        <Stack spacing={1.75}>
          <SectionCard
            title="Institution details"
            description="Shown in the letterhead block at the top of the paper."
            icon={<Building2 size={18} />}
          >
            <SwitchRow
              label="Show institution details"
              checked={design.header.institution.enabled}
              onChange={(enabled) =>
                setHeader({ institution: { ...design.header.institution, enabled } })
              }
              disabled={readOnly}
            />
            <TextField
              size="small"
              label="Institution name"
              value={design.header.institution.name}
              disabled={readOnly}
              onChange={(event) =>
                setHeader({
                  institution: { ...design.header.institution, name: event.target.value },
                })
              }
              fullWidth
            />
            <TextField
              size="small"
              label="Institution details"
              helperText="Address, affiliation and approvals. Line breaks are preserved."
              value={design.header.institution.details}
              disabled={readOnly}
              onChange={(event) =>
                setHeader({
                  institution: { ...design.header.institution, details: event.target.value },
                })
              }
              multiline
              minRows={2}
              maxRows={5}
              fullWidth
            />
            <Button
              size="small"
              variant="outlined"
              startIcon={<SlidersHorizontal size={15} />}
              onClick={() => onOpenCustomize('header')}
              sx={{ alignSelf: 'flex-start' }}
            >
              Style the header block
            </Button>
          </SectionCard>

          <SectionCard
            title="Logos"
            description="College crest on the left and the fixed IntelliAttend logo on the right."
            icon={<ImageIcon size={18} />}
          >
            <ElementAccordion
              title="College / school logo"
              subtitle={
                design.header.left_logo.artifact_id
                  ? 'Custom uploaded logo'
                  : 'Using the default college crest'
              }
              expanded={openLogo === 'left'}
              onToggle={(next) => setOpenLogo(next ? 'left' : null)}
            >
              <LogoControls
                logo={design.header.left_logo}
                onChange={(patch) =>
                  setHeader({ left_logo: { ...design.header.left_logo, ...patch } })
                }
                disabled={readOnly}
                templateId={templateId}
                assetKind="college_logo"
                assets={assets}
                fallbackUrl={collegeCrestUrl}
                fallbackLabel="College logo"
                onNotify={onNotify}
              />
            </ElementAccordion>

            <ElementAccordion
              title="IntelliAttend logo"
              subtitle="Fixed brand logo · adjust its size only"
              expanded={openLogo === 'right'}
              onToggle={(next) => setOpenLogo(next ? 'right' : null)}
            >
              <LogoControls
                logo={design.header.right_logo}
                onChange={(patch) =>
                  setHeader({ right_logo: { ...design.header.right_logo, ...patch } })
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
            </ElementAccordion>
          </SectionCard>

          <SectionCard
            title="Header content"
            description="The header is repeated at the top of every page."
            icon={<PanelTop size={18} />}
          >
            <SwitchRow
              label="Show header"
              checked={design.header.enabled}
              onChange={(enabled) => setHeader({ enabled })}
              disabled={readOnly}
            />
            <SwitchRow
              label="Show header separator"
              hint="A rule between the letterhead and the paper body."
              checked={design.header.separator.enabled}
              onChange={(enabled) =>
                setHeader({ separator: { ...design.header.separator, enabled } })
              }
              disabled={readOnly}
            />
            <Button
              size="small"
              variant="outlined"
              startIcon={<SlidersHorizontal size={15} />}
              onClick={() => onOpenCustomize('layout')}
              sx={{ alignSelf: 'flex-start' }}
            >
              Header height and alignment
            </Button>
          </SectionCard>

          <SectionCard
            title="Footer content"
            description="Three text slots repeated at the bottom of every page."
            icon={<PanelBottom size={18} />}
          >
            <SwitchRow
              label="Show footer"
              checked={design.footer.enabled}
              onChange={(enabled) => setFooter({ enabled })}
              disabled={readOnly}
            />
            {(['left_text', 'center_text', 'right_text'] as const).map((slot, index) => (
              <TextField
                key={slot}
                size="small"
                label={['Left footer text', 'Centre footer text', 'Right footer text'][index]}
                value={design.footer[slot].text}
                disabled={readOnly || !design.footer[slot].enabled}
                onChange={(event) =>
                  setFooter({ [slot]: { ...design.footer[slot], text: event.target.value } })
                }
                fullWidth
              />
            ))}
            <Button
              size="small"
              variant="outlined"
              startIcon={<SlidersHorizontal size={15} />}
              onClick={() => onOpenCustomize('footer')}
              sx={{ alignSelf: 'flex-start' }}
            >
              Style the footer slots
            </Button>
          </SectionCard>

          <SectionCard
            title="Page numbering"
            description="Page numbers are generated automatically per page."
            icon={<Hash size={18} />}
          >
            <SwitchRow
              label="Show page number"
              checked={design.footer.page_number.enabled}
              onChange={(enabled) =>
                setFooter({ page_number: { ...design.footer.page_number, enabled } })
              }
              disabled={readOnly}
            />
            <TextField
              size="small"
              label="Page number format"
              helperText="Use {page} and {pages} as placeholders."
              value={design.footer.page_number.format}
              disabled={readOnly}
              onChange={(event) =>
                setFooter({
                  page_number: { ...design.footer.page_number, format: event.target.value },
                })
              }
              fullWidth
            />
          </SectionCard>

          <SectionCard
            title="Examination details"
            description="Printed above the sections: date, subject, duration and marks."
            icon={<FileText size={18} />}
          >
            <SwitchRow
              label="Show examination details"
              hint="Appears above Section A in the live preview."
              checked={design.exam.enabled}
              onChange={(enabled) => setExam({ enabled })}
              disabled={readOnly}
            />
            <TwoUp>
              <TextField
                size="small"
                type="date"
                label="Exam date"
                value={design.exam.date}
                disabled={readOnly || !design.exam.enabled}
                onChange={(event) => setExam({ date: event.target.value })}
                slotProps={{ inputLabel: { shrink: true } }}
                helperText={
                  design.exam.date
                    ? examDateLabel(design.exam.date)
                    : 'The weekday is shown automatically.'
                }
                fullWidth
              />
              <TextField
                size="small"
                label="Examination time"
                placeholder="10:00 AM – 1:00 PM"
                value={design.exam.time}
                disabled={readOnly || !design.exam.enabled}
                onChange={(event) => setExam({ time: event.target.value })}
                fullWidth
              />
            </TwoUp>
            <TwoUp>
              <TextField
                size="small"
                label="Subject name"
                value={design.exam.subject_name}
                disabled={readOnly || !design.exam.enabled}
                onChange={(event) => setExam({ subject_name: event.target.value })}
                fullWidth
              />
              <TextField
                size="small"
                label="Subject code"
                value={design.exam.subject_code}
                disabled={readOnly || !design.exam.enabled}
                onChange={(event) => setExam({ subject_code: event.target.value })}
                fullWidth
              />
            </TwoUp>
            <TwoUp>
              <TextField
                size="small"
                label="Course / semester"
                placeholder="B.Tech · Semester IV"
                value={design.exam.course}
                disabled={readOnly || !design.exam.enabled}
                onChange={(event) => setExam({ course: event.target.value })}
                fullWidth
              />
              <TextField
                size="small"
                label="Duration"
                placeholder="3 hours"
                value={design.exam.duration}
                disabled={readOnly || !design.exam.enabled}
                onChange={(event) => setExam({ duration: event.target.value })}
                fullWidth
              />
            </TwoUp>
            <TextField
              size="small"
              label="Maximum marks"
              placeholder="100"
              value={design.exam.max_marks}
              disabled={readOnly || !design.exam.enabled}
              onChange={(event) => setExam({ max_marks: event.target.value })}
              fullWidth
            />
            <Box>
              <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: D.textSecondary, textTransform: 'uppercase', letterSpacing: '0.06em', mb: 0.75 }}>
                Extra examination rows
              </Typography>
              <Stack spacing={0.75}>
                {design.exam.extra_rows.map((row) => (
                  <Stack key={row.id} direction="row" spacing={0.75} alignItems="center">
                    <TextField
                      size="small"
                      label="Label"
                      value={row.label}
                      disabled={readOnly || !design.exam.enabled}
                      onChange={(event) =>
                        setExam({
                          extra_rows: design.exam.extra_rows.map((candidate) =>
                            candidate.id === row.id
                              ? { ...candidate, label: event.target.value }
                              : candidate,
                          ),
                        })
                      }
                      sx={{ width: 150 }}
                    />
                    <TextField
                      size="small"
                      label="Value"
                      value={row.value}
                      disabled={readOnly || !design.exam.enabled}
                      onChange={(event) =>
                        setExam({
                          extra_rows: design.exam.extra_rows.map((candidate) =>
                            candidate.id === row.id
                              ? { ...candidate, value: event.target.value }
                              : candidate,
                          ),
                        })
                      }
                      sx={{ flex: 1 }}
                    />
                    <Tooltip title="Remove row">
                      <IconButton
                        size="small"
                        aria-label="Remove extra examination row"
                        disabled={readOnly || !design.exam.enabled}
                        onClick={() =>
                          setExam({
                            extra_rows: design.exam.extra_rows.filter(
                              (candidate) => candidate.id !== row.id,
                            ),
                          })
                        }
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                ))}
              </Stack>
              <Button
                size="small"
                startIcon={<Plus size={15} />}
                disabled={readOnly || !design.exam.enabled || design.exam.extra_rows.length >= 8}
                onClick={() =>
                  setExam({
                    extra_rows: [
                      ...design.exam.extra_rows,
                      {
                        id: `extra_${Date.now()}_${Math.random().toString(16).slice(2)}`,
                        label: '',
                        value: '',
                        visible: true,
                      },
                    ],
                  })
                }
                sx={{ textTransform: 'none', mt: 0.75 }}
              >
                Add extra row
              </Button>
            </Box>
          </SectionCard>

          <SectionCard
            title="Sections"
            description="Order, names, instructions and marks shown in the paper body."
            icon={<ListTree size={18} />}
          >
            {design.sections.length === 0 && (
              <Typography sx={{ fontSize: '0.8rem', color: D.textSecondary }}>
                No sections yet. Add Section A and Section B to start.
              </Typography>
            )}
            {design.sections.map((section, index) => (
              <Box
                key={section.id}
                sx={{
                  border: `1px solid ${D.borderSoft}`,
                  borderRadius: '12px',
                  bgcolor: D.surfaceSunken,
                  p: 1.5,
                }}
              >
                <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mb: 1.25 }}>
                  <Chip size="small" label={`Section ${index + 1}`} variant="outlined" />
                  <Box sx={{ flex: 1 }} />
                  <Tooltip title="Move up">
                    <span>
                      <IconButton
                        size="small"
                        aria-label={`Move ${section.title} up`}
                        disabled={readOnly || index === 0}
                        onClick={() => moveSection(index, -1)}
                      >
                        <ArrowUp size={15} />
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title="Move down">
                    <span>
                      <IconButton
                        size="small"
                        aria-label={`Move ${section.title} down`}
                        disabled={readOnly || index === design.sections.length - 1}
                        onClick={() => moveSection(index, 1)}
                      >
                        <ArrowDown size={15} />
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title="Remove section">
                    <span>
                      <IconButton
                        size="small"
                        aria-label={`Remove ${section.title}`}
                        disabled={readOnly}
                        onClick={() => removeSection(section.id)}
                        sx={{ '&:hover': { color: D.danger, bgcolor: D.dangerSoft } }}
                      >
                        <Trash2 size={15} />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Stack>
                <Stack spacing={1.25}>
                  <TextField
                    size="small"
                    label="Section name"
                    value={section.title}
                    disabled={readOnly}
                    onChange={(event) => updateSection(section.id, { title: event.target.value })}
                    fullWidth
                  />
                  <TextField
                    size="small"
                    label="Instructions"
                    value={section.instructions}
                    disabled={readOnly}
                    onChange={(event) =>
                      updateSection(section.id, { instructions: event.target.value })
                    }
                    multiline
                    minRows={2}
                    maxRows={4}
                    fullWidth
                  />
                  <TwoUp>
                    <NumberField
                      label="Questions"
                      value={section.questions}
                      min={0}
                      max={40}
                      step={1}
                      width="100%"
                      disabled={readOnly}
                      onChange={(questions) => updateSection(section.id, { questions })}
                    />
                    <NumberField
                      label="Marks each"
                      value={section.marks_per_question}
                      min={0}
                      max={100}
                      step={0.5}
                      width="100%"
                      disabled={readOnly}
                      onChange={(marks_per_question) =>
                        updateSection(section.id, { marks_per_question })
                      }
                    />
                  </TwoUp>
                  <SwitchRow
                    label="Show marks column"
                    checked={section.marks_display}
                    onChange={(marks_display) => updateSection(section.id, { marks_display })}
                    disabled={readOnly}
                  />
                </Stack>
              </Box>
            ))}
            <Button
              size="small"
              variant="outlined"
              startIcon={<Plus size={15} />}
              disabled={readOnly || design.sections.length >= MAX_SECTIONS}
              onClick={addSection}
              sx={{ alignSelf: 'flex-start' }}
            >
              Add section
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<SlidersHorizontal size={15} />}
              onClick={() => onOpenCustomize('sections')}
              sx={{ alignSelf: 'flex-start' }}
            >
              Adjust section text style
            </Button>
          </SectionCard>
        </Stack>
      </Box>
    </Box>
  )
}
