/**
 * flower_new_one — a fifth, isolated card theme matching the pink floral school
 * ID reference. This file owns all of its colours, artwork and layout; the four
 * existing themes (FLOWER-01, CARS-01, HERO-01, PRO-01) are untouched.
 *
 * The card keeps the shared 54:86 shell and cqw-based, container-query layout.
 */
import { Box, Stack, Typography } from '@mui/material'
import QrCode from './QrCode'
import type { TemplateCardProps } from './templates'
import {
  FLOWER_NEW_ONE_FOOTER,
  FLOWER_NEW_ONE_FIELD_LABELS as FIELD_LABELS,
  flowerNewOneFieldValue as fieldValue,
  flowerNewOneMottos,
  flowerNewOneVisibleFields,
} from '../utils/flowerNewOne'

const NAVY = '#1B2A4A'
const PINK = '#EC5F93'
const FOOTER_PINK = '#F27AA6'
const BODY_BG = 'linear-gradient(160deg, #FFF1F6 0%, #FFE0EB 100%)'

type Person = TemplateCardProps['person']

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')

/** Decorative flowers/hearts/leaves. Sits behind all text (z-index 0). */
function FloralBackdrop() {
  return (
    <svg className="card-background" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 0 }}>
      <g fill="#F8A9C4" opacity="0.5">
        <ellipse cx="9" cy="17" rx="5" ry="3" />
        <ellipse cx="91" cy="25" rx="5" ry="3" />
        <ellipse cx="12" cy="104" rx="5" ry="3" />
        <ellipse cx="89" cy="116" rx="5" ry="3" />
      </g>
      <g fill="#F3C6D8" opacity="0.75">
        <circle cx="18" cy="50" r="2" /><circle cx="83" cy="69" r="2" />
        <circle cx="26" cy="125" r="2" /><circle cx="76" cy="40" r="2" />
      </g>
      <path d="M5 29 q4 -6 8 0 M86 94 q4 -6 8 0" stroke="#7BAE7F" strokeWidth="0.8" fill="none" opacity="0.6" />
      <path d="M11 20 l3 2 -3 2 -3 -2 z M88 111 l3 2 -3 2 -3 -2 z" fill="#EC5F93" opacity="0.45" />
    </svg>
  )
}

/** Original, simple cartoon schoolgirl with a backpack (no licensed art). */
function Schoolgirl() {
  return (
    <svg viewBox="0 0 40 46" width="100%" height="100%" aria-hidden="true">
      <ellipse cx="20" cy="44" rx="12" ry="2" fill="#F3C6D8" opacity="0.7" />
      <path d="M12 27 q8 -4 16 0 l3 14 h-22 z" fill="#F27AA6" />
      <rect x="17" y="24" width="6" height="6" rx="2" fill="#FBE4EF" />
      <circle cx="20" cy="16" r="9" fill="#F6C9A8" />
      <path d="M11 16 q1 -11 9 -11 q8 0 9 11 l-3 -5 q-6 3 -12 0 z" fill="#4A2C23" />
      <circle cx="17" cy="16" r="1" fill="#3B2A2A" /><circle cx="23" cy="16" r="1" fill="#3B2A2A" />
      <path d="M18 20 q2 2 4 0" stroke="#B46B6B" strokeWidth="0.8" fill="none" />
      <path d="M30 27 q6 2 6 9 l-5 1 q-1 -6 -4 -8 z" fill="#EC5F93" />
    </svg>
  )
}

function FooterIcon({ name }: { name: string }) {
  const common = { stroke: '#fff', strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const }
  const svgStyle = { width: '4.2cqw', height: '4.2cqw' }
  if (name === 'book') return (
    <svg viewBox="0 0 24 24" style={svgStyle} aria-hidden="true">
      <path d="M3 5h7a3 3 0 0 1 3 3v11a3 3 0 0 0-3-3H3z" {...common} />
      <path d="M21 5h-7a3 3 0 0 0-3 3v11a3 3 0 0 1 3-3h7z" {...common} />
    </svg>
  )
  if (name === 'bulb') return (
    <svg viewBox="0 0 24 24" style={svgStyle} aria-hidden="true">
      <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11v2h6v-2A6 6 0 0 0 12 3z" {...common} />
    </svg>
  )
  if (name === 'heart') return (
    <svg viewBox="0 0 24 24" style={svgStyle} aria-hidden="true">
      <path d="M12 20s-8-5-8-11a4 4 0 0 1 8-2 4 4 0 0 1 8 2c0 6-8 11-8 11z" {...common} />
    </svg>
  )
  return (
    <svg viewBox="0 0 24 24" style={svgStyle} aria-hidden="true">
      <path d="M12 3l2.6 5.6 6 .8-4.4 4.1 1.1 6L12 16.8 6.7 19.5l1.1-6L3.4 9.4l6-.8z" {...common} />
    </svg>
  )
}

/** Full-width pink band with an SVG wave top edge and four white icons. */
function WaveFooter() {
  return (
    <Box sx={{ position: 'relative', height: '13cqw', flexShrink: 0 }}>
      <svg viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
        <path d="M0 6 Q12 1 25 6 T50 6 T75 6 T100 5 V16 H0 Z" fill={FOOTER_PINK} />
      </svg>
      <Box sx={{
        position: 'relative', height: '100%', display: 'flex', alignItems: 'center',
        justifyContent: 'space-around', px: '1cqw', pt: '1cqw',
      }}>
        {FLOWER_NEW_ONE_FOOTER.map((item) => (
          <Stack key={item.label} alignItems="center" spacing={0.15}>
            <FooterIcon name={item.icon} />
            <Typography sx={{ fontSize: '2.05cqw', fontWeight: 800, color: '#fff', letterSpacing: '0.04em', whiteSpace: 'nowrap' }}>
              {item.label}
            </Typography>
          </Stack>
        ))}
      </Box>
    </Box>
  )
}

function SlotPunch() {
  return (
    <Box aria-hidden="true" sx={{
      position: 'absolute', top: '4cqw', left: '50%', transform: 'translateX(-50%)',
      width: '14cqw', height: '3cqw', borderRadius: '2cqw', zIndex: 3,
      bgcolor: '#E7C7D4', boxShadow: 'inset 0 1px 2px rgba(90,40,60,0.35)',
    }} />
  )
}

function Photo({ person }: { person: Person }) {
  const photoUrl = person.photoUrl ?? person.photo
  if (photoUrl) {
    return (
      <Box sx={{
        width: '28cqw', height: '34cqw', borderRadius: '4cqw', overflow: 'hidden',
        border: `1.2cqw solid ${PINK}`, boxShadow: '0 3px 10px rgba(80,30,50,0.2)',
        alignSelf: 'center', flexShrink: 0, bgcolor: '#FCE4EE',
      }}>
        <Box component="img" src={photoUrl} alt={person.name} crossOrigin="anonymous"
          sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </Box>
    )
  }
  return (
    <Box sx={{
      width: '28cqw', height: '34cqw', borderRadius: '4cqw',
      border: `1.2cqw solid ${PINK}`, bgcolor: '#FCE4EE', flexShrink: 0,
      display: 'flex', alignItems: 'center', justifyContent: 'center', alignSelf: 'center',
    }}>
      <Typography sx={{ fontSize: '11cqw', fontWeight: 800, color: PINK }}>{initials(person.name)}</Typography>
    </Box>
  )
}

export default function FlowerNewOneCard({
  side, card, person, template, institution, className, qrValue,
}: TemplateCardProps) {
  const detailFields = flowerNewOneVisibleFields(template.fields, person)
  const mottos = flowerNewOneMottos(institution.mottos)
  const qr = qrValue ?? card.verificationRef

  return (
    <Box
      className={`id-card ${side === 'front' ? 'id-card-front' : 'id-card-back'} ia-card-flower-new-one${className ? ` ${className}` : ''}`}
      sx={{
        containerType: 'inline-size',
        background: BODY_BG,
        color: NAVY,
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 12px 30px rgba(15,23,42,0.22)',
      }}
    >
      <FloralBackdrop />
      <SlotPunch />

      <Box className="id-card-content" sx={{
        position: 'relative', zIndex: 1, flex: 1, display: 'flex', flexDirection: 'column',
        px: '5cqw', pt: '8cqw', pb: '1cqw', minHeight: 0,
      }}>
        {side === 'front' ? (
          <>
            <Box sx={{ height: '27cqw', flexShrink: 0, position: 'relative', display: 'flex', alignItems: 'flex-start' }}>
              <Box component="img" src={institution.logo} alt="Institution logo" crossOrigin="anonymous"
                sx={{ width: '15cqw', height: '15cqw', borderRadius: '50%', objectFit: 'contain', bgcolor: '#fff', flexShrink: 0 }} />
              <Box sx={{ flex: 1, px: '2cqw', textAlign: 'center', minWidth: 0 }}>
                <Typography sx={{
                  fontSize: '3.8cqw', fontWeight: 800, lineHeight: 1.12, textTransform: 'uppercase', color: NAVY,
                  display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                }}>
                  {institution.name}
                </Typography>
                <Typography sx={{
                  fontSize: '2.6cqw', lineHeight: 1.15, color: NAVY,
                  display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                }}>
                  {[institution.address, institution.phone].filter(Boolean).join('  ·  ')}
                </Typography>
              </Box>
            </Box>

            {/* Small italic mottos flank the crest/name without overlapping them. */}
            <Typography sx={{ position: 'absolute', top: '16cqw', left: '5cqw', width: '12cqw', fontSize: '2.6cqw', fontStyle: 'italic', lineHeight: 1.1, color: NAVY }}>
              {mottos[0] ?? ''}
            </Typography>
            <Typography sx={{ position: 'absolute', top: '16cqw', right: '5cqw', width: '12cqw', fontSize: '2.6cqw', fontStyle: 'italic', lineHeight: 1.1, color: NAVY, textAlign: 'right' }}>
              {mottos[1] ?? ''}
            </Typography>

            <Photo person={person} />

            <Typography sx={{
              fontSize: '4.8cqw', fontWeight: 800, textAlign: 'center', mt: '1.5cqw', lineHeight: 1.15, color: NAVY,
              display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
            }}>
              {template.fields.includes('name') ? person.name : ''}
            </Typography>
            <Typography sx={{ fontSize: '2.8cqw', color: PINK, fontWeight: 700, textAlign: 'center', textTransform: 'capitalize' }}>
              {person.type === 'staff' ? 'Staff' : person.type}
            </Typography>
            <Box sx={{ width: '14cqw', height: '0.8cqw', bgcolor: PINK, alignSelf: 'center', my: '1cqw', borderRadius: '1cqw' }} />

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '1.2cqw', flex: 1, minHeight: 0 }}>
              {detailFields.map((field) => (
                <Box key={field} sx={{ display: 'flex', alignItems: 'flex-start', gap: '1cqw' }}>
                  <Typography sx={{ fontSize: '3.4cqw', fontWeight: 700, minWidth: '24cqw', flexShrink: 0, color: NAVY }}>
                    {FIELD_LABELS[field] ?? field}
                  </Typography>
                  <Typography sx={{ fontSize: '3.4cqw', color: NAVY }}>:</Typography>
                  <Typography sx={{
                    fontSize: '3.4cqw', fontWeight: 600, flex: 1, minWidth: 0, color: NAVY,
                    display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                  }}>
                    {fieldValue(field, person)}
                  </Typography>
                </Box>
              ))}
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '2cqw', flexShrink: 0, mt: '1cqw', minHeight: '25cqw' }}>
              <Box sx={{ width: '30cqw', flexShrink: 0, alignSelf: 'flex-end' }}>
                <Box sx={{ width: '26cqw', height: '22cqw' }}><Schoolgirl /></Box>
                <Typography sx={{ fontSize: '2.6cqw', fontStyle: 'italic', lineHeight: 1.1, color: NAVY, mt: '0.5cqw' }}>
                  {mottos[2] ?? ''}
                </Typography>
              </Box>
              {template.fields.includes('qr') && (
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flexShrink: 0 }}>
                  <Box sx={{
                    width: '22cqw', height: '22cqw', bgcolor: '#fff', p: '0.6cqw',
                    border: '0.4cqw solid #9AA8C0', borderRadius: '1cqw', boxSizing: 'border-box',
                  }}>
                    <QrCode value={qr} size="100%" />
                  </Box>
                  <Typography sx={{ fontSize: '2.6cqw', color: NAVY, mt: '0.8cqw' }}>Scan for Details</Typography>
                </Box>
              )}
            </Box>
          </>
        ) : (
          <>
            <Box sx={{ textAlign: 'center', mt: '2cqw', flexShrink: 0 }}>
              <Typography sx={{ fontSize: '5.2cqw', fontWeight: 800, color: NAVY, lineHeight: 1.1, whiteSpace: 'pre-line' }}>
                {'LEARN\nEXPLORE\nGROW'}
              </Typography>
              <Typography sx={{ fontSize: '2.6cqw', color: PINK, mt: '1cqw' }}>{institution.name}</Typography>
            </Box>
            <Box sx={{ flex: 1, minHeight: '24cqw', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Box sx={{
                width: '40cqw', height: '40cqw', borderRadius: '50%', bgcolor: '#FCE4EE',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <Box sx={{ width: '30cqw', height: '30cqw' }}><Schoolgirl /></Box>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '2cqw', flexShrink: 0 }}>
              {template.fields.includes('qr') ? (
                <Box sx={{
                  width: '22cqw', height: '22cqw', bgcolor: '#fff', p: '0.6cqw',
                  border: '0.4cqw solid #9AA8C0', borderRadius: '1cqw', boxSizing: 'border-box', flexShrink: 0,
                }}>
                  <QrCode value={qr} size="100%" />
                </Box>
              ) : <Box />}
              <Box sx={{ textAlign: 'right' }}>
                <Typography sx={{ fontSize: '2.6cqw', color: NAVY }}>Scan for Details</Typography>
                <Typography sx={{ fontSize: '3cqw', fontWeight: 800, color: NAVY }}>{card.verificationRef}</Typography>
                <Typography sx={{ fontSize: '2.6cqw', color: PINK }}>{institution.website}</Typography>
              </Box>
            </Box>
            <Box sx={{ mt: '1.5cqw', bgcolor: FOOTER_PINK, borderRadius: '2cqw', py: '1cqw', textAlign: 'center', flexShrink: 0 }}>
              <Typography sx={{ fontSize: '2.8cqw', color: '#fff', fontWeight: 800 }}>{institution.name}</Typography>
              <Typography sx={{ fontSize: '2.4cqw', color: 'rgba(255,255,255,0.9)' }}>{institution.tagline}</Typography>
            </Box>
          </>
        )}

        <WaveFooter />
      </Box>
    </Box>
  )
}
