import { useEffect, useMemo, useState } from 'react'
import { Box, Typography } from '@mui/material'
import { Bell, GraduationCap, Minus, Settings, Wifi } from 'lucide-react'
import logoSquare from '@assets/logo_square.png'

/**
 * Default SmartBoard screen — the IntelliAttend classroom Welcome Screen.
 *
 * Institutional signage rather than a desktop: top navigation, the current
 * lecture (faculty, room, subject), a session-in-progress indicator, and a
 * live timetable strip along the bottom. Sizes use container-query units so
 * the whole screen scales with the rendered 16:9 display.
 *
 * The broadcast layers are drawn *above* this component and never replace it,
 * so dismissing any priority always restores this exact screen.
 */

const DEMO = {
  faculty: 'K. ANUSHA',
  room: 'Hall 4115 · Lecture',
  subject: 'INTRODUCTION TO DATA SCIENCE',
  current: { time: '09:30 – 10:20', title: 'Introduction to Data Science' },
  /** `short` keeps the narrowest strip column free of truncation. */
  upcoming: [
    { time: '10:20 – 11:10', title: 'Computer Networks', short: 'Computer Networks' },
    { time: '11:20 – 12:10', title: 'Professional Development Skills-I', short: 'Prof. Dev. Skills-I' },
  ],
}

const TEAL = '#2fa79e'

/**
 * The reference signage breaks the subject over two lines, with the final word
 * alone on the second line. Split on the last space so the wrap is stable at
 * every preview size instead of depending on font metrics.
 */
const SUBJECT_WORDS = DEMO.subject.split(' ')
const SUBJECT_LEAD = SUBJECT_WORDS.slice(0, -1).join(' ')
const SUBJECT_TAIL = SUBJECT_WORDS[SUBJECT_WORDS.length - 1]

function useNow() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(id)
  }, [])

  return now
}

export function SmartboardDesktop() {
  const now = useNow()

  const time = useMemo(
    () => now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }),
    [now],
  )
  const date = useMemo(
    () =>
      now
        .toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
        .toUpperCase(),
    [now],
  )

  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        inset: 0,
        zIndex: 0,
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: '#fbfdfd',
        color: '#0d1b1e',
      }}
    >
      {/* ─── Top navigation ─────────────────────────────────────────────── */}
      <Box
        sx={{
          height: '5.4cqw',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          gap: '0.9cqw',
          px: '2.8cqw',
          borderBottom: '1px solid #eef3f4',
          bgcolor: 'rgba(255, 255, 255, 0.72)',
        }}
      >
        <Box
          component="img"
          src={logoSquare}
          alt=""
          draggable={false}
          sx={{ height: '1.7cqw', width: 'auto', display: 'block', flexShrink: 0 }}
        />
        <Typography
          noWrap
          sx={{
            fontSize: 'clamp(3.6px, 1.22cqw, 11px)',
            fontWeight: 700,
            letterSpacing: '-0.01em',
            color: TEAL,
            lineHeight: 1,
          }}
        >
          IntelliAttend SmartBoard
        </Typography>

        <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: '1.6cqw' }}>
          {['Welcome', 'Timetable', 'Analytics'].map((label) => {
            const active = label === 'Welcome'
            return (
              <Box key={label} sx={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Typography
                  noWrap
                  sx={{
                    fontSize: 'clamp(3.2px, 0.98cqw, 8px)',
                    fontWeight: active ? 700 : 500,
                    color: active ? TEAL : 'rgba(13, 27, 30, 0.5)',
                    lineHeight: 1,
                  }}
                >
                  {label}
                </Typography>
                {active ? (
                  <Box
                    sx={{
                      position: 'absolute',
                      left: 0,
                      right: 0,
                      bottom: '-0.75cqw',
                      height: '1px',
                      bgcolor: TEAL,
                      opacity: 0.8,
                    }}
                  />
                ) : null}
              </Box>
            )
          })}

          <Box
            sx={{
              ml: '0.4cqw',
              display: 'flex',
              alignItems: 'center',
              gap: '1.2cqw',
              color: 'rgba(13, 27, 30, 0.55)',
              '& svg': { width: '1.12cqw', height: '1.12cqw', minWidth: 3, minHeight: 3 },
            }}
          >
            <Bell strokeWidth={2} />
            <Minus strokeWidth={2.4} />
            <Settings strokeWidth={1.9} />
          </Box>
        </Box>
      </Box>

      {/* ─── Welcome body ────────────────────────────────────────────────── */}
      <Box sx={{ position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden', bgcolor: '#fcfefe' }}>
        {/* Extremely light accent wash — no panel edges, no watermark. */}
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(72% 92% at 18% 42%, rgba(238, 247, 249, 0.8) 0%, rgba(246, 250, 251, 0.45) 52%, rgba(252, 254, 254, 0) 82%)',
          }}
        />

        <Box
          sx={{
            position: 'relative',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '3cqw',
            pl: '5.2cqw',
            pr: '4.6cqw',
          }}
        >
          {/* Faculty + subject */}
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: '0.9cqw' }}>
              <Box
                sx={{
                  width: '2.7cqw',
                  height: '2.7cqw',
                  borderRadius: '0.65cqw',
                  bgcolor: '#eef7f8',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  color: TEAL,
                  '& svg': { width: '58%', height: '58%' },
                }}
              >
                <GraduationCap strokeWidth={2} />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  noWrap
                  sx={{
                    fontSize: 'clamp(4px, 1.18cqw, 10px)',
                    fontWeight: 700,
                    letterSpacing: '0.01em',
                    lineHeight: 1.1,
                    color: '#122a2e',
                  }}
                >
                  {DEMO.faculty}
                </Typography>
                <Typography
                  noWrap
                  sx={{
                    fontSize: 'clamp(2.8px, 0.9cqw, 7.6px)',
                    fontWeight: 500,
                    lineHeight: 1.2,
                    color: 'rgba(13, 27, 30, 0.42)',
                  }}
                >
                  {DEMO.room}
                </Typography>
              </Box>
            </Box>

            <Typography
              component="h1"
              sx={{
                mt: '2.2cqw',
                fontSize: 'clamp(10.5px, 4.35cqw, 40px)',
                fontWeight: 700,
                lineHeight: 1.14,
                letterSpacing: '-0.025em',
                color: '#0b1b1f',
                textTransform: 'uppercase',
              }}
            >
              {SUBJECT_LEAD}
              <br />
              {SUBJECT_TAIL}
            </Typography>
          </Box>

          {/* Session in progress */}
          <Box
            sx={{
              flexShrink: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '1.1cqw',
            }}
          >
            <Box sx={{ width: '1px', height: '5.2cqw', bgcolor: '#dbe7e9' }} />
            <Box
              sx={{
                width: '4.7cqw',
                height: '4.7cqw',
                borderRadius: '50%',
                border: '1.2px solid #a9d9d3',
                bgcolor: 'rgba(214, 241, 238, 0.35)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: TEAL,
                '& svg': { width: '46%', height: '46%' },
              }}
            >
              <ArrowRightGlyph />
            </Box>
            <Typography
              noWrap
              sx={{
                fontSize: 'clamp(2.4px, 0.64cqw, 5.6px)',
                fontWeight: 800,
                letterSpacing: '0.13em',
                color: '#45bdb2',
                lineHeight: 1,
              }}
            >
              SESSION IN PROGRESS
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* ─── Timetable strip ─────────────────────────────────────────────── */}
      <Box
        sx={{
          height: '5.6cqw',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'stretch',
          borderTop: '1px solid #eef3f4',
          bgcolor: '#ffffff',
        }}
      >
        {/* Session strip — 50 / 30 / 20 of the available width */}
        <Box sx={{ flex: '1 1 auto', minWidth: 0, display: 'flex', alignItems: 'stretch' }}>
          {/* Current session — 50% */}
          <Box
            sx={{
              width: '50%',
              minWidth: 0,
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.25cqw',
              px: '1.2cqw',
              bgcolor: '#f2fbfa',
              borderRight: '1px solid #e8f5f3',
            }}
          >
            <Box
              sx={{
                px: '0.7cqw',
                py: '0.14cqw',
                borderRadius: '999px',
                bgcolor: '#a3cf3f',
                color: '#ffffff',
                fontSize: 'clamp(2.1px, 0.52cqw, 5.2px)',
                fontWeight: 800,
                letterSpacing: '0.08em',
                lineHeight: 1.25,
                flexShrink: 0,
              }}
            >
              LIVE
            </Box>
            <Typography
              noWrap
              sx={{
                fontSize: 'clamp(2.5px, 0.84cqw, 7.8px)',
                fontWeight: 700,
                lineHeight: 1.1,
                color: '#12282d',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {DEMO.current.time}
            </Typography>
            <Typography
              noWrap
              sx={{
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                fontSize: 'clamp(2.1px, 0.64cqw, 6.2px)',
                fontWeight: 500,
                lineHeight: 1.1,
                color: '#3ba99f',
              }}
            >
              {DEMO.current.title}
            </Typography>
          </Box>

          {/* Upcoming sessions — 30% then 20% */}
          {DEMO.upcoming.map((slot, index) => (
            <Box
              key={slot.time}
              sx={{
                width: index === 0 ? '30%' : '20%',
                minWidth: 0,
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.25cqw',
                px: '1cqw',
                borderRight: '1px solid #f2f7f8',
              }}
            >
              <Typography
                noWrap
                sx={{
                  fontSize: 'clamp(2.4px, 0.8cqw, 7.4px)',
                  fontWeight: 700,
                  lineHeight: 1.1,
                  color: '#22383d',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {slot.time}
              </Typography>
              <Typography
                noWrap
                sx={{
                  maxWidth: '100%',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  fontSize: 'clamp(2px, 0.62cqw, 5.8px)',
                  fontWeight: 500,
                  lineHeight: 1.1,
                  color: 'rgba(13, 27, 30, 0.42)',
                }}
              >
                {index === 0 ? slot.title : slot.short}
              </Typography>
            </Box>
          ))}
        </Box>

        {/* Network + clock, far right */}
        <Box
          sx={{
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            gap: '1.2cqw',
            px: '2.4cqw',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '0.2cqw',
              color: '#8aa7ab',
              '& svg': { width: '1.2cqw', height: '1.2cqw', minWidth: 3.5, minHeight: 3.5 },
            }}
          >
            <Wifi strokeWidth={2} />
            <Typography
              noWrap
              sx={{
                fontSize: 'clamp(1.9px, 0.5cqw, 4.6px)',
                fontWeight: 600,
                color: 'rgba(13, 27, 30, 0.4)',
                lineHeight: 1,
              }}
            >
              9 Mbps
            </Typography>
          </Box>

          <Box>
            <Typography
              noWrap
              sx={{
                fontSize: 'clamp(4.2px, 1.72cqw, 15px)',
                fontWeight: 700,
                lineHeight: 1,
                letterSpacing: '-0.01em',
                color: '#10262b',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {time}
            </Typography>
            <Typography
              noWrap
              sx={{
                mt: '0.25cqw',
                fontSize: 'clamp(1.9px, 0.56cqw, 5px)',
                fontWeight: 500,
                letterSpacing: '0.06em',
                lineHeight: 1,
                color: 'rgba(13, 27, 30, 0.42)',
              }}
            >
              {date}
            </Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  )
}

/** Small arrow used inside the session circle (kept local to avoid extra imports). */
function ArrowRightGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h13" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  )
}

export default SmartboardDesktop
