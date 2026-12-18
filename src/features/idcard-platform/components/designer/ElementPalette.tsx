import { useRef, useState, type ChangeEvent } from 'react'
import {
  Box, Button, ButtonBase, Chip, Divider, Stack, Tab, Tabs, Tooltip, Typography,
} from '@mui/material'
import {
  Barcode, Image as ImageIcon, Layers, Minus, PenTool, QrCode, Quote, Radio,
  Shield, Square, Type, Upload, Wand2,
} from 'lucide-react'
import type {
  CardDesign, DesignElementType, DesignFieldKey, DesignSide,
} from '../../../id-cards/design/types'
import { DESIGN_FIELD_KEYS, DESIGN_FIELD_LABELS } from '../../../id-cards/design/types'

export interface DesignerAsset {
  id: string
  label: string
  src: string
}

interface Props {
  design: CardDesign
  activeSide: DesignSide
  assets: DesignerAsset[]
  onAddElement: (type: DesignElementType) => void
  onAddField: (field: DesignFieldKey) => void
  onAddQuote: () => void
  onAddComponent: (kind: 'header' | 'accent' | 'wave') => void
  onSetBackground: (src: string) => void
  onAddImage: (src: string) => void
  onUpload: (file: File) => void
}

interface PaletteItem {
  type: DesignElementType
  label: string
  icon: typeof Type
  disabled?: boolean
  kind?: 'quote'
}

const ITEMS: PaletteItem[] = [
  { type: 'text', label: 'Text', icon: Type },
  { type: 'text', label: 'Quote', icon: Quote, kind: 'quote' },
  { type: 'image', label: 'Image', icon: ImageIcon },
  { type: 'qr', label: 'QR Code', icon: QrCode },
  { type: 'text', label: 'Barcode', icon: Barcode, disabled: true },
  { type: 'shape', label: 'Shape', icon: Square },
  { type: 'shape', label: 'Line', icon: Minus },
  { type: 'logo', label: 'Logo', icon: Shield },
  { type: 'text', label: 'Signature', icon: PenTool, disabled: true },
  { type: 'text', label: 'RFID', icon: Radio, disabled: true },
]

export default function ElementPalette({
  design, activeSide, assets, onAddElement, onAddField, onAddQuote, onAddComponent,
  onSetBackground, onAddImage, onUpload,
}: Props) {
  const [tab, setTab] = useState(0)
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [fieldQuery, setFieldQuery] = useState('')

  const fields = DESIGN_FIELD_KEYS.filter((field) =>
    DESIGN_FIELD_LABELS[field].toLowerCase().includes(fieldQuery.toLowerCase()))

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="fullWidth" sx={{ minHeight: 40 }}>
        <Tab label="Elements" sx={{ minHeight: 40, textTransform: 'none', fontWeight: 700 }} />
        <Tab label="Assets" sx={{ minHeight: 40, textTransform: 'none', fontWeight: 700 }} />
      </Tabs>
      <Divider />

      <Box sx={{ flex: 1, overflowY: 'auto', p: 1.5 }}>
        {tab === 0 ? (
          <Stack spacing={2}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
              {ITEMS.map((item) => {
                const Icon = item.icon
                return (
                  <Tooltip key={item.label} title={item.disabled ? 'Coming in the next slice' : `Add ${item.label.toLowerCase()}`}>
                    <span>
                      <ButtonBase
                        disabled={item.disabled}
                        onClick={() => (item.kind === 'quote' ? onAddQuote() : onAddElement(item.type))}
                        sx={{
                          width: '100%',
                          flexDirection: 'column',
                          gap: 0.5,
                          py: 1.25,
                          border: '1px solid',
                          borderColor: 'divider',
                          borderRadius: 2,
                          opacity: item.disabled ? 0.45 : 1,
                          '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
                        }}
                      >
                        <Icon size={20} />
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>{item.label}</Typography>
                      </ButtonBase>
                    </span>
                  </Tooltip>
                )
              })}
            </Box>

            <Divider />
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Dynamic fields
              </Typography>
              <Box
                component="input"
                placeholder="Filter fields…"
                value={fieldQuery}
                onChange={(event: ChangeEvent<HTMLInputElement>) => setFieldQuery(event.target.value)}
                sx={{
                  mt: 1, mb: 1, width: '100%', px: 1.25, py: 0.75, fontSize: '0.78rem',
                  border: '1px solid', borderColor: 'divider', borderRadius: 1.5, outline: 'none',
                }}
              />
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                {fields.map((field) => (
                  <Chip
                    key={field}
                    size="small"
                    label={DESIGN_FIELD_LABELS[field]}
                    onClick={() => onAddField(field)}
                    sx={{ fontSize: '0.7rem' }}
                  />
                ))}
              </Box>
            </Box>

            <Divider />
            <Box>
              <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Reusable components
              </Typography>
              <Stack spacing={1} sx={{ mt: 1 }}>
                <Button size="small" variant="outlined" startIcon={<Layers size={14} />} onClick={() => onAddComponent('header')} sx={{ justifyContent: 'flex-start', textTransform: 'none' }}>
                  Brand header
                </Button>
                <Button size="small" variant="outlined" startIcon={<Square size={14} />} onClick={() => onAddComponent('accent')} sx={{ justifyContent: 'flex-start', textTransform: 'none' }}>
                  Accent shape
                </Button>
                <Button size="small" variant="outlined" startIcon={<Wand2 size={14} />} onClick={() => onAddComponent('wave')} sx={{ justifyContent: 'flex-start', textTransform: 'none' }}>
                  Blue wave
                </Button>
              </Stack>
            </Box>
          </Stack>
        ) : (
          <Stack spacing={1.5}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<Upload size={14} />}
              onClick={() => fileRef.current?.click()}
              sx={{ textTransform: 'none' }}
            >
              Upload image
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) onUpload(file)
                event.target.value = ''
              }}
            />
            <Typography variant="caption" color="text.secondary">
              Backgrounds and images are stored inside the design. Use “Set background” for a full-bleed artwork.
            </Typography>
            {assets.map((asset) => (
              <Box key={asset.id} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
                <Box
                  component="img"
                  src={asset.src}
                  alt={asset.label}
                  sx={{ width: '100%', height: 84, objectFit: 'cover', display: 'block', bgcolor: 'action.hover' }}
                />
                <Box sx={{ p: 1 }}>
                  <Typography variant="caption" sx={{ fontWeight: 600, display: 'block', mb: 0.75 }}>
                    {asset.label}
                  </Typography>
                  <Stack direction="row" spacing={0.75}>
                    <Button size="small" variant="contained" onClick={() => onSetBackground(asset.src)} sx={{ textTransform: 'none', fontSize: '0.7rem' }}>
                      Set background
                    </Button>
                    <Button size="small" variant="outlined" onClick={() => onAddImage(asset.src)} sx={{ textTransform: 'none', fontSize: '0.7rem' }}>
                      Add image
                    </Button>
                  </Stack>
                </Box>
              </Box>
            ))}
            <Typography variant="caption" color="text.secondary">
              Active side: {activeSide === 'front' ? 'Front' : 'Back'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Canvas {design.canvas.width} × {design.canvas.height} · {design.meta.card_size}
            </Typography>
          </Stack>
        )}
      </Box>
    </Box>
  )
}
