import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import type { CSSProperties, ElementType, ReactNode } from 'react'

import { normalizeRevealDelay } from '@shared/lib/revealDelay'

// Static motion wrappers for the HTML tags Reveal can render as. Created once
// at module scope — never during render (react-hooks/static-components).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MotionTag = React.ComponentType<any>
const MOTION_TAGS: Record<string, MotionTag> = {
  div: motion.div,
  section: motion.section,
  span: motion.span,
  article: motion.article,
  aside: motion.aside,
  header: motion.header,
  footer: motion.footer,
  main: motion.main,
  p: motion.p,
  li: motion.li,
  ul: motion.ul,
  h1: motion.h1,
  h2: motion.h2,
  h3: motion.h3,
}

interface RevealProps {
  children?: ReactNode
  /** Seconds to wait before the element starts animating in. */
  delay?: number
  /** Duration of the entrance animation in seconds. */
  duration?: number
  /** Initial vertical offset in px (default 10). */
  y?: number
  /** Initial blur radius in px (default 3). */
  blur?: number
  /** Render the wrapper as a different element (default 'div'). */
  as?: ElementType
  className?: string
  style?: CSSProperties
}

/**
 * Wraps children in a mount-only "build-in" entrance: opacity 0 -> 1,
 * translateY(8-10px) -> 0, blur(3px) -> 0, ~400ms ease-out.
 * Pass an explicit `delay` to build a staggered reveal order.
 */
export function Reveal({
  children,
  delay = 0,
  duration = 0.4,
  y = 10,
  blur = 3,
  as = 'div',
  className,
  style,
}: RevealProps) {
  const MotionTag =
    (typeof as === 'string' && MOTION_TAGS[as]) || motion.div
  const delaySec = normalizeRevealDelay(delay)

  // Safety net: content must never stay invisible because the mount
  // animation stalled (background tab throttling rAF, motion hiccup).
  // After the entrance should have finished, force the final state.
  const [forceVisible, setForceVisible] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setForceVisible(true), (delaySec + duration) * 1000 + 400)
    return () => clearTimeout(t)
  }, [delaySec, duration])

  return (
    <MotionTag
      className={className}
      style={style}
      initial={{ opacity: 0, y, filter: `blur(${blur}px)` }}
      animate={forceVisible
        ? { opacity: 1, y: 0, filter: 'blur(0px)' }
        : { opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration, delay: delaySec, ease: 'easeOut' }}
    >
      {children}
    </MotionTag>
  )
}