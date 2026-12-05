import { useEffect, useState, type CSSProperties } from 'react'
import { Box } from '@mui/material'
import QRCode from 'qrcode'
import '../id-card.css'
import type {
  CardTemplateMock, InstitutionMock, LogicalCardMock, PersonMock,
} from '../types'
import type {
  CardDesign, DesignElement, DesignSide, DesignTextAlign, DesignVerticalAlign,
} from '../design/types'
import { resolveDesignField } from '../design/sampleData'

interface Props {
  side: DesignSide
  card: LogicalCardMock
  person: PersonMock
  template: CardTemplateMock
  institution: InstitutionMock
  design: CardDesign
  className?: string
  qrValue?: string
}

const pct = (value: number, total: number) => `${(value / total) * 100}%`
const cqw = (value: number, canvasWidth: number) => `${(value / canvasWidth) * 100}cqw`

const justifyFor = (align: DesignTextAlign | undefined) => {
  if (align === 'center') return 'center'
  if (align === 'right') return 'flex-end'
  return 'flex-start'
}

const verticalFor = (align: DesignVerticalAlign | undefined) => {
  if (align === 'middle') return 'center'
  if (align === 'bottom') return 'flex-end'
  return 'flex-start'
}

function DesignQr({ value }: { value: string }) {
  const [src, setSrc] = useState('')

  useEffect(() => {
    let alive = true
    QRCode.toDataURL(value || 'IntelliAttend', {
      margin: 1,
      width: 240,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url: string) => { if (alive) setSrc(url) })
      .catch(() => { if (alive) setSrc('') })
    return () => { alive = false }
  }, [value])

  return (
    <Box
      sx={{
        width: '100%', height: '100%', bgcolor: '#fff', display: 'flex',
        alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
      }}
    >
      {src && (
        <img
          src={src}
          alt="Verification QR"
          crossOrigin="anonymous"
          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
        />
      )}
    </Box>
  )
}

const initials = (name: string) =>
  name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

export interface CardElementViewProps {
  element: DesignElement
  design: CardDesign
  person: PersonMock
  card: LogicalCardMock
  institution: InstitutionMock
  qrValue?: string
  /** Design-time only: disable pointer events on the element content. */
  passive?: boolean
  /** When false the element fills its parent (used by the designer wrapper). */
  absolute?: boolean
}

/** One positioned element. Shared by the renderer and the designer canvas. */
export function CardElementView({
  element, design, person, card, institution, qrValue, passive, absolute = true,
}: CardElementViewProps) {
  const { width: cw, height: ch } = design.canvas
  const radius = element.radius ?? 0
  const borderWidth = element.borderWidth ?? 0
  const baseStyle: CSSProperties = absolute
    ? {
        position: 'absolute',
        left: pct(element.x, cw),
        top: pct(element.y, ch),
        width: pct(element.w, cw),
        height: pct(element.h, ch),
        opacity: element.opacity ?? 1,
        transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
        zIndex: element.z ?? 0,
        pointerEvents: passive ? 'none' : undefined,
        boxSizing: 'border-box',
      }
    : {
        width: '100%',
        height: '100%',
        opacity: element.opacity ?? 1,
        transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
        pointerEvents: passive ? 'none' : undefined,
        boxSizing: 'border-box',
      }

  if (element.type === 'shape') {
    return (
      <Box
        data-design-element={element.id}
        style={baseStyle}
        sx={{
          bgcolor: element.fill ?? 'transparent',
          border: element.stroke
            ? `${cqw(Math.max(element.strokeWidth ?? 1, 1), cw)} solid ${element.stroke}`
            : undefined,
          borderRadius: element.shape === 'ellipse'
            ? '50%'
            : element.shape === 'roundedRect'
              ? cqw(radius, cw)
              : undefined,
        }}
      />
    )
  }

  if (element.type === 'qr') {
    return (
      <Box data-design-element={element.id} style={baseStyle}>
        <DesignQr value={qrValue ?? card.verificationRef} />
      </Box>
    )
  }

  if (element.type === 'photo') {
    const photo = person.photo ?? person.photoUrl
    const border = borderWidth > 0
      ? `${cqw(borderWidth, cw)} solid ${element.borderColor ?? '#ffffff'}`
      : undefined
    return (
      <Box
        data-design-element={element.id}
        style={baseStyle}
        sx={{
          overflow: 'hidden',
          borderRadius: cqw(radius, cw),
          border,
          bgcolor: '#e2e8f0',
        }}
      >
        {photo ? (
          <img
            src={photo}
            alt={person.name}
            crossOrigin="anonymous"
            style={{
              width: '100%', height: '100%',
              objectFit: element.fit ?? 'cover',
              objectPosition: 'center',
            }}
          />
        ) : (
          <Box
            sx={{
              width: '100%', height: '100%', display: 'flex', alignItems: 'center',
              justifyContent: 'center', color: '#475569', fontWeight: 700,
              fontSize: cqw(Math.max(element.fontSize ?? 28, 14), cw),
              bgcolor: '#cbd5e1',
            }}
          >
            {initials(person.name)}
          </Box>
        )}
      </Box>
    )
  }

  if (element.type === 'image') {
    return (
      <Box
        data-design-element={element.id}
        style={baseStyle}
        sx={{ overflow: 'hidden', borderRadius: cqw(radius, cw) }}
      >
        {element.asset && (
          <img
            src={element.asset}
            alt=""
            crossOrigin="anonymous"
            style={{
              width: '100%', height: '100%',
              objectFit: element.fit ?? 'contain',
              objectPosition: 'center',
            }}
          />
        )}
      </Box>
    )
  }

  if (element.type === 'logo') {
    // Per-element override wins, then the institution's own logo, then the
    // template default (used for design previews with no institution logo).
    const logoSrc = element.asset || institution.logo || design.meta.branding?.logo
    return (
      <Box
        data-design-element={element.id}
        style={baseStyle}
        sx={{ overflow: 'hidden', borderRadius: cqw(radius, cw) }}
      >
        {logoSrc ? (
          <img
            src={logoSrc}
            alt={`${institution.name} logo`}
            crossOrigin="anonymous"
            style={{
              width: '100%', height: '100%',
              objectFit: element.fit ?? 'contain',
              objectPosition: 'center',
            }}
          />
        ) : (
          <Box
            sx={{
              width: '100%', height: '100%', display: 'flex', alignItems: 'center',
              justifyContent: 'center', borderRadius: cqw(radius, cw),
              border: '1px dashed rgba(148,163,184,0.9)',
              color: '#94a3b8', fontWeight: 700, letterSpacing: 1,
              fontSize: cqw(Math.max(element.fontSize ?? 22, 10), cw),
            }}
          >
            LOGO
          </Box>
        )}
      </Box>
    )
  }

  // text + field
  let raw = element.text ?? ''
  if (element.type === 'field' && element.field) {
    raw = element.dynamic === false
      ? element.text ?? ''
      : resolveDesignField(element.field, person, card, institution, qrValue)
    if (!raw && element.field === 'institutionTagline') {
      raw = design.meta.branding?.tagline ?? ''
    }
  }
  const prefixed = `${element.prefix ?? ''}${raw}${element.suffix ?? ''}`
  const content = element.uppercase || element.format === 'uppercase'
    ? prefixed.toUpperCase()
    : prefixed
  const hasLabel = element.type === 'field' && Boolean(element.label)
  let fontSize = element.fontSize ?? design.typography.base_size
  if (element.autoFit && content.length > 0) {
    // Rough character-width estimate; enough to keep long school/student
    // names inside their box instead of clipping them with an ellipsis.
    const approxChars = Math.max(1, Math.floor(element.w / Math.max(4, fontSize * 0.56)))
    if (content.length > approxChars) {
      fontSize = Math.max(6, Math.floor(fontSize * approxChars / content.length))
    }
  }
  const color = element.color ?? design.palette.ink
  const align = element.align ?? 'left'

  return (
    <Box
      data-design-element={element.id}
      style={baseStyle}
      sx={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: verticalFor(element.verticalAlign),
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: hasLabel ? 'flex-start' : justifyFor(align),
          width: '100%',
          fontFamily: element.fontFamily ?? design.typography.font_family,
          fontSize: cqw(fontSize, cw),
          fontWeight: element.fontWeight ?? 500,
          lineHeight: element.lineHeight ?? 1.2,
          letterSpacing: element.letterSpacing ? cqw(element.letterSpacing, cw) : undefined,
          color,
          whiteSpace: element.wrap ? 'pre-wrap' : 'nowrap',
          overflow: 'hidden',
          wordBreak: 'break-word',
        }}
      >
        {hasLabel && (
          <Box
            component="span"
            sx={{
              width: element.labelWidth
                ? pct(element.labelWidth, element.w)
                : 'auto',
              flexShrink: 0,
              color: element.labelColor ?? color,
              fontWeight: 600,
            }}
          >
            {element.label}
          </Box>
        )}
        {hasLabel && (
          <Box component="span" sx={{ flexShrink: 0, mr: '0.6cqw' }}>:</Box>
        )}
        <Box
          component="span"
          sx={{
            flex: hasLabel ? 1 : 'initial',
            minWidth: 0,
            textAlign: align,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {content}
        </Box>
      </Box>
    </Box>
  )
}

/** Data-driven renderer used by previews, print/PDF and the institution UI. */
export default function CardDesignRenderer({
  side, card, person, institution, design, className, qrValue,
}: Props) {
  const doc = design.sides[side]
  const elements = [...(doc?.elements ?? [])]
    .filter((element) => element.visible !== false)
    .sort((a, b) => (a.z ?? 0) - (b.z ?? 0))

  return (
    <Box
      className={`id-card ${side === 'front' ? 'id-card-front' : 'id-card-back'}${className ? ` ${className}` : ''}`}
      // Inline style wins over the hardcoded 54/86 aspect-ratio in id-card.css
      // so a landscape design renders at the real CR80 landscape proportion.
      style={{ aspectRatio: `${design.canvas.width} / ${design.canvas.height}` }}
      sx={{
        containerType: 'inline-size',
        backgroundColor: doc?.background ? 'transparent' : (design.palette.panel || '#ffffff'),
      }}
    >
      {doc?.background && (
        <img
          className="card-background"
          src={doc.background}
          alt=""
          crossOrigin="anonymous"
          style={{ objectFit: doc.backgroundFit ?? 'cover' }}
        />
      )}
      <Box className="id-card-content" sx={{ position: 'absolute', inset: 0 }}>
        {elements.map((element) => (
          <CardElementView
            key={element.id}
            element={element}
            design={design}
            person={person}
            card={card}
            institution={institution}
            qrValue={qrValue}
          />
        ))}
      </Box>
    </Box>
  )
}

