import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Box, Typography, keyframes } from '@mui/material'
import {
  Bell,
  ClipboardList,
  DoorOpen,
  HeartPulse,
  Info,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import { resolvePreviewCopy } from './priorityDesign'
import type { BroadcastPriority } from './priorityDesign'

/**
 * Broadcast experiences rendered *inside* the smartboard display.
 *
 *   P0 Emergency → full-screen red evacuation interface
 *   P1 Alert     → centred amber card with a real countdown + border progress
 *   P2 Notice    → centred official notice modal
 *   P3 Info      → compact toast in the top-right corner
 *
 * All motion is CSS keyframes; only the alert countdown uses a timer, and it
 * derives its value from elapsed wall-clock time so it never drifts. Every
 * timer is cleared on unmount, and each priority mounts fresh (keyed), so no
 * animation or countdown can leak between selections.
 */

const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)'

const NO_MOTION = {
  '@media (prefers-reduced-motion: reduce)': { animation: 'none !important', transition: 'none !important' },
} as const

// ─── Shared choreography ─────────────────────────────────────────────────────

const cardIn = keyframes`
  from { opacity: 0; transform: scale(0.94) translateY(2%); }
  to   { opacity: 1; transform: scale(1) translateY(0); }
`

const cardOut = keyframes`
  from { opacity: 1; transform: scale(1); }
  to   { opacity: 0; transform: scale(0.96); }
`

const fadeIn = keyframes`
  from { opacity: 0; }
  to   { opacity: 1; }
`

const riseIn = keyframes`
  from { opacity: 0; transform: translateY(12%); }
  to   { opacity: 1; transform: translateY(0); }
`

const toastIn = keyframes`
  from { opacity: 0; transform: translateY(-140%); }
  to   { opacity: 1; transform: translateY(0); }
`

const toastOut = keyframes`
  from { opacity: 1; transform: translateY(0); }
  to   { opacity: 0; transform: translateY(-140%); }
`

/** Smartphone-style timer bar: drains from full width to nothing. */
const progressSweep = keyframes`
  from { transform: scaleX(1); }
  to   { transform: scaleX(0); }
`

const amberPulse = keyframes`
  0%, 100% { transform: scale(1); opacity: 1; }
  50%      { transform: scale(1.08); opacity: 0.85; }
`

// ─── Emergency choreography ──────────────────────────────────────────────────

const emgRing = keyframes`
  0%, 100% {
    box-shadow:
      inset 0 0 0 1.5px rgba(255, 255, 255, 0.28),
      inset 0 0 16px rgba(255, 96, 96, 0.35);
  }
  50% {
    box-shadow:
      inset 0 0 0 2.5px rgba(255, 255, 255, 0.6),
      inset 0 0 30px rgba(255, 120, 120, 0.75);
  }
`

const emgPulse = keyframes`
  0%, 100% { opacity: 0.25; }
  50%      { opacity: 0.6; }
`

const alarmIcon = keyframes`
  0%   { transform: scale(0.6) rotate(-8deg); opacity: 0; }
  55%  { transform: scale(1.1) rotate(2deg); opacity: 1; }
  100% { transform: scale(1) rotate(0); opacity: 1; }
`

const alarmTitle = keyframes`
  from { opacity: 0; transform: translateX(-6%); letter-spacing: 0.12em; }
  to   { opacity: 1; transform: translateX(0); letter-spacing: -0.01em; }
`

/**
 * The evacuation route draws itself start → safe exit, then fades out at the
 * loop point so the restart is invisible and the single green line animates
 * continuously. No travelling dot, no white trace.
 */
const routeDraw = keyframes`
  0%   { stroke-dashoffset: 1; opacity: 1; }
  87%  { stroke-dashoffset: 0; opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 0; }
`

// ─── Hooks ───────────────────────────────────────────────────────────────────

/** Exit choreography: plays the out-animation, then hands control back. */
function useExit(onDismiss?: () => void) {
  const [exiting, setExiting] = useState(false)
  const exitingRef = useRef(false)
  const timer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  const startExit = useCallback(
    (delay = 260) => {
      if (exitingRef.current) return
      exitingRef.current = true
      setExiting(true)
      timer.current = window.setTimeout(() => onDismiss?.(), delay)
    },
    [onDismiss],
  )

  return { exiting, startExit }
}

/**
 * Wall-clock countdown. Derives the remaining time from real elapsed time, so
 * a throttled tab still reports the correct value. The interval stops itself
 * at zero; the component decides what zero means.
 */
function useCountdown(totalSeconds: number) {
  const [remaining, setRemaining] = useState(totalSeconds)

  useEffect(() => {
    const startedAt = Date.now()

    const id = window.setInterval(() => {
      const left = Math.max(0, totalSeconds - (Date.now() - startedAt) / 1000)
      setRemaining(left)
      if (left <= 0) window.clearInterval(id)
    }, 100)

    return () => window.clearInterval(id)
  }, [totalSeconds])

  return remaining
}

export interface SmartboardNotificationProps {
  priority: BroadcastPriority
  title: string
  body: string
  /** Configured display duration, used by Alert (countdown) and Info (toast). */
  durationSeconds?: number | null
  /** Called after the dismiss animation — used to clear the selection. */
  onDismiss?: () => void
}

export function SmartboardNotification({
  priority,
  title,
  body,
  durationSeconds,
  onDismiss,
}: SmartboardNotificationProps) {
  const { heading, message } = resolvePreviewCopy(priority, title, body)

  return (
    <Box
      sx={{
        position: 'absolute',
        inset: 0,
        zIndex: 3,
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      {priority === 'P0' ? (
        <EmergencyScreen
          heading={heading}
          message={message}
          totalSeconds={Math.max(5, durationSeconds ?? 60)}
        />
      ) : priority === 'P1' ? (
        <AlertScreen
          key="alert"
          heading={heading}
          message={message}
          totalSeconds={Math.max(5, durationSeconds ?? 60)}
          onDismiss={onDismiss}
        />
      ) : priority === 'P2' ? (
        <NoticeScreen key="notice" heading={heading} message={message} onDismiss={onDismiss} />
      ) : (
        <InfoScreen
          key="info"
          message={message}
          totalSeconds={Math.max(6, durationSeconds ?? 8)}
          onDismiss={onDismiss}
        />
      )}
    </Box>
  )
}

// ═════════════════════════════════════════════════════════════════════════════
// P0 — Emergency
// ═════════════════════════════════════════════════════════════════════════════

const ROUTE = 'M 72 84 L 72 40 L 152 26'

const SAFETY_STEPS = [
  'Evacuate immediately',
  'Do not use elevators',
  'Stay low if smoke is present',
  'Assist others if safe',
]

function EmergencyScreen({
  heading,
  message,
  totalSeconds,
}: {
  heading: string
  message: string
  totalSeconds: number
}) {
  return (
    <Box
      sx={{
        position: 'absolute',
        inset: 0,
        overflow: 'hidden',
        color: '#ffffff',
        background:
          'radial-gradient(120% 110% at 50% -10%, #cf3a32 0%, #bb2a26 38%, #a01d1d 72%, #8d1717 100%)',
        animation: `${fadeIn} 0.32s ease both`,
        ...NO_MOTION,
      }}
    >
      {/* Grid texture */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          backgroundImage: [
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.055) 0 1px, transparent 1px 14px)',
            'repeating-linear-gradient(90deg, rgba(255,255,255,0.055) 0 1px, transparent 1px 14px)',
          ].join(', '),
          backgroundSize: '14px 14px',
          opacity: 0.7,
        }}
      />

      {/* Pulsing wash */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(90% 80% at 50% 40%, rgba(255, 120, 110, 0.55) 0%, transparent 70%)',
          animation: `${emgPulse} 2.4s ease-in-out infinite`,
          ...NO_MOTION,
        }}
      />

      <Box
        sx={{
          position: 'relative',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: '1.4cqw',
          p: '2.2cqw',
        }}
      >
        {/* Header */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '1.6cqw', flexShrink: 0 }}>
          <Box
            sx={{
              width: '4.8cqw',
              height: '4.8cqw',
              flexShrink: 0,
              borderRadius: '1.1cqw',
              bgcolor: 'rgba(255, 255, 255, 0.16)',
              border: '1px solid rgba(255, 255, 255, 0.28)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35)',
              animation: `${alarmIcon} 0.55s ${EASE_OUT} both, ${amberPulse} 2.2s ease-in-out 0.6s infinite`,
              ...NO_MOTION,
            }}
          >
            <TriangleAlert style={{ width: '62%', height: '62%' }} strokeWidth={2.3} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography
              noWrap
              sx={{
                fontSize: 'clamp(11px, 5.4cqw, 32px)',
                fontWeight: 900,
                letterSpacing: '-0.01em',
                lineHeight: 1.08,
                color: '#ffffff',
                textShadow: '0 2px 10px rgba(80, 6, 6, 0.45)',
                animation: `${alarmTitle} 0.5s ${EASE_OUT} both`,
                ...NO_MOTION,
              }}
            >
              {heading.split(/[—–:|]/)[0].trim().toUpperCase() || 'EMERGENCY'}
            </Typography>
            <Typography
              noWrap
              sx={{
                mt: '0.4cqw',
                fontSize: 'clamp(3px, 0.92cqw, 7px)',
                fontWeight: 700,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: 'rgba(255, 255, 255, 0.72)',
                lineHeight: 1,
              }}
            >
              Emergency broadcast · Evacuate now
            </Typography>
          </Box>
        </Box>

        {/* Panels */}
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', gap: '1.4cqw' }}>
          {/* Safety protocol */}
          <Box
            sx={{
              flex: '0 0 46%',
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.9cqw',
              p: '1.5cqw',
              borderRadius: '1.3cqw',
              bgcolor: 'rgba(255, 255, 255, 0.1)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12)',
              animation: `${riseIn} 0.5s ${EASE_OUT} 0.08s both`,
              ...NO_MOTION,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: '0.7cqw', flexShrink: 0 }}>
              <ClipboardList style={{ width: '1.2cqw', height: '1.2cqw', minWidth: 4, minHeight: 4 }} strokeWidth={2.2} />
              <Typography
                noWrap
                sx={{
                  fontSize: 'clamp(3.2px, 1.05cqw, 8px)',
                  fontWeight: 800,
                  letterSpacing: '0.14em',
                  lineHeight: 1,
                  color: 'rgba(255, 255, 255, 0.92)',
                }}
              >
                SAFETY PROTOCOL
              </Typography>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: '0.65cqw', minHeight: 0 }}>
              {SAFETY_STEPS.map((step, index) => (
                <Box key={step} sx={{ display: 'flex', alignItems: 'center', gap: '0.9cqw', minWidth: 0 }}>
                  <Typography
                    sx={{
                      fontSize: 'clamp(3.4px, 1.2cqw, 9px)',
                      fontWeight: 800,
                      lineHeight: 1,
                      color: 'rgba(255, 255, 255, 0.5)',
                      flexShrink: 0,
                    }}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </Typography>
                  <Box
                    sx={{
                      flex: 1,
                      minWidth: 0,
                      px: '0.9cqw',
                      py: '0.75cqw',
                      borderRadius: '0.75cqw',
                      bgcolor: 'rgba(255, 255, 255, 0.09)',
                      border: '1px solid rgba(255, 255, 255, 0.14)',
                    }}
                  >
                    <Typography
                      noWrap
                      sx={{
                        fontSize: 'clamp(3px, 1.0cqw, 7.5px)',
                        fontWeight: 600,
                        lineHeight: 1.15,
                        color: 'rgba(255, 255, 255, 0.95)',
                      }}
                    >
                      {step}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </Box>

            <Box
              sx={{
                mt: 'auto',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5cqw',
                fontSize: 'clamp(2.6px, 0.8cqw, 6px)',
                fontWeight: 600,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: 'rgba(255, 255, 255, 0.6)',
                lineHeight: 1.3,
              }}
            >
              {message.split(/[.!?]/)[0].trim()}
            </Box>
          </Box>

          {/* Evacuation route */}
          <Box
            sx={{
              flex: 1,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.9cqw',
              p: '1.5cqw',
              borderRadius: '1.3cqw',
              bgcolor: 'rgba(255, 255, 255, 0.1)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.12)',
              animation: `${riseIn} 0.5s ${EASE_OUT} 0.16s both`,
              ...NO_MOTION,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: '0.7cqw', flexShrink: 0 }}>
              <DoorOpen style={{ width: '1.2cqw', height: '1.2cqw', minWidth: 4, minHeight: 4 }} strokeWidth={2.2} />
              <Typography
                noWrap
                sx={{
                  fontSize: 'clamp(3.2px, 1.05cqw, 8px)',
                  fontWeight: 800,
                  letterSpacing: '0.14em',
                  lineHeight: 1,
                  color: 'rgba(255, 255, 255, 0.92)',
                }}
              >
                EVACUATION ROUTE
              </Typography>

              <Box
                sx={{
                  ml: 'auto',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5cqw',
                  px: '0.7cqw',
                  py: '0.35cqw',
                  borderRadius: '999px',
                  bgcolor: 'rgba(255, 255, 255, 0.14)',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  flexShrink: 0,
                }}
              >
                <Box
                  sx={{
                    width: '0.55cqw',
                    height: '0.55cqw',
                    minWidth: 2,
                    minHeight: 2,
                    borderRadius: '50%',
                    bgcolor: '#4ade80',
                    flexShrink: 0,
                  }}
                />
                <Typography
                  sx={{
                    fontSize: 'clamp(2.2px, 0.66cqw, 5px)',
                    fontWeight: 800,
                    letterSpacing: '0.12em',
                    lineHeight: 1,
                    color: 'rgba(255, 255, 255, 0.9)',
                  }}
                >
                  LIVE FEED
                </Typography>
              </Box>
            </Box>

            {/* Floor plan */}
            <Box
              sx={{
                position: 'relative',
                flex: 1,
                minHeight: 0,
                borderRadius: '0.9cqw',
                overflow: 'hidden',
                bgcolor: 'rgba(110, 22, 22, 0.55)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
              }}
            >
              <Box
                component="svg"
                viewBox="0 0 200 120"
                preserveAspectRatio="none"
                sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
              >
                {/* Rooms */}
                <g fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1">
                  <rect x="14" y="14" width="58" height="46" rx="2" />
                  <rect x="14" y="70" width="58" height="38" rx="2" />
                  <rect x="104" y="14" width="82" height="52" rx="2" />
                  <rect x="104" y="74" width="82" height="34" rx="2" />
                </g>

                {/* Single continuous green route — the line itself draws in */}
                <Box
                  component="path"
                  d={ROUTE}
                  fill="none"
                  stroke="#4ade80"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                  strokeDasharray="1"
                  sx={{ animation: `${routeDraw} 3s ease-in-out infinite`, ...NO_MOTION }}
                />

                {/* Static "you are here" marker (white, as on the reference) */}
                <circle cx="72" cy="84" r="2.6" fill="#ffffff" />

                {/* Static safe-exit marker */}
                <circle cx="152" cy="26" r="4.4" fill="rgba(74, 222, 128, 0.28)" />
                <circle cx="152" cy="26" r="2.4" fill="#4ade80" />
              </Box>

              {/* Labels */}
              <Box
                sx={{
                  position: 'absolute',
                  left: '22%',
                  top: '34%',
                  px: '0.6cqw',
                  py: '0.3cqw',
                  borderRadius: '0.3cqw',
                  bgcolor: '#ffffff',
                  color: '#b91c1c',
                  fontSize: 'clamp(1.9px, 0.56cqw, 4.5px)',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                }}
              >
                YOU ARE HERE
              </Box>

              <Box
                sx={{
                  position: 'absolute',
                  right: '2.5%',
                  top: '6%',
                  px: '0.7cqw',
                  py: '0.35cqw',
                  borderRadius: '0.35cqw',
                  bgcolor: '#4ade80',
                  color: '#0b3b1f',
                  fontSize: 'clamp(1.9px, 0.56cqw, 4.5px)',
                  fontWeight: 900,
                  letterSpacing: '0.08em',
                  lineHeight: 1.2,
                  whiteSpace: 'nowrap',
                }}
              >
                SAFE EXIT
              </Box>
            </Box>

            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1cqw',
                flexShrink: 0,
                fontSize: 'clamp(2.2px, 0.7cqw, 5.4px)',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: 'rgba(255, 255, 255, 0.62)',
                lineHeight: 1.2,
              }}
            >
              <Box component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                Primary stairwells and ground floor exits
              </Box>
              <Box component="span" sx={{ flexShrink: 0 }}>
                Distance 145m
              </Box>
            </Box>
          </Box>
        </Box>

        {/* Footer */}
        <Box
          sx={{
            flexShrink: 0,
            height: '8.8cqw',
            display: 'flex',
            alignItems: 'center',
            gap: '1.4cqw',
            px: '1.5cqw',
            borderRadius: '1.2cqw',
            bgcolor: 'rgba(255, 255, 255, 0.1)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            animation: `${riseIn} 0.5s ${EASE_OUT} 0.24s both`,
            ...NO_MOTION,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Typography
              noWrap
              sx={{
                fontSize: 'clamp(2.2px, 0.66cqw, 5px)',
                fontWeight: 700,
                letterSpacing: '0.14em',
                color: 'rgba(255, 255, 255, 0.55)',
                lineHeight: 1,
                mb: '0.4cqw',
              }}
            >
              YOUR LOCATION
            </Typography>
            <Typography
              noWrap
              sx={{ fontSize: 'clamp(3.4px, 1.1cqw, 8.5px)', fontWeight: 800, lineHeight: 1.1, color: '#ffffff' }}
            >
              Block B | Hall 402
            </Typography>
            <Typography
              noWrap
              sx={{ fontSize: 'clamp(2.2px, 0.66cqw, 5px)', fontWeight: 600, lineHeight: 1.3, color: 'rgba(255, 255, 255, 0.6)' }}
            >
              Room 09-1
            </Typography>
          </Box>

          <Box sx={{ mx: 'auto', flexShrink: 0 }}>
            <EmergencyCountdown totalSeconds={totalSeconds} />
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: '0.9cqw', flexShrink: 0 }}>
            <Typography
              noWrap
              sx={{
                fontSize: 'clamp(2.2px, 0.66cqw, 5px)',
                fontWeight: 700,
                letterSpacing: '0.14em',
                color: 'rgba(255, 255, 255, 0.55)',
              }}
            >
              QUICK CONTACTS
            </Typography>

            <ContactButton icon={<ShieldCheck size="60%" strokeWidth={2.2} />} label="SECURITY" />
            <ContactButton icon={<HeartPulse size="60%" strokeWidth={2.2} />} label="MEDICAL" />
          </Box>
        </Box>
      </Box>

      {/* Animated emergency frame */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          borderRadius: 'inherit',
          animation: `${emgRing} 2.2s ease-in-out infinite`,
          ...NO_MOTION,
        }}
      />
    </Box>
  )
}

/**
 * Circular emergency countdown in the footer: a ring that drains as the
 * configured duration runs out, with the warning icon and remaining seconds.
 */
function EmergencyCountdown({ totalSeconds }: { totalSeconds: number }) {
  const remaining = useCountdown(totalSeconds)
  const progress = totalSeconds > 0 ? Math.max(0, Math.min(1, remaining / totalSeconds)) : 0
  const radius = 15
  const circumference = 2 * Math.PI * radius

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.35cqw' }}>
      <Box
        sx={{
          position: 'relative',
          width: '5.2cqw',
          height: '5.2cqw',
          minWidth: 15,
          minHeight: 15,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Box
          component="svg"
          viewBox="0 0 36 36"
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            transform: 'rotate(-90deg)',
            filter: 'drop-shadow(0 0 3px rgba(255, 255, 255, 0.45))',
          }}
        >
          <circle cx="18" cy="18" r={radius} fill="none" stroke="rgba(255, 255, 255, 0.22)" strokeWidth="2.6" />
          <circle
            cx="18"
            cy="18"
            r={radius}
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            style={{ strokeDashoffset: circumference * (1 - progress), transition: 'stroke-dashoffset 0.12s linear' }}
          />
        </Box>
        <TriangleAlert style={{ width: '42%', height: '42%', color: '#ffffff' }} strokeWidth={2.4} />
      </Box>

      <Typography
        sx={{
          fontSize: 'clamp(2.4px, 0.72cqw, 5.6px)',
          fontWeight: 800,
          letterSpacing: '0.1em',
          lineHeight: 1,
          color: 'rgba(255, 255, 255, 0.92)',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {Math.ceil(remaining)}s
      </Typography>
    </Box>
  )
}

function ContactButton({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.55cqw',
        px: '0.9cqw',
        py: '0.55cqw',
        borderRadius: '0.55cqw',
        bgcolor: 'rgba(255, 255, 255, 0.16)',
        border: '1px solid rgba(255, 255, 255, 0.24)',
      }}
    >
      <Box sx={{ display: 'flex', width: '1.2cqw', height: '1.2cqw', minWidth: 4, minHeight: 4 }}>{icon}</Box>
      <Typography
        sx={{
          fontSize: 'clamp(2.1px, 0.62cqw, 4.8px)',
          fontWeight: 800,
          letterSpacing: '0.1em',
          lineHeight: 1,
          color: '#ffffff',
        }}
      >
        {label}
      </Typography>
    </Box>
  )
}

// ═════════════════════════════════════════════════════════════════════════════
// P1 — Alert (countdown + border progress)
// ═════════════════════════════════════════════════════════════════════════════

function AlertScreen({
  heading,
  message,
  totalSeconds,
  onDismiss,
}: {
  heading: string
  message: string
  totalSeconds: number
  onDismiss?: () => void
}) {
  const { exiting, startExit } = useExit(onDismiss)
  const remaining = useCountdown(totalSeconds)
  /** Dismiss stays locked until the full duration has elapsed. */
  const ready = remaining <= 0
  const progress = Math.max(0, Math.min(1, remaining / totalSeconds))
  const arc = Math.round(progress * 360)

  return (
    <Box
      sx={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        animation: `${fadeIn} 0.3s ease both`,
        ...NO_MOTION,
      }}
    >
      {/* Translucent wash over the blurred welcome screen behind */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          /* Light grey translucent veil, as on the reference */
          bgcolor: 'rgba(148, 163, 184, 0.22)',
          pointerEvents: 'none',
        }}
      />

      <Box
        sx={{
          position: 'relative',
          width: '58%',
          minWidth: 0,
          borderRadius: '1.9cqw',
          border: '1px solid rgba(240, 180, 41, 0.75)',
          bgcolor: '#ffffff',
          px: '3.4cqw',
          pt: '2.4cqw',
          pb: '2.2cqw',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '1.1cqw',
          boxShadow: '0 18px 40px -18px rgba(120, 78, 4, 0.55)',
          animation: exiting ? `${cardOut} 0.26s ease both` : `${cardIn} 0.42s ${EASE_OUT} both`,
          ...NO_MOTION,
        }}
      >
        {/* Amber progress border */}
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            borderRadius: 'inherit',
            padding: '1.6px',
            pointerEvents: 'none',
            background: `conic-gradient(from -90deg, rgba(245, 158, 11, 0.95) 0deg ${arc}deg, rgba(245, 158, 11, 0.16) ${arc}deg 360deg)`,
            WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
            WebkitMaskComposite: 'xor',
            mask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
            maskComposite: 'exclude',
          }}
        />

        <TriangleAlert
          style={{ width: '3.6cqw', height: '3.6cqw', minWidth: 10, minHeight: 10, color: '#f59e0b' }}
          strokeWidth={2}
        />

        <Typography
          sx={{
            fontSize: 'clamp(4.6px, 1.95cqw, 15px)',
            fontWeight: 800,
            lineHeight: 1.28,
            letterSpacing: '-0.005em',
            textAlign: 'center',
            textTransform: 'uppercase',
            color: '#111827',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            wordBreak: 'break-word',
            animation: `${riseIn} 0.4s ${EASE_OUT} 0.08s both`,
            ...NO_MOTION,
          }}
        >
          {heading}
        </Typography>

        <Typography
          sx={{
            fontSize: 'clamp(3px, 1.1cqw, 8.5px)',
            fontWeight: 400,
            lineHeight: 1.6,
            textAlign: 'center',
            color: 'rgba(55, 65, 81, 0.78)',
            display: '-webkit-box',
            WebkitLineClamp: 5,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            whiteSpace: 'pre-line',
            wordBreak: 'break-word',
            animation: `${riseIn} 0.42s ${EASE_OUT} 0.16s both`,
            ...NO_MOTION,
          }}
        >
          {message}
        </Typography>

        <Typography
          sx={{
            mt: '0.4cqw',
            fontSize: 'clamp(4px, 1.5cqw, 11px)',
            fontWeight: 700,
            lineHeight: 1,
            color: '#374151',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {Math.ceil(remaining)}s
        </Typography>

        <Box
          component="button"
          type="button"
          disabled={!ready}
          aria-disabled={!ready}
          onClick={() => (ready ? startExit(220) : undefined)}
          sx={{
            mt: '0.3cqw',
            px: '2.2cqw',
            py: '0.85cqw',
            borderRadius: '1cqw',
            fontSize: 'clamp(2.6px, 0.9cqw, 6.5px)',
            fontWeight: 800,
            letterSpacing: '0.12em',
            lineHeight: 1,
            pointerEvents: 'auto',
            transition: 'background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease',
            ...(ready
              ? {
                  border: '1px solid #0d9488',
                  bgcolor: '#0d9488',
                  color: '#ffffff',
                  cursor: 'pointer',
                  '&:hover': { bgcolor: '#0f766e', borderColor: '#0f766e' },
                }
              : {
                  border: '1px solid #e5e7eb',
                  bgcolor: '#f3f4f6',
                  color: '#b0b7c3',
                  cursor: 'not-allowed',
                }),
          }}
        >
          DISMISS
        </Box>
      </Box>
    </Box>
  )
}

// ═════════════════════════════════════════════════════════════════════════════
// P2 — Notice
// ═════════════════════════════════════════════════════════════════════════════

function NoticeScreen({
  heading,
  message,
  onDismiss,
}: {
  heading: string
  message: string
  onDismiss?: () => void
}) {
  const { exiting, startExit } = useExit(onDismiss)
  const today = useMemo(
    () => new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    [],
  )

  return (
    <Box
      sx={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        animation: `${fadeIn} 0.3s ease both`,
        ...NO_MOTION,
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          /* Light grey translucent veil, as on the reference */
          bgcolor: 'rgba(148, 163, 184, 0.22)',
          pointerEvents: 'none',
        }}
      />

      <Box
        sx={{
          position: 'relative',
          /* Reference: ~53% of the display width, ~56% of its height. */
          width: '53%',
          height: '56%',
          borderRadius: '1.5cqw',
          bgcolor: '#ffffff',
          px: '2.4cqw',
          py: '2.2cqw',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '1.5cqw',
          boxShadow: '0 18px 42px -22px rgba(15, 23, 42, 0.42)',
          animation: exiting ? `${cardOut} 0.26s ease both` : `${cardIn} 0.42s ${EASE_OUT} both`,
          ...NO_MOTION,
        }}
      >
        <Box
          sx={{
            width: '2.2cqw',
            height: '2.2cqw',
            minWidth: 7,
            minHeight: 7,
            flexShrink: 0,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#2fa79e',
          }}
        >
          <Info style={{ width: '100%', height: '100%' }} strokeWidth={1.8} />
        </Box>

        <Typography
          sx={{
            fontSize: 'clamp(4px, 1.55cqw, 12.5px)',
            fontWeight: 800,
            lineHeight: 1.3,
            letterSpacing: '-0.005em',
            textAlign: 'center',
            textTransform: 'uppercase',
            color: '#111827',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            wordBreak: 'break-word',
            animation: `${riseIn} 0.4s ${EASE_OUT} 0.06s both`,
            ...NO_MOTION,
          }}
        >
          {heading}
        </Typography>

        <Typography
          sx={{
            fontSize: 'clamp(2.5px, 1.02cqw, 7.6px)',
            fontWeight: 600,
            color: 'rgba(15, 23, 42, 0.45)',
            lineHeight: 1.2,
            animation: `${riseIn} 0.4s ${EASE_OUT} 0.12s both`,
            ...NO_MOTION,
          }}
        >
          Date: {today}
        </Typography>

        <Typography
          sx={{
            fontSize: 'clamp(2.5px, 1.02cqw, 7.6px)',
            fontWeight: 600,
            color: 'rgba(15, 23, 42, 0.5)',
            lineHeight: 1.3,
            textAlign: 'center',
          }}
        >
          To: All Students, Faculty, and Staff
        </Typography>

        <Typography
          sx={{
            fontSize: 'clamp(2.5px, 1.05cqw, 8px)',
            fontWeight: 400,
            lineHeight: 1.45,
            color: 'rgba(55, 65, 81, 0.78)',
            textAlign: 'center',
            display: '-webkit-box',
            WebkitLineClamp: 4,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            whiteSpace: 'pre-line',
            wordBreak: 'break-word',
            animation: `${riseIn} 0.44s ${EASE_OUT} 0.18s both`,
            ...NO_MOTION,
          }}
        >
          {message}
        </Typography>

        <Box
          component="button"
          type="button"
          onClick={() => startExit(220)}
          sx={{
            mt: '0.2cqw',
            px: '1.7cqw',
            py: '0.62cqw',
            borderRadius: '0.45cqw',
            border: '1px solid rgba(13, 148, 136, 0.22)',
            bgcolor: 'rgba(13, 148, 136, 0.1)',
            color: '#0f766e',
            fontSize: 'clamp(2.4px, 0.86cqw, 6.4px)',
            fontWeight: 800,
            letterSpacing: '0.12em',
            lineHeight: 1,
            cursor: 'pointer',
            pointerEvents: 'auto',
            transition: 'background-color 0.16s ease',
            '&:hover': { bgcolor: 'rgba(13, 148, 136, 0.18)' },
          }}
        >
          DISMISS
        </Box>
      </Box>
    </Box>
  )
}

// ═════════════════════════════════════════════════════════════════════════════
// P3 — Info toast
// ═════════════════════════════════════════════════════════════════════════════

function InfoScreen({
  message,
  totalSeconds,
  onDismiss,
}: {
  message: string
  totalSeconds: number
  onDismiss?: () => void
}) {
  const { exiting, startExit } = useExit(onDismiss)

  // Keep the exit callback in a ref so a parent re-render cannot restart the
  // toast timer (the callback identity changes with the compose form).
  const exitRef = useRef(startExit)
  useEffect(() => {
    exitRef.current = startExit
  }, [startExit])

  useEffect(() => {
    const id = window.setTimeout(() => exitRef.current(300), totalSeconds * 1000)
    return () => window.clearTimeout(id)
  }, [totalSeconds])

  return (
    <Box
      sx={{
        position: 'absolute',
        top: '7.8cqw',
        right: '2.6cqw',
        width: '36cqw',
        borderRadius: '1.1cqw',
        overflow: 'hidden',
        bgcolor: '#ffffff',
        border: '1px solid #e6f2f0',
        boxShadow: '0 14px 30px -16px rgba(15, 23, 42, 0.45)',
        animation: exiting ? `${toastOut} 0.32s ease both` : `${toastIn} 0.44s ${EASE_OUT} both`,
        ...NO_MOTION,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: '1.1cqw',
          px: '1.4cqw',
          pt: '1.2cqw',
          pb: '1.1cqw',
        }}
      >
        <Box
          sx={{
            width: '3.3cqw',
            height: '3.3cqw',
            minWidth: 9,
            minHeight: 9,
            borderRadius: '50%',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#0d9488',
            bgcolor: 'rgba(13, 148, 136, 0.1)',
          }}
        >
          <Bell style={{ width: '52%', height: '52%' }} strokeWidth={2.2} />
        </Box>

        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            noWrap
            sx={{
              fontSize: 'clamp(3.4px, 1.18cqw, 9px)',
              fontWeight: 700,
              lineHeight: 1.2,
              color: '#111827',
            }}
          >
            Hello Good Morning
          </Typography>
          <Typography
            noWrap
            sx={{
              mt: '0.25cqw',
              fontSize: 'clamp(2.6px, 0.92cqw, 7px)',
              fontWeight: 400,
              lineHeight: 1.25,
              color: 'rgba(15, 23, 42, 0.55)',
            }}
          >
            {message}
          </Typography>
        </Box>

        <Box sx={{ color: 'rgba(15, 23, 42, 0.32)', flexShrink: 0, display: 'flex' }}>
          <ChevronGlyph />
        </Box>
      </Box>

      {/* Smartphone-style timer: drains across the display duration */}
      <Box
        aria-hidden
        sx={{
          height: '0.45cqw',
          minHeight: 2,
          bgcolor: 'rgba(13, 148, 136, 0.14)',
        }}
      >
        <Box
          sx={{
            height: '100%',
            width: '100%',
            bgcolor: '#14b8a6',
            transformOrigin: 'left center',
            animation: `${progressSweep} ${totalSeconds}s linear forwards`,
            ...NO_MOTION,
          }}
        />
      </Box>
    </Box>
  )
}

function ChevronGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" style={{ width: '1.1cqw', height: '1.1cqw', minWidth: 3, minHeight: 3 }}>
      <path d="m9 18 6-6-6-6" />
    </svg>
  )
}

export default SmartboardNotification
