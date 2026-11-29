import { Box, Card, Stack, Typography, alpha, useTheme } from '@mui/material'
import { SmartboardDesktop } from './SmartboardDesktop'
import { SmartboardNotification } from './SmartboardNotification'
import { PRIORITY_DESIGN, PRIORITY_KEYS } from './priorityDesign'
import type { BroadcastPriority } from './priorityDesign'

/**
 * "SmartBoard Screen Preview" panel — a 3D model of an IntelliAttend classroom
 * smartboard. The display shows the bright idle desktop, or the selected
 * broadcast as a full-screen takeover inside the panel.
 * Preview only: nothing here talks to a real board.
 */

interface SmartboardPreviewProps {
  /** Priority code coming from the compose form (`P0`–`P3`), or `null`. */
  priority: string | null
  title: string
  body: string
  /** Configured display duration — drives the alert countdown and info toast. */
  durationSeconds?: number | null
  /** Called when a preview dismisses itself, so the selection can be cleared. */
  onDismiss?: () => void
}

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)'

export function SmartboardPreview({
  priority,
  title,
  body,
  durationSeconds,
  onDismiss,
}: SmartboardPreviewProps) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  const key: BroadcastPriority | null =
    priority && PRIORITY_KEYS.includes(priority as BroadcastPriority)
      ? (priority as BroadcastPriority)
      : null

  const design = key ? PRIORITY_DESIGN[key] : null
  const accent = design?.tone ?? '#0d9488'

  /** Alert and Notice blur the Welcome Screen behind their cards. */
  const blurBackdrop = key === 'P1' || key === 'P2'

  return (
    <Card
      sx={{
        p: 2.5,
        borderRadius: 2.5,
        boxShadow: 'none',
        border: '1px solid',
        borderColor: border,
        bgcolor: isDark ? '#121212' : '#ffffff',
      }}
    >
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.25, gap: 1 }}>
        <Typography
          variant="caption"
          sx={{
            color: 'text.secondary',
            fontWeight: 600,
            fontSize: '0.7rem',
            textTransform: 'uppercase',
            letterSpacing: 0.5,
          }}
        >
          SmartBoard Screen Preview
        </Typography>

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.6,
            px: 0.9,
            py: 0.35,
            borderRadius: 999,
            flexShrink: 0,
            bgcolor: design ? alpha(design.tone, isDark ? 0.16 : 0.08) : isDark ? '#1f1f22' : '#f1f5f9',
            border: '1px solid',
            borderColor: design ? alpha(design.tone, 0.28) : border,
            transition: 'background-color 0.4s ease, border-color 0.4s ease',
          }}
        >
          <Box
            sx={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              bgcolor: design ? design.tone : '#94a3b8',
              boxShadow: `0 0 0 3px ${alpha(design ? design.tone : '#94a3b8', 0.16)}`,
              transition: 'background-color 0.4s ease, box-shadow 0.4s ease',
            }}
          />
          <Typography
            sx={{
              fontSize: '0.64rem',
              fontWeight: 700,
              letterSpacing: '0.02em',
              lineHeight: 1,
              color: design ? design.tone : 'text.secondary',
            }}
          >
            {design ? design.label : 'Welcome screen'}
          </Typography>
        </Box>
      </Stack>

      {/* ─── 3D DEVICE ───────────────────────────────────────────────────── */}
      <Box
        sx={{
          position: 'relative',
          perspective: '1900px',
          perspectiveOrigin: '50% 34%',
          px: { xs: 0.25, sm: 0.75 },
          pt: 0.5,
          pb: 0.5,
        }}
      >
        {/* Ambient light spill tinted by the active priority */}
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: '-4% 0 4%',
            zIndex: 0,
            pointerEvents: 'none',
            background: `radial-gradient(55% 58% at 50% 55%, ${alpha(accent, 0.22)} 0%, transparent 72%)`,
            filter: 'blur(24px)',
            transition: 'background 0.6s ease',
          }}
        />

        <Box
          sx={{
            position: 'relative',
            zIndex: 1,
            mx: 'auto',
            maxWidth: 620,
            transformStyle: 'preserve-3d',
            transform: {
              xs: 'rotateX(1.5deg) rotateY(-3.5deg)',
              sm: 'rotateX(2.4deg) rotateY(-5.5deg)',
            },
            transition: `transform 0.55s ${EASE_OUT}`,
            willChange: 'transform',
            '&:hover': {
              transform: {
                xs: 'rotateX(0.5deg) rotateY(-1.5deg) translateY(-3px)',
                sm: 'rotateX(1deg) rotateY(-2.5deg) translateY(-5px)',
              },
            },
          }}
        >
          {/* Rear shell — matte graphite back panel, offset in Z so the
              rotation reveals a physical edge */}
          <Box
            aria-hidden
            sx={{
              position: 'absolute',
              inset: 0,
              borderRadius: { xs: '5px', sm: '6px' },
              transform: 'translateZ(-16px)',
              background:
                'linear-gradient(180deg, #4b515a 0%, #2e343b 52%, #191d22 100%)',
              boxShadow: '0 26px 50px -22px rgba(2, 6, 23, 0.6)',
            }}
          />

          {/* Outer chassis — matte graphite-grey body */}
          <Box
            sx={{
              position: 'relative',
              borderRadius: { xs: '5px', sm: '6px' },
              pt: { xs: '9px', sm: '11px' },
              px: { xs: '4px', sm: '5px' },
              pb: 0,
              backgroundImage: [
                // Faint brushed grain, kept in the background layer so it never
                // paints over the display or the black surround
                'repeating-linear-gradient(90deg, rgba(255,255,255,0.09) 0px, rgba(255,255,255,0.09) 1px, rgba(0,0,0,0.05) 1px, rgba(0,0,0,0.05) 2px)',
                'linear-gradient(168deg, #4a5058 0%, #3a4048 16%, #2c3138 44%, #343a42 68%, #22272d 100%)',
              ].join(', '),
              backgroundBlendMode: 'soft-light, normal',
              boxShadow: [
                'inset 0 1px 0 rgba(255, 255, 255, 0.22)',
                'inset 0 -1px 0 rgba(0, 0, 0, 0.55)',
                'inset 1px 0 0 rgba(255, 255, 255, 0.06)',
                'inset -1px 0 0 rgba(255, 255, 255, 0.05)',
                '0 1px 2px rgba(2, 6, 23, 0.45)',
                '0 22px 40px -22px rgba(2, 6, 23, 0.75)',
              ].join(', '),
            }}
          >
            {/* Top bezel — camera array with IR sensors */}
            <Box
              aria-hidden
              sx={{
                position: 'absolute',
                top: 0,
                left: '50%',
                transform: 'translateX(-50%)',
                height: { xs: '9px', sm: '11px' },
                display: 'flex',
                alignItems: 'center',
                gap: { xs: '4px', sm: '6px' },
                pointerEvents: 'none',
              }}
            >
              <Box sx={{ display: 'flex', gap: '2px' }}>
                {[0, 1, 2].map((i) => (
                  <Box
                    key={i}
                    sx={{
                      width: 1.5,
                      height: 1.5,
                      borderRadius: '50%',
                      bgcolor: 'rgba(255, 255, 255, 0.16)',
                    }}
                  />
                ))}
              </Box>

              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '2.5px',
                  px: '3px',
                  py: '1px',
                  height: { xs: 4.5, sm: 5.5 },
                  borderRadius: '2px',
                  bgcolor: 'rgba(0, 0, 0, 0.38)',
                  boxShadow:
                    'inset 0 1px 2px rgba(0, 0, 0, 0.75), 0 1px 0 rgba(255, 255, 255, 0.08)',
                }}
              >
                <Box
                  sx={{
                    width: { xs: 2, sm: 2.5 },
                    height: { xs: 2, sm: 2.5 },
                    borderRadius: '50%',
                    background:
                      'radial-gradient(circle at 35% 30%, #7c8896 0%, #334155 45%, #020617 100%)',
                    boxShadow: '0 0 0 0.5px rgba(255, 255, 255, 0.12)',
                  }}
                />
                <Box
                  sx={{
                    width: 1.5,
                    height: 1.5,
                    borderRadius: '50%',
                    bgcolor: 'rgba(16, 185, 129, 0.8)',
                    boxShadow: '0 0 2px rgba(16, 185, 129, 0.8)',
                  }}
                />
              </Box>

              <Box sx={{ display: 'flex', gap: '2px' }}>
                {[0, 1, 2].map((i) => (
                  <Box
                    key={i}
                    sx={{
                      width: 1.5,
                      height: 1.5,
                      borderRadius: '50%',
                      bgcolor: 'rgba(255, 255, 255, 0.16)',
                    }}
                  />
                ))}
              </Box>
            </Box>

            {/* Ambient-light sensor notch on the left edge */}
            <Box
              aria-hidden
              sx={{
                position: 'absolute',
                left: 0,
                top: '48%',
                width: '3px',
                height: { xs: 9, sm: 11 },
                borderTopRightRadius: 2,
                borderBottomRightRadius: 2,
                bgcolor: 'rgba(0, 0, 0, 0.45)',
                boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.7)',
              }}
            />

            {/* Slim black inner screen surround */}
            <Box
              sx={{
                p: { xs: '2.5px', sm: '3px' },
                borderRadius: { xs: '2px', sm: '3px' },
                background:
                  'linear-gradient(180deg, #0d1015 0%, #05070a 45%, #080b0f 100%)',
                boxShadow: [
                  'inset 0 0 0 1px rgba(255, 255, 255, 0.04)',
                  'inset 0 1px 3px rgba(0, 0, 0, 0.9)',
                  '0 1px 1px rgba(0, 0, 0, 0.5)',
                ].join(', '),
              }}
            >
              {/* Actual 16:9 display */}
              <Box
                role="img"
                aria-label={
                  design
                    ? `${design.label} broadcast preview on an IntelliAttend classroom smartboard. ${title.trim() || 'Sample title'}. ${body.trim() || 'Sample message'}`
                    : 'IntelliAttend classroom smartboard showing its bright idle home screen.'
                }
                sx={{
                  position: 'relative',
                  aspectRatio: '16 / 9',
                  borderRadius: { xs: '1px', sm: '2px' },
                  overflow: 'hidden',
                  containerType: 'inline-size',
                  background: '#0b1220',
                  boxShadow: 'inset 0 0 26px rgba(2, 6, 23, 0.45)',
                }}
              >
                <Box
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    /* Blur the Welcome Screen layer itself — `backdrop-filter`
                       is ignored inside this 3D-transformed shell, so the
                       background content carries the blur instead. The slight
                       scale keeps the blurred edges from bleeding in. */
                    filter: blurBackdrop ? 'blur(3px)' : 'blur(0px)',
                    transform: blurBackdrop ? 'scale(1.04)' : 'scale(1)',
                    transition: 'filter 0.34s ease, transform 0.34s ease',
                    willChange: 'filter, transform',
                  }}
                >
                  <SmartboardDesktop />
                </Box>

                {key ? (
                  <SmartboardNotification
                    key={key}
                    priority={key}
                    title={title}
                    body={body}
                    durationSeconds={durationSeconds}
                    onDismiss={onDismiss}
                  />
                ) : null}

                {/* Glass reflection */}
                <Box
                  aria-hidden
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 5,
                    pointerEvents: 'none',
                    mixBlendMode: 'screen',
                    background:
                      'linear-gradient(112deg, rgba(255, 255, 255, 0.13) 0%, rgba(255, 255, 255, 0.04) 14%, rgba(255, 255, 255, 0) 30%, rgba(255, 255, 255, 0) 72%, rgba(255, 255, 255, 0.05) 100%)',
                  }}
                />
              </Box>
            </Box>

            {/* Graphite bottom chin — brushed finish, brand, grille, ports */}
            <Box
              sx={{
                position: 'relative',
                height: { xs: 18, sm: 20, md: 22 },
                display: 'flex',
                alignItems: 'center',
                px: { xs: '3px', sm: '4px' },
                backgroundImage: [
                  'repeating-linear-gradient(90deg, rgba(255,255,255,0.055) 0px, rgba(255,255,255,0.055) 1px, rgba(0,0,0,0.045) 1px, rgba(0,0,0,0.045) 2px)',
                  'linear-gradient(180deg, #3d434b 0%, #2c3138 58%, #23272d 100%)',
                ].join(', '),
                boxShadow:
                  'inset 0 1px 0 rgba(255, 255, 255, 0.13), inset 0 -1px 0 rgba(0, 0, 0, 0.5)',
              }}
            >
              {/* Power LED + mic pinholes */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: '5px', flexShrink: 0 }}>
                <Box
                  aria-hidden
                  sx={{
                    width: { xs: 3.5, sm: 4 },
                    height: { xs: 3.5, sm: 4 },
                    borderRadius: '50%',
                    bgcolor: '#10b981',
                    boxShadow:
                      '0 0 5px rgba(16, 185, 129, 0.85), inset 0 0 1px rgba(255, 255, 255, 0.9)',
                  }}
                />
                <Box aria-hidden sx={{ display: 'flex', gap: '2px' }}>
                  {[0, 1, 2, 3].map((i) => (
                    <Box
                      key={i}
                      sx={{
                        width: 1.5,
                        height: 1.5,
                        borderRadius: '50%',
                        bgcolor: 'rgba(0, 0, 0, 0.45)',
                      }}
                    />
                  ))}
                </Box>
              </Box>

              {/* Centred, understated brand label */}
              <Typography
                noWrap
                sx={{
                  position: 'absolute',
                  left: '50%',
                  transform: 'translateX(-50%)',
                  fontSize: { xs: '0.4rem', sm: '0.46rem' },
                  fontWeight: 600,
                  letterSpacing: '0.16em',
                  textTransform: 'uppercase',
                  color: 'rgba(226, 232, 240, 0.62)',
                  textShadow: '0 1px 0 rgba(0, 0, 0, 0.6)',
                  lineHeight: 1,
                }}
              >
                IntelliAttend
              </Typography>

              {/* Speaker grille + I/O ports */}
              <Box
                aria-hidden
                sx={{
                  ml: 'auto',
                  display: 'flex',
                  alignItems: 'center',
                  gap: { xs: '5px', sm: '7px' },
                  flexShrink: 0,
                }}
              >
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1.5px)', gap: '1.5px' }}>
                  {Array.from({ length: 14 }).map((_, i) => (
                    <Box
                      key={i}
                      sx={{
                        width: 1.5,
                        height: 1.5,
                        borderRadius: '50%',
                        bgcolor: 'rgba(255, 255, 255, 0.13)',
                        boxShadow: 'inset 0 0.5px 0.5px rgba(0, 0, 0, 0.65)',
                      }}
                    />
                  ))}
                </Box>

                <Box sx={{ display: 'flex', alignItems: 'center', gap: '2.5px' }}>
                  {[7, 4, 5].map((w, i) => (
                    <Box
                      key={i}
                      sx={{
                        width: `${w}px`,
                        height: 2.5,
                        borderRadius: '0.5px',
                        bgcolor: 'rgba(0, 0, 0, 0.55)',
                        boxShadow:
                          'inset 0 0.5px 0.5px rgba(0, 0, 0, 0.95), 0 0.5px 0 rgba(255, 255, 255, 0.16)',
                      }}
                    />
                  ))}
                </Box>
              </Box>
            </Box>
          </Box>

          {/* Contact shadow on the wall */}
          <Box
            aria-hidden
            sx={{
              position: 'absolute',
              left: '6%',
              right: '6%',
              bottom: { xs: '-9px', sm: '-12px' },
              height: 22,
              borderRadius: '50%',
              zIndex: -1,
              background: 'radial-gradient(50% 50% at 50% 50%, rgba(2, 6, 23, 0.45) 0%, transparent 72%)',
              filter: 'blur(10px)',
            }}
          />
        </Box>
      </Box>
    </Card>
  )
}

export default SmartboardPreview
