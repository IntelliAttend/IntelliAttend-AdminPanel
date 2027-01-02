import { Box, Typography } from '@mui/material'
import QrCode from './QrCode'
import type { CardTemplateMock, InstitutionMock, LogicalCardMock, PersonMock } from '../types'

export interface TemplateCardProps {
  side: 'front' | 'back'
  card: LogicalCardMock
  person: PersonMock
  template: CardTemplateMock
  institution: InstitutionMock
  className?: string
  qrValue?: string
}

type Palette = { header: string; body: string; ink: string; accent: string }

const initials = (name: string) =>
  name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

function Decoration({ theme, variant, back }: { theme: Palette; variant: string; back: boolean }) {
  const common = { position: 'absolute', inset: 0, width: '100%', height: '100%' } as const
  if (variant === 'speed') {
    return (
      <svg className="card-background" viewBox="0 0 100 150" preserveAspectRatio="none" style={{ ...common, opacity: back ? 0.35 : 0.2 }}>
        <path d="M60 0 L100 35 L100 55 L45 0 Z" fill="#ffffff" />
        <path d="M70 150 L100 110 L100 150 Z" fill={theme.accent} />
        <circle cx="78" cy="95" r="12" fill="none" stroke={theme.accent} strokeWidth="2" />
        <circle cx="78" cy="95" r="6" fill="none" stroke={theme.accent} strokeWidth="2" />
        <path d="M0 125 H100 M0 132 H100" stroke={theme.accent} strokeWidth="1" />
      </svg>
    )
  }
  if (variant === 'floral') {
    return (
      <svg className="card-background" viewBox="0 0 100 150" preserveAspectRatio="none" style={{ ...common, opacity: back ? 0.55 : 0.35 }}>
        {[[18, 40], [82, 34], [88, 70], [14, 76], [80, 118], [22, 126]].map(([cx, cy], index) => (
          <g key={index} transform={`translate(${cx} ${cy}) scale(0.55)`}>
            {[0, 72, 144, 216, 288].map((angle) => (
              <ellipse key={angle} cx="0" cy="-7" rx="3" ry="7" fill={theme.accent} transform={`rotate(${angle})`} />
            ))}
            <circle r="2.5" fill="#fff" />
          </g>
        ))}
      </svg>
    )
  }
  if (variant === 'hero') {
    return (
      <svg className="card-background" viewBox="0 0 100 150" preserveAspectRatio="none" style={{ ...common, opacity: back ? 0.4 : 0.18 }}>
        <path d="M50 30 L60 52 L84 50 L68 68 L76 92 L50 78 L24 92 L32 68 L16 50 L40 52 Z" fill={theme.accent} />
        <circle cx="50" cy="62" r="18" fill="none" stroke={theme.accent} strokeWidth="2" />
      </svg>
    )
  }
  return (
    <svg className="card-background" viewBox="0 0 100 150" preserveAspectRatio="none" style={{ ...common, opacity: 0.12 }}>
      <rect x="4" y="4" width="92" height="142" fill="none" stroke={theme.accent} strokeWidth="1.5" />
      <path d="M0 120 H100 M0 128 H100" stroke={theme.accent} strokeWidth="1" />
    </svg>
  )
}

function fieldValue(field: string, person: PersonMock): string {
  switch (field) {
    case 'name': return person.name
    case 'rollNumber': return person.rollNumber ?? ''
    case 'className': return person.className ?? ''
    case 'section': return person.section ?? ''
    case 'branch': return person.branch ?? ''
    case 'academicYear': return person.academicYear ?? ''
    case 'department': return person.department ?? ''
    case 'designation': return person.designation ?? ''
    // New registry fields. Existing templates never list these keys, so their
    // rendering is unchanged; flower_new_one uses its own component anyway.
    case 'admissionNo': return person.admissionNo ?? person.rollNumber ?? ''
    case 'fatherName': return person.fatherName ?? ''
    case 'village': return person.village ?? ''
    case 'phone': return person.phone ?? ''
    case 'category': return person.category ?? ''
    default: return ''
  }
}

const FIELD_LABELS: Record<string, string> = {
  rollNumber: 'Roll No.', className: 'Class', section: 'Section', branch: 'Branch',
  academicYear: 'Year', department: 'Department', designation: 'Designation',
  admissionNo: 'Admission No', fatherName: 'Father Name', village: 'Village',
  phone: 'Phone No', category: 'Category',
}

function BaseCard({
  side, card, person, template, institution, className, palette, variant, headline, icon, qrValue,
}: TemplateCardProps & { palette: Palette; variant: string; headline: string; icon: string }) {
  const hasField = (field: string) => template.fields.includes(field)
  const detailFields = template.fields.filter((field) =>
    !['name', 'photo', 'qr'].includes(field) && Boolean(fieldValue(field, person)),
  )

  return (
    <Box
      className={`id-card ${side === 'front' ? 'id-card-front' : 'id-card-back'}${className ? ` ${className}` : ''}`}
      sx={{
        containerType: 'inline-size',
        background: side === 'front' ? palette.body : '#ffffff',
        color: palette.ink,
        boxShadow: '0 12px 30px rgba(15,23,42,0.22)',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <Box sx={{ height: '42cqw', background: palette.header, position: 'relative', overflow: 'hidden', flexShrink: 0 }}>
        <Decoration theme={palette} variant={variant} back={side === 'back'} />
        <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', pt: '7cqw', px: '4cqw' }}>
          <Box sx={{ width: '23cqw', height: '3.6cqw', borderRadius: '2cqw', bgcolor: 'rgba(255,255,255,0.35)' }} />
          <Box
            component="img"
            src={institution.logo}
            alt="Institution logo"
            crossOrigin="anonymous"
            sx={{ width: '11cqw', height: '11cqw', objectFit: 'contain', objectPosition: 'center', borderRadius: '50%', bgcolor: '#fff', mt: '2cqw' }}
          />
          <Typography sx={{ fontSize: '3.7cqw', fontWeight: 800, color: '#fff', lineHeight: 1.08, textAlign: 'center', mt: '1.2cqw' }}>
            {institution.name}
          </Typography>
          <Typography sx={{ fontSize: '1.8cqw', color: 'rgba(255,255,255,0.85)', textAlign: 'center' }}>
            {institution.tagline}
          </Typography>
        </Box>
      </Box>

      <Box className="id-card-content" sx={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', px: '5cqw', pb: '3cqw' }}>
        {side === 'front' ? (
          <>
            {hasField('photo') && (
              <Box sx={{
                width: '32cqw', height: '38cqw', borderRadius: '3cqw', border: '1.1cqw solid #fff',
                bgcolor: `${palette.accent}22`, boxShadow: '0 4px 12px rgba(0,0,0,0.18)',
                mt: '-17cqw', alignSelf: 'center', display: 'flex', alignItems: 'center',
                justifyContent: 'center', flexShrink: 0,
              }}>
                <Typography sx={{ fontSize: '12cqw', fontWeight: 800, color: palette.accent }}>{initials(person.name)}</Typography>
              </Box>
            )}
            <Typography sx={{ fontSize: '5.4cqw', fontWeight: 800, textAlign: 'center', mt: '2.5cqw', lineHeight: 1.05 }}>
              {hasField('name') ? person.name : ''}
            </Typography>
            <Typography sx={{ fontSize: '2.4cqw', color: palette.accent, fontWeight: 700, textAlign: 'center', textTransform: 'capitalize' }}>
              {person.type === 'staff' ? 'Staff' : person.type}
            </Typography>
            <Box sx={{ width: '18cqw', height: '0.7cqw', bgcolor: palette.accent, alignSelf: 'center', my: '2.5cqw', borderRadius: '1cqw' }} />
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '1.4cqw' }}>
              {detailFields.map((field) => (
                <Box key={field} sx={{ display: 'flex', alignItems: 'baseline', gap: '1.5cqw' }}>
                  <Typography sx={{ fontSize: '2cqw', fontWeight: 700, minWidth: '21cqw' }}>{FIELD_LABELS[field] ?? field}</Typography>
                  <Typography sx={{ fontSize: '1.7cqw', color: '#64748b' }}>:</Typography>
                  <Typography sx={{ fontSize: '2cqw', fontWeight: 600, flex: 1 }} noWrap>{fieldValue(field, person)}</Typography>
                </Box>
              ))}
            </Box>
            {/* Bottom row: QR is part of normal flow so overflow:hidden can never clip it. */}
            <Box sx={{ mt: 'auto', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '2cqw', flexShrink: 0 }}>
              <Typography sx={{ fontSize: '1.5cqw', color: '#64748b', lineHeight: 1.2 }}>
                {card.verificationRef}
              </Typography>
              {hasField('qr') && (
                <Box sx={{
                  width: 64, height: 64, flexShrink: 0, bgcolor: '#fff',
                  p: '3px', borderRadius: '4px', boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
                }}>
                  <QrCode value={qrValue ?? card.verificationRef} size="100%" />
                </Box>
              )}
            </Box>
            <Box sx={{ mt: '2cqw', bgcolor: palette.accent, borderRadius: '2cqw', py: '1cqw', textAlign: 'center', flexShrink: 0 }}>
              <Typography sx={{ fontSize: '1.6cqw', color: '#fff', fontWeight: 700, letterSpacing: '0.1em' }}>
                DISCIPLINE&nbsp; | &nbsp;KNOWLEDGE&nbsp; | &nbsp;OPPORTUNITY
              </Typography>
            </Box>
          </>
        ) : (
          <>
            <Box sx={{ textAlign: 'center', mt: '3cqw' }}>
              <Typography sx={{ fontSize: '5.2cqw', fontWeight: 800, color: palette.accent, lineHeight: 1.05, whiteSpace: 'pre-line' }}>{headline}</Typography>
              <Typography sx={{ fontSize: '2cqw', color: '#64748b', mt: '1cqw' }}>Better Students · Brighter Tomorrow</Typography>
            </Box>
            <Box sx={{ flex: 1, minHeight: '30cqw', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Box sx={{ width: '44cqw', height: '44cqw', borderRadius: '50%', bgcolor: `${palette.accent}18`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Typography sx={{ fontSize: '18cqw' }}>{icon}</Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: '1cqw', mb: '2.5cqw' }}>
              {[
                { icon: '📘', label: 'Learn\nMore' },
                { icon: '❤️', label: 'Be\nKinder' },
                { icon: '💡', label: 'Do\nBetter' },
                { icon: '⭐', label: 'Go\nFurther' },
              ].map((item) => (
                <Box key={item.label} sx={{ textAlign: 'center', flex: 1 }}>
                  <Typography sx={{ fontSize: '4cqw' }}>{item.icon}</Typography>
                  <Typography sx={{ fontSize: '1.5cqw', fontWeight: 700, whiteSpace: 'pre-line', lineHeight: 1.1 }}>{item.label}</Typography>
                </Box>
              ))}
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '2cqw', flexShrink: 0 }}>
              {hasField('qr') ? (
                <Box sx={{
                  width: 64, height: 64, flexShrink: 0, bgcolor: '#fff',
                  p: '3px', borderRadius: '4px', boxShadow: '0 2px 8px rgba(0,0,0,0.18)',
                }}>
                  <QrCode value={qrValue ?? card.verificationRef} size="100%" />
                </Box>
              ) : <Box />}
              <Box sx={{ textAlign: 'right' }}>
                <Typography sx={{ fontSize: '1.6cqw', color: '#64748b' }}>Scan for verification</Typography>
                <Typography sx={{ fontSize: '2cqw', fontWeight: 800 }}>{card.verificationRef}</Typography>
                <Typography sx={{ fontSize: '1.5cqw', color: '#64748b' }}>{institution.website}</Typography>
              </Box>
            </Box>
            <Box sx={{ mt: '2cqw', bgcolor: palette.accent, borderRadius: '2cqw', py: '1cqw', textAlign: 'center', flexShrink: 0 }}>
              <Typography sx={{ fontSize: '1.7cqw', color: '#fff', fontWeight: 800 }}>{institution.name}</Typography>
              <Typography sx={{ fontSize: '1.3cqw', color: 'rgba(255,255,255,0.85)' }}>{institution.tagline}</Typography>
            </Box>
          </>
        )}
      </Box>
    </Box>
  )
}

export function CarsCard(props: TemplateCardProps) {
  return (
    <BaseCard
      {...props}
      palette={{ header: 'linear-gradient(160deg,#0b1f4d 0%,#1d4ed8 100%)', body: '#f6faff', ink: '#0f172a', accent: '#1d4ed8' }}
      variant="speed"
      headline={'DRIVE YOUR\nFUTURE'}
      icon="🏎️"
    />
  )
}

export function FlowerCard(props: TemplateCardProps) {
  return (
    <BaseCard
      {...props}
      palette={{ header: 'linear-gradient(160deg,#0e3a5c 0%,#166e86 100%)', body: '#fff5f8', ink: '#4a1230', accent: '#db2777' }}
      variant="floral"
      headline={'SMALL STEPS\nBIG DREAMS'}
      icon="🌸"
    />
  )
}

export function HeroCard(props: TemplateCardProps) {
  return (
    <BaseCard
      {...props}
      palette={{ header: 'linear-gradient(160deg,#7f1d1d 0%,#dc2626 100%)', body: '#fff8ee', ink: '#431407', accent: '#b91c1c' }}
      variant="hero"
      headline={'BE THE\nHERO'}
      icon="🦸"
    />
  )
}

export function ProfessionalCard(props: TemplateCardProps) {
  return (
    <BaseCard
      {...props}
      palette={{ header: 'linear-gradient(160deg,#0f172a 0%,#334155 100%)', body: '#f8fafc', ink: '#0f172a', accent: '#1f2937' }}
      variant="professional"
      headline={'PROFESSIONAL\nEXCELLENCE'}
      icon="🎓"
    />
  )
}
