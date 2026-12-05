import { useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { Box, Typography } from '@mui/material'
import type {
  CardTemplateMock, InstitutionMock, LogicalCardMock, PersonMock,
} from '../../../id-cards/types'
import type { CardDesign, DesignElement, DesignSide } from '../../../id-cards/design/types'
import { CardElementView } from '../../../id-cards/components/CardDesignRenderer'
import { moveElement, resizeElement } from '../../utils/designEditor'

interface Props {
  side: DesignSide
  design: CardDesign
  selectedId: string | null
  onSelect: (side: DesignSide, id: string | null) => void
  onBeginChange: (design: CardDesign) => void
  onPreview: (design: CardDesign) => void
  grid: number
  snap: boolean
  showSafe: boolean
  person: PersonMock
  card: LogicalCardMock
  institution: InstitutionMock
  template: CardTemplateMock
  qrValue?: string
}

type DragState = {
  mode: 'move' | 'resize'
  id: string
  startX: number
  startY: number
  x: number
  y: number
  w: number
  h: number
}

export default function DesignerCanvas({
  side, design, selectedId, onSelect, onBeginChange, onPreview,
  grid, snap, showSafe, person, card, institution, qrValue,
}: Props) {
  const canvasRef = useRef<HTMLDivElement | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const doc = design.sides[side]
  const elements = [...doc.elements].sort((a, b) => (a.z ?? 0) - (b.z ?? 0))
  const safeX = (design.meta.safe_margin_mm * 10 / design.canvas.width) * 100
  const safeY = (design.meta.safe_margin_mm * 10 / design.canvas.height) * 100

  const scale = () => {
    const rect = canvasRef.current?.getBoundingClientRect()
    return rect && rect.width ? rect.width / design.canvas.width : 1
  }

  const beginDrag = (event: ReactPointerEvent, element: DesignElement, mode: 'move' | 'resize') => {
    event.stopPropagation()
    onSelect(side, element.id)
    if (element.locked) return
    onBeginChange(design)
    try {
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture is best-effort; dragging still works inside the card.
    }
    dragRef.current = {
      mode,
      id: element.id,
      startX: event.clientX,
      startY: event.clientY,
      x: element.x,
      y: element.y,
      w: element.w,
      h: element.h,
    }
  }

  const handleMove = (event: ReactPointerEvent) => {
    const drag = dragRef.current
    if (!drag) return
    const current = design.sides[side].elements.find((element) => element.id === drag.id)
    if (!current) return
    const scaleValue = scale()
    const dx = (event.clientX - drag.startX) / scaleValue
    const dy = (event.clientY - drag.startY) / scaleValue
    const start: DesignElement = {
      ...current,
      x: drag.x,
      y: drag.y,
      w: drag.w,
      h: drag.h,
    }
    const nextElement = drag.mode === 'move'
      ? moveElement(start, dx, dy, design, grid, snap)
      : resizeElement(start, dx, dy, design, grid, snap)
    onPreview({
      ...design,
      sides: {
        ...design.sides,
        [side]: {
          ...design.sides[side],
          elements: design.sides[side].elements.map((element) =>
            element.id === nextElement.id ? nextElement : element),
        },
      },
    })
  }

  const endDrag = (event: ReactPointerEvent) => {
    dragRef.current = null
    try {
      (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId)
    } catch {
      // Not captured.
    }
  }

  return (
    <Box sx={{ width: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}>
        <Typography variant="caption" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.6 }}>
          {side === 'front' ? 'Front' : 'Back'}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {elements.length} element{elements.length === 1 ? '' : 's'}
        </Typography>
      </Box>
      <Box
        ref={canvasRef}
        sx={{
          position: 'relative',
          width: '100%',
          aspectRatio: `${design.canvas.width} / ${design.canvas.height}`,
          containerType: 'inline-size',
          borderRadius: '14px',
          overflow: 'hidden',
          // Transparent so the artwork's own rounded corners show through
          // instead of a grey/white margin around the card.
          bgcolor: doc.background ? 'transparent' : (design.palette.panel || '#ffffff'),
          userSelect: 'none',
        }}
      >
        {doc.background && (
          <img
            src={doc.background}
            alt=""
            draggable={false}
            style={{
              position: 'absolute', inset: 0, width: '100%', height: '100%',
              objectFit: doc.backgroundFit ?? 'cover', pointerEvents: 'none',
            }}
          />
        )}

        {grid && (
          <Box
            sx={{
              position: 'absolute', inset: 0, zIndex: 4, pointerEvents: 'none',
              backgroundImage:
                'linear-gradient(to right, rgba(15,23,42,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.08) 1px, transparent 1px)',
              backgroundSize: `${(grid / design.canvas.width) * 100}% ${(grid / design.canvas.height) * 100}%`,
            }}
          />
        )}

        {showSafe && (
          <Box
            sx={{
              position: 'absolute',
              inset: `${safeY}% ${safeX}%`,
              border: '1px dashed rgba(37, 99, 235, 0.65)',
              borderRadius: '6px',
              zIndex: 5,
              pointerEvents: 'none',
            }}
          />
        )}

        <Box
          className="id-card-content"
          sx={{ position: 'absolute', inset: 0 }}
          onPointerDown={() => onSelect(side, null)}
        >
          {elements.filter((element) => element.visible !== false).map((element) => (
            <Box
              key={element.id}
              data-designer-element={element.id}
              onPointerDown={(event) => beginDrag(event, element, 'move')}
              onPointerMove={handleMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
              sx={{
                position: 'absolute',
                left: `${(element.x / design.canvas.width) * 100}%`,
                top: `${(element.y / design.canvas.height) * 100}%`,
                width: `${(element.w / design.canvas.width) * 100}%`,
                height: `${(element.h / design.canvas.height) * 100}%`,
                cursor: element.locked ? 'default' : 'move',
                outline: selectedId === element.id ? '2px solid #2563eb' : 'none',
                outlineOffset: '1px',
                zIndex: 10 + (element.z ?? 0),
                touchAction: 'none',
              }}
            >
              <CardElementView
                element={element}
                design={design}
                person={person}
                card={card}
                institution={institution}
                qrValue={qrValue}
                passive
                absolute={false}
              />
              {selectedId === element.id && !element.locked && (
                <Box
                  onPointerDown={(event) => beginDrag(event, element, 'resize')}
                  onPointerMove={handleMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  sx={{
                    position: 'absolute',
                    right: '-5px',
                    bottom: '-5px',
                    width: '10px',
                    height: '10px',
                    bgcolor: '#2563eb',
                    border: '2px solid #fff',
                    borderRadius: '2px',
                    cursor: 'nwse-resize',
                    zIndex: 40,
                    touchAction: 'none',
                  }}
                />
              )}
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  )
}
