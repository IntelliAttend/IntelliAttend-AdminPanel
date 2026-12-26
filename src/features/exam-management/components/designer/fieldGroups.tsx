/**
 * Shared field groups used by both designer workspaces.
 *
 * These used to live inside `DesignerControlPanel`; they are extracted so the
 * Content and Customize panels render the same typography, logo and accordion
 * controls without duplicating form logic.
 */
import type { ReactNode } from 'react'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Chip,
  Divider,
  Stack,
  Typography,
} from '@mui/material'
import { ChevronDown } from 'lucide-react'
import LogoAssetControl from './LogoAssetControl'
import {
  BorderControls,
  ColorField,
  FieldRow,
  FontFamilyField,
  FontWeightField,
  HorizontalAlignField,
  NumberField,
  SelectField,
  SliderField,
  SwitchRow,
  TextAlignField,
  VerticalAlignField,
} from './controls'
import {
  type LogoBlock,
  type LogoFit,
  type TextBlock,
} from '../../design/designSchema'
import { D } from './designerTheme'
import type { ExamTemplateAsset, TemplateAssetKind } from '../../types'

export function TwoUp({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.25 }}>{children}</Box>
  )
}

export function InfoRow({
  label,
  value,
  hint,
}: {
  label: string
  value: ReactNode
  hint?: string
}) {
  return (
    <Box>
      <Typography
        sx={{
          fontSize: '0.61rem',
          fontWeight: 700,
          letterSpacing: '0.07em',
          textTransform: 'uppercase',
          color: D.textMuted,
          lineHeight: 1.4,
        }}
      >
        {label}
      </Typography>
      <Box
        sx={{
          mt: 0.4,
          minWidth: 0,
          overflowWrap: 'anywhere',
          wordBreak: 'break-word',
          fontSize: '0.8rem',
          color: D.text,
        }}
      >
        {value}
      </Box>
      {hint && (
        <Typography sx={{ display: 'block', mt: 0.3, fontSize: '0.7rem', color: D.textMuted }}>
          {hint}
        </Typography>
      )}
    </Box>
  )
}

export function ElementAccordion({
  title,
  subtitle,
  selected,
  expanded,
  onToggle,
  children,
}: {
  title: string
  subtitle?: string
  selected?: boolean
  expanded: boolean
  onToggle: (expanded: boolean) => void
  children: ReactNode
}) {
  return (
    <Accordion
      disableGutters
      elevation={0}
      expanded={expanded}
      onChange={(_event, next) => onToggle(next)}
      sx={{
        border: `1px solid ${D.borderSoft}`,
        borderRadius: '12px',
        bgcolor: selected ? D.accentSoft : D.surfaceSunken,
        boxShadow: 'none',
        transition: 'border-color 140ms ease, background-color 140ms ease',
        '&:before': { display: 'none' },
        '&.Mui-expanded': { margin: 0 },
        '&:hover': { borderColor: selected ? D.accentBorder : D.border },
      }}
    >
      <AccordionSummary
        expandIcon={<ChevronDown size={17} />}
        sx={{
          px: 1.75,
          minHeight: 48,
          '& .MuiAccordionSummary-content': { my: 1.1, alignItems: 'center', gap: 1 },
          '& .MuiAccordionSummary-expandIconWrapper': { color: D.textMuted },
        }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography
            sx={{
              fontWeight: 600,
              fontSize: '0.85rem',
              letterSpacing: '-0.005em',
              color: D.text,
            }}
          >
            {title}
          </Typography>
          {subtitle && (
            <Typography
              sx={{
                display: 'block',
                fontSize: '0.7rem',
                color: D.textMuted,
                mt: 0.1,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {subtitle}
            </Typography>
          )}
        </Box>
        {selected && (
          <Chip
            size="small"
            label="Selected"
            variant="outlined"
            sx={{ height: 20, fontSize: '0.63rem', borderColor: D.accentBorder, color: D.accent }}
          />
        )}
      </AccordionSummary>
      <AccordionDetails sx={{ px: 1.75, pt: 0.25, pb: 1.75 }}>
        <Stack spacing={1.5}>{children}</Stack>
      </AccordionDetails>
    </Accordion>
  )
}

export function TextBlockControls({
  block,
  onChange,
  disabled,
}: {
  block: TextBlock
  onChange: (patch: Partial<TextBlock>) => void
  disabled?: boolean
}) {
  return (
    <>
      <FontFamilyField
        value={block.font_family}
        onChange={(font_family) => onChange({ font_family })}
        disabled={disabled}
      />
      <TwoUp>
        <NumberField
          label="Font size"
          value={block.font_size}
          min={6}
          max={32}
          step={0.5}
          unit=" pt"
          width="100%"
          disabled={disabled}
          onChange={(font_size) => onChange({ font_size })}
        />
        <FontWeightField
          value={block.font_weight}
          onChange={(font_weight) => onChange({ font_weight })}
          disabled={disabled}
        />
      </TwoUp>
      <FieldRow label="Text alignment">
        <TextAlignField
          value={block.text_align}
          onChange={(text_align) => onChange({ text_align })}
          disabled={disabled}
        />
      </FieldRow>
      <SliderField
        label="Line spacing"
        value={block.line_height}
        min={0.9}
        max={2.5}
        step={0.05}
        disabled={disabled}
        format={(value) => value.toFixed(2)}
        onChange={(line_height) => onChange({ line_height })}
      />
      <SliderField
        label="Letter spacing"
        value={block.letter_spacing}
        min={-1}
        max={4}
        step={0.1}
        unit=" pt"
        disabled={disabled}
        onChange={(letter_spacing) => onChange({ letter_spacing })}
      />
      <ColorField
        label="Text colour"
        value={block.color}
        onChange={(color) => onChange({ color })}
        disabled={disabled}
      />
      <TwoUp>
        <NumberField
          label="Margin top"
          value={block.margin_top}
          min={0}
          max={12}
          step={0.5}
          unit=" mm"
          width="100%"
          disabled={disabled}
          onChange={(margin_top) => onChange({ margin_top })}
        />
        <NumberField
          label="Margin bottom"
          value={block.margin_bottom}
          min={0}
          max={12}
          step={0.5}
          unit=" mm"
          width="100%"
          disabled={disabled}
          onChange={(margin_bottom) => onChange({ margin_bottom })}
        />
      </TwoUp>
    </>
  )
}

export function LogoControls({
  logo,
  onChange,
  disabled,
  templateId,
  assetKind,
  assets,
  fallbackUrl,
  fallbackLabel,
  onNotify,
  locked = false,
}: {
  logo: LogoBlock
  onChange: (patch: Partial<LogoBlock>) => void
  disabled?: boolean
  templateId: string
  assetKind: TemplateAssetKind
  assets: ExamTemplateAsset[]
  fallbackUrl: string
  fallbackLabel: string
  onNotify: (message: string, severity: 'success' | 'error') => void
  /** Fixed brand logo: hide upload/replace/remove and all styling but size. */
  locked?: boolean
}) {
  return (
    <>
      {!locked && (
        <SwitchRow
          label="Show this logo"
          checked={logo.enabled}
          onChange={(enabled) => onChange({ enabled })}
          disabled={disabled}
        />
      )}
      <LogoAssetControl
        templateId={templateId}
        assetKind={assetKind}
        logo={logo}
        assets={assets}
        fallbackUrl={fallbackUrl}
        fallbackLabel={fallbackLabel}
        onChange={onChange}
        onNotify={onNotify}
        disabled={disabled}
        locked={locked}
      />
      <TwoUp>
        <NumberField
          label="Width"
          value={logo.width}
          min={5}
          max={60}
          step={0.5}
          unit=" mm"
          width="100%"
          disabled={disabled}
          onChange={(width) => onChange({ width })}
        />
        <NumberField
          label="Height"
          value={logo.height}
          min={5}
          max={60}
          step={0.5}
          unit=" mm"
          width="100%"
          disabled={disabled}
          onChange={(height) => onChange({ height })}
        />
      </TwoUp>
      {!locked && (
        <>
          <FieldRow label="Horizontal alignment">
            <HorizontalAlignField
              value={logo.align}
              onChange={(align) => onChange({ align })}
              disabled={disabled}
            />
          </FieldRow>
          <FieldRow label="Vertical alignment">
            <VerticalAlignField
              value={logo.valign}
              onChange={(valign) => onChange({ valign })}
              disabled={disabled}
            />
          </FieldRow>
          <SelectField
            label="Image fit"
            value={logo.fit}
            options={[
              { value: 'contain', label: 'Contain (keep aspect)' },
              { value: 'cover', label: 'Cover (fill box)' },
            ]}
            onChange={(fit) => onChange({ fit: fit as LogoFit })}
            disabled={disabled}
          />
          <SliderField
            label="Corner radius"
            value={logo.radius}
            min={0}
            max={12}
            step={0.5}
            unit=" mm"
            disabled={disabled}
            onChange={(radius) => onChange({ radius })}
          />
          <Divider />
          <Typography
            sx={{
              fontSize: '0.61rem',
              fontWeight: 700,
              letterSpacing: '0.07em',
              textTransform: 'uppercase',
              color: D.textMuted,
            }}
          >
            Logo border
          </Typography>
          <BorderControls
            value={logo.border}
            onChange={(border) => onChange({ border })}
            disabled={disabled}
          />
        </>
      )}
    </>
  )
}
