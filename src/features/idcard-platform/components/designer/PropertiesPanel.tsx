import {
  Box, Button, Chip, Divider, FormControlLabel, IconButton, MenuItem, Stack,
  Switch, Tab, Tabs, TextField, Typography,
} from '@mui/material'
import {
  ArrowDown, ArrowUp, Copy, Eye, EyeOff, Layers, Lock, Settings, Trash2, Unlock, Upload,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type {
  CardDesign, DesignElement, DesignSide, DesignFieldKey,
} from '../../../id-cards/design/types'
import { DESIGN_FIELD_KEYS, DESIGN_FIELD_LABELS } from '../../../id-cards/design/types'
import type { BlueprintFormValues } from '../../types'
import type { DesignValidationResult } from '../../utils/designValidation'
import { elementLabel } from '../../utils/designValidation'
import { stackOrder } from '../../utils/designEditor'

interface Props {
  form: BlueprintFormValues
  selected: DesignElement | null
  activeSide: DesignSide
  layers: DesignElement[]
  validation: DesignValidationResult
  onMetaChange: (patch: Partial<BlueprintFormValues>) => void
  onDesignMetaChange: (patch: Partial<CardDesign['meta']>) => void
  onPaletteChange: (patch: Partial<CardDesign['palette']>) => void
  onTypographyChange: (patch: Partial<CardDesign['typography']>) => void
  onUpdateElement: (patch: Partial<DesignElement>) => void
  onDeleteElement: () => void
  onDuplicateElement: () => void
  onToggleVisible: (id: string) => void
  onToggleLocked: (id: string) => void
  onReorderLayer: (id: string, direction: 'up' | 'down') => void
  onSelectLayer: (id: string) => void
}

function NumberField({
  label, value, onChange, min, max, step = 1,
}: {
  label: string
  value: number | undefined
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
}) {
  return (
    <TextField
      size="small"
      label={label}
      type="number"
      value={value ?? 0}
      onChange={(event) => onChange(Number(event.target.value))}
      inputProps={{ min, max, step }}
      sx={{ '& input': { py: 0.75, fontSize: '0.78rem' } }}
    />
  )
}

/**
 * Colour field with a local preview. The native picker fires `input` on every
 * mouse-move; committing each one re-rendered the whole designer (both
 * canvases) and lagged. Local state keeps the swatch smooth, and the value is
 * committed to the design only when the picker closes (`change`) or blurs.
 */
function ColorField({ label, value, onChange }: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const [local, setLocal] = useState(value)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setLocal(value)
  }, [value])

  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    const commit = () => onChange(el.value)
    el.addEventListener('change', commit)
    return () => el.removeEventListener('change', commit)
  }, [onChange])

  return (
    <TextField
      key={label}
      size="small"
      label={label}
      type="color"
      value={local}
      inputRef={inputRef}
      onInput={(event) => setLocal((event.target as HTMLInputElement).value)}
      onBlur={() => {
        if (inputRef.current) onChange(inputRef.current.value)
      }}
      sx={{ '& input': { p: 0.4, height: 34 } }}
    />
  )
}

export default function PropertiesPanel({
  form, selected, activeSide, layers, validation,
  onMetaChange, onDesignMetaChange, onPaletteChange, onTypographyChange,
  onUpdateElement, onDeleteElement, onDuplicateElement,
  onToggleVisible, onToggleLocked, onReorderLayer, onSelectLayer,
}: Props) {
  const [tab, setTab] = useState(0)
  const design = form.design

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="fullWidth" sx={{ minHeight: 40 }}>
        <Tab icon={<Settings size={14} />} iconPosition="start" label="Properties" sx={{ minHeight: 40, textTransform: 'none', fontWeight: 700 }} />
        <Tab icon={<Layers size={14} />} iconPosition="start" label="Layers" sx={{ minHeight: 40, textTransform: 'none', fontWeight: 700 }} />
      </Tabs>
      <Divider />

      <Box sx={{ flex: 1, overflowY: 'auto', p: 1.75 }}>
        {tab === 1 ? (
          <Stack spacing={1}>
            <Typography variant="caption" color="text.secondary">
              {activeSide === 'front' ? 'Front' : 'Back'} layers · top of the list is in front
            </Typography>
            {stackOrder(layers).reverse().map((element) => (
              <Box
                key={element.id}
                sx={{
                  display: 'flex', alignItems: 'center', gap: 0.5, p: 0.75,
                  border: '1px solid', borderColor: selected?.id === element.id ? 'primary.main' : 'divider',
                  borderRadius: 1.5, bgcolor: selected?.id === element.id ? 'action.selected' : 'transparent',
                }}
              >
                <Box sx={{ flex: 1, minWidth: 0, cursor: 'pointer' }} onClick={() => onSelectLayer(element.id)}>
                  <Typography variant="caption" noWrap sx={{ fontWeight: 600, display: 'block' }}>
                    {elementLabel(element)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.66rem' }}>
                    {element.type} · z {element.z ?? 0}
                  </Typography>
                </Box>
                <IconButton size="small" onClick={() => onReorderLayer(element.id, 'up')} title="Bring forward">
                  <ArrowUp size={13} />
                </IconButton>
                <IconButton size="small" onClick={() => onReorderLayer(element.id, 'down')} title="Send backward">
                  <ArrowDown size={13} />
                </IconButton>
                <IconButton size="small" onClick={() => onToggleVisible(element.id)} title="Toggle visibility">
                  {element.visible === false ? <EyeOff size={13} /> : <Eye size={13} />}
                </IconButton>
                <IconButton size="small" onClick={() => onToggleLocked(element.id)} title="Toggle lock">
                  {element.locked ? <Lock size={13} /> : <Unlock size={13} />}
                </IconButton>
              </Box>
            ))}
            {layers.length === 0 && (
              <Typography variant="caption" color="text.secondary">No elements on this side yet.</Typography>
            )}
          </Stack>
        ) : selected && design ? (
          <Stack spacing={2}>
            <Box>
              <Typography variant="caption" color="text.secondary">Selected</Typography>
              <Typography sx={{ fontWeight: 700 }}>{elementLabel(selected)}</Typography>
              <Chip size="small" label={selected.type} sx={{ mt: 0.5 }} />
            </Box>

            <Divider />
            <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Position & size
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
              <NumberField label="X" value={selected.x} onChange={(value) => onUpdateElement({ x: value })} />
              <NumberField label="Y" value={selected.y} onChange={(value) => onUpdateElement({ y: value })} />
              <NumberField label="Width" value={selected.w} min={8} onChange={(value) => onUpdateElement({ w: value })} />
              <NumberField label="Height" value={selected.h} min={8} onChange={(value) => onUpdateElement({ h: value })} />
              <NumberField label="Rotation" value={selected.rotation} onChange={(value) => onUpdateElement({ rotation: value })} />
              <NumberField label="Z-index" value={selected.z} onChange={(value) => onUpdateElement({ z: value })} />
            </Box>

            {(selected.type === 'text' || selected.type === 'field') && (
              <>
                <Divider />
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Content
                </Typography>
                {selected.type === 'field' && (
                  <>
                    <TextField
                      select
                      size="small"
                      label="Bound field"
                      value={selected.field ?? 'name'}
                      onChange={(event) => onUpdateElement({ field: event.target.value as DesignFieldKey })}
                    >
                      {DESIGN_FIELD_KEYS.map((field) => (
                        <MenuItem key={field} value={field}>{DESIGN_FIELD_LABELS[field]}</MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      size="small"
                      label="Label (optional)"
                      value={selected.label ?? ''}
                      onChange={(event) => onUpdateElement({ label: event.target.value })}
                    />
                    <NumberField label="Label width" value={selected.labelWidth} onChange={(value) => onUpdateElement({ labelWidth: value })} />
                    <FormControlLabel
                      control={<Switch size="small" checked={selected.dynamic !== false} onChange={(event) => onUpdateElement({ dynamic: event.target.checked })} />}
                      label={<Typography variant="caption">Use live data</Typography>}
                    />
                    {selected.dynamic === false && (
                      <TextField
                        size="small"
                        label="Static text"
                        multiline
                        minRows={2}
                        value={selected.text ?? ''}
                        onChange={(event) => onUpdateElement({ text: event.target.value })}
                        helperText="Shown instead of the bound field."
                      />
                    )}
                  </>
                )}
                {selected.type === 'text' && (
                  <TextField
                    size="small"
                    label="Text"
                    multiline
                    minRows={2}
                    value={selected.text ?? ''}
                    onChange={(event) => onUpdateElement({ text: event.target.value })}
                  />
                )}
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                  <NumberField label="Font size" value={selected.fontSize} min={4} onChange={(value) => onUpdateElement({ fontSize: value })} />
                  <NumberField label="Weight" value={selected.fontWeight} min={100} max={900} step={100} onChange={(value) => onUpdateElement({ fontWeight: value })} />
                  <TextField
                    select size="small" label="Align" value={selected.align ?? 'left'}
                    onChange={(event) => onUpdateElement({ align: event.target.value as DesignElement['align'] })}
                  >
                    <MenuItem value="left">Left</MenuItem>
                    <MenuItem value="center">Center</MenuItem>
                    <MenuItem value="right">Right</MenuItem>
                  </TextField>
                  <TextField
                    select size="small" label="Vertical" value={selected.verticalAlign ?? 'top'}
                    onChange={(event) => onUpdateElement({ verticalAlign: event.target.value as DesignElement['verticalAlign'] })}
                  >
                    <MenuItem value="top">Top</MenuItem>
                    <MenuItem value="middle">Middle</MenuItem>
                    <MenuItem value="bottom">Bottom</MenuItem>
                  </TextField>
                  <ColorField label="Colour" value={selected.color ?? design.palette.ink} onChange={(value) => onUpdateElement({ color: value })} />
                  {selected.type === 'field' && <ColorField label="Label colour" value={selected.labelColor ?? design.palette.muted} onChange={(value) => onUpdateElement({ labelColor: value })} />}
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                  <TextField
                    select size="small" label="Font" value={selected.fontFamily ?? design.typography.font_family}
                    onChange={(event) => onUpdateElement({ fontFamily: event.target.value })}
                  >
                    <MenuItem value="Poppins">Poppins</MenuItem>
                    <MenuItem value="Inter">Inter</MenuItem>
                    <MenuItem value="Roboto">Roboto</MenuItem>
                    <MenuItem value="Caveat">Caveat (handwriting)</MenuItem>
                    <MenuItem value="system-ui">System UI</MenuItem>
                  </TextField>
                  <NumberField label="Rotation (°)" value={selected.rotation} min={-45} max={45} onChange={(value) => onUpdateElement({ rotation: value })} />
                </Box>
                <FormControlLabel
                  control={<Switch size="small" checked={Boolean(selected.wrap)} onChange={(event) => onUpdateElement({ wrap: event.target.checked })} />}
                  label={<Typography variant="caption">Allow wrapping</Typography>}
                />
                <FormControlLabel
                  control={<Switch size="small" checked={Boolean(selected.autoFit)} onChange={(event) => onUpdateElement({ autoFit: event.target.checked })} />}
                  label={<Typography variant="caption">Auto-fit long text</Typography>}
                />
              </>
            )}

            {(selected.type === 'shape') && (
              <>
                <Divider />
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Shape
                </Typography>
                <TextField
                  select size="small" label="Shape" value={selected.shape ?? 'roundedRect'}
                  onChange={(event) => onUpdateElement({ shape: event.target.value as DesignElement['shape'] })}
                >
                  <MenuItem value="rect">Rectangle</MenuItem>
                  <MenuItem value="roundedRect">Rounded rectangle</MenuItem>
                  <MenuItem value="ellipse">Ellipse</MenuItem>
                </TextField>
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                  <ColorField label="Fill" value={selected.fill ?? design.palette.panel} onChange={(value) => onUpdateElement({ fill: value })} />
                  <ColorField label="Stroke" value={selected.stroke ?? design.palette.accent} onChange={(value) => onUpdateElement({ stroke: value })} />
                  <NumberField label="Stroke width" value={selected.strokeWidth} min={0} onChange={(value) => onUpdateElement({ strokeWidth: value })} />
                  <NumberField label="Radius" value={selected.radius} min={0} onChange={(value) => onUpdateElement({ radius: value })} />
                </Box>
              </>
            )}

            {(selected.type === 'photo' || selected.type === 'image' || selected.type === 'qr' || selected.type === 'logo') && (
              <>
                <Divider />
                <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  {selected.type === 'logo' ? 'Logo' : 'Image'}
                </Typography>
                {(selected.type === 'image' || selected.type === 'logo') && (
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Button
                      component="label"
                      size="small"
                      variant="outlined"
                      startIcon={<Upload size={13} />}
                      sx={{ textTransform: 'none' }}
                    >
                      {selected.asset ? 'Replace image' : 'Upload image'}
                      <input
                        type="file"
                        hidden
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(event) => {
                          const file = event.target.files?.[0]
                          event.target.value = ''
                          if (!file) return
                          const reader = new FileReader()
                          reader.onload = () => onUpdateElement({ asset: String(reader.result ?? '') })
                          reader.readAsDataURL(file)
                        }}
                      />
                    </Button>
                    {selected.type === 'logo' && (
                      <Button
                        size="small"
                        onClick={() => onUpdateElement({ asset: undefined })}
                        disabled={!selected.asset}
                        sx={{ textTransform: 'none' }}
                      >
                        Use institution logo
                      </Button>
                    )}
                  </Stack>
                )}
                {selected.type === 'logo' && !selected.asset && (
                  <Typography variant="caption" color="text.secondary">
                    Falls back to the institution&apos;s uploaded logo.
                  </Typography>
                )}
                <TextField
                  select size="small" label="Fit" value={selected.fit ?? 'cover'}
                  onChange={(event) => onUpdateElement({ fit: event.target.value as DesignElement['fit'] })}
                >
                  <MenuItem value="cover">Cover</MenuItem>
                  <MenuItem value="contain">Contain</MenuItem>
                  <MenuItem value="fill">Stretch</MenuItem>
                </TextField>
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                  <NumberField label="Radius" value={selected.radius} min={0} onChange={(value) => onUpdateElement({ radius: value })} />
                  <NumberField label="Border" value={selected.borderWidth} min={0} onChange={(value) => onUpdateElement({ borderWidth: value })} />
                  <ColorField label="Border colour" value={selected.borderColor ?? '#ffffff'} onChange={(value) => onUpdateElement({ borderColor: value })} />
                </Box>
              </>
            )}

            <Divider />
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              <Button size="small" startIcon={<Copy size={13} />} onClick={onDuplicateElement} sx={{ textTransform: 'none' }}>Duplicate</Button>
              <Button size="small" color="error" startIcon={<Trash2 size={13} />} onClick={onDeleteElement} sx={{ textTransform: 'none' }}>Delete</Button>
            </Box>
          </Stack>
        ) : design ? (
          <Stack spacing={2}>
            <Box>
              <Typography sx={{ fontWeight: 700 }}>Template settings</Typography>
              <Typography variant="caption" color="text.secondary">
                Select an element on the canvas to edit its properties.
              </Typography>
            </Box>
            <Divider />
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
              <TextField
                size="small" select label="Orientation" value={form.orientation}
                onChange={(event) => onMetaChange({ orientation: event.target.value as 'PORTRAIT' | 'LANDSCAPE' })}
              >
                <MenuItem value="PORTRAIT">Portrait</MenuItem>
                <MenuItem value="LANDSCAPE">Landscape</MenuItem>
              </TextField>
              <TextField
                size="small" select label="Card style" value={design.meta.card_style}
                onChange={(event) => onDesignMetaChange({ card_style: event.target.value as 'FRONT' | 'BOTH_SIDES' })}
              >
                <MenuItem value="BOTH_SIDES">Both sides</MenuItem>
                <MenuItem value="FRONT">Front only</MenuItem>
              </TextField>
              <TextField
                size="small" select label="Card size" value={design.meta.card_size}
                onChange={(event) => onDesignMetaChange({ card_size: event.target.value })}
              >
                <MenuItem value="CR80">CR80 (85.6 × 54 mm)</MenuItem>
                <MenuItem value="CR79">CR79</MenuItem>
                <MenuItem value="CUSTOM">Custom</MenuItem>
              </TextField>
              <TextField
                size="small" select label="Category" value={design.meta.category}
                onChange={(event) => onDesignMetaChange({ category: event.target.value as 'SCHOOL' | 'COLLEGE' | 'BOTH' })}
              >
                <MenuItem value="SCHOOL">School</MenuItem>
                <MenuItem value="COLLEGE">College</MenuItem>
                <MenuItem value="BOTH">Both</MenuItem>
              </TextField>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
              <ColorField label="Ink" value={design.palette.ink} onChange={(value) => onPaletteChange({ ink: value })} />
              <ColorField label="Panel" value={design.palette.panel} onChange={(value) => onPaletteChange({ panel: value })} />
            </Box>
            <Typography variant="caption" color="text.secondary">
              Ink = default text colour · Panel = card background when no image is used.
            </Typography>
            <Divider />
            <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
              Typography
            </Typography>
            <TextField
              size="small" select label="Font family" value={design.typography.font_family}
              onChange={(event) => onTypographyChange({ font_family: event.target.value })}
            >
              <MenuItem value="Poppins">Poppins</MenuItem>
              <MenuItem value="Inter">Inter</MenuItem>
              <MenuItem value="Roboto">Roboto</MenuItem>
              <MenuItem value="Caveat">Caveat (handwriting)</MenuItem>
              <MenuItem value="system-ui">System UI</MenuItem>
            </TextField>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
              <NumberField label="Base size" value={design.typography.base_size} min={6} onChange={(value) => onTypographyChange({ base_size: value })} />
              <NumberField label="Safe margin (mm)" value={design.meta.safe_margin_mm} min={0} max={12} onChange={(value) => onDesignMetaChange({ safe_margin_mm: value })} />
            </Box>
            <Divider />
            <Box
              sx={{
                p: 1.25, borderRadius: 2, border: '1px solid',
                borderColor: validation.ready ? 'success.main' : 'error.main',
                bgcolor: validation.ready ? 'rgba(46,125,50,0.12)' : 'rgba(211,47,47,0.12)',
              }}
            >
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>
                {validation.ready ? 'Template ready' : `${validation.errors.length} issue(s)`}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {validation.ready
                  ? validation.warnings.length ? `${validation.warnings.length} warning(s)` : 'No issues found'
                  : validation.errors[0]}
              </Typography>
            </Box>
          </Stack>
        ) : null}
      </Box>
    </Box>
  )
}
